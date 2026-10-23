import type { WithId } from '../data/group'
import type { Store } from '../data/types'

/** The wording of the "Use with AI" prompt. Edit the text here, not in the screen. */
export const AI_INTRO = 'Turn what I tell you into a shopping list for my Shoppy app.'
export const AI_FORMAT_WITH_STORES = 'quantity item @store'
export const AI_FORMAT_NO_STORES = 'quantity item'
export const AI_OUTRO = 'Now wait for me to tell you what I need.'

/** Names of the stores that are not archived, in family order. */
export function activeStoreNames(stores: WithId<Store>[]): string[] {
  return [...stores]
    .filter((s) => !s.archived)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => s.name)
}

/** The rule lines shared by the copy-paste prompt and the built-in helper. */
export function aiRules(names: string[]): string[] {
  return [
    '- The quantity is optional. Write it first, for example "2 milk" or "1 kg atta".',
    ...(names.length > 0
      ? [
          `- Use only these stores: ${names.join(', ')}. Write the store as @ plus its full name, for example @${names[0]}.`,
          '- If you are not sure which store an item belongs to, leave @store off.',
        ]
      : []),
    '- Do not add headings, numbering, bullets, explanations or any other text.',
    '- Keep each item short, in plain words.',
  ]
}

/** Builds the prompt as plain text. Store names are inserted as they are. */
export function buildAiPrompt(stores: WithId<Store>[]): string {
  const names = activeStoreNames(stores)
  const hasStores = names.length > 0
  const rules = aiRules(names)
  return [
    AI_INTRO,
    '',
    'Reply with only the list, in one code block, one item per line, in this format:',
    hasStores ? AI_FORMAT_WITH_STORES : AI_FORMAT_NO_STORES,
    '',
    'Rules:',
    ...rules,
    '',
    AI_OUTRO,
  ].join('\n')
}
