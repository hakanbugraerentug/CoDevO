/*
 * Eklenen / silinen satır sayımı. Sekmelerde, adım kartlarında ve dosya başlıklarında görünen
 * "+12 −3" değerleri buradan gelir. Diff satırlarının biçimi: completedTasks.ts → DiffFile.
 */

import type { CompletedTask, DiffFile, TaskStep } from './completedTasks'

/** Eklenen (adds) ve silinen (dels) satır sayısı. */
export type LineCounts = {
  adds: number
  dels: number
}

/** Tek dosya: '+' ile başlayan satırlar eklenen, '-' ile başlayanlar silinen sayılır. */
export function countFileLines(file: DiffFile): LineCounts {
  let adds = 0
  let dels = 0
  for (const line of file.lines) {
    if (line.startsWith('+')) {
      adds++
    } else if (line.startsWith('-')) {
      dels++
    }
  }
  return { adds, dels }
}

function sumCounts(counts: LineCounts[]): LineCounts {
  return counts.reduce((total, c) => ({ adds: total.adds + c.adds, dels: total.dels + c.dels }), {
    adds: 0,
    dels: 0,
  })
}

/** Bir adımın (commit'in) bütün dosyalarının toplamı. */
export function countStepLines(step: TaskStep): LineCounts {
  return sumCounts(step.files.map(countFileLines))
}

/** Bir görevin bütün adımlarının toplamı. */
export function countTaskLines(task: CompletedTask): LineCounts {
  return sumCounts(task.steps.map(countStepLines))
}
