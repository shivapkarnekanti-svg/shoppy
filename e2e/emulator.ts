// Helpers that talk to the local Auth and Firestore emulators over REST. Emulators only.
const PROJECT = 'demo-shoppy'
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`
const AUTH_ADMIN = `http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}`

/** Puts an email on the family allowlist, the way an admin would in the console. */
export async function allowEmail(email: string, role: 'admin' | 'member' = 'member') {
  const res = await fetch(`${FIRESTORE}/allowedEmails?documentId=${encodeURIComponent(email)}`, {
    method: 'POST',
    // "owner" bypasses the security rules in the emulator.
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        familyId: { stringValue: 'family' },
        displayName: { stringValue: 'Tester' },
        role: { stringValue: role },
      },
    }),
  })
  if (!res.ok) throw new Error(`allowEmail failed: ${res.status} ${await res.text()}`)
}

/** Opens the newest verification link the emulator "sent" to this address (waits up to 5 s for it). */
export async function verifyEmail(email: string) {
  for (let attempt = 0; attempt < 25; attempt++) {
    const res = await fetch(`${AUTH_ADMIN}/oobCodes`)
    const { oobCodes } = (await res.json()) as {
      oobCodes: { email: string; requestType: string; oobLink: string }[]
    }
    const mail = oobCodes.filter((c) => c.email === email && c.requestType === 'VERIFY_EMAIL').pop()
    if (mail) {
      const done = await fetch(mail.oobLink)
      if (!done.ok) throw new Error(`Verification link failed: ${done.status}`)
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`No verification email for ${email}`)
}

/** Deletes one document, as someone with console access would (emulators only). */
export async function deleteDocument(path: string) {
  const res = await fetch(`${FIRESTORE}/${path}`, {
    method: 'DELETE',
    headers: { Authorization: 'Bearer owner' },
  })
  if (!res.ok) throw new Error(`deleteDocument failed: ${res.status} ${await res.text()}`)
}

export const uniqueEmail = (tag: string) =>
  `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`

/** Wipes all users and documents so every test starts from an empty project. */
export async function resetEmulators() {
  await fetch(`${AUTH_ADMIN}/accounts`, { method: 'DELETE' })
  await fetch(
    `http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`,
    {
      method: 'DELETE',
    },
  )
}
