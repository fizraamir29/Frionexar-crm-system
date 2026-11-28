import { getSession } from '@/lib/session';
export default async function Settings() {
  const { profile } = await getSession();
  return (<>
    <header className="ph"><h1>Settings</h1><p className="muted">Your profile and account security.</p></header>
    <div className="grid">
      <section className="card"><h2>Profile</h2><p className="muted">Shown to your team.</p>
        <dl className="kv"><dt>Name</dt><dd>{profile.full_name || 'Not set'}</dd><dt>Email</dt><dd>{profile.email}</dd><dt>Role</dt><dd>{profile.role}</dd></dl></section>
      <section className="card"><h2>Security</h2><p className="muted">Protections active on your account.</p>
        <ul className="list"><li>Sign in with your Gmail address and password</li><li>Your session remains active until you sign out or an administrator suspends access</li><li>Access is limited by your role</li><li>Receipts and proofs are stored privately</li></ul></section>
    </div></>);
}
