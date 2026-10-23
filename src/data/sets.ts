import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { countReads, countWrites } from '../dev/counters'
import { splitQuantity } from '../routing/normalize'
import type { Actor } from './actions'
import { setConverter } from './converters'
import type { WithId } from './group'
import { LIMITS, type SavedSet } from './types'

const setRef = (a: Actor, id: string) => doc(a.db, `families/${a.familyId}/sets/${id}`)

/** Reads the family's sets once (never a live listener), by name. */
export async function listSets(a: Actor): Promise<WithId<SavedSet>[]> {
  const snap = await getDocs(
    collection(a.db, `families/${a.familyId}/sets`).withConverter(setConverter),
  )
  countReads(snap.size)
  return snap.docs
    .map((d) => ({ ...d.data(), id: d.id }))
    .sort((x, y) => x.name.localeCompare(y.name))
}

/** Creates a set (or updates it when `id` is given). Never awaited; returns the set id at once. */
export function saveSet(a: Actor, name: string, text: string, id?: string): string {
  const fields = {
    name: name.trim().slice(0, LIMITS.setName),
    text: text.trim().slice(0, LIMITS.setText),
  }
  countWrites(1)
  if (id) {
    void updateDoc(setRef(a, id), { ...fields, updatedAt: serverTimestamp(), updatedBy: a.uid })
    return id
  }
  const ref = doc(collection(a.db, `families/${a.familyId}/sets`))
  void setDoc(ref, {
    ...fields,
    addedBy: a.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: a.uid,
  })
  return ref.id
}

export function deleteSet(a: Actor, id: string): void {
  countWrites(1)
  void deleteDoc(setRef(a, id))
}

const SCALABLE = /^(\d+\/\d+|\d+(?:\.\d+)?)(.*)$/

function toNumber(s: string): number {
  const [n, d] = s.split('/')
  return d ? Number(n) / Number(d) : Number(n)
}

const show = (n: number) => String(Math.round(n * 100) / 100)

/**
 * Multiplies the quantities in a set's text by `factor` (2 or 3), one item per line. A number at
 * the start is multiplied ("2 tomato" gives "4 tomato", "1/2 kg rice" gives "1 kg rice"), a line
 * without one gets the factor ("tomato" gives "2 tomato"), and a quantity that is not a number
 * ("a dozen eggs") is kept and gets " x2" added. A trailing "@store" stays last; lines that are
 * blank or only a heading are left alone.
 */
export function scaleText(text: string, factor: number): string {
  if (factor === 1) return text
  return text
    .split('\n')
    .map((line) => {
      const m = /^(.*?)(\s+@\S*)?$/.exec(line.trimEnd())
      const body = (m?.[1] ?? '').trim()
      const store = m?.[2] ?? ''
      if (!body || /^[@#]/.test(body) || body.endsWith(':')) return line
      const { rest, quantity } = splitQuantity(body)
      const num = SCALABLE.exec(quantity)
      if (num) return `${show(toNumber(num[1]!) * factor)}${num[2]} ${rest}${store}`
      if (!quantity) return `${factor} ${body}${store}`
      return `${body} x${factor}${store}`
    })
    .join('\n')
}
