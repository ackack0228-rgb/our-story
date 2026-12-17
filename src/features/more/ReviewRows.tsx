import { useState } from 'react'
import { useSession } from '../../hooks/useSession'
import type { ReviewInput } from '../../hooks/useArchive'
import { REVIEW_NOTE_MAX, averageRating, reviewOf, type ArchiveItem, type PersonalReview, type Review } from '../../lib/archive'
import type { Who } from '../../../supabase/functions/_shared/rules'
import styles from './ReviewRows.module.css'

interface Props {
  item: ArchiveItem
  reviews: Review[]
  /** My editor is open on this record. */
  editing: boolean
  onEdit: (open: boolean) => void
  onSave: (item: ArchiveItem, input: ReviewInput) => Promise<void>
}

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n)

// Both people's stars and words on one record, side by side, then their average. Only my own row
// has a button; the other person's is read-only here and in useArchive.
export function ReviewRows({ item, reviews, editing, onEdit, onSave }: Props) {
  const { me, settings } = useSession()
  const average = averageRating(item, reviews)

  return (
    <div className={styles.reviews}>
      {(['A', 'B'] as Who[]).map((who) => {
        const review = reviewOf(item, reviews, who)
        const mine = who === me
        const name = who === 'A' ? settings.nameA : settings.nameB
        if (mine && editing) {
          return (
            <ReviewEditor
              key={who}
              initial={review}
              recordName={item.createdBy === me ? item.name : null}
              onCancel={() => onEdit(false)}
              onSave={async (input) => { await onSave(item, input); onEdit(false) }}
            />
          )
        }
        return (
          <div key={who} className={`${styles.person} ${mine ? styles.mine : ''}`} data-who={who}>
            <div className={styles.line}>
              <b className={styles.who}>{name}</b>
              {mine && <span className={styles.me}>나</span>}
              {review
                ? <span className={styles.stars} aria-label={`별점 ${review.rating}점`}>{stars(review.rating)}</span>
                : <span className={styles.none}>별점 미등록</span>}
              {mine && (
                <button className={styles.action} onClick={() => onEdit(true)}>
                  {review ? '수정' : '+ 내 후기'}
                </button>
              )}
            </div>
            {review?.note && <div className={styles.note}>{review.note}</div>}
            {!review && !mine && <div className={styles.waiting}>아직 후기를 남기지 않았어요</div>}
          </div>
        )
      })}
      <div className={styles.average}>
        {average
          ? average.count === 2
            ? <>둘의 평균 <b>★ {average.value.toFixed(1)}</b></>
            : <>평균 <b>★ {average.value.toFixed(1)}</b><span className={styles.partial}> · 한 명만 남겼어요</span></>
          : <span className={styles.partial}>아직 별점이 없어요</span>}
      </div>
    </div>
  )
}

interface EditorProps {
  initial: PersonalReview | null
  /** The record's name when I made it — then I may rename it here too. */
  recordName: string | null
  onCancel: () => void
  onSave: (input: ReviewInput) => Promise<void>
}

function ReviewEditor({ initial, recordName, onCancel, onSave }: EditorProps) {
  const [rating, setRating] = useState(initial?.rating ?? 5)
  const [note, setNote] = useState(initial?.note ?? '')
  const [name, setName] = useState(recordName ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    if (busy) return
    if (recordName !== null && name.trim() === '') {
      setError('이름을 적어 주세요.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSave({ rating, note, ...(recordName !== null ? { name } : {}) })
    } catch {
      setError('저장하지 못했어요. 다시 시도해주세요.')
      setBusy(false)
    }
  }

  return (
    <div className={styles.editor} role="group" aria-label="내 후기">
      {recordName !== null && (
        <>
          <div className={styles.label}>이름</div>
          <input className={styles.input} aria-label="기록 이름" value={name} onChange={(e) => setName(e.target.value)} />
        </>
      )}
      <div className={styles.label}>내 별점</div>
      <div className={styles.starRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            aria-label={`${n}점`}
            aria-pressed={n === rating}
            className={`${styles.star} ${n <= rating ? styles.filled : ''}`}
            onClick={() => setRating(n)}
          >★</button>
        ))}
      </div>
      <div className={styles.label}>내 한줄 후기</div>
      <input
        className={styles.input}
        aria-label="내 한줄 후기"
        placeholder="한줄 후기 (선택)"
        maxLength={REVIEW_NOTE_MAX}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {error && <div className={styles.error}>{error}</div>}
      <div className={styles.actions}>
        <button className={styles.cancel} onClick={onCancel} disabled={busy}>취소</button>
        <button className={styles.save} onClick={save} disabled={busy}>저장</button>
      </div>
    </div>
  )
}
