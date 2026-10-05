// app/(portal)/tasks/actions.ts
'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireUser } from '@/lib/auth/session';
import { assertCapability } from '@/lib/auth/rbac';
import { toActionResult, type ActionResult } from '@/lib/errors';
import { writeAuditEvent } from '@/lib/audit/log';
import {
  createTaskSchema,
  updateStatusSchema,
  updateProgressSchema,
  updatePrioritySchema,
  updateDeadlineSchema,
  assigneesSchema,
  createCommentSchema,
  markReceivedSchema,
  type TaskStatus,
} from '@/lib/tasks/validation';
import {
  loadTaskWithUserRole,
  canChangeStatus,
  canChangeProgress,
  canEditMetadata,
  isTransitionAllowed,
} from '@/lib/tasks/lifecycle';
import { writeTaskEvent } from '@/lib/tasks/events';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function requestMeta() {
  const h = await headers();
  return {
    ip: h.get('x-forwarded-for') ?? null,
    userAgent: h.get('user-agent') ?? null,
  };
}

/**
 * Notify a set of user ids about a task event.
 * Excludes the actor.
 */
async function notifyUsers(params: {
  organizationId: string;
  recipientIds: string[];
  actorId: string;
  type:
    | 'task_assigned'
    | 'task_status_changed'
    | 'task_completed'
    | 'new_comment';
  title: string;
  message: string;
  taskId: string;
}) {
  const recipients = params.recipientIds.filter((id) => id !== params.actorId);
  if (recipients.length === 0) return;

  const rows = recipients.map((rid) => ({
    organization_id: params.organizationId,
    recipient_id: rid,
    type: params.type,
    title: params.title,
    message: params.message,
    entity_type: 'task',
    entity_id: params.taskId,
  }));

  const { error } = await supabaseAdmin.from('notifications').insert(rows);
  if (error) console.error('[notify] failed', error);
}

async function fetchAssigneeIds(taskId: string): Promise<string[]> {
  const { data } = await supabaseAdmin
    .from('task_assignees')
    .select('user_id')
    .eq('task_id', taskId);
  return (data ?? []).map((r) => r.user_id);
}

// ---------------------------------------------------------------------------
// 1. Create task
// ---------------------------------------------------------------------------

