-- Run this once in Supabase > SQL Editor.
-- 1) Emails listed here become active partners automatically when they first sign up.
create table if not exists public.allowed_partners (email text primary key);
alter table public.allowed_partners enable row level security; -- no policies: only the trigger below can read it

-- 2) One profile per user: role and approval status.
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

drop policy if exists "read own profile" on public.profiles;
drop policy if exists "partners read all" on public.profiles;
drop policy if exists "partners update all" on public.profiles;
create policy "read own profile" on public.profiles for select using (id = auth.uid());
create policy "partners read all" on public.profiles for select using (public.is_partner());
create policy "partners update all" on public.profiles for update using (public.is_partner()) with check (public.is_partner());
-- Members have no update/insert/delete policy, so nobody can promote themselves.

-- 3) Create the profile automatically when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare is_p boolean := exists (select 1 from public.allowed_partners where lower(email) = lower(new.email));
begin
  insert into public.profiles (id, email, full_name, role, status)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''),
          case when is_p then 'partner' else 'member' end, 'active');
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Existing profile rows should remain active for password login.
update public.profiles set status = 'active' where status = 'pending';

-- 4) Add partner emails before they sign up:
-- insert into public.allowed_partners (email) values ('abdullah@gmail.com'), ('hina@gmail.com'), ('fizra@gmail.com');
