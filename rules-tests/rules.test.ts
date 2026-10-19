import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let env: RulesTestEnvironment

const seedFile = JSON.parse(readFileSync('seed/seed.json', 'utf8')) as {
  stores: { name: string; color: string; emoji: string; sortOrder: number }[]
  items: { canonicalName: string; aliases: string[] }[]
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-shoppy',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})

afterAll(async () => {
  await env.cleanup()
})

const NOW = new Date('2026-10-19T12:00:00Z')

// Documents written with rules disabled: two families, an admin and members.
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    const member = (f: string, uid: string, email: string, role: string) =>
      setDoc(doc(db, `families/${f}/members/${uid}`), {
        email,
        displayName: uid,
        role,
        createdAt: NOW,
      })
    await setDoc(doc(db, 'families/famA'), { name: 'A', createdAt: NOW })
    await setDoc(doc(db, 'families/famB'), { name: 'B', createdAt: NOW })
    await member('famA', 'alice', 'alice@x.com', 'admin')
    await member('famA', 'bob', 'bob@x.com', 'member')
    await member('famB', 'carol', 'carol@x.com', 'admin')
    await setDoc(doc(db, 'allowedEmails/dave@x.com'), {
      familyId: 'famA',
      displayName: 'Dave',
      role: 'member',
    })
    await setDoc(doc(db, 'families/famA/stores/costco'), {
      name: 'Costco',
      color: 'blue',
      emoji: '',
      sortOrder: 0,
      archived: false,
      addedBy: 'alice',
      createdAt: NOW,
      updatedAt: NOW,
      updatedBy: 'alice',
    })
    await setDoc(doc(db, 'families/famA/items/milk'), {
      canonicalName: 'milk',
      aliases: [],
      storeIds: ['costco'],
      primaryStoreId: 'costco',
      timesChosen: {},
      lastChosenAt: null,
      addedBy: 'alice',
      createdAt: NOW,
      updatedAt: NOW,
      updatedBy: 'alice',
    })
    await setDoc(doc(db, 'families/famA/entries/e1'), {
      itemId: 'milk',
      displayText: 'milk',
      storeId: 'costco',
      quantity: '',
      note: '',
      addedBy: 'alice',
      addedByName: 'alice',
      createdAt: NOW,
      updatedAt: NOW,
      updatedBy: 'alice',
      checked: false,
      checkedBy: null,
      checkedAt: null,
      deletedAt: null,
    })
  })
})

const as = (uid: string, email: string, verified = true) =>
  env.authenticatedContext(uid, { email, email_verified: verified }).firestore()
const alice = () => as('alice', 'alice@x.com')
const bob = () => as('bob', 'bob@x.com')
const carol = () => as('carol', 'carol@x.com')

const storeDoc = (uid: string, over: Record<string, unknown> = {}) => ({
  name: 'Aldi',
  color: 'green',
  emoji: '🛒',
  sortOrder: 5,
  archived: false,
  addedBy: uid,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  updatedBy: uid,
  ...over,
})

const itemDoc = (uid: string, over: Record<string, unknown> = {}) => ({
  canonicalName: 'okra',
  aliases: ['bhindi'],
  storeIds: [],
  primaryStoreId: null,
  timesChosen: {},
  lastChosenAt: null,
  addedBy: uid,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  updatedBy: uid,
  ...over,
})

const entryDoc = (uid: string, over: Record<string, unknown> = {}) => ({
  itemId: null,
  displayText: 'bananas',
  storeId: null,
  quantity: '2',
  note: '',
  addedBy: uid,
  addedByName: uid,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  updatedBy: uid,
  checked: false,
  checkedBy: null,
  checkedAt: null,
  deletedAt: null,
  ...over,
})

