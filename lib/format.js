export const money = (n) => 'PKR ' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
export const nameOf = (people, id) => { const p = (people || []).find((x) => x.id === id); return p ? p.full_name || p.email : '—'; };
