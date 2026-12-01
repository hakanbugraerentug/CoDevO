import type { CompletedTask } from './completedTasks'
import { countTaskLines } from './diffStats'
import './TaskTabs.css'

type TaskTabsProps = {
  tasks: CompletedTask[]
  /** Seçili görevin tasks içindeki sırası. */
  selectedIndex: number
  /** Push'u başarıyla biten görevlerin id'leri; sekmelerinde "Push edildi" rozeti çıkar. */
  pushedTaskIds: string[]
  /** Bir sekmeye tıklanınca o görevin sırasıyla çağrılır. */
  onSelect: (index: number) => void
}

/**
 * Sayfanın ilk sırası: her bitmiş görev için bir sekme. Sığmazsa yatayda kaydırılır.
 * Sekmede görevin sonucu (yeşil tik / kırmızı çarpı), başlığı, zamanı, adım sayısı ve
 * eklenen/silinen satır toplamı görünür.
 * Değerler Bitmiş Görevler tasarımından (BitmisGorevler.dc.html).
 */
export default function TaskTabs({ tasks, selectedIndex, pushedTaskIds, onSelect }: TaskTabsProps) {
  return (
    <div className="cv-task-tabs-bar">
      <div className="cv-task-tabs" role="tablist" aria-label="Bitmiş görevler">
        {tasks.map((task, index) => {
          const ok = task.status === 'ok'
          const counts = countTaskLines(task)
          return (
            <button
              key={task.id}
              className="cv-task-tab"
              type="button"
              role="tab"
              aria-selected={index === selectedIndex}
              onClick={() => onSelect(index)}
            >
              <span className="cv-task-tab-row">
                <span className={`cv-task-tab-status ${ok ? 'cv-task-tab-status-ok' : 'cv-task-tab-status-fail'}`}>
                  {ok ? (
                    // Tik
                    <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M5 12.5l4.5 4.5L19 7.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    // Çarpı
                    <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M6 6l12 12M18 6L6 18"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3.4"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}
                </span>
                {/* İkonlar ekran okuyucuya görünmediği için sonuç ayrıca yazıyla söylenir. */}
                <span className="cv-sr-only">{ok ? 'Tamamlandı:' : 'Başarısız:'}</span>
                <span className="cv-task-tab-title">{task.title}</span>
                {pushedTaskIds.includes(task.id) && (
                  <span className="cv-task-tab-pushed">
                    {/* Yukarı ok */}
                    <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M12 19V5M5 12l7-7 7 7"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    Push edildi
                  </span>
                )}
              </span>
              <span className="cv-task-tab-meta">
                <span>{task.time}</span>
                <span aria-hidden="true">·</span>
                <span>{task.steps.length} adım</span>
                <span className="cv-completed-adds">+{counts.adds}</span>
                <span className="cv-completed-dels">−{counts.dels}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
