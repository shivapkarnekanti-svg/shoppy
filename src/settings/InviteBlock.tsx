import { lazy, Suspense, useState } from 'react'
import { formatInviteCode, inviteUrl } from '../data/inviteCode'

const InviteQr = lazy(() => import('./InviteQr'))

const TITLE = 'Join our family on Shoppy'

/** The message that goes out with an invite: the link, and the code for typing it by hand. */
export function inviteText(code: string, origin: string): string {
  return `Join our family on Shoppy: ${inviteUrl(code, origin)}
Or open ${origin}, sign up, choose "Join with code" and enter ${formatInviteCode(code)}.`
}

/** A `mailto:` link with the invite as the body and no recipient. */
export function inviteMailto(code: string, origin: string): string {
  return `mailto:?subject=${encodeURIComponent(TITLE)}&body=${encodeURIComponent(inviteText(code, origin))}`
}

interface Props {
  code: string
  busy: boolean
  onRegenerate: () => void
  onMessage: (text: string) => void
  onError: (text: string) => void
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** The invite code in groups of four, with Share, Copy, email and Regenerate. */
export function InviteBlock({ code, busy, onRegenerate, onMessage, onError }: Props) {
  const [qr, setQr] = useState(false)
  async function copy() {
    onMessage('')
    onError('')
    if (await copyText(formatInviteCode(code))) onMessage('Copied')
    else onError('Could not copy. Select the code and copy it by hand.')
  }

  async function share() {
    onMessage('')
    onError('')
    const text = inviteText(code, location.origin)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: TITLE, text })
        return
      } catch (e) {
        if ((e as { name?: string })?.name === 'AbortError') return
      }
    }
    if (await copyText(text)) onMessage('Invite copied')
    else onError('Could not share. Copy the code and send it by hand.')
  }

  return (
    <div className="st-invite">
      <h3>Invite code</h3>
      <p className="st-code">{formatInviteCode(code)}</p>
      <button
        type="button"
        className="primary st-share"
        disabled={!code}
        onClick={() => void share()}
      >
        Share invite
      </button>
      <div className="st-actions">
        <button type="button" disabled={!code} aria-expanded={qr} onClick={() => setQr(!qr)}>
          {qr ? 'Hide QR code' : 'Show QR code'}
        </button>
        <button type="button" disabled={!code} onClick={() => void copy()}>
          Copy <span className="sr">invite code</span>
        </button>
        <button type="button" disabled={busy} onClick={onRegenerate}>
          Regenerate
        </button>
      </div>
      {qr && code && (
        <Suspense fallback={<p className="meta">Loading…</p>}>
          <InviteQr text={inviteUrl(code, location.origin)} />
        </Suspense>
      )}
      {code && (
        <a className="st-mail" href={inviteMailto(code, location.origin)}>
          Invite by email instead
        </a>
      )}
      <p className="meta">
        Anyone with this code or link can join your family. Regenerate it once everyone has joined.
      </p>
    </div>
  )
}
