import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useArchive } from './useArchive'
import { createItem, deleteItem, discardUpload, listItems, patchItem, putItem, uploadImage } from '../lib/api'
import type { ArchiveItem } from '../lib/archive'

const refreshArchive = vi.fn()
const refreshReviews = vi.fn()
let reviewRows: unknown[] = []

vi.mock('./useCollection', () => ({
  useCollection: (name: string) => name === 'reviews'
    ? { items: reviewRows, loading: false, error: null, refresh: refreshReviews }
    : { items: [], loading: false, error: null, refresh: refreshArchive },
}))
vi.mock('./useSession', () => ({ useSession: () => ({ me: 'A' }) }))
vi.mock('../lib/api', () => ({
  createItem: vi.fn(),
  patchItem: vi.fn(),
  putItem: vi.fn(),
  deleteItem: vi.fn(),
  listItems: vi.fn(),
  uploadImage: vi.fn(),
  discardUpload: vi.fn(),
}))
vi.mock('../lib/date', () => ({ todayLocalISODate: () => '2026-12-18' }))

const PHOTO = 'data:image/jpeg;base64,AAA'

const theirs: ArchiveItem = { id: 'r1', type: 'food', name: '국밥집', rating: 5, note: '최고', date: '2026-12-01', createdBy: 'B', createdAt: 1 }
const mine: ArchiveItem = { ...theirs, id: 'r2', createdBy: 'A' }

