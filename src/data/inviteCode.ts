/** 32 characters, so a random byte maps evenly (`& 31`). No I, O, 0 or 1: nothing to mix up. */
export const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const INVITE_LENGTH = 12

/** A random invite code (60 bits). It is the id of `invites/{code}`, so it must be unguessable. */
export function generateInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(INVITE_LENGTH))
  return Array.from(bytes, (b) => INVITE_ALPHABET[b & 31]).join('')
}

/** What a person typed, as the code it stands for: upper case, without spaces or dashes. */
export const normalizeInviteCode = (typed: string): string =>
  typed.toUpperCase().replace(/[\s-]/g, '')
