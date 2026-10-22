import type { StoreColor } from '../data/types'

export interface Chain {
  /** Matches `key` in seed/seed.json so the starter items land in the right store. */
  key: string
  name: string
  color: StoreColor
  emoji: string
  /** Ticked when the country is first picked. */
  pick?: boolean
}

export const COUNTRIES = [
  { code: 'US', name: 'United States' },
  { code: 'CA', name: 'Canada' },
  { code: 'IN', name: 'India' },
] as const
export type CountryCode = (typeof COUNTRIES)[number]['code']

const c = (key: string, name: string, color: StoreColor, emoji: string, pick = false): Chain => ({
  key,
  name,
  color,
  emoji,
  pick,
})

/** Big grocery and everyday chains per country. Anyone can rename, hide or add stores later. */
export const CHAINS: Record<CountryCode, Chain[]> = {
  US: [
    c('costco', 'Costco', 'blue', '🛒', true),
    c('trader-joes', "Trader Joe's", 'red', '🛍️', true),
    c('indian-store', 'Indian store', 'orange', '🌶️', true),
    c('walmart', 'Walmart', 'blue', '🛒'),
    c('target', 'Target', 'red', '🎯'),
    c('kroger', 'Kroger', 'blue', '🛒'),
    c('whole-foods', 'Whole Foods', 'green', '🥬'),
    c('aldi', 'Aldi', 'teal', '🛒'),
    c('safeway', 'Safeway', 'red', '🛒'),
    c('publix', 'Publix', 'green', '🛒'),
    c('sams-club', "Sam's Club", 'blue', '🛒'),
    c('cvs', 'CVS', 'red', '💊'),
    c('walgreens', 'Walgreens', 'red', '💊'),
  ],
  CA: [
    c('costco', 'Costco', 'blue', '🛒', true),
    c('walmart', 'Walmart', 'blue', '🛒', true),
    c('loblaws', 'Loblaws', 'red', '🛒'),
    c('no-frills', 'No Frills', 'orange', '🛒'),
    c('superstore', 'Real Canadian Superstore', 'red', '🛒'),
    c('sobeys', 'Sobeys', 'green', '🛒'),
    c('metro', 'Metro', 'red', '🛒'),
    c('freshco', 'FreshCo', 'green', '🥬'),
    c('save-on-foods', 'Save-On-Foods', 'red', '🛒'),
    c('tnt', 'T&T Supermarket', 'teal', '🥢'),
    c('shoppers', 'Shoppers Drug Mart', 'red', '💊'),
    c('indian-store', 'Indian store', 'orange', '🌶️'),
  ],
  IN: [
    c('dmart', 'DMart', 'green', '🛒', true),
    c('kirana', 'Local kirana store', 'orange', '🏪', true),
    c('reliance-smart', 'Reliance Smart', 'blue', '🛒'),
    c('more', 'More', 'red', '🛒'),
    c('star-bazaar', 'Star Bazaar', 'purple', '🛒'),
    c('spencers', "Spencer's", 'green', '🛒'),
    c('natures-basket', "Nature's Basket", 'teal', '🥬'),
    c('bigbasket', 'BigBasket', 'green', '📦'),
    c('blinkit', 'Blinkit', 'orange', '⚡'),
    c('zepto', 'Zepto', 'purple', '⚡'),
    c('instamart', 'Swiggy Instamart', 'orange', '⚡'),
    c('jiomart', 'JioMart', 'blue', '📦'),
  ],
}

const KEY = 'shoppy.country'

/** The country picked last on this device, or US. Storage can throw, so a slip means US. */
export function savedCountry(): CountryCode {
  try {
    const v = localStorage.getItem(KEY)
    if (COUNTRIES.some((x) => x.code === v)) return v as CountryCode
  } catch (e) {
    console.info('Could not read the country', e)
  }
  return 'US'
}

export function saveCountry(code: CountryCode): void {
  try {
    localStorage.setItem(KEY, code)
  } catch (e) {
    console.info('Could not save the country', e)
  }
}
