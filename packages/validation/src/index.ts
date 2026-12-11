import { z } from "zod";

export const focusRatingSchema = z.number().int().min(1).max(5);
export const idempotencyKeySchema = z.string().trim().min(16).max(200);

export const startSessionSchema = z.object({
  idempotencyKey: idempotencyKeySchema,
  subjectId: z.string().uuid(),
  topic: z.string().trim().max(200).nullable().optional(),
  locationId: z.string().uuid().nullable().optional()
});

export const pauseSessionSchema = z.object({
  idempotencyKey: idempotencyKeySchema,
  sessionId: z.string().uuid(),
  focusRating: focusRatingSchema,
  notes: z.string().trim().max(2000).nullable().optional()
});

export const resumeSessionSchema = z.object({
  idempotencyKey: idempotencyKeySchema,
  sessionId: z.string().uuid(),
  topic: z.string().trim().max(200).nullable().optional()
});

export const endSessionSchema = z.object({
  idempotencyKey: idempotencyKeySchema,
  sessionId: z.string().uuid(),
  notes: z.string().trim().max(2000).nullable().optional()
});

export const deleteSessionSchema = z.object({
  idempotencyKey: idempotencyKeySchema,
  sessionId: z.string().uuid()
});

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().max(100).nullable().optional(),
  timezone: z.string().trim().min(1).max(100).optional(),
  dailyGoalMinutes: z.number().int().positive().max(1440).optional()
});

export const goalPeriodSchema = z.enum(["daily", "weekly"]);
export const goalInputSchema = z.object({
  periodType: goalPeriodSchema,
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetMinutes: z.number().int().positive().max(10080)
});
export const taskPrioritySchema = z.enum(["low", "medium", "high"]);
export const taskStatusSchema = z.enum(["pending", "in_progress", "completed"]);
export const taskInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  subjectId: z.string().uuid().nullable().optional(),
  topic: z.string().trim().max(200).nullable().optional(),
  estimatedMinutes: z.number().int().positive().max(1440),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  priority: taskPrioritySchema,
  status: taskStatusSchema.optional()
});
export const taskCreatePayloadSchema = taskInputSchema.omit({ status: true });
export const taskCreateSchema = taskCreatePayloadSchema.extend({ idempotencyKey: idempotencyKeySchema });
export const taskUpdateSchema = taskInputSchema.extend({ taskId: z.string().uuid() });

export type StartSessionInput = z.infer<typeof startSessionSchema>;
export type PauseSessionInput = z.infer<typeof pauseSessionSchema>;
export type ResumeSessionInput = z.infer<typeof resumeSessionSchema>;
export type EndSessionInput = z.infer<typeof endSessionSchema>;
export type DeleteSessionInput = z.infer<typeof deleteSessionSchema>;
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
export type GoalInput = z.infer<typeof goalInputSchema>;
export type TaskInput = z.infer<typeof taskInputSchema>;
export type TaskCreatePayload = z.infer<typeof taskCreatePayloadSchema>;
export type TaskCreateInput = z.infer<typeof taskCreateSchema>;
export type TaskUpdate = z.infer<typeof taskUpdateSchema>;

