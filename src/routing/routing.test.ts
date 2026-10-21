import { describe, expect, it } from 'vitest'
import seed from '../../seed/seed.json'
import {
  learn,
  match,
  mergeFields,
  normalize,
  parseAdd,
  pickHeard,
  route,
  spokenToAt,
  spokenToList,
  splitQuantity,
  stripCommand,
  type RoutableItem,
} from './index'

/** The starter data from seed/seed.json, with the store key standing in for the store id. */
function seedItems(): RoutableItem[] {
  return seed.items.map((i) => ({
    id: i.canonicalName,
    canonicalName: i.canonicalName,
    aliases: [...i.aliases],
    storeIds: i.store ? [i.store] : [],
    primaryStoreId: i.store,
    timesChosen: {},
  }))
}

type Outcome =
  | { kind: 'store'; storeId: string; quantity: string }
  | { kind: 'ask'; quantity: string }
  | { kind: 'suggest'; item: string }

/** Runs the whole pipeline the way the add box does. */
function file(typed: string, items: RoutableItem[] = seedItems()): Outcome {
  const { name, quantity } = normalize(typed)
  const found = match(name, items)
  if (found.kind === 'suggestion') return { kind: 'suggest', item: found.item.canonicalName }
  if (found.kind === 'none') return { kind: 'ask', quantity }
  const routed = route(found.item)
  return routed.kind === 'store'
    ? { kind: 'store', storeId: routed.storeId, quantity }
    : { kind: 'ask', quantity }
}

describe('brief section 7 table', () => {
  it.each(['Milk', 'whole milk', '2% milk', 'eggs'])('%s goes to Costco', (typed) => {
    expect(file(typed)).toMatchObject({ kind: 'store', storeId: 'costco' })
  })

  it('"a dozen eggs" goes to Costco with quantity "a dozen"', () => {
    expect(file('a dozen eggs')).toEqual({ kind: 'store', storeId: 'costco', quantity: 'a dozen' })
  })

  it.each(['bread', 'cheese'])('%s goes to Trader Joe’s', (typed) => {
    expect(file(typed)).toMatchObject({ kind: 'store', storeId: 'trader-joes' })
  })

  it.each(['ladysfinger', "lady's finger", 'bhindi', 'Okra'])(
    '%s goes to the Indian store',
    (t) => {
      expect(file(t)).toMatchObject({ kind: 'store', storeId: 'indian-store' })
    },
  )

  it('"bhendi" suggests okra when it is not a known alias', () => {
    const items = seedItems()
    const okra = items.find((i) => i.id === 'okra')!
    okra.aliases = okra.aliases.filter((a) => a !== 'bhendi')
    expect(file('bhendi', items)).toEqual({ kind: 'suggest', item: 'okra' })
  })

  it('"bhendi" is an exact match while the seed lists it as an alias', () => {
    expect(file('bhendi')).toMatchObject({ kind: 'store', storeId: 'indian-store' })
  })

  it('"dahi" asks for a store', () => {
    expect(file('dahi')).toEqual({ kind: 'ask', quantity: '' })
  })

  it('a brand-new word asks for a store', () => {
    expect(file('quinoa')).toEqual({ kind: 'ask', quantity: '' })
  })

  it('the same new word routes automatically once a store was chosen', () => {
    const items = seedItems()
    expect(file('kale', items).kind).toBe('ask')
    items.push({ id: 'new', ...learn(null, 'kale', 'costco') })
    expect(file('kale', items)).toMatchObject({ kind: 'store', storeId: 'costco' })
    expect(file('2 kales', items)).toMatchObject({
      kind: 'store',
      storeId: 'costco',
      quantity: '2',
    })
  })
})

describe('normalize', () => {
  it('lowercases, trims and collapses spaces', () => {
    expect(normalize('  Whole   MILK ')).toEqual({ name: 'whole milk', quantity: '' })
  })

  it.each([
    ['2 x milk', '2', 'milk'],
    ['2x milk', '2', 'milk'],
    ['3 apples', '3', 'apple'],
    ['1 gallon milk', '1 gallon', 'milk'],
    ['2 lbs onions', '2 lbs', 'onion'],
    ['a dozen eggs', 'a dozen', 'egg'],
    ['dozen eggs', 'dozen', 'egg'],
  ])('pulls the quantity out of "%s"', (typed, quantity, name) => {
    expect(normalize(typed)).toEqual({ name, quantity })
  })

  it('does not take "2%" for a quantity', () => {
    expect(normalize('2% milk')).toEqual({ name: '2% milk', quantity: '' })
  })

  it('keeps the text when it is only a number', () => {
    expect(normalize('7')).toEqual({ name: '7', quantity: '' })
  })

  it.each([
    ['eggs', 'egg'],
    ['tomatoes', 'tomato'],
    ['cherries', 'cherry'],
    ['peaches', 'peach'],
    ['boxes', 'box'],
    ['cheeses', 'cheese'],
    ['glasses', 'glass'],
  ])('makes "%s" singular', (plural, singular) => {
    expect(normalize(plural).name).toBe(singular)
  })

  it.each(['hummus', 'swiss cheese', 'asparagus', 'couscous', 'molasses', 'bass'])(
    'leaves "%s" alone',
    (word) => {
      expect(normalize(word).name).toBe(word)
    },
  )
})

