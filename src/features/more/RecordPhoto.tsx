import { useState } from 'react'
import { ConfirmDelete } from '../../components/ConfirmDelete'
import { blobToDataUrl, resizeImageFileToBlob } from '../../lib/imageResize'
import type { ArchiveItem } from '../../lib/archive'
import styles from './RecordPhoto.module.css'

interface Props {
  item: ArchiveItem
  /** photo: a resized picture as a data URL, or null to take it off. */
  onChange: (item: ArchiveItem, photo: string | null) => Promise<void>
}

// A 후기 record's one photo, right on its card. Either of us can put one on, swap it or take it off —
// records written before photos existed included — and it saves as soon as a picture is picked.
export function RecordPhoto({ item, onChange }: Props) {
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(photo: () => Promise<string | null>, failure: string) {
    setBusy(true)
    setError(null)
    try {
      await onChange(item, await photo())
      setConfirming(false)
    } catch {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Cleared now so picking the same file again after a failure still fires a change.
    e.target.value = ''
    if (!file) return
    void run(async () => blobToDataUrl(await resizeImageFileToBlob(file)), '사진을 올리지 못했어요. 다시 시도해주세요.')
  }

  return (
    <div className={styles.wrap}>
      {item.photoUrl && <img className={styles.photo} src={item.photoUrl} alt={`${item.name} 사진`} loading="lazy" />}
      <div className={styles.actions}>
        {busy ? (
          <span className={styles.status}>사진을 저장하는 중…</span>
        ) : (
          <>
            <label className={styles.btn}>
              📷 {item.photoUrl ? '사진 바꾸기' : '사진 넣기'}
              <input type="file" accept="image/*" aria-label={`${item.name} 사진 고르기`} onChange={pick} hidden />
            </label>
            {item.photoUrl && <button className={styles.btn} onClick={() => setConfirming(true)}>사진 빼기</button>}
          </>
        )}
      </div>
      {confirming && (
        <ConfirmDelete
          busy={busy}
          onConfirm={() => void run(async () => null, '사진을 빼지 못했어요. 다시 시도해주세요.')}
          onCancel={() => setConfirming(false)}
        />
      )}
      {error && <div className={styles.error}>{error}</div>}
    </div>
  )
}