describe('who can read', () => {
  it('rejects a user who is not signed in', async () => {
    const db = env.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(db, 'families/famA/entries/e1')))
    await assertFails(setDoc(doc(db, 'families/famA/entries/n1'), entryDoc('alice')))
    await assertFails(getDoc(doc(db, 'families/famA')))
  })

  it('rejects a signed-in but unverified user, even a member', async () => {
    const db = as('bob', 'bob@x.com', false)
    await assertFails(getDoc(doc(db, 'families/famA/entries/e1')))
    await assertFails(getDoc(doc(db, 'families/famA/members/bob')))
  })

  it('rejects a verified user who is not a member', async () => {
    const db = as('mallory', 'mallory@x.com')
    await assertFails(getDoc(doc(db, 'families/famA/entries/e1')))
    await assertFails(getDoc(doc(db, 'families/famA/stores/costco')))
    await assertFails(getDoc(doc(db, 'families/famA/items/milk')))
  })

  it('lets a member read their family data', async () => {
    await assertSucceeds(getDoc(doc(bob(), 'families/famA/entries/e1')))
    await assertSucceeds(getDoc(doc(bob(), 'families/famA/members/alice')))
    await assertSucceeds(getDoc(doc(bob(), 'families/famA')))
  })

  it('keeps family B out of family A and the other way round', async () => {
    await assertFails(getDoc(doc(carol(), 'families/famA/entries/e1')))
    await assertFails(setDoc(doc(carol(), 'families/famA/entries/x'), entryDoc('carol')))
    await assertFails(setDoc(doc(carol(), 'families/famA/stores/x'), storeDoc('carol')))
    await assertFails(getDoc(doc(bob(), 'families/famB/members/carol')))
  })

  it('denies anything outside the known paths', async () => {
    await assertFails(getDoc(doc(alice(), 'other/doc')))
    await assertFails(setDoc(doc(alice(), 'other/doc'), { a: 1 }))
  })
})

describe('members and roles', () => {
  it('stops a member making themselves admin', async () => {
    await assertFails(updateDoc(doc(bob(), 'families/famA/members/bob'), { role: 'admin' }))
  })

  it('stops an admin changing their own role', async () => {
    await assertFails(updateDoc(doc(alice(), 'families/famA/members/alice'), { role: 'member' }))
  })

  it('lets an admin change another member role', async () => {
    await assertSucceeds(updateDoc(doc(alice(), 'families/famA/members/bob'), { role: 'admin' }))
  })

  it('stops a member changing someone else', async () => {
    await assertFails(updateDoc(doc(bob(), 'families/famA/members/alice'), { displayName: 'x' }))
  })

  it('lets a member change their own display name only', async () => {
    await assertSucceeds(
      updateDoc(doc(bob(), 'families/famA/members/bob'), { displayName: 'Bobby' }),
    )
    await assertFails(updateDoc(doc(bob(), 'families/famA/members/bob'), { email: 'new@x.com' }))
  })

  it('lets an admin remove a member but not themselves; a member cannot remove anyone', async () => {
    await assertFails(deleteDoc(doc(bob(), 'families/famA/members/alice')))
    await assertFails(deleteDoc(doc(alice(), 'families/famA/members/alice')))
    await assertSucceeds(deleteDoc(doc(alice(), 'families/famA/members/bob')))
  })
})

