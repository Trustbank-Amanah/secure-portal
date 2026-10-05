// lib/tasks/lifecycle.ts
import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import type { CurrentUser } from '@/lib/auth/session';
import type { TaskStatus } from './validation';

export interface TaskForAuthz {
  id: string;
  organization_id: string;
  created_by: string;
  status: TaskStatus;
}

/**
 * Loads a task and returns the current user's relation to it.
 * Uses the service-role client; the caller must independently verify the
 * user can view the task (RLS-scoped read) before treating this as authorized.
 */
export async function loadTaskWithUserRole(
  taskId: string,
  userId: string,
): Promise<{ task: TaskForAuthz; isAssignee: boolean } | null> {
  const { data: task } = await supabaseAdmin
    .from('tasks')
    .select('id, organization_id, created_by, status')
    .eq('id', taskId)
    .maybeSingle();
  if (!task) return null;

  const { data: assignee } = await supabaseAdmin
    .from('task_assignees')
    .select('user_id')
    .eq('task_id', taskId)
    .eq('user_id', userId)
    .maybeSingle();

  return { task, isAssignee: !!assignee };
}

/**
 * Can this user change the task's status?
 * - creator
 * - assignee
 * - admin
 */
export function canChangeStatus(
  user: CurrentUser,
  task: TaskForAuthz,
  isAssignee: boolean,
): boolean {
  if (user.role.key === 'admin') return true;
  if (task.created_by === user.id) return true;
  if (isAssignee) return true;
  return false;
}

/**
 * Can this user change the task's progress?
 * Same rules as status: assignee, creator, or admin.
 */
export function canChangeProgress(
  user: CurrentUser,
  task: TaskForAuthz,
  isAssignee: boolean,
): boolean {
  return canChangeStatus(user, task, isAssignee);
}

/**
 * Can this user change priority, deadline, or reassign?
 * Creator or admin only.
 */
export function canEditMetadata(user: CurrentUser, task: TaskForAuthz): boolean {
  if (user.role.key === 'admin') return true;
  return task.created_by === user.id;
}

/**
 * Validate a status transition.
 * MVP: any transition is allowed between the five statuses, except going
 * from completed back to not_started (which would erase history).
 * Admin can do any transition.
 */
export function isTransitionAllowed(
  from: TaskStatus,
  to: TaskStatus,
  isAdmin: boolean,
): boolean {
  if (from === to) return false;
  if (isAdmin) return true;
  if (from === 'completed') return false; // must be reopened by an admin
  return true;
}