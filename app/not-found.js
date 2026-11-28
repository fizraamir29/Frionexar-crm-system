import Link from 'next/link';
export default function NotFound() {
  return (<div className="auth"><div className="card narrow"><h1>Page not found</h1><p className="muted">This page does not exist or was moved.</p><Link className="btn" href="/dashboard">Go to dashboard</Link></div></div>);
}
