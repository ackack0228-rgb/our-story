import { useCollection } from './useCollection'
import { useSession } from './useSession'
import { createItem, deleteItem, discardUpload, patchItem, putItem, uploadImage } from '../lib/api'
import { clearLinked } from '../lib/linked'
import { todayLocalISODate } from '../lib/date'
import { REVIEW_NOTE_MAX, isRating, isReview, reviewId, type ArchiveItem, type ArchiveType } from '../lib/archive'

export interface ReviewInput {
  rating: number
  note: string
  /** Only the record's maker may rename it. */
  name?: string
}

export function useArchive() {
  const { me } = useSession()
  const archive = useCollection<ArchiveItem>('archive')
  const reviewRows = useCollection<unknown>('reviews')
  const reviews = reviewRows.items.filter(isReview)

  return {
    items: archive.items,
    reviews,
    loading: archive.loading || reviewRows.loading,
    error: archive.error ?? reviewRows.error,
    /** photo: a resized picture as a data URL, or null for none. */
    add: async (type: ArchiveType, name: string, rating: number, note: string, photo: string | null = null) => {
      const photoUrl = photo ? await uploadImage(photo) : null
      try {
        await createItem('archive', { type, name, rating, note, date: todayLocalISODate(), createdBy: me, ...(photoUrl ? { photoUrl } : {}) })
      } catch (err) {
        await discardUpload(photoUrl)
        throw err
      }
      await archive.refresh()
    },
    // Saves my own review — there is no way to pass someone else's. The maker's review lives on the
    // record itself (as it always has); the other person's in its own row, so neither save can
    // overwrite the other's stars.
    saveReview: async (item: ArchiveItem, input: ReviewInput) => {
      if (!isRating(input.rating)) throw new Error('rating must be a whole number of stars, 1 to 5')
      const note = input.note.trim().slice(0, REVIEW_NOTE_MAX)
      const name = input.name?.trim()
      if (item.createdBy === me) {
        await patchItem('archive', item.id, { rating: input.rating, note, ...(name ? { name } : {}) })
        await archive.refresh()
        return
      }
      if (name && name !== item.name) throw new Error('only the person who made a record can rename it')
      await putItem('reviews', reviewId(item.id, me), { archiveId: item.id, who: me, rating: input.rating, note, name: item.name })
      await reviewRows.refresh()
    },
    // The record's one photo belongs to both of us: either may put one on, swap it or take it off.
    // Only the photo field is written, so the maker's stars and words on the same row stay as they are.
    // photo: a resized picture as a data URL, or null to take it off.
    setPhoto: async (item: ArchiveItem, photo: string | null) => {
      const photoUrl = photo ? await uploadImage(photo) : null
      try {
        await patchItem('archive', item.id, { photoUrl })
      } catch (err) {
        await discardUpload(photoUrl)
        throw err
      }
      // The picture it had is no longer pointed at by anything.
      if (item.photoUrl) await discardUpload(item.photoUrl)
      await archive.refresh()
    },
    remove: async (id: string) => {
      await deleteItem('archive', id)
      void clearLinked(id, ['reviews', 'comments', 'reactions'])
      await archive.refresh()
    },
  }
}
