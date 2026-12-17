import { deleteItem, listItems } from './api'

// Rows that hang off another record and are invisible without it: reactions (eventId), comments
// (placeId) and per-person 후기 (archiveId) all point at the record's id.
const LINK_FIELD = { reactions: 'eventId', comments: 'placeId', reviews: 'archiveId' } as const

export type LinkedCollection = keyof typeof LINK_FIELD

// For a deleted record. Leftovers only cost a row each, so a failure here must never surface.
export async function clearLinked(recordId: string, collections: LinkedCollection[]): Promise<void> {
  try {
    await Promise.all(collections.map(async (col) => {
      const field = LINK_FIELD[col]
      const rows = await listItems<Record<string, unknown> & { id: string }>(col)
      await Promise.all(rows.filter((r) => r[field] === recordId).map((r) => deleteItem(col, r.id).catch(() => {})))
    }))
  } catch { /* see above */ }
}
