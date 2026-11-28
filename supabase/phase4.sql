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
