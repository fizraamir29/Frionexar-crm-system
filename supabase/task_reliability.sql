-- Enterprise task reliability migration.
-- Run once in Supabase SQL Editor.

alter table public.tasks add column if not exists start_date date;
alter table public.tasks add column if not exists est_hours numeric(6,1);

alter table public.tasks drop constraint if exists tasks_status_check;
alter table public.tasks add constraint tasks_status_check
  check (status in ('todo','in_progress','review','blocked','done'));

create or replace function public.create_task_atomic(
  p_project_id uuid,
  p_title text,
  p_description text default null,
  p_status text default 'todo',
  p_priority text default 'medium',
  p_assignee uuid default null,
  p_start_date date default null,
  p_due_date date default null,
  p_est_hours numeric default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_task_id uuid;
  v_assignee uuid := p_assignee;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if not public.is_active() then raise exception 'Account is not active'; end if;
  if p_title is null or btrim(p_title) = '' then raise exception 'Task title is required'; end if;
  if not exists (select 1 from public.projects where id = p_project_id) then raise exception 'Project not found'; end if;
  if not public.is_staff() and not public.is_member(p_project_id) then raise exception 'You are not a project member'; end if;
  if p_status not in ('todo','in_progress','review','blocked','done') then raise exception 'Invalid task status'; end if;
  if p_priority not in ('low','medium','high','urgent') then raise exception 'Invalid task priority'; end if;

  -- Creator is always enrolled; assigning someone also enrolls them.
  insert into public.project_members(project_id,user_id)
  values(p_project_id,v_user)
  on conflict(project_id,user_id) do nothing;

  if v_assignee is null then v_assignee := v_user; end if;
  if not exists (select 1 from public.profiles where id=v_assignee and status='active') then
    raise exception 'Assignee is not an active user';
  end if;
  insert into public.project_members(project_id,user_id)
  values(p_project_id,v_assignee)
  on conflict(project_id,user_id) do nothing;

  insert into public.tasks(project_id,title,description,status,priority,assignee,start_date,due_date,est_hours,created_by,completed_at)
  values(p_project_id,btrim(p_title),nullif(btrim(coalesce(p_description,'')),''),p_status,p_priority,v_assignee,p_start_date,p_due_date,
         case when p_est_hours is not null and p_est_hours > 0 then p_est_hours else null end,
         v_user,case when p_status='done' then now() else null end)
  returning id into v_task_id;

  return v_task_id;
end;
$$;

revoke all on function public.create_task_atomic(uuid,text,text,text,text,uuid,date,date,numeric) from public;
grant execute on function public.create_task_atomic(uuid,text,text,text,text,uuid,date,date,numeric) to authenticated;

create or replace function public.move_task_atomic(p_task_id uuid,p_status text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_project uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_status not in ('todo','in_progress','review','blocked','done') then raise exception 'Invalid task status'; end if;
  select project_id into v_project from public.tasks where id=p_task_id;
  if v_project is null then raise exception 'Task not found'; end if;
  if not public.is_staff() and not public.is_member(v_project) then raise exception 'You are not a project member'; end if;

  update public.tasks
  set status=p_status,
      completed_at=case when p_status='done' then now() else null end
  where id=p_task_id;
  return p_task_id;
end;
$$;

revoke all on function public.move_task_atomic(uuid,text) from public;
grant execute on function public.move_task_atomic(uuid,text) to authenticated;

-- Explicit task permissions for existing projects.
drop policy if exists "members join themselves" on public.project_members;
create policy "members join themselves" on public.project_members
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_active());

alter table public.tasks enable row level security;
drop policy if exists "members add tasks" on public.tasks;
drop policy if exists "members edit tasks" on public.tasks;
drop policy if exists "assignee updates task" on public.tasks;

drop policy if exists "active members add tasks" on public.tasks;
create policy "active members add tasks" on public.tasks
  for insert to authenticated
  with check (
    public.is_active()
    and (
      public.is_staff()
      or public.is_member(project_id)
      or assignee = auth.uid()
    )
  );

create policy "members edit tasks" on public.tasks
  for update to authenticated
  using (
    public.is_staff()
    or public.is_member(project_id)
    or assignee = auth.uid()
  )
  with check (
    public.is_staff()
    or public.is_member(project_id)
    or assignee = auth.uid()
  );

-- Keep Supabase schema cache aware of the task shape.
notify pgrst, 'reload schema';
