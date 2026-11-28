-- Expense edit/delete permissions and schema refresh.
-- Run once in Supabase SQL Editor.

alter table public.expenses enable row level security;

drop policy if exists "own update expenses" on public.expenses;
drop policy if exists "own delete expenses" on public.expenses;
create policy "own update expenses" on public.expenses
  for update to authenticated
  using (paid_by = auth.uid() or public.is_partner())
  with check (paid_by = auth.uid() or public.is_partner());
create policy "own delete expenses" on public.expenses
  for delete to authenticated
  using (paid_by = auth.uid() or public.is_partner());

notify pgrst, 'reload schema';
