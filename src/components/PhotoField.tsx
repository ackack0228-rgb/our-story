import { useState } from 'react'
import { blobToDataUrl, resizeImageFileToBlob } from '../lib/imageResize'
import styles from './PhotoField.module.css'

interface Props {
  /** What to show: the newly picked picture, or the saved one. */
  preview: string | null
  /** A resized picture as a data URL, or null when 사진 빼기 is pressed. */
  onChange: (photo: string | null) => void
  /** True while a picked file is being shrunk — saving must wait for it. */
  onBusyChange: (busy: boolean) => void
  /** Names the file input, e.g. '식사 사진'. */
  label: string
  /** Offer 사진 빼기 under a picture. Off where a photo is required. */
  removable?: boolean
  /** dark: inside the night-coloured forms; paper: inside a 후기 keepsake. */
  tone?: 'dark' | 'paper'
}

// Pick a photo, shrink it to fit the upload budget (imageResize), show it. Tapping the picture picks another.
export function PhotoField({ preview, onChange, onBusyChange, label, removable = false, tone = 'dark' }: Props) {
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Cleared now so picking the same file again after a failure still fires a change.
    e.target.value = ''
    if (!file) return
    setError(null)
    setProcessing(true)
    onBusyChange(true)
    try {
      onChange(await blobToDataUrl(await resizeImageFileToBlob(file)))
    } catch {
      setError('사진을 처리하지 못했어요. 다른 사진을 시도해주세요.')
    } finally {
      setProcessing(false)
      onBusyChange(false)
    }
  }

  return (
    <div className={tone === 'paper' ? styles.paper : styles.dark}>
      <label className={styles.drop}>
        {preview ? <img src={preview} alt="고른 사진" /> : <span>{processing ? '사진을 줄이는 중…' : '눌러서 사진 고르기 📷'}</span>}
        <input type="file" accept="image/*" aria-label={label} onChange={pick} hidden />
      </label>
      {preview && (
        <div className={styles.below}>
          <span>사진을 누르면 다른 사진으로 바꿀 수 있어요</span>
          {removable && <button type="button" className={styles.remove} onClick={() => onChange(null)}>사진 빼기</button>}
        </div>
      )}
      {error && <div className={styles.error}>{error}</div>}
    </div>
  )
}