describe('match', () => {
  it('strips descriptor words and retries', () => {
    const items = seedItems()
    for (const typed of ['organic eggs', 'large eggs', 'skim milk', '1% milk', 'fresh bread']) {
      expect(match(normalize(typed).name, items).kind).toBe('exact')
    }
  })

  it('suggests, never silently merges, on a typo', () => {
    const found = match(normalize('okara').name, seedItems())
    expect(found).toMatchObject({ kind: 'suggestion', item: { canonicalName: 'okra' } })
  })

  it('allows only one edit on short words', () => {
    expect(match('mllk', seedItems()).kind).toBe('suggestion')
    expect(match('mxxk', seedItems()).kind).toBe('none')
  })

  it('finds nothing for an unrelated word', () => {
    expect(match('quinoa', seedItems()).kind).toBe('none')
  })
})

describe('route', () => {
  const base: RoutableItem = {
    id: 'i',
    canonicalName: 'rice',
    aliases: [],
    storeIds: [],
    primaryStoreId: null,
    timesChosen: {},
  }

  it('asks when the item has no store', () => {
    expect(route(base)).toEqual({ kind: 'ask' })
  })

  it('files at the only store', () => {
    expect(route({ ...base, storeIds: ['a'], primaryStoreId: 'a' })).toEqual({
      kind: 'store',
      storeId: 'a',
      others: [],
    })
  })

  it('uses the primary store and offers the others as chips', () => {
    expect(route({ ...base, storeIds: ['a', 'b', 'c'], primaryStoreId: 'b' })).toEqual({
      kind: 'store',
      storeId: 'b',
      others: ['a', 'c'],
    })
  })

  it('falls back to the most chosen store when there is no primary', () => {
    const item = { ...base, storeIds: ['a', 'b'], timesChosen: { a: 1, b: 4 } }
    expect(route(item)).toMatchObject({ storeId: 'b', others: ['a'] })
  })

  it('ignores stores that are archived or gone', () => {
    const item = { ...base, storeIds: ['a', 'b'], primaryStoreId: 'a' }
    expect(route(item, new Set(['b']))).toMatchObject({ storeId: 'b', others: [] })
    expect(route(item, new Set())).toEqual({ kind: 'ask' })
  })
})

describe('learn', () => {
  it('creates an item remembered at the chosen store', () => {
    expect(learn(null, 'Kale', 'costco')).toEqual({
      canonicalName: 'kale',
      aliases: [],
      storeIds: ['costco'],
      primaryStoreId: 'costco',
      timesChosen: { costco: 1 },
    })
  })

  it('adds a second store without taking over as primary, unless asked', () => {
    const item = { ...seedItems()[0]!, timesChosen: { costco: 2 } }
    const added = learn(item, 'milk', 'trader-joes')
    expect(added.storeIds).toEqual(['costco', 'trader-joes'])
    expect(added.primaryStoreId).toBe('costco')
    expect(added.timesChosen).toEqual({ costco: 2, 'trader-joes': 1 })
    expect(learn(item, 'milk', 'trader-joes', { primary: true }).primaryStoreId).toBe('trader-joes')
  })

  it('remembers the typed text as an alias when it differs, up to 20', () => {
    const item = seedItems().find((i) => i.id === 'okra')!
    expect(learn(item, 'okara', 'indian-store', { alias: true }).aliases).toContain('okara')
    const full = { ...item, aliases: Array.from({ length: 20 }, (_, n) => `a${n}`) }
    expect(learn(full, 'okara', 'indian-store', { alias: true }).aliases).toHaveLength(20)
  })
})

