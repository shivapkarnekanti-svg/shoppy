/**
 * 28 characters: no I, O, 0, 1 (look like letters or digits) and no B, S, 5, 8 (look alike when
 * read aloud or in a bad font). A subset of the alphabet in firestore.rules, so no rules change.
 */
export const INVITE_ALPHABET = 'ACDEFGHJKLMNPQRTUVWXYZ234679'
export const INVITE_LENGTH = 12

/** 9 × 28: bytes at or above it are dropped so every character is equally likely. */
const LIMIT = 252

/** A random invite code (about 57.7 bits). It is the id of `invites/{code}`, so it must be unguessable. */
export function generateInviteCode(): string {
  let code = ''
  while (code.length < INVITE_LENGTH) {
    for (const b of crypto.getRandomValues(new Uint8Array(INVITE_LENGTH * 2))) {
      if (b < LIMIT && code.length < INVITE_LENGTH) code += INVITE_ALPHABET[b % 28]
    }
  }
  return code
}

/** Shows a code in groups of four: "ABCDEFGHJKLM" gives "ABCD EFGH JKLM". */
export const formatInviteCode = (code: string): string => code.replace(/(.{4})(?=.)/g, '$1 ')

/** What a person typed, as the code it stands for: upper case, without spaces or dashes. */
export const normalizeInviteCode = (typed: string): string =>
  typed.toUpperCase().replace(/[\s-]/g, '')
