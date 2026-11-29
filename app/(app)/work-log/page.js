import { getSession } from '@/lib/session';
import { supabaseServer } from '@/lib/supabase/server';
import { checkIn, checkOut } from '@/app/actions-fin';
import { nameOf } from '@/lib/format';
// Remote-work tracking: people check in and out and write a short summary of what they did.
export default async function WorkLog() {
  const { user } = await getSession(); const sb = await supabaseServer();
  const [{ data: rows }, { data: people }] = await Promise.all([sb.from('checkins').select('*').order('start_at', { ascending: false }).limit(40), sb.from('profiles').select('id,full_name,email')]);
  const open = (rows || []).find((r) => r.user_id === user.id && !r.end_at);
  const hrs = (r) => (r.end_at ? ((new Date(r.end_at) - new Date(r.start_at)) / 36e5).toFixed(1) + ' h' : 'In progress');
  return (<>
    <header className="ph"><h1>Work log</h1><p className="muted">Check in when you start and check out with a short summary of what you did. Partners see everyone's sessions.</p></header>
    <section className="card">{open ? (<form action={checkOut}><input type="hidden" name="id" value={open.id} /><label className="field">What did you work on?<input name="summary" required /></label><button className="btn">Check out</button></form>)
      : (<form action={checkIn}><p className="muted">You are not checked in.</p><button className="btn">Check in</button></form>)}</section>
    <section className="card top"><div className="scroll mobile-table-wrap"><table className="table mobile-card-table"><thead><tr><th>Date</th><th>Person</th><th>Time</th><th>Summary</th></tr></thead>
      <tbody>{(rows || []).map((r) => (<tr key={r.id}><td data-label="Date">{r.work_date}</td><td data-label="Person">{nameOf(people, r.user_id)}</td><td data-label="Time">{hrs(r)}</td><td data-label="Summary" data-mobile-wide>{r.summary || '—'}</td></tr>))}</tbody></table></div></section>
  </>);
}
