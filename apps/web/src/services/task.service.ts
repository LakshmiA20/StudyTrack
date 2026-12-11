import {
  taskCreatePayloadSchema,
  taskCreateSchema,
  taskUpdateSchema,
  type TaskCreateInput,
  type TaskCreatePayload,
  type TaskUpdate,
} from '@studytrack/validation'
import type { SupabaseClient } from '@supabase/supabase-js'

export type TaskPriority = 'low' | 'medium' | 'high'
export type TaskStatus = 'pending' | 'in_progress' | 'completed'
export type StudyTask = {
  id: string
  userId: string
  subjectId: string | null
  title: string
  description: string | null
  topic: string | null
  estimatedMinutes: number
  dueAt: string | null
  priority: TaskPriority
  status: TaskStatus
  createdAt: string
  updatedAt: string
  completedAt: string | null
}
type TaskRow = {
  id: string
  user_id: string
  subject_id: string | null
  title: string
  description: string | null
  topic: string | null
  estimated_minutes: number
  due_at: string | null
  priority: TaskPriority
  status: TaskStatus
  created_at: string
  updated_at: string
  completed_at: string | null
}
function mapTask(row: TaskRow): StudyTask {
  return {
    id: row.id,
    userId: row.user_id,
    subjectId: row.subject_id,
    title: row.title,
    description: row.description,
    topic: row.topic,
    estimatedMinutes: row.estimated_minutes,
    dueAt: row.due_at,
    priority: row.priority,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
  }
}
type TaskResponse = StudyTask & { replayed?: boolean; taskDeleted?: boolean }
function mapTaskResponse(row: TaskResponse): StudyTask {
  return row
}
const taskSelect =
  'id, user_id, subject_id, title, description, topic, estimated_minutes, due_at, priority, status, created_at, updated_at, completed_at'

export type TaskCreateAttempt = {
  canonicalPayload: string
  idempotencyKey: string
}
export type CreateTaskResult = {
  task: StudyTask
  replayed: boolean
  taskDeleted: boolean
}

export function canonicalizeTaskCreatePayload(
  input: TaskCreatePayload,
): string {
  const value = taskCreatePayloadSchema.parse(input)
  return JSON.stringify({
    title: value.title,
    description: value.description ?? null,
    subjectId: value.subjectId ?? null,
    topic: value.topic ?? null,
    estimatedMinutes: value.estimatedMinutes,
    dueAt: value.dueAt ?? null,
    priority: value.priority,
  })
}

export function prepareTaskCreateAttempt(
  previous: TaskCreateAttempt | null,
  input: TaskCreatePayload,
  createKey: () => string,
): TaskCreateAttempt {
  const canonicalPayload = canonicalizeTaskCreatePayload(input)
  if (previous?.canonicalPayload === canonicalPayload) return previous
  return { canonicalPayload, idempotencyKey: createKey() }
}

export async function listTasks(client: SupabaseClient): Promise<StudyTask[]> {
  const { data, error } = await client
    .from('study_tasks')
    .select(taskSelect)
    .order('due_at', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map((row) => mapTask(row as unknown as TaskRow))
}

export async function createTask(
  client: SupabaseClient,
  input: TaskCreateInput,
): Promise<CreateTaskResult> {
  const value = taskCreateSchema.parse(input)
  const { data, error } = await client.rpc('create_study_task', {
    p_idempotency_key: value.idempotencyKey,
    p_title: value.title,
    p_description: value.description ?? null,
    p_subject_id: value.subjectId ?? null,
    p_topic: value.topic ?? null,
    p_estimated_minutes: value.estimatedMinutes,
    p_due_at: value.dueAt ?? null,
    p_priority: value.priority,
  })
  if (error) throw error
  const response = data as TaskResponse

  const { replayed = false, taskDeleted = false, ...task } = response

  return {
    task: task as StudyTask,
    replayed,
    taskDeleted,
  }
}

export async function updateTask(
  client: SupabaseClient,
  input: TaskUpdate,
): Promise<StudyTask> {
  const value = taskUpdateSchema.parse(input)
  const { data, error } = await client.rpc('update_study_task', {
    p_task_id: value.taskId,
    p_title: value.title,
    p_description: value.description ?? null,
    p_subject_id: value.subjectId ?? null,
    p_topic: value.topic ?? null,
    p_estimated_minutes: value.estimatedMinutes,
    p_due_at: value.dueAt ?? null,
    p_priority: value.priority,
    p_status: value.status ?? 'pending',
  })
  if (error) throw error
  return mapTaskResponse(data as TaskResponse)
}

export async function setTaskStatus(
  client: SupabaseClient,
  taskId: string,
  status: TaskStatus,
): Promise<StudyTask> {
  const { data, error } = await client.rpc('set_study_task_status', {
    p_task_id: taskId,
    p_status: status,
  })
  if (error) throw error
  return mapTaskResponse(data as TaskResponse)
}

export type DeleteTaskResult = { deleted: boolean; task: StudyTask | null }
export async function deleteTask(
  client: SupabaseClient,
  taskId: string,
): Promise<DeleteTaskResult> {
  const { data, error } = await client.rpc('delete_study_task', {
    p_task_id: taskId,
  })
  if (error) throw error
  const result = data as { deleted: boolean; task: TaskResponse | null }
  return {
    deleted: result.deleted,
    task: result.task ? mapTaskResponse(result.task) : null,
  }
}
