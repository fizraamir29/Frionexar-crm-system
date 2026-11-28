import Link from 'next/link';
import { getSession } from '@/lib/session';
import { supabaseServer } from '@/lib/supabase/server';
import { today, fmtDate, isStaff } from '@/lib/constants';
export default async function Dashboard() {
  const { profile } = await getSession(); const sb = await supabaseServer();
  const [{ data: projects }, { data: tasks }, { count: clients }] = await Promise.all([sb.from('projects').select('id,name,status,clients(name)').order('created_at', { ascending: false }), sb.from('tasks').select('id,title,status,due_date,project_id,projects(name)'), sb.from('clients').select('*', { count: 'exact', head: true })]);
  const t = tasks || [], open = t.filter((x) => x.status !== 'done'), late = open.filter((x) => x.due_date && x.due_date < today());
  const stats = [['Clients', clients || 0], ['Projects', (projects || []).length], ['Open tasks', open.length], ['Overdue', late.length, late.length > 0], ['Completed', t.length - open.length]];
  const pct = (id) => { const x = t.filter((y) => y.project_id === id); return x.length ? Math.round((x.filter((y) => y.status === 'done').length / x.length) * 100) : 0; };
  return (<>
    <header className="ph"><h1>Welcome, {profile.full_name || 'there'}</h1><p className="muted">Live totals across the projects you can access.</p></header>
    <div className="stats">{stats.map(([l, n, bad]) => (<section className="card stat" key={l}><p className="muted">{l}</p><div className={`big ${bad ? 'bad' : ''}`}>{n}</div></section>))}</div>
    <div className="grid two top">
      <section className="card"><h2>Needs attention</h2><p className="muted">Open tasks past their due date.</p>
        {late.length ? <ul className="rows">{late.slice(0, 8).map((x) => (<li key={x.id}><Link href={`/projects/${x.project_id}`}><strong>{x.title}</strong><span className="muted">{x.projects?.name}</span><span className="badge b-err">Overdue · {fmtDate(x.due_date)}</span></Link></li>))}</ul> : <p className="muted">Nothing is overdue.</p>}</section>
      <section className="card"><h2>Projects</h2><p className="muted">Progress of your most recent projects.</p>
        {(projects || []).length ? <ul className="rows">{(projects || []).slice(0, 6).map((p) => (<li key={p.id}><Link href={`/projects/${p.id}`}><strong>{p.name}</strong><span className="muted">{p.clients?.name}</span><span className="mini"><i style={{ width: `${pct(p.id)}%` }} /></span><span>{pct(p.id)}%</span></Link></li>))}</ul> : <p className="muted">{isStaff(profile) ? <>No projects yet. <Link className="link" href="/projects">Create the first one</Link>.</> : 'No projects have been assigned to you yet.'}</p>}</section>
    </div></>);
}
