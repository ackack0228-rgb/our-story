import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Archive } from './Archive'
import type * as ImageResize from '../../lib/imageResize'

const add = vi.fn().mockResolvedValue('id')
const remove = vi.fn().mockResolvedValue(undefined)
const saveReview = vi.fn().mockResolvedValue(undefined)
const setPhoto = vi.fn().mockResolvedValue(undefined)
const base = [
  { id: 'a1', type: 'food', name: '을지로 냉면', rating: 5, note: '최고', date: '2026-01-01', createdBy: 'B', createdAt: null },
  { id: 'a2', type: 'movie', name: '영화A', rating: 3, note: '', date: '2026-01-02', createdBy: 'B', createdAt: null },
  { id: 'a3', type: 'travel', name: '부산', rating: 4, note: '', date: '2026-01-03', createdBy: 'A', createdAt: null },
]
// A 맛집 I made, with its photo.
const pasta = { id: 'a4', type: 'food', name: '연남동 파스타', rating: 4, note: '', date: '2026-01-04', createdBy: 'A', photoUrl: 'https://x/pasta.jpg', createdAt: null }
let items: unknown[] = base
let reviews: unknown[] = []
const resizeImageFileToBlob = vi.fn()

vi.mock('../../hooks/useArchive', () => ({ useArchive: () => ({ items, reviews, loading: false, error: null, add, saveReview, setPhoto, remove }) }))
vi.mock('../../hooks/useReactions', () => ({ useReactions: () => ({ items: [], loading: false, error: null, toggle: vi.fn(), clearFor: vi.fn() }) }))
vi.mock('../../hooks/useComments', () => ({ useComments: () => ({ items: [], loading: false, error: null, add: vi.fn(), remove: vi.fn() }) }))
vi.mock('../../hooks/useSession', () => ({
  useSession: () => ({ me: 'A', settings: { nameA: '갑', nameB: '을', startDate: null } }),
}))
vi.mock('../../lib/imageResize', async () => {
  const actual = await vi.importActual<typeof ImageResize>('../../lib/imageResize')
  return { ...actual, resizeImageFileToBlob: (...args: unknown[]) => resizeImageFileToBlob(...args) }
})

const pickFile = (label: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { files: [new File(['x'], 'food.jpg', { type: 'image/jpeg' })] } })

// The review rows of one person on the shown card.
const rowOf = (who: 'A' | 'B') => document.querySelector(`[data-who="${who}"]`) as HTMLElement

