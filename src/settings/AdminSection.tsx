import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { collection, doc, getDoc, getDocs } from 'firebase/firestore'
import { backupFileName, BackupError, parseBackup, type Backup } from '../backup/backup'
import { describeLastBackup, getLastBackup, rememberBackup } from '../backup/lastBackup'
import { exportAll, importBackup } from '../backup/restore'
import type { Actor } from '../data/actions'
import type { WithId } from '../data/group'
import type { Role, Store } from '../data/types'
import { regenerateInvite, removeMember } from '../data/familyActions'
import { readySession } from './sessionOf'

interface Props {
  actor: Actor
  stores: WithId<Store>[]
}

/** Admin only: the family list, members, and the backup buttons. The rules enforce this too. */
export default function AdminSection({ actor }: Props) {
  return (
    <>
      <FamilySection actor={actor} />
      <BackupSection actor={actor} />
    </>
  )
}

interface Person {
  key: string
  name: string
  role: Role
}

const errorText = (e: unknown) =>
  e instanceof BackupError
    ? e.message
    : (e as { code?: string })?.code === 'permission-denied'
      ? 'Not allowed. Only the admin can do this.'
      : 'Something went wrong. Check your connection and try again.'

function FamilySection({ actor }: { actor: Actor }) {
  const [members, setMembers] = useState<(Person & { email: string })[]>([])
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Bumped after every change so the member list is read again.
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let live = true
    Promise.all([
      getDocs(collection(actor.db, `families/${actor.familyId}/members`)),
      getDoc(doc(actor.db, `families/${actor.familyId}`)),
    ])
      .then(([m, f]) => {
        if (!live) return
        setMembers(
          m.docs.map((d) => ({
            key: d.id,
            name: String(d.get('displayName')),
            email: String(d.get('email')),
            role: d.get('role') as Role,
          })),
        )
        const c = f.get('inviteCode')
        setCode((prev) => prev || (typeof c === 'string' ? c : ''))
      })
      .catch((e: unknown) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [actor.db, actor.familyId, version])

  async function run(job: () => Promise<void>, done: string) {
    setMessage('')
    setError('')
    setBusy(true)
    try {
      await job()
      setMessage(done)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = (p: Person) =>
    window.confirm(`Remove ${p.name} from the family? They can create or join a family again.`) &&
    void run(async () => {
      await removeMember(readySession(actor, 'admin'), p.key)
      setVersion((v) => v + 1)
    }, `${p.name} was removed.`)

  const regenerate = () =>
    window.confirm('Make a new invite code? The old code stops working.') &&
    void run(async () => {
      setCode(await regenerateInvite(readySession(actor, 'admin')))
    }, 'New invite code ready.')

  async function copy() {
    setMessage('')
    setError('')
    try {
      await navigator.clipboard.writeText(code)
      setMessage('Copied')
    } catch {
      setError('Could not copy. Select the code and copy it by hand.')
    }
  }

  const admins = members.filter((m) => m.role === 'admin').length

  return (
    <section aria-labelledby="family-h" className="st-section">
      <h3 id="family-h">Family</h3>
      <div className="st-invite">
        <h4>Invite code</h4>
        <p className="st-code">{code}</p>
        <div className="st-actions">
          <button type="button" className="primary" disabled={!code} onClick={() => void copy()}>
            Copy<span className="sr"> invite code</span>
          </button>
          <button type="button" disabled={busy} onClick={regenerate}>
            Regenerate
          </button>
        </div>
        <p className="meta">Share this code. Anyone who has it can join your family.</p>
      </div>
      <ul className="st-people">
        {members.map((p) => (
          <li key={p.key}>
            <span className="st-pavatar" aria-hidden="true">
              {p.name.charAt(0).toUpperCase()}
            </span>
            <span className="st-pwho">
              <span className="st-pname">{p.name}</span>
              <span className="st-psub">
                {p.key === actor.uid ? 'You · ' : ''}
                {p.role === 'admin' ? 'Admin' : 'Member'}
              </span>
              <span className="st-psub">{p.email}</span>
            </span>
            {p.key !== actor.uid ? (
              <button type="button" className="link" disabled={busy} onClick={() => remove(p)}>
                Remove<span className="sr"> member {p.name}</span>
              </button>
            ) : (
              p.role === 'admin' &&
              admins === 1 && <span className="st-pnote">Only admin, can&apos;t be removed</span>
            )}
          </li>
        ))}
      </ul>
      <p role="status">{message}</p>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

function BackupSection({ actor }: { actor: Actor }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<Backup | null>(null)
  const [last, setLast] = useState(getLastBackup)
  const file = useRef<HTMLInputElement>(null)

  async function download() {
    setBusy(true)
    setMessage('')
    try {
      const now = new Date()
      const backup = await exportAll(actor, now)
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = backupFileName(now)
      link.click()
      URL.revokeObjectURL(url)
      rememberBackup(now)
      setLast(now)
      setMessage(
        `Saved ${backup.stores.length} stores, ${backup.items.length} items and ${backup.entries.length} list entries.`,
      )
    } catch (e) {
      setMessage(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0]
    e.target.value = ''
    setPending(null)
    if (!chosen) return
    try {
      setPending(parseBackup(await chosen.text()))
      setMessage('')
    } catch (err) {
      setMessage(errorText(err))
    }
  }

  async function restore() {
    if (!pending) return
    setBusy(true)
    setMessage('')
    try {
      await importBackup(actor, pending)
      setMessage('Import done.')
      setPending(null)
    } catch (e) {
      setMessage(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="backup-h" className="st-section">
      <h3 id="backup-h">Backup</h3>
      <div className="st-card-list">
        <button type="button" className="st-row" disabled={busy} onClick={() => void download()}>
          <span>Download a backup</span>
          <span className="st-row-end">Last: {describeLastBackup(last, new Date())}</span>
        </button>
        <button
          type="button"
          className="st-row"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          <span>Restore from backup</span>
          <span className="st-row-end">Preview first</span>
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Backup file"
        onChange={(e) => void pick(e)}
      />
      {pending && (
        <div className="st-preview" role="group" aria-label="Confirm import">
          <p>
            Backup from {new Date(pending.exportedAt).toLocaleString()}: {pending.stores.length}{' '}
            stores, {pending.items.length} items, {pending.entries.length} list entries. Restoring
            puts them back and does not delete anything added since.
          </p>
          <div className="st-actions">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => void restore()}
            >
              Import now
            </button>
            <button type="button" disabled={busy} onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <p role="status">{message}</p>
    </section>
  )
}
