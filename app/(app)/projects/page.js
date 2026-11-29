import Link from 'next/link';
import { getSession } from '@/lib/session';
import { supabaseServer } from '@/lib/supabase/server';
import { addProject } from '@/app/actions-crm';
import Modal from '@/components/Modal';
import { PRIORITIES, PROJECT_STATUSES, isStaff, isOverdue, fmtDate, initials } from '@/lib/constants';
export default async function Projects({ searchParams }) {
  const resolvedSearchParams = await searchParams;
  const { profile } = await getSession(); const sb = await supabaseServer(); const staff = isStaff(profile);
  const requestedFilter = resolvedSearchParams?.f || 'all', q = (resolvedSearchParams?.q || '').toLowerCase();
  const [{ data: projects }, { data: clients }, { data: tasks }, { data: links }, { data: people }] = await Promise.all([
    sb.from('projects').select('*, clients(name,kind)').order('created_at', { ascending: false }), sb.from('clients').select('id,name').order('name'),
    sb.from('tasks').select('project_id,status,due_date'), sb.from('project_members').select('project_id,user_id'), sb.from('profiles').select('id,full_name,email').eq('status', 'active')]);
  const rows = (projects || []).map((p) => { const t = (tasks || []).filter((x) => x.project_id === p.id); const done = t.filter((x) => x.status === 'done').length; const late = t.filter((x) => isOverdue(x.due_date, x.status)).length;
    const mem = (links || []).filter((l) => l.project_id === p.id).map((l) => (people || []).find((u) => u.id === l.user_id)).filter(Boolean);
    return { p, n: t.length, done, late, mem, pct: t.length ? Math.round((done / t.length) * 100) : 0, over: isOverdue(p.due_date, p.status) || late > 0 }; });
  const filters = ['all', 'overdue', ...PROJECT_STATUSES.map(([key]) => key)];
  const f = filters.includes(requestedFilter) ? requestedFilter : 'all';
  const shown = rows.filter((r) => (f === 'overdue' ? r.over : f === 'all' || r.p.status === f) && (!q || `${r.p.name} ${r.p.clients?.name || ''}`.toLowerCase().includes(q)));
  const chips = [['all', 'All', rows.length], ...PROJECT_STATUSES.map(([key, label]) => [key, label, rows.filter((r) => r.p.status === key).length]), ['overdue', 'Overdue', rows.filter((r) => r.over).length]];
  return (<>
    <header className="ph split"><div><h1>Projects</h1><p className="muted">{rows.length} project{rows.length === 1 ? '' : 's'}. Open a project to see its Kanban board and add tasks.</p></div>
      {staff && (clients || []).length > 0 && <Modal label="+ New project" title="Create new project" intro="Set up a project workspace for your team and client.">
        <form action={addProject} className="stack">
          <label className="field">Project name<input name="name" required placeholder="e.g. Website redesign" /></label>
          <div className="two-col"><label className="field">Priority<select name="priority" defaultValue="medium">{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
            <label className="field">Status<select name="status" defaultValue="active">{PROJECT_STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label></div>
          <label className="field">Client or internal brand<select name="client_id" required>{(clients || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <fieldset className="field"><legend>Team members</legend><div className="checks">{(people || []).map((u) => (<label key={u.id}><input type="checkbox" name="members" value={u.id} /> {u.full_name || u.email}</label>))}</div></fieldset>
          <div className="two-col"><label className="field">Start date<input type="date" name="start_date" /></label><label className="field">End date<input type="date" name="due_date" /></label></div>
          <label className="field">Description<textarea name="description" rows="3" placeholder="Goals and scope" /></label>
          <button className="btn">Create project</button></form></Modal>}
    </header>
    {staff && !(clients || []).length && <p className="msg">Add a client first, then you can create projects. <Link className="link" href="/clients">Go to clients</Link></p>}
    <div className="toolbar"><div className="fchips">{chips.map(([k, l, n]) => (<Link key={k} href={`/projects?f=${k}`} className={`fchip ${f === k ? 'on' : ''}`}>{l} <span>{n}</span></Link>))}</div>
      <form action="/projects" className="search"><input type="hidden" name="f" value={f} /><input name="q" defaultValue={resolvedSearchParams?.q || ''} placeholder="Search projects or clients" aria-label="Search" /></form></div>
    <div className="grid pgrid">{shown.map(({ p, n, done, late, mem, pct, over }) => (
      <Link key={p.id} href={`/projects/${p.id}`} className={`card pcard ${pct === 100 && n ? 'done' : ''}`}>
        <div className="row between"><h2>{p.name}</h2><span className="pct">{pct}%</span></div>
        <p className="muted">{p.clients?.name} · {p.clients?.kind === 'internal' ? 'Internal' : 'Client'}</p>
        <span className={`badge project-status ${p.status === 'active' ? 'ok' : ''}`}>{PROJECT_STATUSES.find(([key]) => key === p.status)?.[1] || p.status}</span>
        <div className="bar"><i style={{ width: `${pct}%` }} /></div>
        <p className="muted">{done} of {n} tasks{late ? <span className="badge b-err">{late} overdue</span> : null}</p>
        <div className="row between foot"><div className="avatars">{mem.slice(0, 4).map((u) => <span className="avatar" key={u.id} title={u.full_name || u.email}>{initials(u)}</span>)}{mem.length > 4 && <span className="avatar">+{mem.length - 4}</span>}{!mem.length && <span className="muted">No members</span>}</div>
          <div className="row"><span className={`pri ${p.priority}`}>{p.priority}</span>{p.due_date && <span className={`badge ${over ? 'b-err' : ''}`}>{over ? 'Overdue ' : 'Due '}{fmtDate(p.due_date)}</span>}</div></div>
        <span className="open">Open board</span></Link>))}
      {!shown.length && <p className="muted">{rows.length ? 'No projects match this filter.' : staff ? 'No projects yet. Create one to start tracking work.' : 'No projects are assigned to you yet. Ask a partner or administrator to add you to a project.'}</p>}</div>
  </>);
}
