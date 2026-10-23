import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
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
    await setDoc(doc(db, 'families/famA'), {
      name: 'A',
      createdBy: 'alice',
      inviteCode: 'FAMAKEY234',
      createdAt: NOW,
    })
    await setDoc(doc(db, 'families/famB'), {
      name: 'B',
      createdBy: 'carol',
      inviteCode: 'FAMBKEY567',
      createdAt: NOW,
    })
    await member('famA', 'alice', 'alice@x.com', 'admin')
    await member('famA', 'bob', 'bob@x.com', 'member')
    await member('famB', 'carol', 'carol@x.com', 'admin')
    for (const [uid, f] of [
      ['alice', 'famA'],
      ['bob', 'famA'],
      ['carol', 'famB'],
    ]) {
      await setDoc(doc(db, `users/${uid}`), { familyId: f, createdAt: NOW })
    }
    await setDoc(doc(db, 'invites/FAMAKEY234'), { familyId: 'famA' })
    await setDoc(doc(db, 'invites/FAMBKEY567'), { familyId: 'famB' })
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

describe('users lock, family create and join', () => {
  const CODE_A = 'FAMAKEY234'
  const CODE_B = 'FAMBKEY567'
  const NEWKEYS = 'NEWKEYS2345'
  const dave = (verified = true) => as('dave', 'dave@x.com', verified)
  const eve = () => as('eve', 'eve@x.com')

  const userDoc = (familyId: string, over: Record<string, unknown> = {}) => ({
    familyId,
    createdAt: serverTimestamp(),
    ...over,
  })
  const adminMember = (uid: string, over: Record<string, unknown> = {}) => ({
    email: `${uid}@x.com`,
    displayName: uid,
    role: 'admin',
    createdAt: serverTimestamp(),
    ...over,
  })
  const joinMember = (uid: string, code = CODE_A, over: Record<string, unknown> = {}) => ({
    email: `${uid}@x.com`,
    displayName: uid,
    role: 'member',
    inviteCode: code,
    createdAt: serverTimestamp(),
    ...over,
  })
  const familyDoc = (uid: string, over: Record<string, unknown> = {}) => ({
    name: 'Dave family',
    createdBy: uid,
    inviteCode: NEWKEYS,
    createdAt: serverTimestamp(),
    ...over,
  })

  // Create-family batch: family, admin member, users doc (and optionally the first invite).
  const createFamily = (
    db: ReturnType<typeof as>,
    uid: string,
    fid = 'famD',
    opts: {
      fam?: Record<string, unknown>
      member?: Record<string, unknown>
      user?: Record<string, unknown>
      invite?: boolean
    } = {},
  ) => {
    const b = writeBatch(db)
    b.set(doc(db, `families/${fid}`), familyDoc(uid, opts.fam))
    b.set(doc(db, `families/${fid}/members/${uid}`), adminMember(uid, opts.member))
    b.set(doc(db, `users/${uid}`), userDoc(fid, opts.user))
    if (opts.invite !== false) b.set(doc(db, `invites/${NEWKEYS}`), { familyId: fid })
    return b.commit()
  }
  const joinFamily = (
    db: ReturnType<typeof as>,
    uid: string,
    fid = 'famA',
    code = CODE_A,
    over: Record<string, unknown> = {},
  ) => {
    const b = writeBatch(db)
    b.set(doc(db, `families/${fid}/members/${uid}`), joinMember(uid, code, over))
    b.set(doc(db, `users/${uid}`), userDoc(fid))
    return b.commit()
  }

  it('lets a verified user create a family with admin member, users doc and first invite', async () => {
    await assertSucceeds(createFamily(dave(), 'dave'))
    await assertSucceeds(getDoc(doc(dave(), 'families/famD')))
    await assertSucceeds(getDoc(doc(dave(), 'users/dave')))
    await assertSucceeds(getDoc(doc(dave(), `invites/${NEWKEYS}`)))
  })

  it('rejects a create-family batch missing the users doc or the admin member', async () => {
    const db = dave()
    const noUser = writeBatch(db)
    noUser.set(doc(db, 'families/famD'), familyDoc('dave'))
    noUser.set(doc(db, 'families/famD/members/dave'), adminMember('dave'))
    await assertFails(noUser.commit())
    const noMember = writeBatch(db)
    noMember.set(doc(db, 'families/famD'), familyDoc('dave'))
    noMember.set(doc(db, 'users/dave'), userDoc('famD'))
    await assertFails(noMember.commit())
    await assertFails(setDoc(doc(db, 'users/dave'), userDoc('famD')))
    await assertFails(setDoc(doc(db, 'families/famD'), familyDoc('dave')))
  })

  it('rejects an unverified user creating or joining', async () => {
    await assertFails(createFamily(dave(false), 'dave'))
    await assertFails(joinFamily(dave(false), 'dave'))
  })

  it('validates the family document', async () => {
    await assertFails(createFamily(dave(), 'dave', 'famD', { fam: { createdBy: 'bob' } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { fam: { name: '' } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { fam: { name: 'x'.repeat(41) } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { fam: { extra: 1 } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { fam: { inviteCode: 'SHORT2' } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { fam: { inviteCode: 'ILLEGALOO1' } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { fam: { inviteCode: 'lowercase234' } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { fam: { createdAt: NOW } }))
  })

  it('validates the admin member and users documents in a create', async () => {
    await assertFails(createFamily(dave(), 'dave', 'famD', { member: { role: 'member' } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { member: { email: 'x@x.com' } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { member: { displayName: '' } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { member: { extra: 1 } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { member: { inviteCode: CODE_A } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { user: { familyId: 'famA' } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { user: { extra: 1 } }))
    await assertFails(createFamily(dave(), 'dave', 'famD', { user: { createdAt: NOW } }))
  })

  it('cannot create a family over an existing family id', async () => {
    await assertFails(createFamily(dave(), 'dave', 'famA'))
  })

  it('rejects an invite for a new family that does not match the family inviteCode', async () => {
    const db = dave()
    const b = writeBatch(db)
    b.set(doc(db, 'families/famD'), familyDoc('dave'))
    b.set(doc(db, 'families/famD/members/dave'), adminMember('dave'))
    b.set(doc(db, 'users/dave'), userDoc('famD'))
    b.set(doc(db, 'invites/OTHERKEYS23'), { familyId: 'famD' })
    await assertFails(b.commit())
  })

  it('lets a verified user join with a valid code', async () => {
    await assertSucceeds(joinFamily(dave(), 'dave'))
    await assertSucceeds(getDoc(doc(dave(), 'families/famA/entries/e1')))
    await assertSucceeds(getDoc(doc(dave(), 'users/dave')))
  })

  it('cannot join with a wrong, unknown, or other-family code', async () => {
    await assertFails(joinFamily(dave(), 'dave', 'famA', 'WRONGKEYS23'))
    await assertFails(joinFamily(dave(), 'dave', 'famA', CODE_B))
    await assertFails(joinFamily(dave(), 'dave', 'famB', CODE_A))
    await assertFails(joinFamily(dave(), 'dave', 'famA', 'SHORT2'))
  })

  it('cannot join without a code, as admin, or with extra fields', async () => {
    const db = dave()
    const noCode = writeBatch(db)
    noCode.set(doc(db, 'families/famA/members/dave'), {
      email: 'dave@x.com',
      displayName: 'dave',
      role: 'member',
      createdAt: serverTimestamp(),
    })
    noCode.set(doc(db, 'users/dave'), userDoc('famA'))
    await assertFails(noCode.commit())
    await assertFails(joinFamily(db, 'dave', 'famA', CODE_A, { role: 'admin' }))
    await assertFails(joinFamily(db, 'dave', 'famA', CODE_A, { extra: 1 }))
    await assertFails(joinFamily(db, 'dave', 'famA', CODE_A, { email: 'alice@x.com' }))
    await assertFails(joinFamily(db, 'dave', 'famA', CODE_A, { displayName: '' }))
  })

  it('cannot join without the users doc, or with a users doc for another family', async () => {
    const db = dave()
    await assertFails(setDoc(doc(db, 'families/famA/members/dave'), joinMember('dave')))
    const b = writeBatch(db)
    b.set(doc(db, 'families/famA/members/dave'), joinMember('dave'))
    b.set(doc(db, 'users/dave'), userDoc('famB'))
    await assertFails(b.commit())
    await assertFails(setDoc(doc(db, 'users/dave'), userDoc('famA')))
  })

  it('cannot create member or users docs for another uid', async () => {
    await assertFails(joinFamily(dave(), 'eve'))
    const db = dave()
    const b = writeBatch(db)
    b.set(doc(db, 'families/famA/members/dave'), joinMember('dave'))
    b.set(doc(db, 'users/eve'), userDoc('famA'))
    await assertFails(b.commit())
    await assertFails(setDoc(doc(db, 'users/eve'), userDoc('famA')))
  })

  it('cannot be in two families', async () => {
    await assertFails(joinFamily(bob(), 'bob', 'famB', CODE_B))
    await assertFails(createFamily(bob(), 'bob'))
    await assertFails(setDoc(doc(bob(), 'users/bob'), userDoc('famB')))
    await assertSucceeds(joinFamily(dave(), 'dave'))
    await assertFails(joinFamily(dave(), 'dave', 'famB', CODE_B))
    await assertFails(createFamily(dave(), 'dave', 'famE'))
  })

  it('cannot update or replace the users doc', async () => {
    await assertFails(updateDoc(doc(bob(), 'users/bob'), { familyId: 'famB' }))
    await assertFails(setDoc(doc(bob(), 'users/bob'), userDoc('famB')))
    await assertFails(updateDoc(doc(bob(), 'users/bob'), { extra: 1 }))
  })

  it('lets a user read only their own users doc', async () => {
    await assertSucceeds(getDoc(doc(bob(), 'users/bob')))
    await assertFails(getDoc(doc(bob(), 'users/alice')))
    await assertFails(getDoc(doc(alice(), 'users/carol')))
    await assertFails(getDoc(doc(as('bob', 'bob@x.com', false), 'users/bob')))
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/bob')))
  })

  it('needs the member doc gone before the users doc can be deleted', async () => {
    const db = bob()
    await assertFails(deleteDoc(doc(db, 'users/bob')))
    const b = writeBatch(db)
    b.delete(doc(db, 'families/famA/members/bob'))
    await assertSucceeds(b.commit())
  })

  it('lets a member leave in one batch and the doc is gone', async () => {
    const db = bob()
    const b = writeBatch(db)
    b.delete(doc(db, 'families/famA/members/bob'))
    b.delete(doc(db, 'users/bob'))
    await assertSucceeds(b.commit())
    await assertFails(getDoc(doc(db, 'families/famA/entries/e1')))
  })

  it('stops an admin leaving or removing themselves', async () => {
    const db = alice()
    const b = writeBatch(db)
    b.delete(doc(db, 'families/famA/members/alice'))
    b.delete(doc(db, 'users/alice'))
    await assertFails(b.commit())
    await assertFails(deleteDoc(doc(db, 'families/famA/members/alice')))
    await assertFails(deleteDoc(doc(db, 'users/alice')))
  })

  it('lets an admin remove a member (both docs), but a member cannot remove anyone', async () => {
    const mb = bob()
    const bad = writeBatch(mb)
    bad.delete(doc(mb, 'families/famA/members/alice'))
    bad.delete(doc(mb, 'users/alice'))
    await assertFails(bad.commit())
    const db = alice()
    const b = writeBatch(db)
    b.delete(doc(db, 'families/famA/members/bob'))
    b.delete(doc(db, 'users/bob'))
    await assertSucceeds(b.commit())
  })

  it('stops an admin of another family removing a member', async () => {
    const db = carol()
    const b = writeBatch(db)
    b.delete(doc(db, 'families/famA/members/bob'))
    b.delete(doc(db, 'users/bob'))
    await assertFails(b.commit())
    await assertFails(deleteDoc(doc(db, 'users/bob')))
  })

  it('stops removing only the users doc and keeping the member doc', async () => {
    await assertFails(deleteDoc(doc(alice(), 'users/bob')))
  })

  it('lets a removed user create a new users doc again (join or create)', async () => {
    const db = alice()
    const rm = writeBatch(db)
    rm.delete(doc(db, 'families/famA/members/bob'))
    rm.delete(doc(db, 'users/bob'))
    await assertSucceeds(rm.commit())
    await assertSucceeds(joinFamily(bob(), 'bob', 'famB', CODE_B))
    await assertFails(getDoc(doc(bob(), 'families/famA/entries/e1')))
    await assertSucceeds(getDoc(doc(bob(), 'families/famB')))
  })

  it('lets a user who left create their own family', async () => {
    const db = bob()
    const b = writeBatch(db)
    b.delete(doc(db, 'families/famA/members/bob'))
    b.delete(doc(db, 'users/bob'))
    await assertSucceeds(b.commit())
    await assertSucceeds(createFamily(bob(), 'bob'))
  })

  it('keeps two families isolated after joins', async () => {
    await assertSucceeds(joinFamily(dave(), 'dave'))
    await assertSucceeds(joinFamily(eve(), 'eve', 'famB', CODE_B))
    await assertFails(getDoc(doc(dave(), 'families/famB/entries/x')))
    await assertFails(getDoc(doc(eve(), 'families/famA/entries/e1')))
    await assertFails(setDoc(doc(eve(), 'families/famA/entries/x'), entryDoc('eve')))
    await assertFails(getDoc(doc(dave(), 'families/famB')))
  })
})

describe('invites', () => {
  const CODE_A = 'FAMAKEY234'
  const dave = () => as('dave', 'dave@x.com')

  it('lets any verified user get an invite, but never list them', async () => {
    await assertSucceeds(getDoc(doc(dave(), `invites/${CODE_A}`)))
    await assertSucceeds(getDoc(doc(bob(), `invites/${CODE_A}`)))
    await assertFails(getDocs(collection(dave(), 'invites')))
    await assertFails(getDocs(collection(alice(), 'invites')))
    await assertFails(getDoc(doc(as('dave', 'dave@x.com', false), `invites/${CODE_A}`)))
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), `invites/${CODE_A}`)))
  })

  it('lets only that family admin create or delete an invite', async () => {
    await assertFails(setDoc(doc(bob(), 'invites/BOBSKEYS234'), { familyId: 'famA' }))
    await assertFails(setDoc(doc(carol(), 'invites/CAROLSKEYS2'), { familyId: 'famA' }))
    await assertFails(setDoc(doc(dave(), 'invites/DAVESKEYS23'), { familyId: 'famA' }))
    await assertSucceeds(setDoc(doc(alice(), 'invites/ADMNKEYS234'), { familyId: 'famA' }))
    await assertFails(deleteDoc(doc(bob(), 'invites/ADMNKEYS234')))
    await assertFails(deleteDoc(doc(carol(), 'invites/ADMNKEYS234')))
    await assertSucceeds(deleteDoc(doc(alice(), 'invites/ADMNKEYS234')))
  })

  it('validates the invite code and shape', async () => {
    const db = alice()
    await assertFails(setDoc(doc(db, 'invites/SHORT2'), { familyId: 'famA' }))
    await assertFails(setDoc(doc(db, 'invites/ILLEGALOO1'), { familyId: 'famA' }))
    await assertFails(setDoc(doc(db, 'invites/lowercase234'), { familyId: 'famA' }))
    await assertFails(setDoc(doc(db, `invites/${'A'.repeat(21)}`), { familyId: 'famA' }))
    await assertFails(setDoc(doc(db, 'invites/ADMNKEYS234'), { familyId: 'famA', extra: 1 }))
    await assertFails(setDoc(doc(db, 'invites/ADMNKEYS234'), {}))
  })

  it('cannot overwrite an existing invite (no update)', async () => {
    await assertFails(setDoc(doc(carol(), `invites/${CODE_A}`), { familyId: 'famB' }))
    await assertFails(setDoc(doc(alice(), `invites/${CODE_A}`), { familyId: 'famA' }))
    await assertFails(updateDoc(doc(alice(), `invites/${CODE_A}`), { familyId: 'famB' }))
  })

  it('lets an admin regenerate: delete old, create new, update the family inviteCode', async () => {
    const db = alice()
    const b = writeBatch(db)
    b.delete(doc(db, `invites/${CODE_A}`))
    b.set(doc(db, 'invites/REGENKEYS23'), { familyId: 'famA' })
    b.update(doc(db, 'families/famA'), { inviteCode: 'REGENKEYS23' })
    await assertSucceeds(b.commit())
    const gone = await getDoc(doc(db, `invites/${CODE_A}`))
    const fresh = await getDoc(doc(db, 'invites/REGENKEYS23'))
    if (gone.exists() || !fresh.exists()) throw new Error('regenerate did not apply')
  })

  it('stops a member, another admin, or a bad code updating the family inviteCode', async () => {
    const mb = bob()
    const b1 = writeBatch(mb)
    b1.set(doc(mb, 'invites/REGENKEYS23'), { familyId: 'famA' })
    b1.update(doc(mb, 'families/famA'), { inviteCode: 'REGENKEYS23' })
    await assertFails(b1.commit())
    await assertFails(updateDoc(doc(alice(), 'families/famA'), { inviteCode: 'NOKEYSAT234' }))
    await assertFails(updateDoc(doc(alice(), 'families/famA'), { name: 'Renamed' }))
    await assertFails(updateDoc(doc(carol(), 'families/famA'), { inviteCode: 'REGENKEYS23' }))
    await assertFails(deleteDoc(doc(alice(), 'families/famA')))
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

  it('accepts repeatDays of 7, 14, 30 or null and a lastBoughtAt time, on create', async () => {
    const ref = (id: string) => doc(bob(), `families/famA/items/${id}`)
    for (const days of [7, 14, 30, null]) {
      await assertSucceeds(
        setDoc(ref(`r${days}`), itemDoc('bob', { repeatDays: days, lastBoughtAt: null })),
      )
    }
    await assertSucceeds(
      setDoc(ref('bought'), itemDoc('bob', { repeatDays: 7, lastBoughtAt: serverTimestamp() })),
    )
  })

  it('rejects other repeatDays values and a lastBoughtAt that is not a time', async () => {
    const ref = (id: string) => doc(bob(), `families/famA/items/${id}`)
    await assertFails(setDoc(ref('a'), itemDoc('bob', { repeatDays: 5 })))
    await assertFails(setDoc(ref('b'), itemDoc('bob', { repeatDays: 0 })))
    await assertFails(setDoc(ref('c'), itemDoc('bob', { repeatDays: '7' })))
    await assertFails(setDoc(ref('d'), itemDoc('bob', { repeatDays: true })))
    await assertFails(setDoc(ref('e'), itemDoc('bob', { lastBoughtAt: 'today' })))
    await assertFails(setDoc(ref('f'), itemDoc('bob', { lastBoughtAt: 5 })))
  })

  it('lets a member set repeatDays and lastBoughtAt on an old item with a specific-field update', async () => {
    const ref = doc(bob(), 'families/famA/items/milk')
    const stamp = { updatedAt: serverTimestamp(), updatedBy: 'bob' }
    await assertSucceeds(updateDoc(ref, { repeatDays: 14, ...stamp }))
    await assertSucceeds(updateDoc(ref, { lastBoughtAt: serverTimestamp(), ...stamp }))
    await assertSucceeds(updateDoc(ref, { repeatDays: null, ...stamp }))
    await assertFails(updateDoc(ref, { repeatDays: 10, ...stamp }))
    await assertFails(updateDoc(ref, { lastBoughtAt: 'x', ...stamp }))
  })
})

describe('repeat entries with a deterministic id', () => {
  it('lets the first create through and refuses a second create of the same id', async () => {
    const id = 'families/famA/entries/rep-milk-20261022'
    await assertSucceeds(setDoc(doc(bob(), id), entryDoc('bob', { itemId: 'milk' })))
    await assertFails(setDoc(doc(alice(), id), entryDoc('alice', { itemId: 'milk' })))
  })
})

describe('saved sets', () => {
  const setDocFor = (uid: string, over: Record<string, unknown> = {}) => ({
    name: 'Sambar',
    text: '2 tomato\n1 kg toor dal @indian\nsambar powder',
    addedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
    ...over,
  })
  const ref = (db: ReturnType<typeof bob>, id: string) => doc(db, `families/famA/sets/${id}`)

  it('lets any member create, read, update and delete a set', async () => {
    await assertSucceeds(setDoc(ref(bob(), 's1'), setDocFor('bob')))
    await assertSucceeds(getDoc(ref(alice(), 's1')))
    await assertSucceeds(getDocs(collection(alice(), 'families/famA/sets')))
    const stamp = { updatedAt: serverTimestamp(), updatedBy: 'alice' }
    await assertSucceeds(updateDoc(ref(alice(), 's1'), { name: 'Sambar 2', ...stamp }))
    await assertSucceeds(deleteDoc(ref(alice(), 's1')))
  })

  it('keeps sets away from other families and non-members', async () => {
    await assertSucceeds(setDoc(ref(bob(), 's1'), setDocFor('bob')))
    const mallory = as('mallory', 'm@x.com')
    await assertFails(getDoc(ref(mallory, 's1')))
    await assertFails(getDoc(ref(carol(), 's1')))
    await assertFails(setDoc(ref(mallory, 's2'), setDocFor('mallory')))
    await assertFails(setDoc(ref(carol(), 's2'), setDocFor('carol')))
    await assertFails(deleteDoc(ref(carol(), 's1')))
    await assertFails(setDoc(ref(as('bob', 'bob@x.com', false), 's3'), setDocFor('bob')))
  })

  it('checks name 1-40, text 1-2000, types and extra fields', async () => {
    await assertFails(setDoc(ref(bob(), 'a'), setDocFor('bob', { name: '' })))
    await assertFails(setDoc(ref(bob(), 'b'), setDocFor('bob', { name: 'x'.repeat(41) })))
    await assertFails(setDoc(ref(bob(), 'c'), setDocFor('bob', { text: '' })))
    await assertFails(setDoc(ref(bob(), 'd'), setDocFor('bob', { text: 'x'.repeat(2001) })))
    await assertFails(setDoc(ref(bob(), 'e'), setDocFor('bob', { name: 5 })))
    await assertFails(setDoc(ref(bob(), 'f'), setDocFor('bob', { extra: 1 })))
    await assertSucceeds(
      setDoc(ref(bob(), 'g'), setDocFor('bob', { name: 'n'.repeat(40), text: 't'.repeat(2000) })),
    )
  })

  it('stops a faked addedBy, a client createdAt, and changes to addedBy or createdAt', async () => {
    await assertFails(setDoc(ref(bob(), 'a'), setDocFor('bob', { addedBy: 'alice' })))
    await assertFails(setDoc(ref(bob(), 'b'), setDocFor('bob', { createdAt: NOW })))
    await assertSucceeds(setDoc(ref(bob(), 'c'), setDocFor('bob')))
    const stamp = { updatedAt: serverTimestamp(), updatedBy: 'bob' }
    await assertFails(updateDoc(ref(bob(), 'c'), { addedBy: 'alice', ...stamp }))
    await assertFails(updateDoc(ref(bob(), 'c'), { createdAt: serverTimestamp(), ...stamp }))
    await assertFails(
      updateDoc(ref(bob(), 'c'), { name: 'x', updatedAt: serverTimestamp(), updatedBy: 'alice' }),
    )
  })

  it('lets the admin wipe sets once the family is dissolving', async () => {
    await assertSucceeds(setDoc(ref(bob(), 's1'), setDocFor('bob')))
    await assertSucceeds(updateDoc(doc(alice(), 'families/famA'), { dissolving: true }))
    await assertSucceeds(deleteDoc(ref(alice(), 's1')))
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

describe('dissolving a family (admin deletes their account)', () => {
  const famA = (db: ReturnType<typeof alice>) => doc(db, 'families/famA')
  const dissolve = () => updateDoc(famA(alice()), { dissolving: true })

  it('lets only the admin set dissolving, to true, and never unset it', async () => {
    await assertFails(updateDoc(famA(bob()), { dissolving: true }))
    await assertFails(updateDoc(famA(carol()), { dissolving: true }))
    await assertFails(updateDoc(famA(alice()), { dissolving: false }))
    await assertFails(updateDoc(famA(alice()), { dissolving: true, name: 'X' }))
    await assertSucceeds(dissolve())
    await assertFails(updateDoc(famA(alice()), { dissolving: false }))
    await assertFails(updateDoc(famA(alice()), { dissolving: 'yes' }))
  })

  it('denies deleting stores, entries, the family and the admin member doc until it is set', async () => {
    const a = alice()
    await assertFails(deleteDoc(doc(a, 'families/famA/stores/costco')))
    await assertFails(deleteDoc(doc(a, 'families/famA/entries/e1')))
    await assertFails(deleteDoc(famA(a)))
    await assertFails(deleteDoc(doc(a, 'families/famA/members/alice')))
  })

  it('allows the admin to wipe everything once it is set, but not a member or another family admin', async () => {
    await assertSucceeds(dissolve())
    await assertFails(deleteDoc(doc(bob(), 'families/famA/stores/costco')))
    await assertFails(deleteDoc(doc(bob(), 'families/famA/entries/e1')))
    await assertFails(deleteDoc(doc(carol(), 'families/famA/entries/e1')))
    const a = alice()
    await assertSucceeds(deleteDoc(doc(a, 'families/famA/stores/costco')))
    await assertSucceeds(deleteDoc(doc(a, 'families/famA/entries/e1')))
    await assertSucceeds(deleteDoc(doc(a, 'families/famA/items/milk')))
  })

  it('wipes a large batch and finishes with member, users, invite and family in one batch', async () => {
    await assertSucceeds(dissolve())
    const a = alice()
    const many = writeBatch(a)
    for (let i = 0; i < 100; i++) many.delete(doc(a, `families/famA/entries/none${i}`))
    many.delete(doc(a, 'families/famA/entries/e1'))
    await assertSucceeds(many.commit())
    const last = writeBatch(a)
    last.delete(doc(a, 'families/famA/stores/costco'))
    last.delete(doc(a, 'families/famA/items/milk'))
    last.delete(doc(a, 'families/famA/members/bob'))
    last.delete(doc(a, 'users/bob'))
    last.delete(doc(a, 'families/famA/members/alice'))
    last.delete(doc(a, 'users/alice'))
    last.delete(doc(a, 'invites/FAMAKEY234'))
    last.delete(famA(a))
    await assertSucceeds(last.commit())
  })

  it('does not let a member delete the admin member doc or their users doc while dissolving', async () => {
    await assertSucceeds(dissolve())
    await assertFails(deleteDoc(doc(bob(), 'families/famA/members/alice')))
    await assertFails(deleteDoc(doc(bob(), 'users/alice')))
  })

  it('still lets a member delete their own member and users docs in one batch', async () => {
    const b = bob()
    const batch = writeBatch(b)
    batch.delete(doc(b, 'families/famA/members/bob'))
    batch.delete(doc(b, 'users/bob'))
    await assertSucceeds(batch.commit())
  })
})
