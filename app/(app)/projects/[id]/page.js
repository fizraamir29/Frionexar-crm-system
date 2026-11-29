import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getSession } from '@/lib/session';
import { supabaseServer } from '@/lib/supabase/server';
import { addMember, removeMember, updateProjectStatus } from '@/app/actions-crm';
import Modal from '@/components/Modal';
import MoveBtn from '@/components/MoveBtn';
import TaskForm from '@/components/TaskForm';
import { STATUSES, PROJECT_STATUSES, isStaff, isOverdue, fmtDate, initials } from '@/lib/constants';
export default async function ProjectPage({ params, searchParams }) {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const { user, profile } = await getSession(); const sb = await supabaseServer(); const staff = isStaff(profile);
  const view = resolvedSearchParams?.view === 'table' ? 'table' : 'board';
  const { data: project } = await sb.from('projects').select('*, clients(name,kind)').eq('id', resolvedParams.id).maybeSingle();
  if (!project) notFound();
  const [{ data: tasks }, { data: links }, { data: people }] = await Promise.all([sb.from('tasks').select('*').eq('project_id', project.id), sb.from('project_members').select('user_id').eq('project_id', project.id), sb.from('profiles').select('id,full_name,email').eq('status', 'active')]);
  const members = (links || []).map((l) => (people || []).find((p) => p.id === l.user_id)).filter(Boolean);
  const others = (people || []).filter((p) => !members.some((m) => m.id === p.id));
  const assignees = members.length ? members : (people || []);
  const defaultAssignee = assignees.some((p) => p.id === user?.id) ? user.id : (assignees[0]?.id || '');
  const list = [...(tasks || [])].sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
  const who = (id) => (people || []).find((p) => p.id === id);
  const late = isOverdue(project.due_date, project.status);
  const Moves = ({ t }) => { const i = STATUSES.findIndex(([k]) => k === t.status); return (<div className="row">{i > 0 && <MoveBtn t={t} to={STATUSES[i - 1][0]} label="Back" />}{i < STATUSES.length - 1 && <MoveBtn t={t} to={STATUSES[i + 1][0]} label="Next" />}</div>); };
  const Due = ({ t }) => (t.due_date ? <span className={`badge ${isOverdue(t.due_date, t.status) ? 'b-err' : ''}`}>{isOverdue(t.due_date, t.status) ? 'Overdue ' : ''}{fmtDate(t.due_date)}</span> : <span className="muted">No date</span>);
  return (<>
    <header className="ph split"><div><Link className="muted" href="/projects">← Back to projects</Link>
      <h1>{project.name} <span className="badge b-brand">{PROJECT_STATUSES.find(([k]) => k === project.status)?.[1]}</span></h1>
      <p className="muted">{project.clients?.name} · {members.length} team member{members.length === 1 ? '' : 's'} · <span className={late ? 'bad' : ''}>{project.due_date ? `${late ? 'Overdue, was due' : 'Due'} ${fmtDate(project.due_date)}` : 'No end date'}</span> · {list.length} task{list.length === 1 ? '' : 's'}</p>
      {project.description && <p>{project.description}</p>}</div>
      <Modal label="+ New task" title="Create new task" intro="Add an item to this project's workflow.">
        <TaskForm projectId={project.id} assignees={assignees} defaultAssignee={defaultAssignee} />
      </Modal>
    </header>
    <section className="card team"><div className="row between wrap"><div className="row wrap"><strong>Team</strong>
      {members.map((m) => (<span className="chipx" key={m.id}><span className="avatar">{initials(m)}</span>{m.full_name || m.email}{staff && <form action={removeMember}><input type="hidden" name="project_id" value={project.id} /><input type="hidden" name="user_id" value={m.id} /><button aria-label="Remove member" className="x sm">×</button></form>}</span>))}
      {!members.length && <span className="muted">No members yet</span>}</div>
      {staff && <div className="row wrap">
        <form action={addMember} className="row"><input type="hidden" name="project_id" value={project.id} /><select name="user_id" aria-label="Add member" required><option value="">Add member…</option>{others.map((p) => <option key={p.id} value={p.id}>{p.full_name || p.email}</option>)}</select><button className="btn ghost sm">Add</button></form>
        <form action={updateProjectStatus} className="row"><input type="hidden" name="id" value={project.id} /><select name="status" defaultValue={project.status} aria-label="Project status">{PROJECT_STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><button className="btn ghost sm">Set status</button></form></div>}</div></section>
    <div className="tabs"><Link href={`/projects/${project.id}`} className={view === 'board' ? 'on' : ''}>Board</Link><Link href={`/projects/${project.id}?view=table`} className={view === 'table' ? 'on' : ''}>Table</Link></div>
    {view === 'board' ? (<div className="board">{STATUSES.map(([key, label]) => { const col = list.filter((t) => t.status === key); return (
      <section className={`col s-${key}`} key={key}><h2><i className="dot" />{label}<span className="badge">{col.length}</span></h2>
        {col.map((t) => (<article className="task" key={t.id}><span className={`pri ${t.priority}`}>{t.priority}</span><strong>{t.title}</strong>{t.description && <p className="muted clamp">{t.description}</p>}
          <div className="row between"><Due t={t} />{who(t.assignee) ? <span className="avatar" title={who(t.assignee).full_name || who(t.assignee).email}>{initials(who(t.assignee))}</span> : <span className="muted">Unassigned</span>}</div><Moves t={t} /></article>))}
        {!col.length && <p className="muted empty">No tasks</p>}</section>); })}</div>
    ) : (<section className="card"><div className="scroll mobile-table-wrap"><table className="table mobile-card-table"><thead><tr><th>Task</th><th>Status</th><th>Priority</th><th>Assignee</th><th>Due</th><th>Est. hours</th><th>Actions</th></tr></thead>
      <tbody>{list.map((t) => (<tr key={t.id}><td data-label="Task" data-mobile-wide><strong>{t.title}</strong>{t.description && <div className="muted">{t.description}</div>}</td><td data-label="Status">{STATUSES.find(([k]) => k === t.status)?.[1]}</td><td data-label="Priority"><span className={`pri ${t.priority}`}>{t.priority}</span></td><td data-label="Assignee">{who(t.assignee) ? who(t.assignee).full_name || who(t.assignee).email : '—'}</td><td data-label="Due"><Due t={t} /></td><td data-label="Est. hours">{t.est_hours ?? '—'}</td><td data-label="Update task" data-mobile-wide><Moves t={t} /></td></tr>))}</tbody></table>
      {!list.length && <p className="muted">No tasks yet. Use New task to add the first one.</p>}</div></section>)}
  </>);
}
