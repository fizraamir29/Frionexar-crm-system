'use client';
import Link from 'next/link';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { BRAND } from '@/lib/brand';
// Grouped sidebar. Only pages that exist are listed, so no link can lead to a 404.
export default function Nav({ role, children }) {
  const path = usePathname(); const [open, setOpen] = useState(false);
  const staff = ['partner', 'admin'].includes(role), partner = role === 'partner';
  const groups = [
    ['Workspace', [['/dashboard', 'Dashboard'], ['/tasks', 'My tasks']]],
    ['Project management', [['/projects', 'Projects'], ['/clients', 'Clients'], ['/organization', 'Organization']]],
    ['Money', [['/expenses', 'Expenses'], ...(partner ? [['/finance', 'Finance']] : [])]],
    ['Insight and control', [['/performance', 'Performance'], ['/work-log', 'Work log'], ...(staff ? [['/activity', 'Activity']] : [])]],
    ['Admin', [...(partner ? [['/team', 'Team']] : []), ['/settings', 'Settings']]],
  ];
  return (<>
    <div className="side-top"><img className="logo" src="/logo.png" alt={BRAND.name} /><button type="button" className="burger btn ghost sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button></div>
    <div className={`navwrap ${open ? 'open' : ''}`}>
      <nav className="nav">{groups.map(([title, items]) => (<div key={title}><p className="grp-t">{title}</p>{items.map(([href, label]) => (<Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path === href || path.startsWith(href + '/') ? 'page' : undefined}>{label}</Link>))}</div>))}</nav>
      <div className="side-foot">{children}</div>
    </div>
  </>);
}
