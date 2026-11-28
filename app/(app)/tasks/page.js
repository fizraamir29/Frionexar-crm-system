import { getSession } from '@/lib/session';
import { supabaseServer } from '@/lib/supabase/server';
import MoveBtn from '@/components/MoveBtn';
import Link from 'next/link';
import { STATUSES, today, fmtDate } from '@/lib/constants';

export default async function MyTasks({ searchParams }) {
  const { user } = await getSession();
  const sb = await supabaseServer();
  const { data: tasks } = await sb
    .from('tasks')
    .select('*, projects(name)')
    .eq('assignee', user.id)
    .order('due_date', { ascending: true, nullsFirst: false });

  const rows = tasks || [];
  const open = rows.filter((t) => t.status !== 'done');
  const done = rows.filter((t) => t.status === 'done');
  const overdue = open.filter((t) => t.due_date && t.due_date < today());
  const onTime = done.filter((t) => t.due_date && t.completed_at && t.completed_at.slice(0, 10) <= t.due_date).length;
  const late = done.filter((t) => t.due_date && t.completed_at && t.completed_at.slice(0, 10) > t.due_date).length;

  const filter = ['all', 'open', 'done', 'overdue'].includes(searchParams?.filter) ? searchParams.filter : 'all';
  const shown = rows.filter((t) => {
    if (filter === 'open') return t.status !== 'done';
    if (filter === 'done') return t.status === 'done';
    if (filter === 'overdue') return t.status !== 'done' && t.due_date && t.due_date < today();
    return true;
  });

  const completion = (t) => {
    if (t.status !== 'done') return null;
    if (!t.due_date || !t.completed_at) return <span className="badge ok">Completed</span>;
    return t.completed_at.slice(0, 10) <= t.due_date
      ? <span className="badge ok">On time</span>
      : <span className="badge b-err">Completed late</span>;
  };

  const filters = [
    ['all', 'All tasks', rows.length],
    ['open', 'Open', open.length],
    ['done', 'Completed', done.length],
    ['overdue', 'Overdue', overdue.length],
  ];

  return (<>
    <header className="ph"><h1>My tasks</h1><p className="muted">Track every assigned task, progress, deadline and completion result.</p></header>

    <section className="stats task-stats">
      <div className="card stat"><p className="muted">Total assigned</p><div className="big">{rows.length}</div></div>
      <div className="card stat"><p className="muted">Open tasks</p><div className="big">{open.length}</div></div>
      <div className="card stat"><p className="muted">Overdue</p><div className={`big ${overdue.length ? 'bad' : ''}`}>{overdue.length}</div></div>
      <div className="card stat"><p className="muted">Completed</p><div className="big">{done.length}</div></div>
    </section>

    <div className="toolbar task-toolbar">
      <div className="fchips">{filters.map(([key, label, count]) => (
        <Link key={key} href={`/tasks?filter=${key}`} className={`fchip ${filter === key ? 'on' : ''}`}>{label}<span>{count}</span></Link>
      ))}</div>
      <div className="completion-summary"><span className="badge ok">On time {onTime}</span><span className="badge b-err">Late {late}</span></div>
    </div>

    <section className="card"><div className="scroll"><table className="table"><thead><tr><th>Task</th><th>Project</th><th>Priority</th><th>Due</th><th>Status</th><th>Progress / result</th><th></th></tr></thead>
      <tbody>{shown.map((t) => {
        const i = STATUSES.findIndex(([k]) => k === t.status);
        const statusLabel = STATUSES[i]?.[1] || t.status;
        const overdueTask = t.status !== 'done' && t.due_date && t.due_date < today();
        return (<tr key={t.id}>
          <td><strong>{t.title}</strong>{t.description && <div className="muted clamp">{t.description}</div>}</td>
          <td><Link className="link" href={`/projects/${t.project_id}`}>{t.projects?.name || 'Project'}</Link></td>
          <td><span className={`pri ${t.priority}`}>{t.priority}</span></td>
          <td>{t.due_date ? <span className={`badge ${overdueTask ? 'b-err' : ''}`}>{overdueTask ? 'Overdue · ' : ''}{fmtDate(t.due_date)}</span> : '—'}</td>
          <td><span className={`badge ${t.status === 'done' ? 'ok' : ''}`}>{statusLabel}</span></td>
          <td>{completion(t) || <div className="task-progress"><i style={{ width: `${Math.max(12, (i + 1) * 20)}%` }} /></div>}</td>
          <td><div className="row">{i > 0 && <MoveBtn t={t} to={STATUSES[i - 1][0]} label="Back" />}{i < STATUSES.length - 1 && <MoveBtn t={t} to={STATUSES[i + 1][0]} label={STATUSES[i + 1][0] === 'done' ? 'Complete' : 'Next'} />}</div></td>
        </tr>);
      })}</tbody></table>
      {!shown.length && <p className="muted empty">No tasks match this filter.</p>}</div></section>
  </>);
}
