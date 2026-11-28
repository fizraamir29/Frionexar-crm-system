import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { signOut } from '@/app/actions';
import Nav from '@/components/Nav';

// Every page inside this group requires a signed-in, approved user.
export default async function AppLayout({ children }) {
  const { user, profile } = await getSession();
  if (!user) redirect('/login');
  if (!profile || profile.status !== 'active') redirect('/pending');
  return (
    <div className="shell">
      <aside className="side">
        <Nav role={profile.role}>
          <div className="who"><strong>{profile.full_name || profile.email}</strong><span className="muted">{profile.role}</span></div>
          <form action={signOut}><button className="btn ghost sm">Sign out</button></form>
        </Nav>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
