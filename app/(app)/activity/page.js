import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { supabaseServer } from '@/lib/supabase/server';
import { nameOf } from '@/lib/format';
export default async function Activity() {
  const { profile } = await getSession(); if (!['partner', 'admin'].includes(profile.role)) redirect('/dashboard');
  const sb = await supabaseServer();
  const [{ data: rows }, { data: people }] = await Promise.all([sb.from('activity').select('*').order('created_at', { ascending: false }).limit(60), sb.from('profiles').select('id,full_name,email')]);
  return (<>
    <header className="ph"><h1>Activity</h1><p className="muted">An automatic record of task changes and expense decisions. Nothing here is typed by hand.</p></header>
    <section className="card"><div className="scroll mobile-table-wrap"><table className="table mobile-card-table"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Detail</th></tr></thead>
      <tbody>{(rows || []).map((a) => (<tr key={a.id}><td data-label="When">{new Date(a.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Karachi' })}</td><td data-label="Who">{nameOf(people, a.actor)}</td><td data-label="What">{a.action}</td><td data-label="Detail" data-mobile-wide>{a.detail}</td></tr>))}</tbody></table>
      {!(rows || []).length && <p className="muted">No activity yet.</p>}</div></section>
  </>);
}