describe('allowlist and bootstrap', () => {
  const dave = (verified = true, email = 'dave@x.com') => as('dave', email, verified)
  const memberDoc = (over: Record<string, unknown> = {}) => ({
    email: 'dave@x.com',
    displayName: 'Dave',
    role: 'member',
    createdAt: serverTimestamp(),
    ...over,
  })

  it('lets an allowlisted, verified user create their own member document', async () => {
    await assertSucceeds(setDoc(doc(dave(), 'families/famA/members/dave'), memberDoc()))
  })

  it('works with a differently cased token email', async () => {
    const db = dave(true, 'Dave@X.com')
    await assertSucceeds(setDoc(doc(db, 'families/famA/members/dave'), memberDoc()))
  })

  it('rejects an unverified email', async () => {
    await assertFails(setDoc(doc(dave(false), 'families/famA/members/dave'), memberDoc()))
  })

  it('rejects an email that is not on the allowlist', async () => {
    const db = as('eve', 'eve@x.com')
    await assertFails(
      setDoc(doc(db, 'families/famA/members/eve'), memberDoc({ email: 'eve@x.com' })),
    )
  })

  it('rejects joining a different family than the allowlist entry', async () => {
    await assertFails(setDoc(doc(dave(), 'families/famB/members/dave'), memberDoc()))
  })

  it('rejects a role different from the allowlist role', async () => {
    await assertFails(
      setDoc(doc(dave(), 'families/famA/members/dave'), memberDoc({ role: 'admin' })),
    )
  })

  it('rejects a stored email that differs from the token email', async () => {
    await assertFails(
      setDoc(doc(dave(), 'families/famA/members/dave'), memberDoc({ email: 'alice@x.com' })),
    )
  })

  it('rejects creating a member document for another uid', async () => {
    await assertFails(setDoc(doc(dave(), 'families/famA/members/bob2'), memberDoc()))
  })

  it('rejects extra fields on the member document', async () => {
    await assertFails(setDoc(doc(dave(), 'families/famA/members/dave'), memberDoc({ extra: 1 })))
  })

  it('lets only that family admin read the allowlist', async () => {
    await assertFails(getDoc(doc(bob(), 'allowedEmails/dave@x.com')))
    await assertFails(getDoc(doc(carol(), 'allowedEmails/dave@x.com')))
    await assertFails(getDoc(doc(dave(), 'allowedEmails/dave@x.com')))
    await assertFails(
      getDoc(doc(env.unauthenticatedContext().firestore(), 'allowedEmails/dave@x.com')),
    )
    await assertSucceeds(getDoc(doc(alice(), 'allowedEmails/dave@x.com')))
  })

  it('lets only that family admin write the allowlist', async () => {
    const entry = { familyId: 'famA', displayName: 'Zed', role: 'member' }
    await assertFails(setDoc(doc(bob(), 'allowedEmails/zed@x.com'), entry))
    await assertFails(setDoc(doc(carol(), 'allowedEmails/zed@x.com'), entry))
    await assertFails(setDoc(doc(alice(), 'allowedEmails/Zed@x.com'), entry))
    await assertFails(setDoc(doc(alice(), 'allowedEmails/zed@x.com'), { ...entry, role: 'owner' }))
    await assertSucceeds(setDoc(doc(alice(), 'allowedEmails/zed@x.com'), entry))
    await assertSucceeds(deleteDoc(doc(alice(), 'allowedEmails/zed@x.com')))
  })
})

describe('stores', () => {
  it('lets a member create a store', async () => {
    await assertSucceeds(setDoc(doc(bob(), 'families/famA/stores/aldi'), storeDoc('bob')))
  })

  it('stops a non-member creating a store', async () => {
    await assertFails(
      setDoc(doc(as('mallory', 'm@x.com'), 'families/famA/stores/aldi'), storeDoc('mallory')),
    )
  })

  it('lets a member archive and restore a store', async () => {
    const ref = doc(bob(), 'families/famA/stores/costco')
    const stamp = { updatedAt: serverTimestamp(), updatedBy: 'bob' }
    await assertSucceeds(updateDoc(ref, { archived: true, ...stamp }))
    await assertSucceeds(updateDoc(ref, { archived: false, ...stamp }))
  })

  it('stops anyone hard-deleting a store, even an admin', async () => {
    await assertFails(deleteDoc(doc(alice(), 'families/famA/stores/costco')))
    await assertFails(deleteDoc(doc(bob(), 'families/famA/stores/costco')))
  })

  it('rejects a colour outside the list, a long name, and extra fields', async () => {
    const ref = (id: string) => doc(bob(), `families/famA/stores/${id}`)
    await assertFails(setDoc(ref('a'), storeDoc('bob', { color: 'chartreuse' })))
    await assertFails(setDoc(ref('b'), storeDoc('bob', { name: 'x'.repeat(31) })))
    await assertFails(setDoc(ref('c'), storeDoc('bob', { name: '' })))
    await assertFails(setDoc(ref('d'), storeDoc('bob', { extra: true })))
    await assertSucceeds(setDoc(ref('e'), storeDoc('bob', { name: 'x'.repeat(30) })))
  })

  it('keeps addedBy and createdAt immutable', async () => {
    const ref = doc(bob(), 'families/famA/stores/costco')
    const stamp = { updatedAt: serverTimestamp(), updatedBy: 'bob' }
    await assertFails(updateDoc(ref, { addedBy: 'bob', ...stamp }))
    await assertFails(updateDoc(ref, { createdAt: serverTimestamp(), ...stamp }))
  })

  it('accepts the seed stores as written by the app', async () => {
    for (const [i, s] of seedFile.stores.entries()) {
      await assertSucceeds(
        setDoc(
          doc(bob(), `families/famA/stores/seed${i}`),
          storeDoc('bob', { name: s.name, color: s.color, emoji: s.emoji, sortOrder: s.sortOrder }),
        ),
      )
    }
  })
})

