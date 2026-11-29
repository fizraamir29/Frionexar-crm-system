-- ONE-FILE DATABASE SETUP (new projects). Paste all into Supabase > SQL Editor and Run once.
-- Run this entire file once in Supabase SQL Editor for a fresh project.

create table if not exists public.allowed_partners (email text primary key);
alter table public.allowed_partners enable row level security;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'member' check (role in ('partner','admin','member')),
  status text not null default 'active' check (status in ('pending','active','suspended')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_partner() returns boolean
language sql security definer set search_path = public stable as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'partner' and status = 'active') $$;

create or replace function public.is_staff() returns boolean
language sql security definer set search_path = public stable as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('partner','admin') and status = 'active') $$;

drop policy if exists "read own profile" on public.profiles;
drop policy if exists "partners read all" on public.profiles;
drop policy if exists "partners update all" on public.profiles;
create policy "read own profile" on public.profiles for select using (id = auth.uid());
create policy "partners read all" on public.profiles for select using (public.is_partner());
create policy "partners update all" on public.profiles for update using (public.is_staff()) with check (public.is_staff());
-- Members have no update/insert/delete policy, so nobody can promote themselves.

-- 3) Create the profile automatically when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare is_p boolean := exists (select 1 from public.allowed_partners where lower(email) = lower(new.email));
begin
  insert into public.profiles (id, email, full_name, role, status)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''),
          case when is_p then 'partner' else 'member' end,
          case when is_p then 'active' else 'pending' end);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();


-- 4) Add the three partner emails BEFORE they sign up (replace with real Gmail addresses):
-- insert into public.allowed_partners (email) values ('abdullah@gmail.com'), ('hina@gmail.com'), ('fizra@gmail.com');

-- Run after schema.sql. Adds clients, projects, tasks with role-based security.
create or replace function public.is_active() returns boolean language sql security definer set search_path=public stable as
$$ select exists (select 1 from public.profiles where id=auth.uid() and status='active') $$;
create or replace function public.is_staff() returns boolean language sql security definer set search_path=public stable as
$$ select exists (select 1 from public.profiles where id=auth.uid() and status='active' and role in ('partner','admin')) $$;

drop policy if exists "active read profiles" on public.profiles;
create policy "active read profiles" on public.profiles for select using (public.is_active());

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(), name text not null,
  kind text not null default 'client' check (kind in ('internal','client')),
  status text not null default 'active' check (status in ('active','paused','completed')),
  services text[] not null default '{}', created_at timestamptz not null default now());
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(), client_id uuid not null references public.clients(id) on delete cascade,
  name text not null, priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  due_date date, created_at timestamptz not null default now());
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade,
  title text not null, description text, status text not null default 'todo' check (status in ('todo','in_progress','review','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  assignee uuid references public.profiles(id) on delete set null, due_date date,
  created_by uuid references public.profiles(id) on delete set null, completed_at timestamptz, created_at timestamptz not null default now());
create index if not exists tasks_project_idx on public.tasks(project_id);
create index if not exists projects_client_idx on public.projects(client_id);

alter table public.clients enable row level security; alter table public.projects enable row level security; alter table public.tasks enable row level security;
do $$ declare t text; begin foreach t in array array['clients','projects','tasks'] loop
  execute format('drop policy if exists "read %1$s" on public.%1$s', t);
  execute format('create policy "read %1$s" on public.%1$s for select using (public.is_active())', t);
  execute format('drop policy if exists "staff write %1$s" on public.%1$s', t);
  execute format('create policy "staff write %1$s" on public.%1$s for all using (public.is_staff()) with check (public.is_staff())', t);
end loop; end $$;
drop policy if exists "assignee updates task" on public.tasks;
create policy "assignee updates task" on public.tasks for update using (assignee = auth.uid()) with check (assignee = auth.uid());

insert into public.clients (name, kind, services)
select 'Frionexar', 'internal', array['Social Media Management','Web Development','Meta Ads','SEO']
where not exists (select 1 from public.clients where kind='internal');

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
create policy "partner all expenses" on public.expenses for all using (public.is_staff()) with check (public.is_staff());
create policy "own read expenses" on public.expenses for select using (created_by = auth.uid());
create policy "own add expenses" on public.expenses for insert with check (public.is_active() and created_by = auth.uid() and status = 'pending');
drop policy if exists "partner all income" on public.income; create policy "partner all income" on public.income for all using (public.is_staff()) with check (public.is_staff());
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

-- Run after phase3.sql. Adds project members (team access), project details, and the Blocked status.
alter table public.projects add column if not exists description text;
alter table public.projects add column if not exists start_date date;
alter table public.projects add column if not exists status text not null default 'active';
alter table public.projects drop constraint if exists projects_status_check;
alter table public.projects add constraint projects_status_check check (status in ('planning','active','on_hold','completed'));
alter table public.tasks add column if not exists start_date date;
alter table public.tasks add column if not exists est_hours numeric(6,1);
alter table public.tasks drop constraint if exists tasks_status_check;
alter table public.tasks add constraint tasks_status_check check (status in ('todo','in_progress','review','blocked','done'));

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (project_id, user_id));
alter table public.project_members enable row level security;

create or replace function public.is_member(pid uuid) returns boolean language sql security definer set search_path=public stable as
$$ select exists (select 1 from public.project_members where project_id = pid and user_id = auth.uid()) $$;

drop policy if exists "read members" on public.project_members; drop policy if exists "staff write members" on public.project_members; drop policy if exists "members join themselves" on public.project_members;
create policy "read members" on public.project_members for select using (public.is_staff() or public.is_member(project_id));
create policy "staff write members" on public.project_members for all using (public.is_staff()) with check (public.is_staff());
create policy "members join themselves" on public.project_members for insert with check (user_id = auth.uid() and public.is_active());

-- Team members now see only the projects (and tasks) they belong to. Partners and admins see everything.
drop policy if exists "read projects" on public.projects; drop policy if exists "read tasks" on public.tasks;
create policy "read projects" on public.projects for select using (public.is_staff() or public.is_member(id));
create policy "read tasks" on public.tasks for select using (public.is_staff() or public.is_member(project_id));
drop policy if exists "assignee updates task" on public.tasks; drop policy if exists "members add tasks" on public.tasks; drop policy if exists "members edit tasks" on public.tasks; drop policy if exists "active members add tasks" on public.tasks;
create policy "active members add tasks" on public.tasks for insert to authenticated with check (public.is_active() and (public.is_staff() or public.is_member(project_id) or assignee = auth.uid()));
create policy "members edit tasks" on public.tasks for update to authenticated using (public.is_staff() or public.is_member(project_id) or assignee = auth.uid()) with check (public.is_staff() or public.is_member(project_id) or assignee = auth.uid());
