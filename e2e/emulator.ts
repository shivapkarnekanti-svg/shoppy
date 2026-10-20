// Helpers that talk to the local Auth and Firestore emulators over REST. Emulators only.
const PROJECT = 'demo-shoppy'
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`
const AUTH_ADMIN = `http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}`
const IDENTITY = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}`

// "owner" bypasses the security rules in the emulator.
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }
const str = (stringValue: string) => ({ stringValue })
const now = () => ({ timestampValue: new Date().toISOString() })

/** The invite code of the family tests can join (10 chars, 32-letter alphabet, no look-alikes). */
export const SEED_CODE = 'KXMTQW7R4N'
export const SEED_FAMILY_ID = 'seed-family'

async function put(path: string, fields: Record<string, unknown>) {
  // PATCH creates or replaces the document.
  const res = await fetch(`${FIRESTORE}/${path}`, {
    method: 'PATCH',
    headers: OWNER,
    body: JSON.stringify({ fields }),
  })
  if (!res.ok) throw new Error(`put ${path} failed: ${res.status} ${await res.text()}`)
}

/** A family with an invite code, written the way the app would (families/{fid} and invites/{code}). */
export async function seedFamily(
  opts: { id?: string; name?: string; code?: string; createdBy?: string } = {},
) {
  const { id = SEED_FAMILY_ID, name = 'Seeded family', code = SEED_CODE } = opts
  await put(`families/${id}`, {
    name: str(name),
    createdBy: str(opts.createdBy ?? 'seed-admin'),
    inviteCode: str(code),
    createdAt: now(),
  })
  await put(`invites/${code}`, { familyId: str(id) })
  return { id, code }
}

/** A member of a family plus their users/{uid} lock. Needs an existing account (see uidOf). */
export async function seedMember(
  familyId: string,
  uid: string,
  role: 'admin' | 'member' = 'member',
  name = 'Tester',
) {
  await put(`families/${familyId}/members/${uid}`, {
    role: str(role),
    displayName: str(name),
    joinedAt: now(),
  })
  await put(`users/${uid}`, { familyId: str(familyId), createdAt: now() })
}

/** The Auth emulator uid of an email (the app creates accounts, so seeding has to look it up). */
export async function uidOf(email: string) {
  const res = await fetch(`${IDENTITY}/accounts:query`, {
    method: 'POST',
    headers: OWNER,
    body: JSON.stringify({ returnUserInfo: true }),
  })
  const body = (await res.json()) as { userInfo?: { localId: string; email: string }[] }
  const found = body.userInfo?.find((u) => u.email === email)
  if (!found) throw new Error(`No Auth user for ${email}`)
  return found.localId
}

interface RawDoc {
  name: string
  fields?: Record<string, { stringValue?: string }>
}

/** The family doc id and current invite code of the family with this name. */
export async function familyByName(familyName: string) {
  const res = await fetch(`${FIRESTORE}/families?pageSize=100`, { headers: OWNER })
  const body = (await res.json()) as { documents?: RawDoc[] }
  const doc = body.documents?.find((d) => d.fields?.name?.stringValue === familyName)
  const code = doc?.fields?.inviteCode?.stringValue
  if (!doc || !code) throw new Error(`No family named "${familyName}"`)
  return { id: doc.name.split('/').pop() as string, code }
}

/** The current invite code of the family with this name (what an admin sees in Settings). */
export async function inviteCodeOf(familyName: string) {
  return (await familyByName(familyName)).code
}

/** Whether a document exists (emulators only). */
export async function documentExists(path: string) {
  const res = await fetch(`${FIRESTORE}/${path}`, { headers: OWNER })
  return res.ok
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
