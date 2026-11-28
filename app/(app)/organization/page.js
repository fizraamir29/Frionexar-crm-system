import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';
import { BRAND } from '@/lib/brand';
export default async function Organization() {
  const sb = await supabaseServer();
  const [{ data: clients }, { data: projects }] = await Promise.all([sb.from('clients').select('*').order('kind', { ascending: false }).order('name'), sb.from('projects').select('client_id')]);
  const count = (id) => (projects || []).filter((p) => p.client_id === id).length;
  return (<>
    <header className="ph split"><div><h1>Organization</h1><p className="muted">Your agency, its internal brand, and every client with the services you deliver. It updates when you add or edit a client.</p></div><Link className="btn" href="/clients">Edit clients and services</Link></header>
    <section className="card"><div className="orgchart"><ul><li><div className="onode root"><strong>{BRAND.agency}</strong><span>Agency</span></div>
      {(clients || []).length > 0 && <ul>{(clients || []).map((c) => (<li key={c.id}><div className={`onode ${c.kind}`}><strong>{c.name}</strong><span>{c.kind === 'internal' ? 'Internal brand' : `Client · ${c.status}`} · {count(c.id)} project{count(c.id) === 1 ? '' : 's'}</span></div>
        {c.services.length > 0 && <ul>{c.services.map((s) => (<li key={s}><div className="onode svc">{s}</div></li>))}</ul>}</li>))}</ul>}</li></ul></div></section>
  </>);
}
