import { getSession } from '@/lib/session';
import { supabaseServer } from '@/lib/supabase/server';
import { addExpense, reviewExpense, updateExpense, deleteExpense } from '@/app/actions-fin';
import { money } from '@/lib/format';
import Modal from '@/components/Modal';

const errors = {
  invalid: 'Enter a description and an amount above zero.',
  upload: 'The proof file could not be uploaded. Use an image or PDF under 5 MB.',
  save: 'The entry could not be saved. Try again.',
};

const categories = ['Video editing', 'Graphic design', 'Web development', 'Social media', 'Meta ads', 'Google ads', 'SEO', 'Software', 'Hardware', 'Office', 'Transport', 'Freelancer', 'Other'];

export default async function Expenses({ searchParams }) {
  const { user, profile } = await getSession();
  const sb = await supabaseServer();
  const partner = profile.role === 'partner';
  const [{ data: rows }, { data: projects }, { data: people }] = await Promise.all([
    sb.from('expenses').select('*').order('spent_on', { ascending: false }).limit(100),
    sb.from('projects').select('id,name').order('name'),
    sb.from('profiles').select('id,full_name,email'),
  ]);

  const entries = rows || [];
  const urls = {};
  await Promise.all(entries.filter((e) => e.proof_path).map(async (e) => {
    const { data } = await sb.storage.from('proofs').createSignedUrl(e.proof_path, 300);
    if (data) urls[e.id] = data.signedUrl;
  }));

  const pname = (id) => (projects || []).find((p) => p.id === id)?.name || '—';
  const payer = (id) => {
    const person = (people || []).find((p) => p.id === id);
    return person ? { name: person.full_name || '—', email: person.email || '—' } : { name: '—', email: '—' };
  };
  const total = entries.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const approved = entries.filter((e) => e.status === 'approved').reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const pending = entries.filter((e) => e.status === 'pending').reduce((sum, e) => sum + Number(e.amount || 0), 0);

  return (<>
    <header className="ph split"><div><h1>Expenses</h1><p className="muted">Track agency spending, proofs, project costs and approval status.</p></div>
      <Modal label="+ Add expense" title="Add an expense" intro="Record a payment, assign it to a project, and attach proof if available.">
        <form action={addExpense} className="stack">
          <label className="field">Type<select name="kind"><option value="expense">Expense</option><option value="ad_spend">Ad spend</option></select></label>
          <label className="field">Description<input name="description" required placeholder="What was paid for?" /></label>
          <label className="field">Amount (PKR)<input name="amount" type="number" min="1" step="any" required /></label>
          <label className="field">Paid by<select name="paid_by" defaultValue={user.id} required>{(people || []).map((p) => <option key={p.id} value={p.id}>{p.full_name || p.email} — {p.email}</option>)}</select></label>
          <label className="field">Project<select name="project_id"><option value="">No project</option>{(projects || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="field">Category<select name="category" required><option value="">Select category</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
          <label className="field">Ad platform / vendor<input name="platform" placeholder="Meta, Google, person or vendor" /></label>
          <label className="field">Date<input name="spent_on" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
          <label className="field">Proof (image or PDF)<input name="proof" type="file" accept="image/*,application/pdf" /></label>
          <button className="btn">Submit entry</button>
        </form>
      </Modal>
    </header>
    {errors[searchParams?.error] && <p className="msg err" role="alert">{errors[searchParams.error]}</p>}

    <section className="stats expense-stats">
      <div className="card stat"><p className="muted">Total expenses</p><div className="big">{money(total)}</div></div>
      <div className="card stat"><p className="muted">Approved</p><div className="big">{money(approved)}</div></div>
      <div className="card stat"><p className="muted">Pending</p><div className="big">{money(pending)}</div></div>
      <div className="card stat"><p className="muted">Entries</p><div className="big">{entries.length}</div></div>
    </section>

    <section className="card top"><h2>{partner ? 'All entries' : 'Your entries'}</h2><div className="scroll mobile-table-wrap"><table className="table mobile-card-table expense-mobile-table"><thead><tr><th>Date</th><th>Paid by</th><th>Description / category</th><th>Project</th><th>Amount</th><th>Status</th><th>Proof</th><th>Actions</th></tr></thead>
      <tbody>{entries.map((e) => {
        const paid = payer(e.paid_by);
        const canManage = partner || e.paid_by === user.id;
        return (<tr key={e.id}>
          <td data-label="Date">{e.spent_on}</td>
          <td data-label="Paid by"><strong>{paid.name}</strong><div className="muted">{paid.email}</div></td>
          <td data-label="Description" data-mobile-wide><strong>{e.description}</strong>{e.category && <div className="muted">{e.category}</div>}{e.kind === 'ad_spend' && <span className="badge"> Ad spend{e.platform ? ` · ${e.platform}` : ''}</span>}</td>
          <td data-label="Project">{pname(e.project_id)}</td>
          <td data-label="Amount"><strong>{money(e.amount)}</strong></td>
          <td data-label="Status"><span className={`badge ${e.status === 'approved' ? 'ok' : e.status === 'rejected' ? 'b-err' : ''}`}>{e.status}</span></td>
          <td data-label="Proof">{urls[e.id] ? <a href={urls[e.id]} target="_blank" rel="noreferrer">View</a> : '—'}</td>
          <td data-label="Actions" data-mobile-wide><div className="expense-actions">
            {partner && e.status === 'pending' && <div className="row">{['approved', 'rejected'].map((status) => (<form action={reviewExpense} key={status}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value={status} /><button className="btn sm ghost">{status === 'approved' ? 'Approve' : 'Reject'}</button></form>))}</div>}
            {canManage && <Modal label="Edit" title="Edit expense" intro="Update the expense details and paid-by person." className="btn sm ghost">
              <form action={updateExpense} className="stack">
                <input type="hidden" name="id" value={e.id} />
                <div className="two-col"><label className="field">Type<select name="kind" defaultValue={e.kind}><option value="expense">Expense</option><option value="ad_spend">Ad spend</option></select></label>
                  <label className="field">Amount (PKR)<input name="amount" type="number" min="1" step="any" defaultValue={e.amount} required /></label></div>
                <label className="field">Description<input name="description" defaultValue={e.description} required /></label>
                <label className="field">Paid by<select name="paid_by" defaultValue={e.paid_by} required>{(people || []).map((person) => <option key={person.id} value={person.id}>{person.full_name || person.email} — {person.email}</option>)}</select></label>
                <div className="two-col"><label className="field">Category<select name="category" defaultValue={e.category || ''}>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
                  <label className="field">Ad platform / vendor<input name="platform" defaultValue={e.platform || ''} /></label></div>
                <label className="field">Project<select name="project_id" defaultValue={e.project_id || ''}><option value="">No project</option>{(projects || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
                <label className="field">Date<input name="spent_on" type="date" defaultValue={e.spent_on} required /></label>
                <button className="btn">Save changes</button>
              </form>
            </Modal>}
            {canManage && <form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><button className="btn sm ghost danger">Delete</button></form>}
          </div></td>
        </tr>);
      })}</tbody></table>
      {!entries.length && <p className="muted">No entries yet.</p>}</div></section>
  </>);
}
