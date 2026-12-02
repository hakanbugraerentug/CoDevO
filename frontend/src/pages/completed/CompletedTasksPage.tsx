import { useEffect, useRef, useState } from 'react'
import AppHeader from '../../components/AppHeader'
import BranchBand from './BranchBand'
import CommitView from './CommitView'
import { firstStepWithChanges, type CompletedTask } from './completedTasks'
import { fetchCompletedTasks, type CompletedTasksData } from './completedTasksApi'
import PushConfirmDialog from './PushConfirmDialog'
import PushStage from './PushStage'
import { IDLE_PUSH, startPush, type PushState } from './push'
import StepStrip from './StepStrip'
import TaskTabs from './TaskTabs'
import './CompletedTasksPage.css'

type CompletedTasksPageProps = {
  /** Giriş yapan kullanıcının adı; üst bardaki avatarda gösterilir. */
  username: string
  /** Seçili projenin id'si; görevler ve push bu projenin adresinden. */
  projectId: string
  /** Seçili projenin adı; üst bardaki konum satırında gösterilir. */
  projectName: string
  /** Üst bardaki proje adına tıklanınca çağrılır; proje anasayfasına dönülür. */
  onBackToProject: () => void
  /** "Çıkış yap" butonuna basılınca çağrılır. */
  onLogout: () => void
}

/** Bir adımın anahtarı: "<görev id>:<adım sırası>". Açılan adımlar bu anahtarlarla tutulur. */
function stepKey(taskId: string, stepIndex: number): string {
  return `${taskId}:${stepIndex}`
}

/** Bir dosyanın anahtarı: "<görev id>:<adım sırası>:<dosya sırası>". Kapatılan dosyalar bu anahtarlarla tutulur. */
function fileKey(taskId: string, stepIndex: number, fileIndex: number): string {
  return `${taskId}:${stepIndex}:${fileIndex}`
}

/** Görevler yüklenirken, yüklenemediğinde ya da hiç bitmiş görev yokken sayfanın durumu. */
type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | ({ status: 'ready' } & CompletedTasksData)

/**
 * Bitmiş Görevler sayfası: projenin bitmiş görevlerini backend'den yükler (completedTasksApi.ts).
 * Görev varsa CompletedTasksView'ü, yoksa (ya da yüklenirken / hata olunca) üst bar ve kısa bir
 * mesaj gösterir.
 */
export default function CompletedTasksPage(props: CompletedTasksPageProps) {
  const { username, projectId, projectName, onBackToProject, onLogout } = props
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    // Sayfa kapandıktan ya da proje değiştikten sonra gelen cevap yok sayılır.
    let cancelled = false
    fetchCompletedTasks(username, projectId)
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', ...data })
      })
      .catch((error: Error) => {
        if (!cancelled) setState({ status: 'error', message: error.message })
      })
    return () => {
      cancelled = true
    }
  }, [username, projectId])

  if (state.status === 'ready' && state.tasks.length > 0) {
    return <CompletedTasksView {...props} tasks={state.tasks} initialPushes={state.pushes} />
  }

  const message =
    state.status === 'loading'
      ? 'Bitmiş görevler yükleniyor…'
      : state.status === 'error'
        ? `Bitmiş görevler yüklenemedi: ${state.message}`
        : 'Henüz bitmiş bir görev yok. Görevlendir\'den eklenen görevler gece çalıştıktan sonra burada görünür.'

  return (
    <div className="cv-completed-page">
      <AppHeader
        projectName={projectName}
        pageTitle="Bitmiş Görevler"
        onProjectClick={onBackToProject}
        username={username}
        onLogout={onLogout}
      />
      <main className="cv-completed-main">
        <p className={state.status === 'error' ? 'cv-completed-message cv-completed-message-error' : 'cv-completed-message'}>
          {message}
        </p>
      </main>
    </div>
  )
}

