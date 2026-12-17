import type { BucketCategory } from './bucket'
import type { Who } from '../../supabase/functions/_shared/rules'

export type ArchiveType = 'food' | 'movie' | 'travel'

export const ARCHIVE_TYPES: { key: ArchiveType; label: string }[] = [
  { key: 'food', label: '맛집' },
  { key: 'movie', label: '영화' },
  { key: 'travel', label: '여행지' },
]

/**
 * One 후기 record — a restaurant, a film, a trip — shared by both. Its own rating and note are the
 * review of the person who made it (createdBy); the other person's review is a `reviews` row.
 */
export interface ArchiveItem {
  id: string
  type: ArchiveType
  name: string
  rating: number
  note: string
  date: string
  createdBy?: Who
  /** The record's one photo, shared: either person may set it. Bucket path in the database; a signed link once loaded. */
  photoUrl?: string | null
  createdAt: number
}

export const REVIEW_NOTE_MAX = 200

/** One person's review of a record someone else made. id = `${archiveId}_${who}` (reviewId). */
export interface Review {
  id: string
  archiveId: string
  who: Who
  rating: number
  note: string
  /** The record's name when the review was saved — for the notification line. */
  name?: string
  createdAt: number
}

export interface PersonalReview {
  rating: number
  note: string
}

export const isRating = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5

// Rows are free-form JSON. Anything that is not a whole-star rating of some record by A or B is left out.
export function isReview(v: unknown): v is Review {
  const r = v as Partial<Review> | null
  return !!r && typeof r.archiveId === 'string' && r.archiveId !== '' && (r.who === 'A' || r.who === 'B') && isRating(r.rating)
}

// One id per record and person: each person's review can only ever be one row, written by them.
export function reviewId(archiveId: string, who: Who): string {
  return `${archiveId}_${who}`
}

/** What `who` thought of a record, or null when they have not rated it yet. A `reviews` row wins over the record's own fields. */
export function reviewOf(item: ArchiveItem, reviews: Review[], who: Who): PersonalReview | null {
  const row = reviews.find((r) => r.archiveId === item.id && r.who === who)
  if (row) return { rating: row.rating, note: typeof row.note === 'string' ? row.note : '' }
  if (item.createdBy === who && isRating(item.rating)) return { rating: item.rating, note: typeof item.note === 'string' ? item.note : '' }
  return null
}

/** The mean of the ratings given so far (count says by how many of the two), or null before the first. */
export function averageRating(item: ArchiveItem, reviews: Review[]): { value: number; count: number } | null {
  const ratings = (['A', 'B'] as const).map((who) => reviewOf(item, reviews, who)?.rating).filter(isRating)
  if (ratings.length === 0) return null
  return { value: ratings.reduce((sum, r) => sum + r, 0) / ratings.length, count: ratings.length }
}

/** A record of this kind already under this name (spaces and case aside) — the second person reviews that one instead of making a copy. */
export function findRecord(items: ArchiveItem[], type: ArchiveType, name: string): ArchiveItem | null {
  const key = name.replace(/\s+/g, '').toLowerCase()
  if (key === '') return null
  return items.find((i) => i.type === type && typeof i.name === 'string' && i.name.replace(/\s+/g, '').toLowerCase() === key) ?? null
}

/** What a finished bucket list item hands over to the 후기 form. */
export interface ReviewDraft {
  type: ArchiveType
  name: string
}

const REVIEW_TYPE = new Map<string, ArchiveType>([
  ['food', 'food'],
  ['movie', 'movie'],
  ['destination', 'travel'],
] satisfies [BucketCategory, ArchiveType][])

/** Which kind of 후기 a bucket list category leads to — null for a kind it does not know. */
export function reviewTypeFor(category: string): ArchiveType | null {
  return REVIEW_TYPE.get(category) ?? null
}