describe('useArchive', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    reviewRows = []
    vi.mocked(patchItem).mockResolvedValue({})
    vi.mocked(putItem).mockResolvedValue({})
    vi.mocked(deleteItem).mockResolvedValue(undefined)
    vi.mocked(listItems).mockResolvedValue([])
    vi.mocked(createItem).mockResolvedValue({})
    vi.mocked(uploadImage).mockResolvedValue('new.jpg')
    vi.mocked(discardUpload).mockResolvedValue(undefined)
  })

  it('saves a 맛집 with its photo, and takes the upload back when the save fails', async () => {
    const { result } = renderHook(() => useArchive())
    await result.current.add('food', '파스타', 4, '', PHOTO)
    expect(createItem).toHaveBeenCalledWith('archive', { type: 'food', name: '파스타', rating: 4, note: '', date: '2026-12-18', createdBy: 'A', photoUrl: 'new.jpg' })
    vi.mocked(createItem).mockRejectedValueOnce(new Error('offline'))
    await expect(result.current.add('food', '파스타', 4, '', PHOTO)).rejects.toThrow()
    expect(discardUpload).toHaveBeenCalledWith('new.jpg')
  })

  it("puts a photo on the other person's record, writing only the photo", async () => {
    const { result } = renderHook(() => useArchive())
    await result.current.setPhoto(theirs, PHOTO)
    expect(patchItem).toHaveBeenCalledWith('archive', 'r1', { photoUrl: 'new.jpg' })
    expect(discardUpload).not.toHaveBeenCalled()
    expect(refreshArchive).toHaveBeenCalled()
  })

  it('swaps a photo and lets the old file go only after the save', async () => {
    const { result } = renderHook(() => useArchive())
    await result.current.setPhoto({ ...mine, photoUrl: 'https://signed/old.jpg' }, PHOTO)
    expect(patchItem).toHaveBeenCalledWith('archive', 'r2', { photoUrl: 'new.jpg' })
    expect(discardUpload).toHaveBeenCalledWith('https://signed/old.jpg')
    expect(discardUpload).not.toHaveBeenCalledWith('new.jpg')
  })

  it('takes a photo off', async () => {
    const { result } = renderHook(() => useArchive())
    await result.current.setPhoto({ ...theirs, photoUrl: 'https://signed/old.jpg' }, null)
    expect(uploadImage).not.toHaveBeenCalled()
    expect(patchItem).toHaveBeenCalledWith('archive', 'r1', { photoUrl: null })
    expect(discardUpload).toHaveBeenCalledWith('https://signed/old.jpg')
  })

  it('keeps the old photo and drops the new upload when the save fails', async () => {
    vi.mocked(patchItem).mockRejectedValueOnce(new Error('offline'))
    const { result } = renderHook(() => useArchive())
    await expect(result.current.setPhoto({ ...mine, photoUrl: 'https://signed/old.jpg' }, PHOTO)).rejects.toThrow()
    expect(discardUpload).toHaveBeenCalledWith('new.jpg')
    expect(discardUpload).not.toHaveBeenCalledWith('https://signed/old.jpg')
  })

  it("saves my review of the other person's record in my own row, leaving the record alone", async () => {
    const { result } = renderHook(() => useArchive())
    await result.current.saveReview(theirs, { rating: 3, note: '  국물이 진해  ' })
    expect(putItem).toHaveBeenCalledWith('reviews', 'r1_A', { archiveId: 'r1', who: 'A', rating: 3, note: '국물이 진해', name: '국밥집' })
    expect(patchItem).not.toHaveBeenCalled()
    expect(refreshReviews).toHaveBeenCalled()
  })

  it('updates my review on a record I made in place, name included', async () => {
    const { result } = renderHook(() => useArchive())
    await result.current.saveReview(mine, { rating: 4, note: '다시 갈래', name: ' 국밥집 본점 ' })
    expect(patchItem).toHaveBeenCalledWith('archive', 'r2', { rating: 4, note: '다시 갈래', name: '국밥집 본점' })
    expect(putItem).not.toHaveBeenCalled()
    expect(refreshArchive).toHaveBeenCalled()
  })

  it("will not rename the other person's record", async () => {
    const { result } = renderHook(() => useArchive())
    await expect(result.current.saveReview(theirs, { rating: 3, note: '', name: '다른 이름' })).rejects.toThrow()
    expect(putItem).not.toHaveBeenCalled()
  })

  it('refuses a rating that is not one to five whole stars', async () => {
    const { result } = renderHook(() => useArchive())
    for (const rating of [0, 6, 2.5, Number.NaN]) {
      await expect(result.current.saveReview(theirs, { rating, note: '' })).rejects.toThrow()
    }
    expect(putItem).not.toHaveBeenCalled()
  })

  it('exposes only well-formed review rows', () => {
    reviewRows = [
      { id: 'r1_A', archiveId: 'r1', who: 'A', rating: 4, note: '', createdAt: 1 },
      { id: 'x', archiveId: 'r1', who: 'C', rating: 4, note: '', createdAt: 1 },
      { id: 'y', archiveId: '', who: 'B', rating: 4, note: '', createdAt: 1 },
      { id: 'z', archiveId: 'r1', who: 'B', rating: 9, note: '', createdAt: 1 },
    ]
    const { result } = renderHook(() => useArchive())
    expect(result.current.reviews.map((r) => r.id)).toEqual(['r1_A'])
  })

  it('takes the reviews, comments and reactions of a deleted record with it', async () => {
    vi.mocked(listItems).mockImplementation(async (col: string) => {
      if (col === 'reviews') return [{ id: 'r1_A', archiveId: 'r1' }, { id: 'r9_A', archiveId: 'r9' }]
      if (col === 'comments') return [{ id: 'c1', placeId: 'r1' }]
      return [{ id: 'x1', eventId: 'r1' }, { id: 'x2', eventId: 'e5' }]
    })
    const { result } = renderHook(() => useArchive())
    await result.current.remove('r1')
    await vi.waitFor(() => expect(deleteItem).toHaveBeenCalledTimes(4))
    expect(vi.mocked(deleteItem).mock.calls).toEqual(expect.arrayContaining([
      ['archive', 'r1'], ['reviews', 'r1_A'], ['comments', 'c1'], ['reactions', 'x1'],
    ]))
  })
})