type CompletedTasksViewProps = CompletedTasksPageProps & {
  /** Gösterilecek görevler; en az bir tane. */
  tasks: CompletedTask[]
  /** Daha önce push edilmiş görevlerin son push'u, görev id'sine göre. */
  initialPushes: Record<string, PushState>
}

/**
 * Bitmiş görevlerin ekranı: gece çalışan görevlerin commit'lerini adım adım incelemek ve
 * görevin dalını uzak depoya göndermek (push) için.
 *   1. sıra: görev sekmeleri (TaskTabs)
 *   2. sıra: seçili görevin adımları ve en sonda Pushla aşaması (StepStrip)
 *   içerik:  dal bandı + seçili adımın commit'i (CommitView) ya da Pushla aşaması (PushStage)
 * Değerler Bitmiş Görevler tasarımından (BitmisGorevler.dc.html).
 */
function CompletedTasksView({
  username,
  projectId,
  projectName,
  onBackToProject,
  onLogout,
  tasks,
  initialPushes,
}: CompletedTasksViewProps) {
  // Seçili görevin sırası.
  const [taskIndex, setTaskIndex] = useState(0)
  // Seçili adımın sırası. Görevin adım sayısına eşitse son aşama (Pushla) seçilidir.
  // Sayfa, ilk görevin kod değiştiren ilk adımıyla açılır (tasarımdaki gibi).
  const [stepIndex, setStepIndex] = useState(() => firstStepWithChanges(tasks[0]))
  // Kullanıcının açtığı adımların anahtarları (stepKey). Pushla aşamasındaki "incelendi" bilgisi bundan.
  // Açılışta seçili olan adım da açılmış sayılır.
  const [visitedSteps, setVisitedSteps] = useState<string[]>(() => [
    stepKey(tasks[0].id, firstStepWithChanges(tasks[0])),
  ])
  // Kodu kapatılmış dosyaların anahtarları (fileKey). Dosyalar varsayılan olarak açıktır.
  const [closedFiles, setClosedFiles] = useState<string[]>([])
  // Görevlerin push durumu, görev id'sine göre. Listede olmayan görev henüz push edilmemiştir.
  // Önceki push'ların sonucu backend'den gelir.
  const [pushes, setPushes] = useState<Record<string, PushState>>(initialPushes)
  // Push onay penceresi açık mı?
  const [confirmOpen, setConfirmOpen] = useState(false)

  // Süren push'ların sonucunu yok sayan fonksiyonlar. Ekranda değişmediği için state değil ref.
  const stopPushes = useRef<(() => void)[]>([])

  // Sayfa kapanırken süren push'ların sonucu yok sayılır; kapanmış sayfanın state'i değiştirilmez.
  useEffect(() => {
    return () => stopPushes.current.forEach((stop) => stop())
  }, [])

  const task = tasks[taskIndex]
  const push = pushes[task.id] ?? IDLE_PUSH
  const isPushStage = stepIndex === task.steps.length
  // Seçili görevin her adımı açıldı mı? task.steps ile aynı sırada.
  const visitedInTask = task.steps.map((_, index) => visitedSteps.includes(stepKey(task.id, index)))
  // Kod değiştirip henüz açılmamış adımlar (onay penceresindeki uyarı ve "Vazgeç, önce inceleyeyim" için).
  const unreviewedSteps = task.steps.flatMap((step, index) =>
    step.files.length > 0 && !visitedInTask[index] ? [index] : [],
  )

  // Bir göreve ve adıma gider; o adım açılmış (incelenmiş) sayılır.
  function goTo(nextTaskIndex: number, nextStepIndex: number) {
    setTaskIndex(nextTaskIndex)
    setStepIndex(nextStepIndex)
    const key = stepKey(tasks[nextTaskIndex].id, nextStepIndex)
    setVisitedSteps((keys) => (keys.includes(key) ? keys : [...keys, key]))
  }

  // Seçili görevin içinde başka bir adıma gider. Sıra 0 ile Pushla aşaması arasında tutulur.
  function goToStep(index: number) {
    goTo(taskIndex, Math.min(Math.max(index, 0), task.steps.length))
  }

  function toggleFile(fileIndex: number) {
    const key = fileKey(task.id, stepIndex, fileIndex)
    setClosedFiles((keys) => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]))
  }

  // Seçili adımın bütün dosyalarını açar (open = true) ya da kapatır.
  function setAllFilesOpen(open: boolean) {
    const stepFileKeys = task.steps[stepIndex].files.map((_, fileIndex) => fileKey(task.id, stepIndex, fileIndex))
    setClosedFiles((keys) => {
      const others = keys.filter((key) => !stepFileKeys.includes(key))
      return open ? others : [...others, ...stepFileKeys]
    })
  }

  // "Evet, pushla": pencere kapanır, push başlar. Görev id'si burada sabitlenir;
  // push sürerken başka bir göreve geçilse de sonuç doğru göreve yazılır.
  function handleConfirmPush() {
    setConfirmOpen(false)
    const taskId = task.id
    const stop = startPush(username, projectId, task, (state) => setPushes((all) => ({ ...all, [taskId]: state })))
    stopPushes.current.push(stop)
  }

  // "Vazgeç, önce inceleyeyim": pencere kapanır, incelenmemiş ilk commit varsa ona gidilir.
  function handleReviewFirst() {
    setConfirmOpen(false)
    if (unreviewedSteps.length > 0) {
      goToStep(unreviewedSteps[0])
    }
  }

  const okCount = tasks.filter((t) => t.status === 'ok').length
  const failCount = tasks.length - okCount

  return (
    <div className="cv-completed-page">
      <AppHeader
        projectName={projectName}
        pageTitle="Bitmiş Görevler"
        onProjectClick={onBackToProject}
        extra={
          <>
            <span className="cv-completed-pill">
              <span className="cv-completed-pill-dot cv-completed-pill-dot-ok" aria-hidden="true" />
              {okCount} tamamlandı
            </span>
            <span className="cv-completed-pill">
              <span className="cv-completed-pill-dot cv-completed-pill-dot-fail" aria-hidden="true" />
              {failCount} başarısız
            </span>
          </>
        }
        username={username}
        onLogout={onLogout}
      />

      <TaskTabs
        tasks={tasks}
        selectedIndex={taskIndex}
        pushedTaskIds={tasks.filter((t) => pushes[t.id]?.status === 'ok').map((t) => t.id)}
        onSelect={(index) => goTo(index, firstStepWithChanges(tasks[index]))}
      />

      <StepStrip steps={task.steps} selectedIndex={stepIndex} pushStatus={push.status} onSelect={goToStep} />

      <main className="cv-completed-main">
        <section className="cv-completed-card" aria-labelledby="cv-completed-heading">
          <BranchBand branch={task.branch} baseBranch={task.baseBranch} pushStatus={push.status} />

          {isPushStage ? (
            <PushStage
              task={task}
              push={push}
              visitedSteps={visitedInTask}
              onReviewStep={goToStep}
              onOpenConfirm={() => setConfirmOpen(true)}
            />
          ) : (
            <CommitView
              task={task}
              stepIndex={stepIndex}
              openFiles={task.steps[stepIndex].files.map(
                (_, fileIndex) => !closedFiles.includes(fileKey(task.id, stepIndex, fileIndex)),
              )}
              onToggleFile={toggleFile}
              onSetAllFilesOpen={setAllFilesOpen}
              onPrev={() => goToStep(stepIndex - 1)}
              onNext={() => goToStep(stepIndex + 1)}
            />
          )}
        </section>
      </main>

      {confirmOpen && (
        <PushConfirmDialog
          task={task}
          unreviewedSteps={unreviewedSteps}
          onConfirm={handleConfirmPush}
          onReviewFirst={handleReviewFirst}
          onClose={() => setConfirmOpen(false)}
        />
      )}
    </div>
  )
}
