// What a whole listing offers, written onto every one of its rows. Pure.
//
// Each variation is its own row, and a row only names its own options: the
// "No Arms" row of a chair says nothing about the "Height Adjustable Arms" row
// beside it. An assistant that lands on one row, or reads one row's text to
// answer "does it come with arms?", then honestly does not know. So every row
// also carries the listing's full menu of choices, with the starting price of
// each where the choices differ in price, and any extras the listing offers.

/** An option as the listing defines it, values in the shop's own order. */
export type ChoiceOption = { name: string; values: ReadonlyArray<{ id: string; label: string }> }

/** One variation that is on sale through the feed: what it is, and what it costs. */
export type ChoiceVariant = { optionValueIds: readonly string[]; price: number }

export type ListingChoice = { name: string; values: Array<{ label: string; from: number }> }

/** Each option with only the values a buyable variation actually uses, each
 *  value's lowest price across those variations. An option whose values have
 *  all gone (every variation using them disabled or sold out and hidden) is
 *  left out: offering it would be offering something that cannot be bought. */
export function listingChoices(options: readonly ChoiceOption[], variants: readonly ChoiceVariant[]): ListingChoice[] {
  const lowest = new Map<string, number>()
  for (const variant of variants) {
    if (!(variant.price > 0)) continue
    for (const id of variant.optionValueIds) {
      const seen = lowest.get(id)
      if (seen === undefined || variant.price < seen) lowest.set(id, variant.price)
    }
  }
  const out: ListingChoice[] = []
  for (const option of options) {
    const name = option.name.replace(/\s+/g, ' ').trim()
    if (!name) continue
    const labels = new Set<string>()
    const values: ListingChoice['values'] = []
    for (const value of option.values) {
      const label = value.label.replace(/\s+/g, ' ').trim()
      const from = lowest.get(value.id)
      // Two values may share a label (told apart by swatch); to a reader they
      // are one choice, at the cheaper of the two.
      if (!label || from === undefined) continue
      if (labels.has(label)) {
        const existing = values.find((v) => v.label === label)
        if (existing && from < existing.from) existing.from = from
        continue
      }
      labels.add(label)
      values.push({ label, from })
    }
    if (values.length > 0) out.push({ name, values })
  }
  return out
}

/** `£189.00`, in the shop's currency, the way a person would write it. */
export function readablePrice(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency: currency.toUpperCase() }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency.toUpperCase()}`
  }
}

/** "a, b or c" */
function orList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`
}

/** Values named before the rest are summarised as a count. Generous, since
 *  the colour someone asks for is usually the one in the long tail. */
export const VALUES_LISTED = 60

/** One sentence per option: "Arm Option: No Arms (from £189.00) or Height
 *  Adjustable Arms (from £219.00)." Prices are only shown where they differ
 *  between that option's values - "from" on every colour at the same price
 *  is noise. A single-valued option is still stated: it is a fact about every
 *  variation ("Back Colour: Black only"). */
export function choicesText(choices: readonly ListingChoice[], currency: string): string {
  if (choices.length === 0) return ''
  const parts = choices.map((choice) => {
    const priced = new Set(choice.values.map((v) => v.from)).size > 1
    const shown = choice.values.slice(0, VALUES_LISTED).map((v) => (priced ? `${v.label} (from ${readablePrice(v.from, currency)})` : v.label))
    const more = choice.values.length - shown.length
    if (choice.values.length === 1) return `${choice.name}: ${shown[0]} only`
    const list = more > 0 ? `${shown.join(', ')} and ${more} more` : orList(shown)
    return `${choice.name} (${choice.values.length} choices): ${list}`
  })
  return `Available options on this product: ${parts.join('. ')}.`
}

/** "This variation: Headrest: With Headrest; Arm Option: Height Adjustable
 *  Arms." - the row's own `Name: value` facts, labelled so they cannot be read
 *  as the whole listing's. */
export function selectedText(facts: readonly string[]): string {
  const clean = facts.map((fact) => fact.replace(/\s+/g, ' ').trim()).filter(Boolean)
  return clean.length > 0 ? `This variation: ${clean.join('; ')}.` : ''
}

/** Personalisation and extras a listing offers, by name only. Their prices
 *  are left out on purpose: they are stored as typed, and stating one without
 *  knowing for certain whether it includes tax would be a guess. */
export type ChoiceAddon = { type: string; label: string; required: boolean; choices?: ReadonlyArray<{ label: string }> }

export function addonsText(addons: readonly ChoiceAddon[]): string {
  const parts: string[] = []
  for (const addon of addons) {
    const label = addon.label.replace(/\s+/g, ' ').trim()
    if (!label) continue
    const picks = (addon.choices ?? []).map((c) => c.label.replace(/\s+/g, ' ').trim()).filter(Boolean)
    const detail = addon.type === 'SELECT' && picks.length > 0 ? ` (${orList(picks.slice(0, VALUES_LISTED))})` : ''
    parts.push(`${label}${detail}${addon.required ? ', required' : ''}`)
  }
  return parts.length > 0 ? `Extras and personalisation you can add: ${parts.join('; ')}.` : ''
}
