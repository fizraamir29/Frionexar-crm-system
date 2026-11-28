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
