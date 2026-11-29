'use client';
import { useEffect, useRef, useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { addTask } from '@/app/actions-crm';
import { STATUSES, PRIORITIES } from '@/lib/constants';

function SubmitButton() {
  const { pending } = useFormStatus();
  return <button className="btn" disabled={pending}>{pending ? 'Creating…' : 'Create task'}</button>;
}

export default function TaskForm({ projectId, projects = [], assignees, defaultAssignee }) {
  const formRef = useRef(null);
  const [state, action] = useActionState(addTask, null);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      formRef.current?.closest('dialog')?.close();
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="stack">
      {projectId
        ? <input type="hidden" name="project_id" value={projectId} />
        : <label className="field">Project<select name="project_id" required defaultValue=""><option value="" disabled>Select project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>}
      {state?.error && <p className="msg err" role="alert">{state.error}</p>}
      <label className="field">Task title<input name="title" required placeholder="What needs to be done?" /></label>
      <div className="two-col">
        <label className="field">Status<select name="status" defaultValue="todo">{STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="field">Priority<select name="priority" defaultValue="medium">{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
      </div>
      <label className="field">Assignee<select name="assignee" defaultValue={defaultAssignee}>{assignees.map((m) => <option key={m.id} value={m.id}>{m.full_name || m.email}</option>)}</select></label>
      <div className="two-col">
        <label className="field">Start date<input type="date" name="start_date" /></label>
        <label className="field">Due date<input type="date" name="due_date" /></label>
      </div>
      <label className="field">Estimated hours<input type="number" name="est_hours" min="0" step="0.5" /></label>
      <label className="field">Description<textarea name="description" rows="3" placeholder="Describe the task in detail" /></label>
      <SubmitButton />
    </form>
  );
}
