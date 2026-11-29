'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { supabaseServer, supabaseAdmin } from '@/lib/supabase/server';
const str = (fd, k) => String(fd.get(k) || '').trim();
export async function addExpense(fd) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser(); if (!user) return;
  const amount = Number(str(fd, 'amount')); if (!(amount > 0) || !str(fd, 'description')) redirect('/expenses?error=invalid');
  let proof_path = null; const file = fd.get('proof');
  if (file && file.size > 0) {
    proof_path = `${user.id}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, '_')}`;
    const { error } = await sb.storage.from('proofs').upload(proof_path, file, { contentType: file.type });
    if (error) redirect('/expenses?error=upload');
  }
  const paidBy = str(fd, 'paid_by') || user.id;
  const { data: payerProfile } = await sb.from('profiles').select('id').eq('id', paidBy).maybeSingle();
  if (!payerProfile) redirect('/expenses?error=invalid');
  const { error } = await sb.from('expenses').insert({ kind: str(fd, 'kind') === 'ad_spend' ? 'ad_spend' : 'expense', description: str(fd, 'description'), category: str(fd, 'category') || null, platform: str(fd, 'platform') || null, amount, project_id: str(fd, 'project_id') || null, paid_by: paidBy, created_by: user.id, spent_on: str(fd, 'spent_on') || new Date().toISOString().slice(0, 10), proof_path });
  if (error) redirect('/expenses?error=save');
  revalidatePath('/expenses'); revalidatePath('/finance'); redirect('/expenses');
}
export async function reviewExpense(fd) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser(); const status = str(fd, 'status');
  if (!user || !['approved', 'rejected'].includes(status)) return;
  await sb.from('expenses').update({ status, reviewed_by: user.id }).eq('id', str(fd, 'id'));
  revalidatePath('/expenses'); revalidatePath('/finance');
}
export async function updateExpense(fd) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;

  const id = str(fd, 'id');
  const amount = Number(str(fd, 'amount'));
  const description = str(fd, 'description');
  if (!id || !(amount > 0) || !description) redirect('/expenses?error=invalid');

  const { data: expense } = await sb.from('expenses').select('paid_by').eq('id', id).maybeSingle();
  if (!expense) return;
  const { data: profile } = await sb.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (expense.paid_by !== user.id && !['partner', 'admin'].includes(profile?.role)) return;

  const paidBy = str(fd, 'paid_by') || expense.paid_by;
  const { data: payerProfile } = await sb.from('profiles').select('id').eq('id', paidBy).maybeSingle();
  if (!payerProfile) redirect('/expenses?error=invalid');

  const patch = {
    kind: str(fd, 'kind') === 'ad_spend' ? 'ad_spend' : 'expense',
    description,
    category: str(fd, 'category') || null,
    platform: str(fd, 'platform') || null,
    amount,
    paid_by: paidBy,
    project_id: str(fd, 'project_id') || null,
    spent_on: str(fd, 'spent_on') || new Date().toISOString().slice(0, 10),
  };

  const admin = supabaseAdmin();
  const result = admin
    ? await admin.from('expenses').update(patch).eq('id', id)
    : await sb.from('expenses').update(patch).eq('id', id);

  if (result.error) redirect('/expenses?error=save');
  revalidatePath('/expenses');
  revalidatePath('/finance');
  redirect('/expenses');
}

export async function deleteExpense(fd) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;

  const id = str(fd, 'id');
  if (!id) return;
  const { data: expense } = await sb.from('expenses').select('paid_by,proof_path').eq('id', id).maybeSingle();
  if (!expense) return;
  const { data: profile } = await sb.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (expense.paid_by !== user.id && !['partner', 'admin'].includes(profile?.role)) return;

  const admin = supabaseAdmin();
  const result = admin
    ? await admin.from('expenses').delete().eq('id', id)
    : await sb.from('expenses').delete().eq('id', id);
  if (result.error) return;

  if (expense.proof_path && admin) await admin.storage.from('proofs').remove([expense.proof_path]);

  revalidatePath('/expenses');
  revalidatePath('/finance');
  redirect('/expenses');
}
export async function addIncome(fd) {
  const amount = Number(str(fd, 'amount'));
  if (!(amount > 0) || !str(fd, 'project_id')) redirect('/finance?error=invalid-income');
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;
  const { data: profile } = await sb.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (!['partner', 'admin'].includes(profile?.role)) return;
  const admin = supabaseAdmin();
  const db = admin || sb;
  const { error } = await db.from('income').insert({ project_id: str(fd, 'project_id'), amount, note: str(fd, 'note') || null, received_on: str(fd, 'received_on') || new Date().toISOString().slice(0, 10) });
  if (error) redirect('/finance?error=save-income');
  revalidatePath('/finance');
  redirect('/finance');
}

export async function updateIncome(fd) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;
  const { data: profile } = await sb.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (!['partner', 'admin'].includes(profile?.role)) return;
  const id = str(fd, 'id');
  const amount = Number(str(fd, 'amount'));
  if (!id || !(amount > 0) || !str(fd, 'project_id')) redirect('/finance?error=invalid-income');
  const admin = supabaseAdmin();
  const db = admin || sb;
  const { error } = await db.from('income').update({ project_id: str(fd, 'project_id'), amount, note: str(fd, 'note') || null, received_on: str(fd, 'received_on') || new Date().toISOString().slice(0, 10) }).eq('id', id);
  if (error) redirect('/finance?error=save-income');
  revalidatePath('/finance');
  redirect('/finance');
}

export async function deleteIncome(fd) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;
  const { data: profile } = await sb.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (!['partner', 'admin'].includes(profile?.role)) return;
  const id = str(fd, 'id');
  if (!id) return;
  const admin = supabaseAdmin();
  const db = admin || sb;
  await db.from('income').delete().eq('id', id);
  revalidatePath('/finance');
  redirect('/finance');
}
export async function checkIn() {
  const sb = await supabaseServer(); const { data: { user } } = await sb.auth.getUser(); if (!user) return;
  const { data: open } = await sb.from('checkins').select('id').eq('user_id', user.id).is('end_at', null).limit(1);
  if (!open?.length) await sb.from('checkins').insert({ user_id: user.id });
  revalidatePath('/work-log');
}
export async function checkOut(fd) {
  await (await supabaseServer()).from('checkins').update({ end_at: new Date().toISOString(), summary: str(fd, 'summary') }).eq('id', str(fd, 'id'));
  revalidatePath('/work-log');
}
