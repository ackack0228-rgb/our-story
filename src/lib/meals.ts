// 일상 식사: everyday meal photos with a one-line memo. Not a 후기 — no stars, no restaurant needed.
import type { Who } from '../../supabase/functions/_shared/rules'
import { ISO_DATE } from './isoDate'
import { WEEKDAYS } from './events'

export type MealKind = 'home' | 'out' | 'snack'

export const MEAL_KINDS: { key: MealKind; label: string }[] = [
  { key: 'home', label: '집밥' },
  { key: 'out', label: '외식' },
  { key: 'snack', label: '간식' },
]

export const MEAL_MEMO_MAX = 100

export interface Meal {
  id: string
  /** Bucket path in the database; a signed link once loaded. */
  photoUrl: string
  kind: MealKind
  memo: string
  date: string
  createdBy: Who
  createdAt: number
}

export interface MealInput {
  kind: MealKind
  memo: string
  date: string
}

const KIND_LABEL = new Map(MEAL_KINDS.map((k) => [k.key as string, k.label]))

// Rows are free-form JSON. Anything without a photo, a known kind, a date or an author is left out.
export function isMeal(v: unknown): v is Meal {
  const m = v as Partial<Meal> | null
  return !!m && typeof m.photoUrl === 'string' && m.photoUrl !== '' && KIND_LABEL.has(m.kind as string)
    && typeof m.date === 'string' && ISO_DATE.test(m.date) && (m.createdBy === 'A' || m.createdBy === 'B')
}

export function mealKindLabel(kind: MealKind): string {
  return KIND_LABEL.get(kind) ?? ''
}

/** Newest day first; within a day, the latest upload first. */
export function sortMeals(meals: Meal[]): Meal[] {
  return [...meals].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
}

/** The heading over one day's meals: '오늘', '어제', else '12월 20일 토요일' (with the year when it is not this year's). */
export function mealDayLabel(date: string, today: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const [ty, tm, td] = today.split('-').map(Number)
  const day = new Date(y, m - 1, d)
  const daysAgo = Math.round((new Date(ty, tm - 1, td).getTime() - day.getTime()) / 86_400_000)
  if (daysAgo === 0) return '오늘'
  if (daysAgo === 1) return '어제'
  const label = `${m}월 ${d}일 ${WEEKDAYS[day.getDay()]}요일`
  return y === ty ? label : `${y}년 ${label}`
}

/** What a meal is called in comment and reaction notifications: its memo, or else its kind. */
export function mealTitle(meal: Pick<Meal, 'kind' | 'memo'>): string {
  return meal.memo.trim().slice(0, 20) || mealKindLabel(meal.kind)
}
