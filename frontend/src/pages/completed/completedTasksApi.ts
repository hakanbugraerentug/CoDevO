/*
 * Bitmiş Görevler'in backend istekleri ve cevapların sayfanın tiplerine (completedTasks.ts) çevrilmesi.
 *
 *   GET  /api/projects/{id}                                 → repo adresi (push'un gideceği yer)
 *   GET  /api/projects/{id}/processes?status=done&status=failed → bitmiş görevler
 *   GET  /api/projects/{id}/processes/{pid}/commits         → adımların commit'leri ve diff'leri
 *   POST /api/projects/{id}/processes/{pid}/push            → dalı uzak depoya gönder
 */

import { apiRequest } from '../../api/apiRequest'
import { formatDateTime, type CompletedTask, type TaskStep } from './completedTasks'
import type { PushLogLine, PushState } from './push'

/** Backend'deki SubTask (backend/app/processes/schemas.py). Yalnızca kullanılan alanlar. */
type SubTaskOut = {
  number: number
  title: string
  status: 'pending' | 'running' | 'done' | 'failed'
  commit: string | null
  finished_at: string | null
  error: string | null
}

type PushOut = {
  status: 'ok' | 'err'
  lines: PushLogLine[]
  at: string
}

/** Backend'deki ProcessOut. Yalnızca kullanılan alanlar. */
type ProcessOut = {
  id: string
  description: string
  status: 'done' | 'failed'
  source: { type: 'tfs' | 'codebeamer' | 'agents'; ref: string } | null
  created_by: string
  branch: string | null
  base_branch: string | null
  started_at: string | null
  finished_at: string | null
  error: string | null
  sub_tasks: SubTaskOut[]
  push: PushOut | null
}

/** Backend'deki StepCommit: commit'i olan bir adımın diff'i. */
type StepCommitOut = {
  number: number
  commit: string
  author_email: string | null
  files: { path: string; is_new: boolean; lines: string[] }[]
  error: string | null
}

type ProjectOut = {
  git_url: string
}

export type CompletedTasksData = {
  /** En son biten en başta. */
  tasks: CompletedTask[]
  /** Daha önce push edilmiş görevlerin son push'u, görev id'sine göre. */
  pushes: Record<string, PushState>
}

/** Sekme başlığında kaynağın adı. */
const SOURCE_LABELS = { tfs: 'TFS', codebeamer: 'codeBeamer', agents: 'Ajan' }

/** Sekme başlığı en fazla bu kadar karakter (görev metninin ilk satırı). */
const TITLE_MAX = 90

/**
 * Projenin bitmiş (tamamlanan ya da başarısız) görevlerini ve hepsinin diff'lerini okur.
 * GEÇİCİ: Sayfalama yok; bütün bitmiş görevler ve diff'leri sayfa açılırken yüklenir. Sekmelerdeki
 * +/- sayıları ve onay penceresindeki commit sayısı diff'lerden hesaplandığı için hepsi gerekiyor.
 */
export async function fetchCompletedTasks(username: string, projectId: string): Promise<CompletedTasksData> {
  const [project, processes] = await Promise.all([
    apiRequest<ProjectOut>(username, `/api/projects/${projectId}`),
    apiRequest<ProcessOut[]>(username, `/api/projects/${projectId}/processes?status=done&status=failed`),
  ])
  const commits = await Promise.all(
    processes.map((process) =>
      apiRequest<StepCommitOut[]>(username, `/api/projects/${projectId}/processes/${process.id}/commits`),
    ),
  )

  const tasks = processes.map((process, index) => toCompletedTask(process, commits[index], project.git_url))
  // Backend eklenme zamanına göre sıralıyor; burada bitiş zamanına göre, en yeni en başta.
  const finishedAt = new Map(processes.map((process) => [process.id, process.finished_at ?? '']))
  tasks.sort((a, b) => (finishedAt.get(b.id) ?? '').localeCompare(finishedAt.get(a.id) ?? ''))

  const pushes: Record<string, PushState> = {}
  for (const process of processes) {
    if (process.push !== null) {
      pushes[process.id] = toPushState(process.push)
    }
  }
  return { tasks, pushes }
}

/** Görevin dalını uzak depoya gönderir; push'un sonucunu (ok ya da err) döner. */
export async function pushTask(username: string, projectId: string, taskId: string): Promise<PushState> {
  const out = await apiRequest<ProcessOut>(username, `/api/projects/${projectId}/processes/${taskId}/push`, {
    method: 'POST',
  })
  if (out.push === null) {
    throw new Error('Push sonucu gelmedi.')
  }
  return toPushState(out.push)
}

function toPushState(push: PushOut): PushState {
  return { status: push.status, lines: push.lines, finishedAt: formatDateTime(new Date(push.at)) }
}

function toCompletedTask(process: ProcessOut, commits: StepCommitOut[], remoteUrl: string): CompletedTask {
  const time = process.started_at === null ? '—' : formatDateTime(new Date(process.started_at))
  // Yalnızca çalışmış adımlar gösterilir; başarısız adımdan sonrakiler hiç çalışmadı.
  const steps = process.sub_tasks
    .filter((step) => step.status === 'done' || step.status === 'failed')
    .map((step) => toTaskStep(step, commits.find((commit) => commit.number === step.number)))

  // Görev hiçbir adım çalışmadan durduysa (ör. uzak depo indirilemedi) hata, tek bir başarısız
  // adım olarak gösterilir; böylece sayfanın mevcut hata kutusunda görünür.
  if (steps.length === 0 && process.error !== null) {
    steps.push({
      title: 'Görev başlatılamadı',
      hash: '—',
      date: time,
      files: [],
      authorEmail: '',
      failure: { title: 'Görev adımlara geçmeden durdu', log: process.error },
    })
  }

  return {
    id: process.id,
    title: taskTitle(process),
    branch: process.branch ?? '—',
    baseBranch: process.base_branch ?? '—',
    time,
    requester: process.created_by,
    status: process.status === 'done' ? 'ok' : 'fail',
    steps,
    remoteUrl,
  }
}

function toTaskStep(step: SubTaskOut, commit: StepCommitOut | undefined): TaskStep {
  const taskStep: TaskStep = {
    title: step.title,
    hash: step.commit === null ? '—' : step.commit.slice(0, 7),
    date: step.finished_at === null ? '—' : formatDateTime(new Date(step.finished_at)),
    files: (commit?.files ?? []).map((file) => ({ path: file.path, isNew: file.is_new, lines: file.lines })),
    authorEmail: commit?.author_email ?? '',
  }
  if (step.status === 'failed') {
    taskStep.failure = { title: 'Adım başarısız oldu, görev durduruldu', log: step.error ?? '' }
  }
  return taskStep
}

/**
 * Görev metninin ilk satırı (uzunsa kısaltılır); öneriden geldiyse sonuna kaynağı, ör. "(TFS #4821)".
 * Metin kaynağın numarasını zaten içeriyorsa (ör. "TFS #1: Rook Moves.") tekrar eklenmez.
 */
function taskTitle(process: ProcessOut): string {
  let title = process.description.trim().split('\n')[0]
  if (title.length > TITLE_MAX) {
    title = `${title.slice(0, TITLE_MAX - 1)}…`
  }
  if (process.source !== null && !title.includes(process.source.ref)) {
    title += ` (${SOURCE_LABELS[process.source.type]} ${process.source.ref})`
  }
  return title
}
