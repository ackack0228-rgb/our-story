import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useMeals } from './useMeals'
import { createItem, deleteItem, discardUpload, listItems, patchItem, uploadImage } from '../lib/api'
import type { Meal } from '../lib/meals'

const refresh = vi.fn()
let rows: unknown[] = []

vi.mock('./useCollection', () => ({
  useCollection: () => ({ items: rows, loading: false, error: null, refresh }),
}))
vi.mock('./useSession', () => ({ useSession: () => ({ me: 'B' }) }))
vi.mock('../lib/api', () => ({
  createItem: vi.fn(),
  patchItem: vi.fn(),
  deleteItem: vi.fn(),
  listItems: vi.fn(),
  uploadImage: vi.fn(),
  discardUpload: vi.fn(),
}))

const PHOTO = 'data:image/jpeg;base64,AAA'
const myMeal: Meal = { id: 'm1', photoUrl: 'https://signed/old.jpg', kind: 'home', memo: '김치찌개', date: '2026-12-17', createdBy: 'B', createdAt: 1 }
const theirMeal: Meal = { ...myMeal, id: 'm2', createdBy: 'A' }

describe('useMeals', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rows = []
    refresh.mockResolvedValue(undefined)
    vi.mocked(uploadImage).mockResolvedValue('new.jpg')
    vi.mocked(createItem).mockResolvedValue({})
    vi.mocked(patchItem).mockResolvedValue({})
    vi.mocked(deleteItem).mockResolvedValue(undefined)
    vi.mocked(listItems).mockResolvedValue([])
    vi.mocked(discardUpload).mockResolvedValue(undefined)
  })

  it('uploads the photo and saves the meal as mine', async () => {
    const { result } = renderHook(() => useMeals())
    await result.current.add(PHOTO, { kind: 'snack', memo: '  붕어빵  ', date: '2026-12-18' })
    expect(uploadImage).toHaveBeenCalledWith(PHOTO)
    expect(createItem).toHaveBeenCalledWith('meals', { photoUrl: 'new.jpg', kind: 'snack', memo: '붕어빵', date: '2026-12-18', createdBy: 'B' })
    expect(refresh).toHaveBeenCalled()
  })

  it('removes the uploaded photo again when the meal cannot be saved', async () => {
    vi.mocked(createItem).mockRejectedValueOnce(new Error('offline'))
    const { result } = renderHook(() => useMeals())
    await expect(result.current.add(PHOTO, { kind: 'home', memo: '', date: '2026-12-18' })).rejects.toThrow()
    expect(discardUpload).toHaveBeenCalledWith('new.jpg')
  })

  it('edits my meal in place and keeps its photo unless a new one is picked', async () => {
    const { result } = renderHook(() => useMeals())
    await result.current.update(myMeal, { kind: 'out', memo: '외식으로 바꿈', date: '2026-12-16' }, null)
    expect(patchItem).toHaveBeenCalledWith('meals', 'm1', { kind: 'out', memo: '외식으로 바꿈', date: '2026-12-16' })
    expect(uploadImage).not.toHaveBeenCalled()
    expect(discardUpload).not.toHaveBeenCalled()
  })

  it('swaps in a new photo and lets the old file go only after the save', async () => {
    const { result } = renderHook(() => useMeals())
    await result.current.update(myMeal, { kind: 'home', memo: '김치찌개', date: '2026-12-17' }, PHOTO)
    expect(patchItem).toHaveBeenCalledWith('meals', 'm1', { kind: 'home', memo: '김치찌개', date: '2026-12-17', photoUrl: 'new.jpg' })
    expect(discardUpload).toHaveBeenCalledWith('https://signed/old.jpg')
    expect(discardUpload).not.toHaveBeenCalledWith('new.jpg')
  })

  it("will not edit or delete the other person's meal", async () => {
    const { result } = renderHook(() => useMeals())
    await expect(result.current.update(theirMeal, { kind: 'home', memo: 'x', date: '2026-12-17' }, null)).rejects.toThrow()
    await expect(result.current.remove(theirMeal)).rejects.toThrow()
    expect(patchItem).not.toHaveBeenCalled()
    expect(deleteItem).not.toHaveBeenCalled()
  })

  it('deletes my meal along with its comments and reactions', async () => {
    vi.mocked(listItems).mockImplementation(async (col: string) =>
      col === 'comments' ? [{ id: 'c1', placeId: 'm1' }, { id: 'c2', placeId: 'other' }] : [{ id: 'x1', eventId: 'm1' }])
    const { result } = renderHook(() => useMeals())
    await result.current.remove(myMeal)
    await vi.waitFor(() => expect(deleteItem).toHaveBeenCalledTimes(3))
    expect(vi.mocked(deleteItem).mock.calls).toEqual(expect.arrayContaining([['meals', 'm1'], ['comments', 'c1'], ['reactions', 'x1']]))
  })

  it('leaves out rows that are not a meal', () => {
    rows = [
      myMeal,
      { ...myMeal, id: 'no-photo', photoUrl: '' },
      { ...myMeal, id: 'bad-kind', kind: 'dessert' },
      { ...myMeal, id: 'no-author', createdBy: undefined },
    ]
    const { result } = renderHook(() => useMeals())
    expect(result.current.items.map((m) => m.id)).toEqual(['m1'])
  })
})
