import { getSession } from '@/lib/session';
import { supabaseServer } from '@/lib/supabase/server';
import { addClient, updateClient } from '@/app/actions-crm';
import { SERVICES, isStaff } from '@/lib/constants';
const Checks = ({ have = [] }) => (<div className="checks">{SERVICES.map((s) => (<label key={s}><input type="checkbox" name="services" value={s} defaultChecked={have.includes(s)} /> {s}</label>))}</div>);
export default async function Clients() {
  const { profile } = await getSession(); const staff = isStaff(profile);
  const sb = await supabaseServer();
  const { data: clients } = await sb.from('clients').select('*').order('kind', { ascending: false }).order('name');
  return (<>
    <header className="ph"><h1>Clients</h1><p className="muted">Add each client you onboard and tick the services you provide. The organization chart updates automatically.</p></header>
    {staff && <section className="card"><h2>Add a client</h2><form action={addClient}><label className="field">Client name<input name="name" required /></label><Checks /><button className="btn">Add client</button></form></section>}
    <div className="grid top">{(clients || []).map((c) => (<section className="card" key={c.id}><h2>{c.name}</h2><p className="muted">{c.kind === 'internal' ? 'Internal brand' : 'Client'}</p>
      {staff ? (<form action={updateClient}><input type="hidden" name="id" value={c.id} /><Checks have={c.services} />
        <div className="row"><select name="status" defaultValue={c.status} aria-label="Status"><option>active</option><option>paused</option><option>completed</option></select><button className="btn sm">Save changes</button></div></form>)
        : (<div className="chips">{c.services.map((s) => <span className="chip" key={s}>{s}</span>)}</div>)}</section>))}</div>
  </>);
}
