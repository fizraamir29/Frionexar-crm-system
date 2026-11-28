import { supabaseServer } from '@/lib/supabase/server';
// Returns the verified user and their profile (role + approval status).
export async function getSession() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return {};
  const { data: profile } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  return { user, profile };
}
