import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MealLog } from './MealLog'
import type * as ImageResize from '../../lib/imageResize'

const add = vi.fn()
const update = vi.fn()
const remove = vi.fn()
let items: unknown[] = []
const resizeImageFileToBlob = vi.fn()

vi.mock('../../hooks/useMeals', () => ({ useMeals: () => ({ items, loading: false, error: null, add, update, remove }) }))
vi.mock('../../hooks/useReactions', () => ({ useReactions: () => ({ items: [], loading: false, error: null, toggle: vi.fn(), clearFor: vi.fn() }) }))
vi.mock('../../hooks/useComments', () => ({ useComments: () => ({ items: [], loading: false, error: null, add: vi.fn(), remove: vi.fn() }) }))
vi.mock('../../hooks/useSession', () => ({
  useSession: () => ({ me: 'A', settings: { nameA: '갑', nameB: '을', startDate: null } }),
}))
vi.mock('../../lib/date', () => ({ todayLocalISODate: () => '2026-12-18' }))
vi.mock('../../lib/imageResize', async () => {
  const actual = await vi.importActual<typeof ImageResize>('../../lib/imageResize')
  return { ...actual, resizeImageFileToBlob: (...args: unknown[]) => resizeImageFileToBlob(...args) }
})

const mine = { id: 'm1', photoUrl: 'https://x/1.jpg', kind: 'home', memo: '김치찌개', date: '2026-12-17', createdBy: 'A', createdAt: 1 }
const theirs = { id: 'm2', photoUrl: 'https://x/2.jpg', kind: 'snack', memo: '붕어빵', date: '2026-12-18', createdBy: 'B', createdAt: 2 }

const card = (memo: string) => screen.getByText(memo).closest('article') as HTMLElement

async function pickPhoto() {
  const input = screen.getByLabelText('식사 사진') as HTMLInputElement
  fireEvent.change(input, { target: { files: [new File(['x'], 'meal.jpg', { type: 'image/jpeg' })] } })
  await waitFor(() => expect(screen.getByAltText('고른 사진').getAttribute('src')).toMatch(/^data:image\/jpeg;base64,/))
}

describe('MealLog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    items = [mine, theirs]
    add.mockResolvedValue(undefined)
    update.mockResolvedValue(undefined)
    remove.mockResolvedValue(undefined)
    resizeImageFileToBlob.mockResolvedValue(new Blob(['jpeg'], { type: 'image/jpeg' }))
  })

  it('shows both people’s meals, newest first, each with who posted it', () => {
    render(<MealLog />)
    const memos = screen.getAllByRole('article').map((a) => within(a).getByRole('img').getAttribute('alt'))
    expect(memos).toEqual(['붕어빵', '김치찌개'])
    expect(within(card('붕어빵')).getByText('을')).toBeInTheDocument()
    expect(within(card('김치찌개')).getByText('갑')).toBeInTheDocument()
  })

  it('offers 수정 and 삭제 only on my own meals', () => {
    render(<MealLog />)
    expect(within(card('김치찌개')).getByRole('button', { name: '수정' })).toBeInTheDocument()
    expect(within(card('김치찌개')).getByRole('button', { name: '삭제' })).toBeInTheDocument()
    expect(within(card('붕어빵')).queryByRole('button', { name: '수정' })).not.toBeInTheDocument()
    expect(within(card('붕어빵')).queryByRole('button', { name: '삭제' })).not.toBeInTheDocument()
  })

  it('filters by kind', async () => {
    render(<MealLog />)
    await userEvent.click(screen.getByRole('button', { name: '간식' }))
    expect(screen.getByText('붕어빵')).toBeInTheDocument()
    expect(screen.queryByText('김치찌개')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '외식' }))
    expect(screen.getByText('아직 올린 외식 사진이 없어요')).toBeInTheDocument()
  })

  it('uploads a photo with its kind, date and memo', async () => {
    render(<MealLog />)
    await userEvent.click(screen.getByRole('button', { name: '+ 식사 사진 올리기' }))
    const form = screen.getByRole('group', { name: '새 식사 기록' })
    expect(within(form).getByLabelText('날짜')).toHaveValue('2026-12-18')
    await pickPhoto()
    await userEvent.click(within(form).getByRole('button', { name: '외식' }))
    await userEvent.type(within(form).getByLabelText('한 줄 메모'), '회사 앞 국수')
    await userEvent.click(within(form).getByRole('button', { name: '올리기' }))
    expect(add).toHaveBeenCalledWith(expect.stringMatching(/^data:image\/jpeg;base64,/), { kind: 'out', memo: '회사 앞 국수', date: '2026-12-18' })
    await waitFor(() => expect(screen.queryByRole('group', { name: '새 식사 기록' })).not.toBeInTheDocument())
  })

  it('asks for a photo before uploading', async () => {
    render(<MealLog />)
    await userEvent.click(screen.getByRole('button', { name: '+ 식사 사진 올리기' }))
    await userEvent.click(screen.getByRole('button', { name: '올리기' }))
    expect(screen.getByText('사진을 골라 주세요.')).toBeInTheDocument()
    expect(add).not.toHaveBeenCalled()
  })

  it('edits my meal starting from what it says, keeping the photo unless a new one is picked', async () => {
    render(<MealLog />)
    await userEvent.click(within(card('김치찌개')).getByRole('button', { name: '수정' }))
    const form = screen.getByRole('group', { name: '식사 기록 수정' })
    expect(within(form).getByLabelText('한 줄 메모')).toHaveValue('김치찌개')
    expect(within(form).getByRole('button', { name: '집밥' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.clear(within(form).getByLabelText('한 줄 메모'))
    await userEvent.type(within(form).getByLabelText('한 줄 메모'), '된장찌개')
    await userEvent.click(within(form).getByRole('button', { name: '저장' }))
    expect(update).toHaveBeenCalledWith(mine, { kind: 'home', memo: '된장찌개', date: '2026-12-17' }, null)
  })

  it('shows an error and keeps the form when the upload fails', async () => {
    add.mockRejectedValueOnce(new Error('offline'))
    render(<MealLog />)
    await userEvent.click(screen.getByRole('button', { name: '+ 식사 사진 올리기' }))
    await pickPhoto()
    await userEvent.click(screen.getByRole('button', { name: '올리기' }))
    expect(await screen.findByText(/저장하지 못했어요/)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: '새 식사 기록' })).toBeInTheDocument()
  })

  it('asks before deleting my meal', async () => {
    render(<MealLog />)
    await userEvent.click(within(card('김치찌개')).getByRole('button', { name: '삭제' }))
    expect(remove).not.toHaveBeenCalled()
    await userEvent.click(within(screen.getByRole('group', { name: '삭제 확인' })).getByRole('button', { name: '삭제' }))
    expect(remove).toHaveBeenCalledWith(mine)
  })
})
