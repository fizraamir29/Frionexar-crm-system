-- Run after phase2.sql. Adds expenses/ad spend with proof files, income, activity log, and work log.
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'expense' check (kind in ('expense','ad_spend')),
  description text not null, category text, platform text,
  amount numeric(14,2) not null check (amount > 0),
  project_id uuid references public.projects(id) on delete set null,
  paid_by uuid references public.profiles(id) on delete set null,
  spent_on date not null default current_date, proof_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by uuid references public.profiles(id) on delete set null, reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now());
create table if not exists public.income (
  id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0), received_on date not null default current_date, note text, created_at timestamptz not null default now());
create table if not exists public.activity (id bigserial primary key, actor uuid, action text not null, detail text, created_at timestamptz not null default now());
create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  work_date date not null default current_date, start_at timestamptz not null default now(), end_at timestamptz, summary text);
alter table public.expenses enable row level security; alter table public.income enable row level security;
alter table public.activity enable row level security; alter table public.checkins enable row level security;

drop policy if exists "partner all expenses" on public.expenses; drop policy if exists "own read expenses" on public.expenses; drop policy if exists "own add expenses" on public.expenses;
create policy "partner all expenses" on public.expenses for all using (public.is_partner()) with check (public.is_partner());
create policy "own read expenses" on public.expenses for select using (created_by = auth.uid());
create policy "own add expenses" on public.expenses for insert with check (public.is_active() and created_by = auth.uid() and status = 'pending');
drop policy if exists "partner all income" on public.income; create policy "partner all income" on public.income for all using (public.is_partner()) with check (public.is_partner());
drop policy if exists "staff read activity" on public.activity; create policy "staff read activity" on public.activity for select using (public.is_staff());
drop policy if exists "own checkins read" on public.checkins; drop policy if exists "own checkins add" on public.checkins; drop policy if exists "own checkins edit" on public.checkins;
create policy "own checkins read" on public.checkins for select using (user_id = auth.uid() or public.is_partner());
create policy "own checkins add" on public.checkins for insert with check (user_id = auth.uid() and public.is_active());
create policy "own checkins edit" on public.checkins for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Private bucket for receipts and ad-spend screenshots. Files live in a folder named after the uploader.
insert into storage.buckets (id, name, public) values ('proofs','proofs',false) on conflict (id) do nothing;
drop policy if exists "proofs upload own" on storage.objects; drop policy if exists "proofs read" on storage.objects;
create policy "proofs upload own" on storage.objects for insert to authenticated with check (bucket_id='proofs' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active());
create policy "proofs read" on storage.objects for select to authenticated using (bucket_id='proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_partner()));

-- Automatic activity log.
create or replace function public.log_task() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='INSERT' then insert into activity(actor,action,detail) values (auth.uid(),'Task created',new.title);
  elsif new.status <> old.status then insert into activity(actor,action,detail) values (auth.uid(),'Task moved',new.title||' to '||new.status); end if; return new; end $$;
create or replace function public.log_expense() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='INSERT' then insert into activity(actor,action,detail) values (auth.uid(),'Expense submitted',new.description||' ('||new.amount||')');
  elsif new.status <> old.status then insert into activity(actor,action,detail) values (auth.uid(),'Expense '||new.status,new.description||' ('||new.amount||')'); end if; return new; end $$;
drop trigger if exists t_log_task on public.tasks; create trigger t_log_task after insert or update on public.tasks for each row execute function public.log_task();
drop trigger if exists t_log_exp on public.expenses; create trigger t_log_exp after insert or update on public.expenses for each row execute function public.log_expense();
