import { moveTask } from '@/app/actions-crm';
export default function MoveBtn({ t, to, label }) {
  return (<form action={moveTask}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="project_id" value={t.project_id} /><input type="hidden" name="status" value={to} /><button className="btn ghost sm">{label}</button></form>);
}
