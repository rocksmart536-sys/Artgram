import { getSettings } from './settings'

// « Reprendre la lecture » : dernier chapitre ouvert de chaque série, retenu sur l'appareil.
export type Progress = { workId: number; chapterId: number; position: number; title: string; kind: string; cover: string | null; at: number }
const KEY = 'artgram:progress'

function read(): Record<string, Progress> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
}

export function saveProgress(p: Omit<Progress, 'at'>) {
  if (!getSettings().remember) return
  const all = read()
  all[p.workId] = { ...p, at: Date.now() }
  const keep = Object.values(all).sort((a, b) => b.at - a.at).slice(0, 30)
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep.map(x => [x.workId, x])))) } catch { /* ignoré */ }
}

export const getProgress = (workId: number): Progress | null => read()[workId] ?? null
export const recentProgress = (n = 10): Progress[] => Object.values(read()).sort((a, b) => b.at - a.at).slice(0, n)
