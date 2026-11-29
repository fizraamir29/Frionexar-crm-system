# Agency CRM (Phase 1)

Foundation: Gmail/password account creation and sign-in, partner roles, white + burgundy theme, weekly backup.

## Setup
1. Create a Supabase project. Run `supabase/setup.sql` in the SQL Editor, or run `schema.sql`, `phase2.sql`, `phase3.sql`, and `phase4.sql` in order.
2. In Supabase > Authentication > Providers, enable Email. Disable "Confirm email" so approved users can sign in immediately.
3. Set a minimum password of 6 characters or leave Supabase defaults.
4. Copy `.env.example` to `.env.local` and fill in the URL and anon key.
5. Run `npm install` then `npm run dev` and open http://localhost:3000
6. Add partner Gmail addresses to `allowed_partners` before those users create accounts.

## Account flow
- A user creates an account with full name, Gmail address, and password.
- The account is stored in Supabase Auth and a matching profile is created in `public.profiles`.
- The browser keeps the login session active until the user signs out or an administrator suspends the account.
- Ordinary sign-ups start with `pending` status and must be approved by a partner or administrator.
- Partners and administrators can change roles and suspend users from the Team page.

## Deployment
- Push to a private GitHub repository and deploy with Vercel or another Next.js host.
- Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` as server environment variables.
- Run `supabase/setup.sql` plus `approval_and_admin.sql`, `task_reliability.sql`, and `expense_edit_delete.sql` in Supabase before production use.
- Never commit `.env.local` or expose the service-role key in browser code or GitHub variables.
- Backups: add the GitHub secret `SUPABASE_DB_URL`; the workflow runs the configured backup.