describe('items', () => {
  it('accepts the seed items', async () => {
    for (const [i, it_] of seedFile.items.entries()) {
      await assertSucceeds(
        setDoc(
          doc(bob(), `families/famA/items/seed${i}`),
          itemDoc('bob', { canonicalName: it_.canonicalName, aliases: it_.aliases }),
        ),
      )
    }
  })

  it('rejects more than 20 aliases, or an alias over 40 characters', async () => {
    const ref = (id: string) => doc(bob(), `families/famA/items/${id}`)
    const twenty = Array.from({ length: 20 }, (_, i) => `a${i}`)
    await assertSucceeds(setDoc(ref('ok'), itemDoc('bob', { aliases: twenty })))
    await assertFails(setDoc(ref('many'), itemDoc('bob', { aliases: [...twenty, 'a20'] })))
    await assertFails(setDoc(ref('long'), itemDoc('bob', { aliases: ['x'.repeat(41)] })))
    await assertFails(
      setDoc(ref('late'), itemDoc('bob', { aliases: [...twenty.slice(0, 19), 'x'.repeat(41)] })),
    )
    await assertFails(setDoc(ref('type'), itemDoc('bob', { aliases: [5] })))
  })

  it('rejects extra fields and a faked addedBy', async () => {
    await assertFails(setDoc(doc(bob(), 'families/famA/items/a'), itemDoc('bob', { extra: 1 })))
    await assertFails(setDoc(doc(bob(), 'families/famA/items/b'), itemDoc('alice')))
  })

  it('lets a member delete an item (merge) but not a non-member', async () => {
    await assertFails(deleteDoc(doc(as('mallory', 'm@x.com'), 'families/famA/items/milk')))
    await assertSucceeds(deleteDoc(doc(bob(), 'families/famA/items/milk')))
  })
})

describe('entries', () => {
  const ref = (id: string) => doc(bob(), `families/famA/entries/${id}`)

  it('lets a member add an entry', async () => {
    await assertSucceeds(setDoc(ref('n1'), entryDoc('bob')))
  })

  it('stops a member faking addedBy', async () => {
    await assertFails(setDoc(ref('n2'), entryDoc('bob', { addedBy: 'alice' })))
  })

  it('stops a client-supplied createdAt', async () => {
    await assertFails(setDoc(ref('n3'), entryDoc('bob', { createdAt: NOW })))
  })

  it('rejects text that is too long or empty, and extra fields', async () => {
    await assertFails(setDoc(ref('a'), entryDoc('bob', { displayText: 'x'.repeat(81) })))
    await assertFails(setDoc(ref('b'), entryDoc('bob', { displayText: '' })))
    await assertFails(setDoc(ref('c'), entryDoc('bob', { quantity: 'x'.repeat(21) })))
    await assertFails(setDoc(ref('d'), entryDoc('bob', { note: 'x'.repeat(201) })))
    await assertFails(setDoc(ref('e'), entryDoc('bob', { isAdmin: true })))
    await assertSucceeds(
      setDoc(
        ref('f'),
        entryDoc('bob', {
          displayText: 'x'.repeat(80),
          quantity: 'q'.repeat(20),
          note: 'n'.repeat(200),
        }),
      ),
    )
  })

  it('lets a member check an entry with a specific-field update', async () => {
    await assertSucceeds(
      updateDoc(ref('e1'), {
        checked: true,
        checkedBy: 'bob',
        checkedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy: 'bob',
      }),
    )
  })

  it('lets a member soft-delete an entry but never hard-delete it', async () => {
    await assertSucceeds(
      updateDoc(ref('e1'), {
        deletedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy: 'bob',
      }),
    )
    await assertFails(deleteDoc(ref('e1')))
  })

  it('keeps addedBy and createdAt immutable on update', async () => {
    const stamp = { updatedAt: serverTimestamp(), updatedBy: 'bob' }
    await assertFails(updateDoc(ref('e1'), { addedBy: 'bob', ...stamp }))
    await assertFails(updateDoc(ref('e1'), { createdAt: serverTimestamp(), ...stamp }))
  })

  it('stops an update that adds a field or forges updatedBy', async () => {
    const stamp = { updatedAt: serverTimestamp(), updatedBy: 'bob' }
    await assertFails(updateDoc(ref('e1'), { extra: 1, ...stamp }))
    await assertFails(
      updateDoc(ref('e1'), { note: 'hi', updatedAt: serverTimestamp(), updatedBy: 'alice' }),
    )
  })
})
