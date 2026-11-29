-- Approval and administrator permissions migration.
-- Run once in Supabase SQL Editor after setup.sql.

alter table public.profiles alter column status set default 'pending';

create or replace function public.is_partner() returns boolean
language sql security definer set search_path = public stable as
$$ select exists (
  select 1 from public.profiles
  where id = auth.uid() and role = 'partner' and status = 'active'
) $$;

create or replace function public.is_staff() returns boolean
language sql security definer set search_path = public stable as
$$ select exists (
  select 1 from public.profiles
  where id = auth.uid() and role in ('partner','admin') and status = 'active'
) $$;

drop policy if exists "partners update all" on public.profiles;
create policy "partners update all" on public.profiles
  for update to authenticated
  using (public.is_staff())
  with check (public.is_staff());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare is_p boolean := exists (
  select 1 from public.allowed_partners
  where lower(email) = lower(new.email)
);
begin
  insert into public.profiles (id, email, full_name, role, status)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name',''),
    case when is_p then 'partner' else 'member' end,
    case when is_p then 'active' else 'pending' end
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name,''), public.profiles.full_name);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop policy if exists "partner all expenses" on public.expenses;
create policy "partner all expenses" on public.expenses
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "partner all income" on public.income;
create policy "partner all income" on public.income
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

notify pgrst, 'reload schema';
