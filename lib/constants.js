export const SERVICES = ['Social Media Management','Meta Ads','Google Ads','Web Development','SEO','Graphic Design','Video Editing','AI Automation'];
export const STATUSES = [['todo','To do'],['in_progress','In progress'],['review','Review'],['blocked','Blocked'],['done','Completed']];
export const PROJECT_STATUSES = [['planning','Planning'],['active','Active'],['on_hold','On hold'],['completed','Completed']];
export const PRIORITIES = ['low','medium','high','urgent'];
export const isStaff = (p) => ['partner','admin'].includes(p?.role);
export const today = () => new Date().toISOString().slice(0, 10);
export const isOverdue = (due, status) => !!due && status !== 'done' && status !== 'completed' && due < today();
export const fmtDate = (d) => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : 'No date');
export const initials = (p) => (p?.full_name || p?.email || '?').split(/[\s@]+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('');
