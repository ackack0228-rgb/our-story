import { Fragment, useState } from 'react'
import { useMeals } from '../../hooks/useMeals'
import { useReactions } from '../../hooks/useReactions'
import { useComments } from '../../hooks/useComments'
import { useSession } from '../../hooks/useSession'
import { Segmented } from '../../components/Segmented'
import { ConfirmDelete } from '../../components/ConfirmDelete'
import { PlaceSocial } from '../record/PlaceSocial'
import { PhotoField } from '../../components/PhotoField'
import { MEAL_KINDS, MEAL_MEMO_MAX, mealDayLabel, mealKindLabel, mealTitle, sortMeals, type Meal, type MealInput, type MealKind } from '../../lib/meals'
import { todayLocalISODate } from '../../lib/date'
import styles from './MealLog.module.css'

type Filter = 'all' | MealKind

const FILTERS: { key: Filter; label: string }[] = [{ key: 'all', label: '전체' }, ...MEAL_KINDS]

// Everyday meals — 집밥, 외식, 간식 — as photos with a line each. Kept apart from 후기: no stars, no
// restaurant to name, just what we ate. Both see everything; only the one who posted a meal can change it.
export function MealLog() {
  const { items, add, update, remove, error: loadError } = useMeals()
  const reactions = useReactions()
  const comments = useComments()
  const { me, settings } = useSession()
  const [filter, setFilter] = useState<Filter>('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const shown = sortMeals(items).filter((m) => filter === 'all' || m.kind === filter)
  const today = todayLocalISODate()

  async function handleRemove(meal: Meal) {
    setDeleting(true)
    try {
      await remove(meal)
      setConfirmId(null)
      setError(null)
    } catch {
      setError('삭제하지 못했어요. 다시 시도해주세요.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <p className={styles.lead}>맛집 후기가 아니어도 괜찮아요. 오늘 먹은 걸 사진 한 장으로 남겨요.</p>
      <Segmented options={FILTERS} active={filter} onChange={setFilter} />

      {formOpen ? (
        <MealForm
          meal={null}
          initialKind={filter === 'all' ? 'home' : filter}
          onCancel={() => setFormOpen(false)}
          onSave={async (input, photo) => {
            await add(photo!, input)
            setFormOpen(false)
          }}
        />
      ) : (
        <button className={styles.openForm} onClick={() => setFormOpen(true)}>+ 식사 사진 올리기</button>
      )}

      {(loadError || error) && <div className={styles.error}>{loadError || error}</div>}

      {shown.length === 0 && (
        <div className={styles.empty}>
          {filter === 'all' ? '아직 올린 식사 사진이 없어요' : `아직 올린 ${mealKindLabel(filter)} 사진이 없어요`}
        </div>
      )}

      {shown.map((meal, i) => {
        const mine = meal.createdBy === me
        // Sorted newest day first, so a new day starts wherever the date changes.
        const heading = (i === 0 || shown[i - 1].date !== meal.date) && (
          <h3 className={styles.day}>{mealDayLabel(meal.date, today)}</h3>
        )
        if (mine && editingId === meal.id) {
          return (
            <Fragment key={meal.id}>
            {heading}
            <MealForm
              meal={meal}
              initialKind={meal.kind}
              onCancel={() => setEditingId(null)}
              onSave={async (input, photo) => {
                await update(meal, input, photo)
                setEditingId(null)
              }}
            />
            </Fragment>
          )
        }
        return (
          <Fragment key={meal.id}>
          {heading}
          <article className={`${styles.card} ${mine ? styles.mine : ''}`}>
            <div className={styles.frame}>
              <img className={styles.photo} src={meal.photoUrl} alt={mealTitle(meal)} loading="lazy" />
            </div>
            <div className={styles.meta}>
              <span className={styles.kind}>{mealKindLabel(meal.kind)}</span>
              <span className={styles.author}>{meal.createdBy === 'A' ? settings.nameA : settings.nameB}</span>
              {mine && (
                <span className={styles.actions}>
                  <button className={styles.edit} onClick={() => { setConfirmId(null); setEditingId(meal.id) }}>수정</button>
                  <button className={styles.del} onClick={() => setConfirmId(meal.id)} aria-label="삭제">✕</button>
                </span>
              )}
            </div>
            {meal.memo && <div className={styles.memo}>{meal.memo}</div>}
            {confirmId === meal.id && (
              <ConfirmDelete busy={deleting} onConfirm={() => handleRemove(meal)} onCancel={() => setConfirmId(null)} />
            )}
            <PlaceSocial
              place={{ id: meal.id, name: mealTitle(meal) }}
              reactions={reactions.items}
              comments={comments.items}
              onReact={(target, key) => reactions.toggle({ id: target.id, title: target.name }, key)}
              onComment={comments.add}
              onDeleteComment={comments.remove}
            />
          </article>
          </Fragment>
        )
      })}
    </div>
  )
}

interface FormProps {
  /** null for a new meal. */
  meal: Meal | null
  initialKind: MealKind
  onCancel: () => void
  /** photo: the newly picked picture as a data URL, or null when an existing meal keeps its own. */
  onSave: (input: MealInput, photo: string | null) => Promise<void>
}

function MealForm({ meal, initialKind, onCancel, onSave }: FormProps) {
  const [photo, setPhoto] = useState<string | null>(null)
  const [kind, setKind] = useState<MealKind>(initialKind)
  const [memo, setMemo] = useState(meal?.memo ?? '')
  const [date, setDate] = useState(meal?.date ?? todayLocalISODate())
  const [processing, setProcessing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const preview = photo ?? meal?.photoUrl ?? null

  async function save() {
    if (!preview) {
      setError('사진을 골라 주세요.')
      return
    }
    if (!date) {
      setError('날짜를 골라 주세요.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave({ kind, memo, date }, photo)
    } catch {
      setError('저장하지 못했어요. 다시 시도해주세요.')
      setSaving(false)
    }
  }

  return (
    <div className={styles.form} role="group" aria-label={meal ? '식사 기록 수정' : '새 식사 기록'}>
      <PhotoField preview={preview} onChange={setPhoto} onBusyChange={setProcessing} label="식사 사진" />

      <div className={styles.fieldLabel}>무엇을 먹었나요</div>
      <div className={styles.kinds}>
        {MEAL_KINDS.map((k) => (
          <button key={k.key} aria-pressed={kind === k.key} onClick={() => setKind(k.key)}>{k.label}</button>
        ))}
      </div>

      <div className={styles.fieldLabel}>날짜</div>
      <input className={styles.input} type="date" aria-label="날짜" value={date} onChange={(e) => setDate(e.target.value)} />

      <div className={styles.fieldLabel}>한 줄 메모</div>
      <input
        className={styles.input}
        aria-label="한 줄 메모"
        placeholder="예: 엄마표 김치찌개 (선택)"
        maxLength={MEAL_MEMO_MAX}
        value={memo}
        onChange={(e) => setMemo(e.target.value)}
      />

      {error && <div className={styles.formError}>{error}</div>}
      <div className={styles.formActions}>
        <button className={styles.cancelBtn} onClick={onCancel} disabled={saving}>닫기</button>
        <button className={styles.addBtn} onClick={save} disabled={saving || processing}>{meal ? '저장' : '올리기'}</button>
      </div>
    </div>
  )
}
