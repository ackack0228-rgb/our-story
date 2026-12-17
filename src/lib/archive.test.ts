import { describe, it, expect } from 'vitest'
import { averageRating, findRecord, reviewOf, reviewTypeFor, type ArchiveItem, type Review } from './archive'

describe('reviewTypeFor', () => {
  it('sends 맛집, 영화 and 여행지 to their 후기 kind', () => {
    expect(reviewTypeFor('food')).toBe('food')
    expect(reviewTypeFor('movie')).toBe('movie')
    expect(reviewTypeFor('destination')).toBe('travel')
  })

  it('has no 후기 for 도전과제 or an unknown kind', () => {
    expect(reviewTypeFor('challenge')).toBeNull()
    expect(reviewTypeFor('whatever')).toBeNull()
    expect(reviewTypeFor('toString')).toBeNull()
  })
})

// A record from before per-person reviews: B made it, and its rating and note are B's review.
const record: ArchiveItem = { id: 'r1', type: 'food', name: '을지로 냉면', rating: 5, note: '최고', date: '2026-10-09', createdBy: 'B', createdAt: 1 }
const review = (who: 'A' | 'B', rating: number, note = ''): Review => ({ id: `r1_${who}`, archiveId: 'r1', who, rating, note, createdAt: 2 })

describe('reviewOf', () => {
  it("reads the maker's review off the record itself, so older records keep theirs", () => {
    expect(reviewOf(record, [], 'B')).toEqual({ rating: 5, note: '최고' })
  })

  it('has nothing yet for the other person', () => {
    expect(reviewOf(record, [], 'A')).toBeNull()
  })

  it("finds the other person's review in its own row and never mixes the two", () => {
    const reviews = [review('A', 2, '짰어')]
    expect(reviewOf(record, reviews, 'A')).toEqual({ rating: 2, note: '짰어' })
    expect(reviewOf(record, reviews, 'B')).toEqual({ rating: 5, note: '최고' })
  })

  it("ignores another record's reviews", () => {
    expect(reviewOf(record, [{ ...review('A', 4), archiveId: 'r2' }], 'A')).toBeNull()
  })

  it('gives no one the stars of a record whose maker is unknown', () => {
    const anonymous = { ...record, createdBy: undefined }
    expect(reviewOf(anonymous, [], 'A')).toBeNull()
    expect(reviewOf(anonymous, [], 'B')).toBeNull()
  })
})

describe('averageRating', () => {
  it('averages both people once both have rated', () => {
    expect(averageRating(record, [review('A', 2)])).toEqual({ value: 3.5, count: 2 })
  })

  it("is one person's rating, counted as one, until the other rates", () => {
    expect(averageRating(record, [])).toEqual({ value: 5, count: 1 })
  })

  it('is null before anyone has rated', () => {
    expect(averageRating({ ...record, createdBy: undefined }, [])).toBeNull()
  })
})

describe('findRecord', () => {
  it('finds a record of the same kind whatever the spacing or case', () => {
    expect(findRecord([record], 'food', ' 을지로냉면 ')?.id).toBe('r1')
    expect(findRecord([{ ...record, name: 'Cafe Nook' }], 'food', 'cafe nook')?.id).toBe('r1')
  })

  it('does not match another kind, another name, or an empty name', () => {
    expect(findRecord([record], 'movie', '을지로 냉면')).toBeNull()
    expect(findRecord([record], 'food', '을지로 국밥')).toBeNull()
    expect(findRecord([record], 'food', '   ')).toBeNull()
  })
})