export async function createTaskAction(
  _prev: ActionResult<{ taskId: string }> | undefined,
  formData: FormData,
): Promise<ActionResult<{ taskId: string }>> {
  try {
    const user = await requireUser();
    assertCapability(user, 'task.create');

    const assigneeIds = formData.getAll('assigneeIds').map(String).filter(Boolean);

    const parsed = createTaskSchema.safeParse({
      title: formData.get('title'),
      description: formData.get('description') ?? '',
      priority: formData.get('priority') ?? 'normal',
      deadline: formData.get('deadline') ?? '',
      assigneeIds,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
    }

    const input = parsed.data;

    // Verify all assignees are members of the same org
    const { data: validMembers } = await supabaseAdmin
      .from('organization_members')
      .select('user_id')
      .eq('organization_id', user.membership.organization_id)
      .in('user_id', input.assigneeIds);

    const validIds = new Set((validMembers ?? []).map((m) => m.user_id));
    const invalid = input.assigneeIds.filter((id) => !validIds.has(id));
    if (invalid.length > 0) {
      return { ok: false, error: 'One or more assignees are not part of the organization.' };
    }

    // Create the task
    const { data: task, error: taskError } = await supabaseAdmin
      .from('tasks')
      .insert({
        organization_id: user.membership.organization_id,
        created_by: user.id,
        title: input.title,
        description: input.description || null,
        priority: input.priority,
        status: 'not_started',
        progress: 0,
        deadline: input.deadline,
      })
      .select('id')
      .single();

    if (taskError || !task) {
      console.error('[task.create] insert failed', taskError);
      return { ok: false, error: 'Could not create task.' };
    }

    // Assignees
    const assigneeRows = input.assigneeIds.map((uid) => ({
      task_id: task.id,
      user_id: uid,
      assigned_by: user.id,
    }));
    const { error: assigneeError } = await supabaseAdmin
      .from('task_assignees')
      .insert(assigneeRows);
    if (assigneeError) {
      await supabaseAdmin.from('tasks').delete().eq('id', task.id);
      return { ok: false, error: 'Could not assign the task.' };
    }

    // Events
    await writeTaskEvent({
      taskId: task.id,
      actorId: user.id,
      eventType: 'assigned',
      metadata: { assigneeIds: input.assigneeIds },
    });

    // Audit
    const meta = await requestMeta();
    await writeAuditEvent({
      actorId: user.id,
      organizationId: user.membership.organization_id,
      action: 'task.created',
      entityType: 'task',
      entityId: task.id,
      metadata: { title: input.title, assigneeCount: input.assigneeIds.length },
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    // Notify
    await notifyUsers({
      organizationId: user.membership.organization_id,
      recipientIds: input.assigneeIds,
      actorId: user.id,
      type: 'task_assigned',
      title: 'New task assigned',
      message: `You have been assigned: ${input.title}`,
      taskId: task.id,
    });

    revalidatePath('/tasks');
    return { ok: true, data: { taskId: task.id } };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 2. Update status
// ---------------------------------------------------------------------------

export async function updateStatusAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const user = await requireUser();
    const parsed = updateStatusSchema.safeParse({
      taskId: formData.get('taskId'),
      status: formData.get('status'),
    });
    if (!parsed.success) return { ok: false, error: 'Invalid input.' };
    const { taskId, status } = parsed.data;

    // Verify the user can view this task (RLS-scoped)
    const supabase = await createClient();
    const { data: visible } = await supabase
      .from('tasks')
      .select('id')
      .eq('id', taskId)
      .maybeSingle();
    if (!visible) return { ok: false, error: 'Task not found.' };

    const loaded = await loadTaskWithUserRole(taskId, user.id);
    if (!loaded) return { ok: false, error: 'Task not found.' };
    const { task, isAssignee } = loaded;

    if (!canChangeStatus(user, task, isAssignee)) {
      return { ok: false, error: 'You cannot change the status of this task.' };
    }

    const next = status as TaskStatus;
    const isAdmin = user.role.key === 'admin';
    if (!isTransitionAllowed(task.status, next, isAdmin)) {
      return { ok: false, error: `Cannot move from ${task.status} to ${next}.` };
    }

    // Update
      const update: {
        status: TaskStatus;
        completed_at?: string | null;
        progress?: number;
      } = { status: next };

      if (next === 'completed') {
        update.completed_at = new Date().toISOString();
        update.progress = 100;
      } else if (task.status === 'completed') {
        update.completed_at = null;
      }

      const { error } = await supabaseAdmin
        .from('tasks')
        .update(update as never)
        .eq('id', taskId); 
    if (error) return { ok: false, error: 'Could not update status.' };

    await writeTaskEvent({
      taskId,
      actorId: user.id,
      eventType: next === 'completed' ? 'completed' : 'status_changed',
      metadata: { from: task.status, to: next },
    });

    const meta = await requestMeta();
    await writeAuditEvent({
      actorId: user.id,
      organizationId: task.organization_id,
      action: next === 'completed' ? 'task.completed' : 'task.status_changed',
      entityType: 'task',
      entityId: taskId,
      metadata: { from: task.status, to: next },
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    const assignees = await fetchAssigneeIds(taskId);
    const recipients = [...new Set([task.created_by, ...assignees])];
    await notifyUsers({
      organizationId: task.organization_id,
      recipientIds: recipients,
      actorId: user.id,
      type: next === 'completed' ? 'task_completed' : 'task_status_changed',
      title: next === 'completed' ? 'Task completed' : 'Task status changed',
      message: `Task status changed to ${next}.`,
      taskId,
    });

    revalidatePath(`/tasks/${taskId}`);
    revalidatePath('/tasks');
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 3. Update progress
// ---------------------------------------------------------------------------

export async function updateProgressAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const user = await requireUser();
    const parsed = updateProgressSchema.safeParse({
      taskId: formData.get('taskId'),
      progress: Number(formData.get('progress')),
    });
    if (!parsed.success) return { ok: false, error: 'Invalid progress value.' };
    const { taskId, progress } = parsed.data;

    const loaded = await loadTaskWithUserRole(taskId, user.id);
    if (!loaded) return { ok: false, error: 'Task not found.' };
    const { task, isAssignee } = loaded;

    if (!canChangeProgress(user, task, isAssignee)) {
      return { ok: false, error: 'You cannot change progress on this task.' };
    }

    const { error } = await supabaseAdmin
      .from('tasks')
      .update({ progress })
      .eq('id', taskId);
    if (error) return { ok: false, error: 'Could not update progress.' };

    revalidatePath(`/tasks/${taskId}`);
    revalidatePath('/tasks');
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 4. Update priority
// ---------------------------------------------------------------------------

export async function updatePriorityAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const user = await requireUser();
    const parsed = updatePrioritySchema.safeParse({
      taskId: formData.get('taskId'),
      priority: formData.get('priority'),
    });
    if (!parsed.success) return { ok: false, error: 'Invalid priority.' };
    const { taskId, priority } = parsed.data;

    const loaded = await loadTaskWithUserRole(taskId, user.id);
    if (!loaded) return { ok: false, error: 'Task not found.' };
    if (!canEditMetadata(user, loaded.task)) {
      return { ok: false, error: 'Only the creator or an admin can change priority.' };
    }

    const { error } = await supabaseAdmin
      .from('tasks')
      .update({ priority })
      .eq('id', taskId);
    if (error) return { ok: false, error: 'Could not update priority.' };

    revalidatePath(`/tasks/${taskId}`);
    revalidatePath('/tasks');
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 5. Update deadline
// ---------------------------------------------------------------------------

export async function updateDeadlineAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const user = await requireUser();
    const parsed = updateDeadlineSchema.safeParse({
      taskId: formData.get('taskId'),
      deadline: formData.get('deadline') ?? '',
    });
    if (!parsed.success) return { ok: false, error: 'Invalid deadline.' };
    const { taskId, deadline } = parsed.data;

    const loaded = await loadTaskWithUserRole(taskId, user.id);
    if (!loaded) return { ok: false, error: 'Task not found.' };
    if (!canEditMetadata(user, loaded.task)) {
      return { ok: false, error: 'Only the creator or an admin can change the deadline.' };
    }

    const { error } = await supabaseAdmin
      .from('tasks')
      .update({ deadline })
      .eq('id', taskId);
    if (error) return { ok: false, error: 'Could not update deadline.' };

    revalidatePath(`/tasks/${taskId}`);
    revalidatePath('/tasks');
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 6. Update assignees (reassign)
// ---------------------------------------------------------------------------

export async function updateAssigneesAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const user = await requireUser();
    const assigneeIds = formData.getAll('assigneeIds').map(String).filter(Boolean);
    const parsed = assigneesSchema.safeParse({
      taskId: formData.get('taskId'),
      assigneeIds,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
    }
    const { taskId } = parsed.data;

    const loaded = await loadTaskWithUserRole(taskId, user.id);
    if (!loaded) return { ok: false, error: 'Task not found.' };
    if (!canEditMetadata(user, loaded.task)) {
      return { ok: false, error: 'Only the creator or an admin can reassign.' };
    }

    // Verify membership
    const { data: valid } = await supabaseAdmin
      .from('organization_members')
      .select('user_id')
      .eq('organization_id', loaded.task.organization_id)
      .in('user_id', parsed.data.assigneeIds);
    if ((valid ?? []).length !== parsed.data.assigneeIds.length) {
      return { ok: false, error: 'One or more assignees are not in the organization.' };
    }

    const previousIds = await fetchAssigneeIds(taskId);
    const nextSet = new Set(parsed.data.assigneeIds);
    const previousSet = new Set(previousIds);

    const toAdd = [...nextSet].filter((id) => !previousSet.has(id));
    const toRemove = [...previousSet].filter((id) => !nextSet.has(id));

    if (toRemove.length > 0) {
      const { error } = await supabaseAdmin
        .from('task_assignees')
        .delete()
        .eq('task_id', taskId)
        .in('user_id', toRemove);
      if (error) return { ok: false, error: 'Could not remove assignees.' };
    }

    if (toAdd.length > 0) {
      const rows = toAdd.map((uid) => ({
        task_id: taskId,
        user_id: uid,
        assigned_by: user.id,
      }));
      const { error } = await supabaseAdmin.from('task_assignees').insert(rows);
      if (error) return { ok: false, error: 'Could not add assignees.' };
    }

    await writeTaskEvent({
      taskId,
      actorId: user.id,
      eventType: 'assigned',
      metadata: { added: toAdd, removed: toRemove },
    });

    const meta = await requestMeta();
    await writeAuditEvent({
      actorId: user.id,
      organizationId: loaded.task.organization_id,
      action: 'task.reassigned',
      entityType: 'task',
      entityId: taskId,
      metadata: { added: toAdd, removed: toRemove },
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    if (toAdd.length > 0) {
      await notifyUsers({
        organizationId: loaded.task.organization_id,
        recipientIds: toAdd,
        actorId: user.id,
        type: 'task_assigned',
        title: 'New task assigned',
        message: 'You have been assigned a task.',
        taskId,
      });
    }

    revalidatePath(`/tasks/${taskId}`);
    revalidatePath('/tasks');
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 7. Add comment
// ---------------------------------------------------------------------------

export async function createCommentAction(
  _prev: ActionResult<{ id: string }> | undefined,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    assertCapability(user, 'comment.create');

    const parsed = createCommentSchema.safeParse({
      taskId: formData.get('taskId'),
      body: formData.get('body'),
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid comment.' };
    }
    const { taskId, body } = parsed.data;

    // RLS verifies task visibility when we insert via user client
    const supabase = await createClient();
    const { data: comment, error } = await supabase
      .from('comments')
      .insert({ task_id: taskId, author_id: user.id, body })
      .select('id')
      .single();
    if (error || !comment) {
      console.error('[comment] insert failed', error);
      return { ok: false, error: 'Could not post comment.' };
    }

    const loaded = await loadTaskWithUserRole(taskId, user.id);
    if (loaded) {
      const assignees = await fetchAssigneeIds(taskId);
      const recipients = [...new Set([loaded.task.created_by, ...assignees])];
      await notifyUsers({
        organizationId: loaded.task.organization_id,
        recipientIds: recipients,
        actorId: user.id,
        type: 'new_comment',
        title: 'New comment',
        message: `${user.profile.full_name ?? user.email} commented on a task.`,
        taskId,
      });
    }

    const meta = await requestMeta();
    await writeAuditEvent({
      actorId: user.id,
      organizationId: user.membership.organization_id,
      action: 'comment.created',
      entityType: 'comment',
      entityId: comment.id,
      metadata: { taskId },
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return { ok: true, data: { id: comment.id } };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 8. Mark received (idempotent — call on first open by an assignee)
// ---------------------------------------------------------------------------

export async function markReceivedAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const user = await requireUser();
    const parsed = markReceivedSchema.safeParse({ taskId: formData.get('taskId') });
    if (!parsed.success) return { ok: false, error: 'Invalid task.' };
    const { taskId } = parsed.data;

    const loaded = await loadTaskWithUserRole(taskId, user.id);
    if (!loaded) return { ok: false, error: 'Task not found.' };
    if (!loaded.isAssignee) return { ok: false, error: 'Not an assignee.' };

    // Idempotent: only write if there's no 'received' event yet for this user
    const { data: existing } = await supabaseAdmin
      .from('task_events')
      .select('id')
      .eq('task_id', taskId)
      .eq('event_type', 'received')
      .eq('actor_id', user.id)
      .maybeSingle();

    if (existing) return { ok: true, data: undefined };

    // Move status from not_started → received if applicable
    if (loaded.task.status === 'not_started') {
      await supabaseAdmin
        .from('tasks')
        .update({ status: 'received' })
        .eq('id', taskId);
    }

    await writeTaskEvent({
      taskId,
      actorId: user.id,
      eventType: 'received',
      metadata: {},
    });

    return {ok: true, data: undefined};

  } catch (error) {
    return toActionResult(error);
  }
}