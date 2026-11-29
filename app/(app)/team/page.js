import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { supabaseServer } from '@/lib/supabase/server';
import { updateMember } from '@/app/actions';

// Partners and administrators approve new accounts and set roles here.
export default async function Team() {
  const { user, profile } = await getSession();
  if (!['partner', 'admin'].includes(profile?.role)) redirect('/dashboard');
  const sb = await supabaseServer();
  const { data: people } = await sb.from('profiles').select('*').order('created_at', { ascending: false });
  return (
    <>
      <header className="ph"><h1>Team</h1><p className="muted">Approve new sign-ups and choose each person's role. Partners can see everything; members only see their own work.</p></header>
      <section className="card"><div className="scroll mobile-table-wrap"><table className="table mobile-card-table">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
        <tbody>{(people || []).map((p) => (
          <tr key={p.id}>
            <td data-label="Name">{p.full_name || '—'}</td><td data-label="Email">{p.email}</td>
            {p.id === user.id ? (<><td data-label="Role">{p.role}</td><td data-label="Status"><span className="badge ok">{p.status}</span></td><td data-label="Access" className="muted">You</td></>) : (
              <td colSpan={3} data-label="Role and status"><form action={updateMember} className="row">
                <input type="hidden" name="id" value={p.id} />
                <select name="role" defaultValue={p.role} aria-label="Role"><option value="member">member</option><option value="admin">admin</option><option value="partner">partner</option></select>
                <select name="status" defaultValue={p.status} aria-label="Status"><option value="pending">pending</option><option value="active">active</option><option value="suspended">suspended</option></select>
                <button className="btn sm">Save changes</button></form></td>)}
          </tr>))}
        </tbody></table></div></section>
    </>
  );
}
