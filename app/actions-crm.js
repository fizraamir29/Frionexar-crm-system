'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { supabaseServer, supabaseAdmin } from '@/lib/supabase/server';
import { SERVICES, STATUSES, PRIORITIES, PROJECT_STATUSES } from '@/lib/constants';
const str = (fd, k) => String(fd.get(k) || '').trim();
const pri = (v) => (PRIORITIES.includes(v) ? v : 'medium');
// All writes run as the signed-in user, so database rules decide who is allowed.
export async function addClient(fd) {
  const name = str(fd, 'name'); if (!name) return;
  const sb = await supabaseServer();
  await sb.from('clients').insert({ name, services: fd.getAll('services').filter((s) => SERVICES.includes(s)) });
  revalidatePath('/clients'); revalidatePath('/organization');
}
export async function updateClient(fd) {
  const status = str(fd, 'status');
  if (!['active', 'paused', 'completed'].includes(status)) return;
  const sb = await supabaseServer();
  await sb.from('clients').update({ status, services: fd.getAll('services').filter((s) => SERVICES.includes(s)) }).eq('id', str(fd, 'id'));
  revalidatePath('/clients'); revalidatePath('/organization');
}
export async function addProject(fd) {
  const name = str(fd, 'name'); if (!name || !str(fd, 'client_id')) return;
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;
  const status = PROJECT_STATUSES.some(([k]) => k === str(fd, 'status')) ? str(fd, 'status') : 'active';
  const { data } = await sb.from('projects').insert({ client_id: str(fd, 'client_id'), name, priority: pri(str(fd, 'priority')), status, start_date: str(fd, 'start_date') || null, due_date: str(fd, 'due_date') || null, description: str(fd, 'description') || null }).select('id').single();
  if (!data) return;
  const ids = [...new Set([user.id, ...fd.getAll('members').map(String)])].filter(Boolean);
  if (ids.length) await sb.from('project_members').insert(ids.map((user_id) => ({ project_id: data.id, user_id })));
  revalidatePath('/projects'); redirect(`/projects/${data.id}`);
}
export async function updateProjectStatus(fd) {
  const status = str(fd, 'status'); if (!PROJECT_STATUSES.some(([k]) => k === status)) return;
  const sb = await supabaseServer();
  await sb.from('projects').update({ status }).eq('id', str(fd, 'id'));
  revalidatePath(`/projects/${str(fd, 'id')}`); revalidatePath('/projects');
}
export async function addMember(fd) {
  if (!str(fd, 'user_id')) return;
  const sb = await supabaseServer();
  await sb.from('project_members').insert({ project_id: str(fd, 'project_id'), user_id: str(fd, 'user_id') });
  revalidatePath(`/projects/${str(fd, 'project_id')}`);
}
export async function removeMember(fd) {
  const sb = await supabaseServer();
  await sb.from('project_members').delete().eq('project_id', str(fd, 'project_id')).eq('user_id', str(fd, 'user_id'));
  revalidatePath(`/projects/${str(fd, 'project_id')}`);
}
export async function addTask(_previousState, fd) {
  const title = str(fd, 'title');
  const projectId = str(fd, 'project_id');
  if (!title) return { ok: false, error: 'Task title is required.' };
  if (!projectId) return { ok: false, error: 'Project is missing.' };

  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };

  const status = STATUSES.some(([k]) => k === str(fd, 'status')) ? str(fd, 'status') : 'todo';
  const priority = pri(str(fd, 'priority'));
  const hrs = Number(str(fd, 'est_hours'));
  const assignee = str(fd, 'assignee') || user.id;

  const admin = supabaseAdmin();
  if (admin) {
    await admin.from('project_members').upsert([
      { project_id: projectId, user_id: user.id },
      ...(assignee !== user.id ? [{ project_id: projectId, user_id: assignee }] : []),
    ], { onConflict: 'project_id,user_id', ignoreDuplicates: true });

    const inserted = await admin.from('tasks').insert({
      project_id: projectId,
      title,
      description: str(fd, 'description') || null,
      status,
      priority,
      assignee,
      due_date: str(fd, 'due_date') || null,
      created_by: user.id,
      completed_at: status === 'done' ? new Date().toISOString() : null,
    }).select('id').single();

    const taskId = inserted.data?.id;
    if (inserted.error || !taskId) {
      return { ok: false, error: inserted.error?.message || 'Task could not be created.' };
    }

    await admin.from('tasks').update({
      start_date: str(fd, 'start_date') || null,
      est_hours: hrs > 0 ? hrs : null,
    }).eq('id', taskId);

    revalidatePath(`/projects/${projectId}`);
    revalidatePath('/tasks');
    revalidatePath('/dashboard');
    revalidatePath('/projects');
    return { ok: true, taskId };
  }

  // Prefer the atomic database function, but keep a direct fallback for existing databases.
  const rpc = await sb.rpc('create_task_atomic', {
    p_project_id: projectId,
    p_title: title,
    p_description: str(fd, 'description') || null,
    p_status: status,
    p_priority: priority,
    p_assignee: assignee,
    p_start_date: str(fd, 'start_date') || null,
    p_due_date: str(fd, 'due_date') || null,
    p_est_hours: hrs > 0 ? hrs : null,
  });

  let taskId = rpc.data;
  let error = rpc.error;

  if (error || !taskId) {
    // Direct fallback requires the creator to be a project member.
    await sb.from('project_members').upsert(
      { project_id: projectId, user_id: user.id },
      { onConflict: 'project_id,user_id', ignoreDuplicates: true }
    );

    if (assignee !== user.id) {
      await sb.from('project_members').upsert(
        { project_id: projectId, user_id: assignee },
        { onConflict: 'project_id,user_id', ignoreDuplicates: true }
      );
    }

    const inserted = await sb.from('tasks').insert({
      project_id: projectId,
      title,
      description: str(fd, 'description') || null,
      status,
      priority,
      assignee,
      due_date: str(fd, 'due_date') || null,
      created_by: user.id,
      completed_at: status === 'done' ? new Date().toISOString() : null,
    }).select('id').single();

    taskId = inserted.data?.id;
    error = inserted.error;

    // Optional fields are patched separately so a partial database setup still creates the task.
    if (taskId) {
      await sb.from('tasks').update({
        start_date: str(fd, 'start_date') || null,
        est_hours: hrs > 0 ? hrs : null,
      }).eq('id', taskId);
    }
  }

  if (error || !taskId) {
    return { ok: false, error: error?.message || 'Task could not be created. Please check project permissions.' };
  }

  revalidatePath(`/projects/${projectId}`);
  revalidatePath('/tasks');
  revalidatePath('/dashboard');
  revalidatePath('/projects');
  return { ok: true, taskId };
}
export async function moveTask(fd) {
  const status = str(fd, 'status');
  if (!STATUSES.some(([k]) => k === status)) return;
  const sb = await supabaseServer();
  const admin = supabaseAdmin();
  if (admin) {
    await admin.from('tasks').update({
      status,
      completed_at: status === 'done' ? new Date().toISOString() : null,
    }).eq('id', str(fd, 'id'));
  } else {
    const rpc = await sb.rpc('move_task_atomic', {
      p_task_id: str(fd, 'id'),
      p_status: status,
    });
    if (rpc.error) {
      await sb.from('tasks').update({
        status,
        completed_at: status === 'done' ? new Date().toISOString() : null,
      }).eq('id', str(fd, 'id'));
    }
  }
  revalidatePath(`/projects/${str(fd, 'project_id')}`);
  revalidatePath('/dashboard');
  revalidatePath('/tasks');
  revalidatePath('/projects');
}
