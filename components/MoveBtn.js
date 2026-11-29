'use client';
import { moveTask } from '@/app/actions-crm';
import { useTransition, useState } from 'react';
export default function MoveBtn({ t, to, label }) {
  const [pending, startTransition] = useTransition();
  const [pressed, setPressed] = useState(false);
  function submit(formData) {
    setPressed(true);
    startTransition(() => moveTask(formData));
  }
  return (<form action={submit}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="project_id" value={t.project_id} /><input type="hidden" name="status" value={to} /><button className="btn ghost sm" disabled={pending || pressed}>{pending || pressed ? 'Moving…' : label}</button></form>);
}