describe('mergeFields', () => {
  const item = (
    canonicalName: string,
    aliases: string[],
    storeIds: string[],
    p: string | null,
  ) => ({
    canonicalName,
    aliases,
    storeIds,
    primaryStoreId: p,
    timesChosen: Object.fromEntries(storeIds.map((id) => [id, 1])),
  })

  it('turns the source into aliases of the target and joins the stores', () => {
    const merged = mergeFields(
      item('yogurt', ['dahi'], [], null),
      item('curd', ['thayir'], ['indian-store'], 'indian-store'),
    )
    expect(merged.aliases).toEqual(['dahi', 'curd', 'thayir'])
    expect(merged.storeIds).toEqual(['indian-store'])
    expect(merged.primaryStoreId).toBe('indian-store')
    expect(merged.timesChosen).toEqual({ 'indian-store': 1 })
  })

  it('keeps the target primary, drops duplicates, and caps aliases at 20', () => {
    const target = item(
      'milk',
      Array.from({ length: 19 }, (_, n) => `m${n}`),
      ['costco'],
      'costco',
    )
    const merged = mergeFields(target, item('Milks', ['milk', 'x', 'y'], ['costco', 'tj'], 'tj'))
    expect(merged.aliases).toHaveLength(20)
    expect(merged.aliases).not.toContain('milk')
    expect(merged.primaryStoreId).toBe('costco')
    expect(merged.timesChosen).toEqual({ costco: 2, tj: 1 })
  })
})

describe('parseAdd (@store)', () => {
  const stores = [
    { id: 'c', name: 'Costco', sortOrder: 0 },
    { id: 'i', name: 'Indian store', sortOrder: 1 },
    { id: 't', name: "Trader Joe's", sortOrder: 2 },
    { id: 'ia', name: 'Instacart', sortOrder: 3 },
  ]
  const none = { storeId: null, unmatched: null }
  it('takes a trailing @store by prefix of the name or of a word', () => {
    expect(parseAdd('2 gal milk @costco', stores)).toEqual({
      text: '2 gal milk',
      storeId: 'c',
      unmatched: null,
    })
    expect(parseAdd('atta @ind', stores).storeId).toBe('i')
    expect(parseAdd('atta @store', stores).storeId).toBe('i')
    expect(parseAdd('nuts @joes', stores).storeId).toBe('t')
    expect(parseAdd('nuts @TRADER', stores).storeId).toBe('t')
  })
  it('lets the first store in the family order win when several fit', () => {
    expect(parseAdd('x @in', stores).storeId).toBe('i')
  })
  it('takes initials and prefixes of initials', () => {
    expect(parseAdd('pears @tj', stores).storeId).toBe('t')
    expect(parseAdd('pears @is', stores).storeId).toBe('i')
  })
  it('removes a token that fits no store and reports it', () => {
    expect(parseAdd('test pears @xyz', stores)).toEqual({
      text: 'test pears',
      storeId: null,
      unmatched: 'xyz',
    })
  })
  it('leaves the text alone when the @ is bare or not a suffix', () => {
    expect(parseAdd('eggs @', stores)).toEqual({ text: 'eggs @', ...none })
    expect(parseAdd('a@costco b', stores)).toMatchObject(none)
    expect(parseAdd('a@b', stores)).toMatchObject(none)
    expect(parseAdd('@costco eggs', stores)).toMatchObject(none)
  })
})

describe('spokenToAt', () => {
  const stores = [
    { id: 'c', name: 'Costco', sortOrder: 0 },
    { id: 't', name: "Trader Joe's", sortOrder: 1 },
  ]
  it('turns "X at <store>" into an @store suffix that parseAdd understands', () => {
    const at = spokenToAt('honey at Trader Joe', stores)
    expect(at).toBe('honey @traderjoe')
    expect(parseAdd(at, stores)).toEqual({ text: 'honey', storeId: 't', unmatched: null })
    expect(spokenToAt('2 gallons of milk from the Costco', stores)).toBe(
      '2 gallons of milk @costco',
    )
    expect(spokenToAt('eggs at Trader Joes', stores)).toBe('eggs @traderjoes')
  })
  it('leaves everything else alone', () => {
    expect(spokenToAt('bread at home', stores)).toBe('bread at home')
    expect(spokenToAt('milk', stores)).toBe('milk')
    expect(spokenToAt('at costco', stores)).toBe('at costco')
    expect(spokenToAt('milk at co', stores)).toBe('milk at co')
  })
})

