import { supabaseServer } from '@/lib/supabase/server';
import { nameOf } from '@/lib/format';

export default async function Performance() {
  const sb = await supabaseServer();
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: tasks }, { data: people }] = await Promise.all([
    sb.from('tasks').select('assignee,status,due_date,completed_at'),
    sb.from('profiles').select('id,full_name,email,status').eq('status', 'active'),
  ]);

  const rows = (people || []).map((p) => {
    const assigned = (tasks || []).filter((x) => x.assignee === p.id);
    const done = assigned.filter((x) => x.status === 'done');
    const dated = done.filter((x) => x.due_date && x.completed_at);
    const onTime = dated.filter((x) => x.completed_at.slice(0, 10) <= x.due_date).length;
    const completedLate = dated.length - onTime;
    const overdue = assigned.filter((x) => x.status !== 'done' && x.due_date && x.due_date < today).length;
    return { p, assigned: assigned.length, done: done.length, open: assigned.length - done.length, overdue, onTime, completedLate, rate: dated.length ? Math.round((onTime / dated.length) * 100) + '%' : '—' };
  });

  const totals = rows.reduce((sum, r) => ({ assigned: sum.assigned + r.assigned, done: sum.done + r.done, open: sum.open + r.open, overdue: sum.overdue + r.overdue }), { assigned: 0, done: 0, open: 0, overdue: 0 });

  return (<>
    <header className="ph"><h1>Performance</h1><p className="muted">Track assignments, completion speed, open work and deadline performance.</p></header>
    <section className="stats task-stats">
      <div className="card stat"><p className="muted">Assigned</p><div className="big">{totals.assigned}</div></div>
      <div className="card stat"><p className="muted">Completed</p><div className="big">{totals.done}</div></div>
      <div className="card stat"><p className="muted">Open</p><div className="big">{totals.open}</div></div>
      <div className="card stat"><p className="muted">Overdue</p><div className={`big ${totals.overdue ? 'bad' : ''}`}>{totals.overdue}</div></div>
    </section>
    <section className="card"><div className="scroll mobile-table-wrap"><table className="table mobile-card-table"><thead><tr><th>Person</th><th>Assigned</th><th>Done</th><th>Open</th><th>Overdue</th><th>On time</th><th>Completed late</th><th>On-time rate</th></tr></thead>
      <tbody>{rows.map((r) => (<tr key={r.p.id}><td data-label="Person" data-mobile-wide>{nameOf(people, r.p.id)}</td><td data-label="Assigned">{r.assigned}</td><td data-label="Done"><span className="badge ok">{r.done}</span></td><td data-label="Open">{r.open}</td><td data-label="Overdue">{r.overdue ? <span className="badge b-err">{r.overdue}</span> : '0'}</td><td data-label="On time">{r.onTime}</td><td data-label="Completed late">{r.completedLate}</td><td data-label="On-time rate"><strong>{r.rate}</strong></td></tr>))}</tbody></table></div></section>
  </>);
}
