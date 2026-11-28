import { createBrowserClient } from '@supabase/ssr';
// Browser client: used only for the email-code sign-in flow.
export const supabaseBrowser = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
