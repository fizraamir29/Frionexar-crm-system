import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { supabaseServer } from '@/lib/supabase/server';
import { addIncome, updateIncome, deleteIncome } from '@/app/actions-fin';
import { money, nameOf } from '@/lib/format';
import Modal from '@/components/Modal';

// Partners only. Profit = income minus approved expenses and ad spend.
export default async function Finance({ searchParams }) {
  const { profile } = await getSession();
  if (!['partner', 'admin'].includes(profile.role)) redirect('/dashboard');

  const sb = await supabaseServer();
  const [{ data: ex }, { data: inc }, { data: projects }, { data: people }] = await Promise.all([
    sb.from('expenses').select('*').eq('status', 'approved'),
    sb.from('income').select('*').order('received_on', { ascending: false }),
    sb.from('projects').select('id,name,clients(name)').order('name'),
    sb.from('profiles').select('id,full_name,email,role,status'),
  ]);

  const sum = (a, f = () => true) => (a || []).filter(f).reduce((s, x) => s + Number(x.amount || 0), 0);
  const expenses = ex || [];
  const income = inc || [];
  const spent = sum(expenses);
  const ads = sum(expenses, (e) => e.kind === 'ad_spend');
  const earned = sum(income);
  const partners = (people || []).filter((p) => p.role === 'partner' && p.status === 'active');
  const share = partners.length ? spent / partners.length : 0;
  const payers = (people || []).filter((p) => sum(expenses, (e) => e.paid_by === p.id) > 0 || p.role === 'partner');
  const rows = (projects || []).map((p) => {
    const i = sum(income, (x) => x.project_id === p.id);
    const e = sum(expenses, (x) => x.project_id === p.id);
    return { p, i, e, a: sum(expenses, (x) => x.project_id === p.id && x.kind === 'ad_spend') };
  });
  const stats = [['Income received', earned], ['Approved spending', spent], ['Ad spend', ads], ['Net profit', earned - spent]];

  return (<>
    <header className="ph"><h1>Finance</h1><p className="muted">Income, approved spending, project profit and partner settlement.</p></header>
    {searchParams?.error === 'invalid-income' && <p className="msg err">Enter a project and amount above zero.</p>}
    {searchParams?.error === 'save-income' && <p className="msg err">Income could not be saved. Try again.</p>}

    <div className="stats">{stats.map(([label, amount]) => (<section className="card stat" key={label}><p className="muted">{label}</p><div className="big">{money(amount)}</div></section>))}</div>

    <section className="card top"><h2>Record income</h2><p className="muted">Add a payment received from a client for a project.</p>
      <form action={addIncome} className="form-grid">
        <label className="field">Project<select name="project_id" required><option value="">Select project</option>{(projects || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field">Amount (PKR)<input name="amount" type="number" min="1" step="any" required /></label>
        <label className="field">Date received<input name="received_on" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
        <label className="field">Note<input name="note" placeholder="Invoice, bank or client reference" /></label>
        <button className="btn">Save income</button>
      </form>
    </section>

    <section className="card top"><h2>Income history</h2><div className="scroll mobile-table-wrap"><table className="table mobile-card-table"><thead><tr><th>Date</th><th>Project</th><th>Amount</th><th>Note</th><th>Actions</th></tr></thead>
      <tbody>{income.map((item) => {
        const project = (projects || []).find((p) => p.id === item.project_id);
        return <tr key={item.id}><td data-label="Date">{item.received_on}</td><td data-label="Project">{project?.name || '—'}</td><td data-label="Amount"><strong>{money(item.amount)}</strong></td><td data-label="Note" data-mobile-wide>{item.note || '—'}</td><td data-label="Actions" data-mobile-wide><div className="row">
          <Modal label="Edit" title="Edit income" intro="Update the received payment." className="btn sm ghost">
            <form action={updateIncome} className="stack"><input type="hidden" name="id" value={item.id} />
              <label className="field">Project<select name="project_id" defaultValue={item.project_id} required>{(projects || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
              <label className="field">Amount (PKR)<input name="amount" type="number" min="1" step="any" defaultValue={item.amount} required /></label>
              <label className="field">Date received<input name="received_on" type="date" defaultValue={item.received_on} required /></label>
              <label className="field">Note<input name="note" defaultValue={item.note || ''} /></label>
              <button className="btn">Save changes</button>
            </form>
          </Modal>
          <form action={deleteIncome}><input type="hidden" name="id" value={item.id} /><button className="btn sm ghost danger">Delete</button></form>
        </div></td></tr>;
      })}</tbody></table>{!income.length && <p className="muted">No income recorded yet.</p>}</div></section>

    <section className="card top"><h2>Project profit</h2><div className="scroll mobile-table-wrap"><table className="table mobile-card-table"><thead><tr><th>Project</th><th>Client</th><th>Income</th><th>Ad spend</th><th>Spending</th><th>Profit</th></tr></thead>
      <tbody>{rows.map(({ p, i, e, a }) => (<tr key={p.id}><td data-label="Project" data-mobile-wide>{p.name}</td><td data-label="Client">{p.clients?.name || '—'}</td><td data-label="Income">{money(i)}</td><td data-label="Ad spend">{money(a)}</td><td data-label="Spending">{money(e)}</td><td data-label="Profit"><strong>{money(i - e)}</strong></td></tr>))}</tbody></table></div></section>

    <section className="card top"><h2>Settlement</h2><p className="muted">Approved spending is split equally between active partners.</p>
      <div className="scroll mobile-table-wrap"><table className="table mobile-card-table"><thead><tr><th>Person</th><th>Paid</th><th>Fair share</th><th>Balance</th></tr></thead>
        <tbody>{payers.map((p) => { const paid = sum(expenses, (e) => e.paid_by === p.id); const fair = p.role === 'partner' && p.status === 'active' ? share : 0; return (<tr key={p.id}><td data-label="Person">{nameOf(people, p.id)}</td><td data-label="Paid">{money(paid)}</td><td data-label="Fair share">{money(fair)}</td><td data-label="Balance"><strong>{money(paid - fair)}</strong></td></tr>); })}</tbody></table></div></section>
  </>);
}
