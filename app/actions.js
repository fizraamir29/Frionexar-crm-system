'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { supabaseServer } from '@/lib/supabase/server';

export async function signOut() {
  await (await supabaseServer()).auth.signOut();
  redirect('/login');
}

// Partners only (enforced by database policy). Changes a member's role or approval status.
export async function updateMember(formData) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const id = String(formData.get('id') || '');
  if (!user || user.id === id) return;
  const role = String(formData.get('role') || '');
  const status = String(formData.get('status') || '');
  const patch = {};
  if (['partner', 'admin', 'member'].includes(role)) patch.role = role;
  if (['pending', 'active', 'suspended'].includes(status)) patch.status = status;
  if (Object.keys(patch).length) await sb.from('profiles').update(patch).eq('id', id);
  revalidatePath('/team');
}
