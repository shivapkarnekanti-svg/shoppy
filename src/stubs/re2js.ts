// Stands in for `re2js` in the production bundle. Firestore 13 imports it only to evaluate regex
// expressions in pipeline queries, which Shoppy never runs; the real package is about 35 KB gz.
export const RE2JS = {
  compile(): never {
    throw new Error('Regular expressions are not available in this build')
  },
}
