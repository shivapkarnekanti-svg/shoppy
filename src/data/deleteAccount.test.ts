import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from 'firebase/auth'
import { deleteAccount, forgetDeviceHints, OtherMembersError } from './deleteAccount'
import type { ReadySession } from './familyActions'

const calls: string[] = []
let memberCount = 1

vi.mock('firebase/auth', () => ({
  deleteUser: vi.fn(async () => void calls.push('deleteUser')),
  reauthenticateWithCredential: vi.fn(async () => void calls.push('reauth')),
  EmailAuthProvider: { credential: (email: string, pw: string) => ({ email, pw }) },
}))

vi.mock('../database', () => ({ database: () => ({}) }))

vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, path: string) => ({ path }),
  doc: (_db: unknown, path: string) => ({ path }),
  getDoc: async () => ({ data: () => ({ inviteCode: 'CODE' }) }),
  getDocs: async (c: { path: string }) => {
    const n = c.path.endsWith('members') ? memberCount : 1
    const docs = Array.from({ length: n }, (_, i) => ({ ref: { path: `${c.path}/${i}` } }))
    return { size: n, docs }
  },
  updateDoc: async (_ref: unknown, data: object) =>
    void calls.push(`update ${JSON.stringify(data)}`),
  writeBatch: () => {
    const paths: string[] = []
    return {
      delete: (r: { path: string }) => paths.push(r.path),
      commit: async () => void calls.push(`batch ${paths.join(',')}`),
    }
  },
  terminate: async () => {},
  clearIndexedDbPersistence: async () => {},
}))

const user = { email: 'a@x.com', providerData: [{ providerId: 'password' }] } as unknown as User
const session = (role: 'admin' | 'member'): ReadySession => ({
  status: 'ready',
  uid: 'u1',
  familyId: 'f1',
  email: '',
  displayName: 'U',
  role,
})

beforeEach(() => {
  calls.length = 0
  memberCount = 1
})

describe('deleteAccount', () => {
  it('a member: re-authenticates, leaves in one batch, then deletes the Auth user', async () => {
    await deleteAccount(session('member'), user, 'pw')
    expect(calls).toEqual(['reauth', 'batch families/f1/members/u1,users/u1', 'deleteUser'])
  })

  it('a sole admin: marks the family dissolving before wiping, and the family goes last', async () => {
    await deleteAccount(session('admin'), user, 'pw')
    expect(calls).toEqual([
      'reauth',
      'update {"dissolving":true}',
      'batch families/f1/entries/0',
      'batch families/f1/items/0',
      'batch families/f1/stores/0',
      'batch families/f1/sets/0',
      'batch invites/CODE,families/f1,families/f1/members/u1,users/u1',
      'deleteUser',
    ])
  })

  it('an admin with other members changes nothing', async () => {
    memberCount = 2
    await expect(deleteAccount(session('admin'), user, 'pw')).rejects.toBeInstanceOf(
      OtherMembersError,
    )
    expect(calls).toEqual(['reauth'])
  })

  it('a wrong password stops before any data changes', async () => {
    const auth = await import('firebase/auth')
    vi.mocked(auth.reauthenticateWithCredential).mockRejectedValueOnce(
      Object.assign(new Error('x'), { code: 'auth/invalid-credential' }),
    )
    await expect(deleteAccount(session('member'), user, 'bad')).rejects.toThrow()
    expect(calls).toEqual([])
  })
})

describe('forgetDeviceHints', () => {
  it('clears the tour and hint flags but keeps preferences', () => {
    for (const k of [
      'shoppy.welcomeSeen',
      'shoppy.swipeHintSeen',
      'shoppy.seenMembers.fam1',
      'shoppy.country',
      'shoppy.voiceLang',
    ]) {
      localStorage.setItem(k, '1')
    }
    forgetDeviceHints()
    expect(localStorage.getItem('shoppy.welcomeSeen')).toBeNull()
    expect(localStorage.getItem('shoppy.swipeHintSeen')).toBeNull()
    expect(localStorage.getItem('shoppy.seenMembers.fam1')).toBeNull()
    expect(localStorage.getItem('shoppy.country')).toBe('1')
    expect(localStorage.getItem('shoppy.voiceLang')).toBe('1')
  })
})
