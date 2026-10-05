// lib/tasks/validation.ts
import { z } from 'zod';

export const TASK_STATUSES = [
  'not_started',
  'received',
  'in_progress',
  'review',
  'completed',
] as const;

export const TASK_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200, 'Title is too long.'),
  description: z.string().trim().max(5000).optional().or(z.literal('')),
  priority: z.enum(TASK_PRIORITIES).default('normal'),
  deadline: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .transform((v) => (v ? new Date(v).toISOString() : null)),
  assigneeIds: z.array(z.string().uuid()).min(1, 'Assign at least one person.').max(50),
});

export const updateStatusSchema = z.object({
  taskId: z.string().uuid(),
  status: z.enum(TASK_STATUSES),
});

export const updateProgressSchema = z.object({
  taskId: z.string().uuid(),
  progress: z.number().int().min(0).max(100),
});

export const updatePrioritySchema = z.object({
  taskId: z.string().uuid(),
  priority: z.enum(TASK_PRIORITIES),
});

export const updateDeadlineSchema = z.object({
  taskId: z.string().uuid(),
  deadline: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .transform((v) => (v ? new Date(v).toISOString() : null)),
});

export const assigneesSchema = z.object({
  taskId: z.string().uuid(),
  assigneeIds: z.array(z.string().uuid()).min(1, 'At least one assignee is required.').max(50),
});

export const createCommentSchema = z.object({
  taskId: z.string().uuid(),
  body: z.string().trim().min(1, 'Comment cannot be empty.').max(5000),
});

export const markReceivedSchema = z.object({
  taskId: z.string().uuid(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];