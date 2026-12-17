// 일상 식사: everyday meal photos with a one-line memo. Not a 후기 — no stars, no restaurant needed.
import type { Who } from '../../supabase/functions/_shared/rules'
import { ISO_DATE } from './isoDate'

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

/** What a meal is called in comment and reaction notifications: its memo, or else its kind. */
export function mealTitle(meal: Pick<Meal, 'kind' | 'memo'>): string {
  return meal.memo.trim().slice(0, 20) || mealKindLabel(meal.kind)
}