describe('Archive', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    items = base
    reviews = []
    resizeImageFileToBlob.mockResolvedValue(new Blob(['jpeg'], { type: 'image/jpeg' }))
  })

  it('shows only food items by default', () => {
    render(<Archive />)
    expect(screen.getByText('을지로 냉면')).toBeInTheDocument()
    expect(screen.queryByText('영화A')).not.toBeInTheDocument()
  })

  it('switches to movie items when that tab is clicked', async () => {
    render(<Archive />)
    await userEvent.click(screen.getByRole('button', { name: /영화/ }))
    expect(screen.getByText('영화A')).toBeInTheDocument()
  })

  it('shows 여행지 reviews under their own tab', async () => {
    render(<Archive />)
    expect(screen.queryByText('부산')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /여행지/ }))
    expect(screen.getByText('부산')).toBeInTheDocument()
    expect(screen.queryByText('을지로 냉면')).not.toBeInTheDocument()
  })

  it('opens filled in for a bucket list item that was just finished', async () => {
    render(<Archive draft={{ type: 'travel', name: '제주도' }} />)
    expect(screen.getByPlaceholderText(/이름을 입력하세요/)).toHaveValue('제주도')
    expect(screen.getByText(/버킷리스트 완료/)).toBeInTheDocument()
    expect(screen.getByText('부산')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /후기 남기기/ }))
    expect(add).toHaveBeenCalledWith('travel', '제주도', 5, '', null)
    expect(screen.queryByText(/버킷리스트 완료/)).not.toBeInTheDocument()
  })

  it('shows no bucket list hint when opened on its own', () => {
    render(<Archive />)
    expect(screen.queryByText(/버킷리스트 완료/)).not.toBeInTheDocument()
  })

  it('keeps the form folded until asked for', async () => {
    render(<Archive />)
    expect(screen.queryByPlaceholderText(/이름을 입력하세요/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '+ 맛집 후기 쓰기' }))
    expect(screen.getByPlaceholderText(/이름을 입력하세요/)).toBeInTheDocument()
  })

  it('shows each kind as its own keepsake', async () => {
    const { container } = render(<Archive />)
    expect(container.textContent).toContain('2026-01-01 · 맛집')
    await userEvent.click(screen.getByRole('button', { name: /영화/ }))
    expect(container.textContent).toContain('2026.01.02')
    await userEvent.click(screen.getByRole('button', { name: /여행지/ }))
    expect(screen.getByLabelText('2026-01-03')).toHaveTextContent('20261.3')
  })

  it('adds a new item with the selected star rating', async () => {
    render(<Archive />)
    await userEvent.click(screen.getByRole('button', { name: '+ 맛집 후기 쓰기' }))
    await userEvent.type(screen.getByPlaceholderText(/이름을 입력하세요/), '새 맛집')
    await userEvent.click(screen.getAllByRole('button', { name: '★' })[2]) // 3rd star
    await userEvent.click(screen.getByRole('button', { name: /후기 남기기/ }))
    expect(add).toHaveBeenCalledWith('food', '새 맛집', 3, '', null)
  })

  it('adds a record with a photo, on any kind', async () => {
    render(<Archive />)
    await userEvent.click(screen.getByRole('button', { name: /영화/ }))
    await userEvent.click(screen.getByRole('button', { name: '+ 영화 후기 쓰기' }))
    await userEvent.type(screen.getByPlaceholderText(/이름을 입력하세요/), '새 영화')
    pickFile('후기 사진')
    await waitFor(() => expect(screen.getByAltText('고른 사진').getAttribute('src')).toMatch(/^data:image\/jpeg;base64,/))
    await userEvent.click(screen.getByRole('button', { name: /후기 남기기/ }))
    expect(add).toHaveBeenCalledWith('movie', '새 영화', 5, '', expect.stringMatching(/^data:image\/jpeg;base64,/))
  })

  it('prints the photo on the card', () => {
    items = [...base, pasta]
    render(<Archive />)
    expect(screen.getByAltText('연남동 파스타 사진')).toHaveAttribute('src', 'https://x/pasta.jpg')
  })

  it("lets me put a photo on a record the other person made, one that had none", async () => {
    render(<Archive />)
    expect(screen.queryByAltText('을지로 냉면 사진')).not.toBeInTheDocument()
    pickFile('을지로 냉면 사진 고르기')
    await waitFor(() => expect(setPhoto).toHaveBeenCalledWith(items[0], expect.stringMatching(/^data:image\/jpeg;base64,/)))
  })

  it('offers the photo on movies and trips too', async () => {
    render(<Archive />)
    await userEvent.click(screen.getByRole('button', { name: /영화/ }))
    expect(screen.getByLabelText('영화A 사진 고르기')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /여행지/ }))
    expect(screen.getByLabelText('부산 사진 고르기')).toBeInTheDocument()
  })

  it('asks before taking a photo off', async () => {
    items = [pasta]
    render(<Archive />)
    await userEvent.click(screen.getByRole('button', { name: '사진 빼기' }))
    expect(setPhoto).not.toHaveBeenCalled()
    await userEvent.click(within(screen.getByRole('group', { name: '삭제 확인' })).getByRole('button', { name: '삭제' }))
    expect(setPhoto).toHaveBeenCalledWith(pasta, null)
  })

  it('says so when the photo cannot be saved', async () => {
    setPhoto.mockRejectedValueOnce(new Error('offline'))
    render(<Archive />)
    pickFile('을지로 냉면 사진 고르기')
    expect(await screen.findByText('사진을 올리지 못했어요. 다시 시도해주세요.')).toBeInTheDocument()
  })

  it('shows an error message when adding fails', async () => {
    add.mockRejectedValueOnce(new Error('denied'))
    render(<Archive />)
    await userEvent.click(screen.getByRole('button', { name: '+ 맛집 후기 쓰기' }))
    await userEvent.type(screen.getByPlaceholderText(/이름을 입력하세요/), '새 맛집')
    await userEvent.click(screen.getByRole('button', { name: /후기 남기기/ }))
    expect(await screen.findByText(/추가하지 못했어요/)).toBeInTheDocument()
  })

  it('asks before deleting a review', async () => {
    render(<Archive />)
    await userEvent.click(screen.getByRole('button', { name: '삭제' }))
    expect(remove).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: '취소' }))
    expect(screen.queryByText('정말 삭제할까요?')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '삭제' }))
    await userEvent.click(screen.getByRole('group', { name: '삭제 확인' }).querySelector('button:last-child')!)
    expect(remove).toHaveBeenCalledWith('a1')
  })

  it("shows each person's stars apart, marks the one still to rate, and averages what is there", () => {
    render(<Archive />)
    expect(within(rowOf('B')).getByText('을')).toBeInTheDocument()
    expect(within(rowOf('B')).getByLabelText('별점 5점')).toBeInTheDocument()
    expect(within(rowOf('B')).getByText('최고')).toBeInTheDocument()
    expect(within(rowOf('A')).getByText('별점 미등록')).toBeInTheDocument()
    expect(screen.getByText(/평균/)).toHaveTextContent('평균 ★ 5.0 · 한 명만 남겼어요')
  })

  it("lets me review the other person's record without touching theirs", async () => {
    render(<Archive />)
    expect(within(rowOf('B')).queryByRole('button')).not.toBeInTheDocument()
    await userEvent.click(within(rowOf('A')).getByRole('button', { name: '+ 내 후기' }))
    const editor = screen.getByRole('group', { name: '내 후기' })
    expect(within(editor).queryByLabelText('기록 이름')).not.toBeInTheDocument()
    await userEvent.click(within(editor).getByRole('button', { name: '4점' }))
    await userEvent.type(within(editor).getByLabelText('내 한줄 후기'), '면이 좋았어')
    await userEvent.click(within(editor).getByRole('button', { name: '저장' }))
    expect(saveReview).toHaveBeenCalledWith(items[0], { rating: 4, note: '면이 좋았어' })
    expect(screen.queryByRole('group', { name: '내 후기' })).not.toBeInTheDocument()
  })

  it("shows both reviews and their average once the second one is in", () => {
    reviews = [{ id: 'a1_A', archiveId: 'a1', who: 'A', rating: 2, note: '좀 짰어', createdAt: 1 }]
    render(<Archive />)
    expect(within(rowOf('A')).getByLabelText('별점 2점')).toBeInTheDocument()
    expect(within(rowOf('A')).getByText('좀 짰어')).toBeInTheDocument()
    expect(within(rowOf('A')).getByRole('button', { name: '수정' })).toBeInTheDocument()
    expect(within(rowOf('B')).getByLabelText('별점 5점')).toBeInTheDocument()
    expect(screen.getByText(/둘의 평균/)).toHaveTextContent('둘의 평균 ★ 3.5')
    expect(screen.getByText(/둘의 평균/)).not.toHaveTextContent('한 명만')
  })

  it('lets the maker edit their own stars, words and the name, starting from what they wrote', async () => {
    render(<Archive />)
    await userEvent.click(screen.getByRole('button', { name: /여행지/ }))
    await userEvent.click(within(rowOf('A')).getByRole('button', { name: '수정' }))
    const editor = screen.getByRole('group', { name: '내 후기' })
    expect(within(editor).getByLabelText('기록 이름')).toHaveValue('부산')
    expect(within(editor).getByRole('button', { name: '4점' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.clear(within(editor).getByLabelText('기록 이름'))
    await userEvent.type(within(editor).getByLabelText('기록 이름'), '부산 해운대')
    await userEvent.click(within(editor).getByRole('button', { name: '5점' }))
    await userEvent.click(within(editor).getByRole('button', { name: '저장' }))
    expect(saveReview).toHaveBeenCalledWith(items[2], { rating: 5, note: '', name: '부산 해운대' })
  })

  it('keeps the editor open with a message when saving fails', async () => {
    saveReview.mockRejectedValueOnce(new Error('offline'))
    render(<Archive />)
    await userEvent.click(within(rowOf('A')).getByRole('button', { name: '+ 내 후기' }))
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    expect(await screen.findByText(/저장하지 못했어요/)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: '내 후기' })).toBeInTheDocument()
  })

  it('points to the record that is already there instead of starting a copy', async () => {
    render(<Archive />)
    await userEvent.click(screen.getByRole('button', { name: '+ 맛집 후기 쓰기' }))
    await userEvent.type(screen.getByPlaceholderText(/이름을 입력하세요/), '을지로  냉면')
    await userEvent.click(screen.getByRole('button', { name: '거기에 내 후기 남기기' }))
    expect(screen.queryByPlaceholderText(/이름을 입력하세요/)).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: '내 후기' })).toBeInTheDocument()
  })
})
