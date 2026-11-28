'use client';
export default function Error({ reset }) {
  return (<div className="auth"><div className="card narrow"><h1>Something went wrong</h1><p className="muted">The page could not load. Try again, and contact a partner if it keeps happening.</p><button className="btn" onClick={reset}>Try again</button></div></div>);
}
