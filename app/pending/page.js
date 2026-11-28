import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { signOut } from '@/app/actions';
import { BRAND } from '@/lib/brand';
export default async function Pending() {
  const { user, profile } = await getSession();
  if (!user) redirect('/login');
  if (profile?.status === 'active') redirect('/dashboard');
  const suspended = profile?.status === 'suspended';
  return (
    <div className="auth"><div className="card narrow">
      <img className="logo" src="/logo.png" alt={BRAND.name} />
      <h1>{suspended ? 'Account suspended' : 'Waiting for approval'}</h1>
      <p className="muted">{suspended ? 'Your access was turned off. Contact a partner for help.' : 'A partner needs to approve your account before you can enter the workspace. Check back soon.'}</p>
      <form action={signOut}><button className="btn ghost block">Sign out</button></form>
    </div></div>
  );
}
