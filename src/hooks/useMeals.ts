import { useCollection } from './useCollection'
import { useSession } from './useSession'
import { createItem, deleteItem, discardUpload, patchItem, uploadImage } from '../lib/api'
import { clearLinked } from '../lib/linked'
import { MEAL_MEMO_MAX, isMeal, type Meal, type MealInput } from '../lib/meals'

export function useMeals() {
  const { me } = useSession()
  const { items, loading, error, refresh } = useCollection<unknown>('meals')
  const meals = items.filter(isMeal)

  // Each meal is its maker's to change: the other person sees it, reacts and comments, but cannot edit or delete it.
  const own = (meal: Meal) => {
    if (meal.createdBy !== me) throw new Error('only the person who posted a meal can change it')
  }

  return {
    items: meals,
    loading,
    error,
    /** photo: a resized image as a data URL (see imageResize). */
    add: async (photo: string, input: MealInput) => {
      const photoUrl = await uploadImage(photo)
      try {
        await createItem('meals', { photoUrl, kind: input.kind, memo: input.memo.trim().slice(0, MEAL_MEMO_MAX), date: input.date, createdBy: me })
      } catch (err) {
        await discardUpload(photoUrl)
        throw err
      }
      await refresh()
    },
    /** photo: a new picture as a data URL, or null to keep the one it has. */
    update: async (meal: Meal, input: MealInput, photo: string | null) => {
      own(meal)
      const photoUrl = photo ? await uploadImage(photo) : null
      try {
        await patchItem('meals', meal.id, {
          kind: input.kind,
          memo: input.memo.trim().slice(0, MEAL_MEMO_MAX),
          date: input.date,
          ...(photoUrl ? { photoUrl } : {}),
        })
      } catch (err) {
        await discardUpload(photoUrl)
        throw err
      }
      // The replaced picture is no longer pointed at by anything.
      if (photoUrl) await discardUpload(meal.photoUrl)
      await refresh()
    },
    remove: async (meal: Meal) => {
      own(meal)
      await deleteItem('meals', meal.id)
      void clearLinked(meal.id, ['reactions', 'comments'])
      await refresh()
    },
  }
}
