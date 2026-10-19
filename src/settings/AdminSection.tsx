import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { collection, deleteDoc, doc, getDocs, query, setDoc, where } from 'firebase/firestore'
import { backupFileName, BackupError, parseBackup, type Backup } from '../backup/backup'
import { exportAll, importBackup } from '../backup/restore'
import type { Actor } from '../data/actions'
import type { WithId } from '../data/group'
import type { Role, Store } from '../data/types'
import { FAMILY_ID } from '../firebase'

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
  const [allowed, setAllowed] = useState<Person[]>([])
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('member')
  const [message, setMessage] = useState('')

  // Bumped after every change so the lists are read again.
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let live = true
    Promise.all([
      getDocs(collection(actor.db, `families/${FAMILY_ID}/members`)),
      getDocs(query(collection(actor.db, 'allowedEmails'), where('familyId', '==', FAMILY_ID))),
    ])
      .then(([m, a]) => {
        if (!live) return
        setMembers(
          m.docs.map((d) => ({
            key: d.id,
            name: String(d.get('displayName')),
            email: String(d.get('email')),
            role: d.get('role') as Role,
          })),
        )
        setAllowed(
          a.docs.map((d) => ({
            key: d.id,
            name: String(d.get('displayName')),
            role: d.get('role') as Role,
          })),
        )
      })
      .catch((e: unknown) => live && setMessage(errorText(e)))
    return () => {
      live = false
    }
  }, [actor.db, version])

  async function run(job: () => Promise<void>, done: string) {
    setMessage('')
    try {
      await job()
      setMessage(done)
      setVersion((v) => v + 1)
    } catch (e) {
      setMessage(errorText(e))
    }
  }

  function allow(e: FormEvent) {
    e.preventDefault()
    const address = email.trim().toLowerCase()
    const displayName = name.trim() || address.split('@')[0]!
    if (!address.includes('@')) return setMessage('Enter an email address.')
    void run(async () => {
      await setDoc(doc(actor.db, 'allowedEmails', address), {
        familyId: FAMILY_ID,
        displayName: displayName.slice(0, 40),
        role,
      })
      setEmail('')
      setName('')
    }, `${address} can now create an account.`)
  }

  // Also takes the email off the allowlist, or the app would let them straight back in.
  const removeMember = (p: Person & { email: string }) =>
    window.confirm(
      `Remove ${p.name}? They lose access on their next request. Also disable them in Firebase console, Authentication.`,
    ) &&
    void run(async () => {
      if (allowed.some((x) => x.key === p.email)) {
        await deleteDoc(doc(actor.db, 'allowedEmails', p.email))
      }
      await deleteDoc(doc(actor.db, `families/${FAMILY_ID}/members/${p.key}`))
    }, `${p.name} was removed.`)

  const removeAllowed = (p: Person) =>
    window.confirm(`Remove ${p.key} from the allowed list?`) &&
    void run(() => deleteDoc(doc(actor.db, 'allowedEmails', p.key)), `${p.key} was removed.`)

  return (
    <section aria-labelledby="family-h" className="settings">
      <h3 id="family-h">Family</h3>
      <h4>Members</h4>
      <ul className="pills">
        {members.map((p) => (
          <li key={p.key}>
            <span>
              {p.name} ({p.email}, {p.role})
            </span>
            {p.key !== actor.uid && (
              <button type="button" className="link" onClick={() => removeMember(p)}>
                Remove<span className="sr"> member {p.name}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <h4>Allowed to create an account</h4>
      <ul className="pills">
        {allowed.map((p) => (
          <li key={p.key}>
            <span>
              {p.key} ({p.role})
            </span>
            <button type="button" className="link" onClick={() => removeAllowed(p)}>
              Remove<span className="sr"> {p.key} from the allowed list</span>
            </button>
          </li>
        ))}
      </ul>
      <form className="inline" onSubmit={allow}>
        <label className="field">
          <span>Email to allow</span>
          <input
            type="email"
            value={email}
            autoComplete="off"
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Their name</span>
          <input
            value={name}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Role</span>
          <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="member">member</option>
            <option value="admin">admin</option>
          </select>
        </label>
        <button type="submit" className="secondary">
          Allow this email
        </button>
      </form>
      <p role="status">{message}</p>
    </section>
  )
}

function BackupSection({ actor }: { actor: Actor }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<Backup | null>(null)
  const file = useRef<HTMLInputElement>(null)

  async function download() {
    setBusy(true)
    setMessage('')
    try {
      const now = new Date()
      const backup = await exportAll(actor.db, now)
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = backupFileName(now)
      link.click()
      URL.revokeObjectURL(url)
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
    <section aria-labelledby="backup-h" className="settings">
      <h3 id="backup-h">Backup</h3>
      <p>
        Save a copy of the list, items and stores. Importing puts them back and does not delete
        anything added since.
      </p>
      <div className="inline">
        <button type="button" className="secondary" disabled={busy} onClick={() => void download()}>
          Export list data (JSON)
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          Import
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          aria-label="Backup file"
          onChange={(e) => void pick(e)}
        />
      </div>
      {pending && (
        <div className="setup" role="group" aria-label="Confirm import">
          <p>
            Backup from {new Date(pending.exportedAt).toLocaleString()}: {pending.stores.length}{' '}
            stores, {pending.items.length} items, {pending.entries.length} list entries. Import it?
          </p>
          <div className="inline">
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