describe('spoken forms', () => {
  const stores = [
    { id: 'c', name: 'Costco', sortOrder: 0 },
    { id: 't', name: "Trader Joe's", sortOrder: 1 },
  ]
  it('finds a store despite a speech-to-text slip', () => {
    expect(spokenToAt('honey at Trader Joes', stores)).toBe('honey @traderjoes')
    expect(spokenToAt('honey at Trader Jo', stores)).toBe('honey @traderjo')
    expect(spokenToAt('milk at Costko', stores)).toBe('milk @costco')
    expect(spokenToAt('naan at Trader Joos', stores)).toBe('naan @traderjoes')
    expect(spokenToAt('kale at Joes', stores)).toBe('kale @joes')
    expect(spokenToAt('milk at Cosco', stores)).toBe('milk @costco')
    expect(spokenToAt('milk at Walmart', stores)).toBe('milk at Walmart')
    expect(spokenToAt('milk at home', stores)).toBe('milk at home')
  })
  it('reads number words and common spoken amounts as quantities', () => {
    expect(splitQuantity('three apples')).toEqual({ rest: 'apples', quantity: '3' })
    expect(splitQuantity('Two dozen eggs')).toEqual({ rest: 'eggs', quantity: '2 dozen' })
    expect(splitQuantity('a couple of onions')).toEqual({ rest: 'onions', quantity: '2' })
    expect(splitQuantity('couple onions')).toEqual({ rest: 'onions', quantity: '2' })
    expect(splitQuantity('half a kilo rice')).toEqual({ rest: 'rice', quantity: '1/2 kilo' })
    expect(splitQuantity('2 lb chicken')).toEqual({ rest: 'chicken', quantity: '2 lb' })
    expect(splitQuantity('500 g paneer')).toEqual({ rest: 'paneer', quantity: '500 g' })
    expect(splitQuantity('half a dozen eggs')).toEqual({ rest: 'eggs', quantity: 'half a dozen' })
    expect(splitQuantity('one')).toEqual({ rest: 'one', quantity: '' })
    expect(splitQuantity('milk')).toEqual({ rest: 'milk', quantity: '' })
  })
  it('splits several spoken items and gives each the named store', () => {
    expect(spokenToList('milk, eggs and bread from Costco', stores)).toBe(
      'milk @costco, eggs @costco, bread @costco',
    )
    expect(spokenToList('milk and eggs', stores)).toBe('milk, eggs')
    expect(spokenToList('milk, eggs, and bread', stores)).toBe('milk, eggs, bread')
    expect(spokenToList('honey at Trader Joe', stores)).toBe('honey @traderjoe')
    expect(spokenToList('2 milk', stores)).toBe('2 milk')
    expect(spokenToList('1,5 kg rice', stores)).toBe('1,5 kg rice')
  })
})

describe('stripCommand', () => {
  it('drops leading command words and a trailing "to the list"', () => {
    expect(stripCommand('add pasta')).toBe('pasta')
    expect(stripCommand('Buy 2 pounds of rice')).toBe('2 pounds of rice')
    expect(stripCommand('please add milk to my list')).toBe('milk')
    expect(stripCommand('we need eggs')).toBe('eggs')
  })
  it('keeps text without commands and never returns empty', () => {
    expect(stripCommand('pasta')).toBe('pasta')
    expect(stripCommand('add')).toBe('add')
  })
})

describe('more ways to say the store', () => {
  const stores = [
    { id: 'w', name: 'Walmart', sortOrder: 0 },
    { id: 'c', name: 'Costco', sortOrder: 1 },
    { id: 't', name: "Trader Joe's", sortOrder: 2 },
    { id: 'i', name: 'Indian store', sortOrder: 3 },
  ]
  it('understands "to", "on" and a trailing "list"', () => {
    expect(spokenToAt('milk to Walmart', stores)).toBe('milk @walmart')
    expect(spokenToAt('milk on the Walmart list', stores)).toBe('milk @walmart')
    expect(spokenToAt('atta for the Indian store', stores)).toBe('atta @indianstore')
  })
  it('understands the store named first', () => {
    expect(spokenToAt('Walmart: milk and eggs', stores)).toBe('milk and eggs @walmart')
    expect(spokenToAt('for Walmart get milk', stores)).toBe('milk @walmart')
    expect(spokenToAt('at Costco add honey', stores)).toBe('honey @costco')
    expect(spokenToAt("Trader Joe's, honey", stores)).toBe('honey @traderjoes')
    expect(spokenToList('Walmart: milk, eggs and bread', stores)).toBe(
      'milk, eggs, bread'
        .split(', ')
        .map((p) => p + ' @walmart')
        .join(', '),
    )
  })
  it('finds a store that was heard as two words or with a slip', () => {
    expect(spokenToAt('milk at wall mart', stores)).toBe('milk @walmart')
    expect(spokenToAt('milk at Walmarts', stores)).toBe('milk @walmart')
  })
  it('leaves sentences that do not name a store alone', () => {
    expect(spokenToAt('water for the dog', stores)).toBe('water for the dog')
    expect(spokenToAt('for home get milk', stores)).toBe('for home get milk')
    expect(spokenToAt('Walmart milk', stores)).toBe('Walmart milk')
    expect(spokenToAt('add milk to coffee', stores)).toBe('add milk to coffee')
  })
  it('prefers the speech guess that names a store', () => {
    expect(pickHeard(['milk at wallmark', 'milk at Walmart', 'milk'], stores)).toBe(
      'milk at wallmark',
    )
    expect(pickHeard(['milk at the mall', 'milk at Walmart'], stores)).toBe('milk at Walmart')
    expect(pickHeard(['bread at home', 'bread at hone'], stores)).toBe('bread at home')
    expect(pickHeard([], stores)).toBe('')
  })
})
