import { useState } from 'react'
import type { Actor } from '../data/actions'
import type { Role } from '../data/types'
import { removeMember } from '../data/familyActions'
import { readySession } from './sessionOf'
import type { Family, Person } from './useMembers'

const joinedText = (d: Date | null) =>
  d
    ? `Joined ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
    : ''

/** Everyone in the family. Only the admin sees Remove; the rules enforce that too. */
export function PeoplePage({ actor, role, family }: { actor: Actor; role: Role; family: Family }) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const admins = family.members.filter((m) => m.role === 'admin').length

  async function remove(p: Person) {
    if (
      !window.confirm(`Remove ${p.name} from the family? They can create or join a family again.`)
    )
      return
    setMessage('')
    setError('')
    setBusy(true)
    try {
      await removeMember(readySession(actor, 'admin'), p.key)
      setMessage(`${p.name} was removed.`)
      family.reload()
    } catch (e) {
      setError(
        (e as { code?: string })?.code === 'permission-denied'
          ? 'Not allowed. Only the admin can do this.'
          : 'Something went wrong. Check your connection and try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {family.error && <p role="alert">Could not load the family. Check your connection.</p>}
      <ul className="st-card st-people">
        {family.members.map((p) => (
          <li key={p.key}>
            <span className="st-pavatar" aria-hidden="true">
              {p.name.charAt(0).toUpperCase()}
            </span>
            <span className="st-pwho">
              <span className="st-pname">
                {p.name}
                {p.key === actor.uid && <span className="st-psub"> (you)</span>}
              </span>
              <span className="st-psub">
                {p.role === 'admin' ? 'Admin' : 'Member'}
                {p.joined && ` · ${joinedText(p.joined)}`}
              </span>
              <span className="st-psub">{p.email}</span>
            </span>
            {role === 'admin' && p.key !== actor.uid && (
              <button
                type="button"
                className="link danger"
                disabled={busy}
                onClick={() => void remove(p)}
              >
                Remove<span className="sr"> member {p.name}</span>
              </button>
            )}
            {p.key === actor.uid && p.role === 'admin' && admins === 1 && (
              <span className="st-pnote">Only admin, can&apos;t be removed</span>
            )}
          </li>
        ))}
      </ul>
      <p role="status">{message}</p>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
