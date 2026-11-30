// Turns a product's attribute values into the extra fields a row can carry.
// Pure: lib/attributes.ts does the reading, this decides what is safe to say.
//
// The standing rule: only attributes the owner picked in settings are ever
// looked at, and a value that cannot be read with certainty is left out rather
// than tidied into a guess.

/** One attribute as one product answers it. */
export type AttributeAnswer = {
  label: string
  values: string[]
  /** The label is the name this product shows the attribute under. */
  renamed?: boolean
}

/** product id -> attribute id -> that product's answer. */
export type AttributeValues = Map<string, Map<string, AttributeAnswer>>

export type AttributeSelection = {
  colorAttributeId: string | null
  materialAttributeId: string | null
  lengthAttributeId: string | null
  widthAttributeId: string | null
  heightAttributeId: string | null
  descriptionAttributeIds: string[]
}

export function selectedAttributeIds(selection: AttributeSelection): string[] {
  const ids = [
    selection.colorAttributeId,
    selection.materialAttributeId,
    selection.lengthAttributeId,
    selection.widthAttributeId,
    selection.heightAttributeId,
    ...selection.descriptionAttributeIds,
  ]
  return [...new Set(ids.filter((id): id is string => !!id))]
}

/** What one row is allowed to say for an attribute. A variation's own values
 *  win. Failing those it may borrow the listing's, but only where the listing
 *  gives a single value: a listing with five colours ticked says nothing about
 *  which of them this variation is. */
export function answerFor(
  all: AttributeValues,
  attributeId: string,
  productId: string,
  listingId?: string,
): AttributeAnswer | undefined {
  const own = all.get(productId)?.get(attributeId)
  if (own && own.values.length > 0) return own
  const listing = listingId ? all.get(listingId)?.get(attributeId) : undefined
  return listing && listing.values.length === 1 ? listing : undefined
}

const UNIT_MM = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 } as const
export type DimensionUnit = keyof typeof UNIT_MM

/** `160cm`, `133.5 cm`, `1600mm`. A bare number, a range or anything with words
 *  round it is not a measurement we can vouch for. */
export function parseMeasure(raw: string): { value: number; unit: DimensionUnit } | undefined {
  const match = /^\s*(\d+(?:\.\d+)?)\s*(mm|cm|m|in|ft)\s*$/i.exec(raw)
  if (!match) return undefined
  const value = Number(match[1])
  if (!(value > 0)) return undefined
  return { value, unit: match[2]!.toLowerCase() as DimensionUnit }
}

export type Dimensions = { length?: string; width?: string; height?: string; unit: DimensionUnit }

const AXES = ['length', 'width', 'height'] as const

/** OpenAI wants at least two axes sharing one unit, or nothing. Axes measured in
 *  different units are converted to the first one's. */
export function dimensionsOf(
  answers: Partial<Record<(typeof AXES)[number], AttributeAnswer | undefined>>,
): Dimensions | undefined {
  let unit: DimensionUnit | undefined
  const out: Partial<Record<(typeof AXES)[number], string>> = {}
  for (const axis of AXES) {
    const answer = answers[axis]
    if (!answer || answer.values.length !== 1) continue
    const measure = parseMeasure(answer.values[0]!)
    if (!measure) continue
    unit ??= measure.unit
    const converted = (measure.value * UNIT_MM[measure.unit]) / UNIT_MM[unit]
    out[axis] = String(Math.round(converted * 1000) / 1000)
  }
  if (!unit || Object.keys(out).length < 2) return undefined
  return { ...out, unit }
}

/** The extra fields for one row. `listingId` is the variation's listing, and
 *  absent for a product with no variations. */
export function attributeFieldsOf(
  all: AttributeValues,
  selection: AttributeSelection,
  productId: string,
  listingId?: string,
): { color?: string; material?: string; dimensions?: Dimensions } {
  const answer = (id: string | null) => (id ? answerFor(all, id, productId, listingId) : undefined)
  const color = answer(selection.colorAttributeId)?.values.join(' / ')
  const material = answer(selection.materialAttributeId)?.values.join(', ')
  const dimensions = dimensionsOf({
    length: answer(selection.lengthAttributeId),
    width: answer(selection.widthAttributeId),
    height: answer(selection.heightAttributeId),
  })
  return {
    ...(color ? { color } : {}),
    ...(material ? { material } : {}),
    ...(dimensions ? { dimensions } : {}),
  }
}

/** `Name: value` facts about one row: the options picked, then each attribute
 *  chosen for descriptions that does not repeat an option's name. */
export function detailsOf(
  all: AttributeValues,
  attributeIds: readonly string[],
  productId: string,
  listingId?: string,
  options: Record<string, string> = {},
): string[] {
  const facts = Object.entries(options).map(([name, value]) => `${name}: ${value}`)
  const named = new Set(Object.keys(options).map((name) => name.toLowerCase()))
  for (const id of attributeIds) {
    const answer = answerFor(all, id, productId, listingId)
    if (!answer) continue
    // Say it the way the product page does. A variation's values carry no name
    // of their own, so the listing's applies to them.
    const label = [all.get(productId)?.get(id), listingId ? all.get(listingId)?.get(id) : undefined]
      .find((a) => a?.renamed)?.label ?? answer.label
    if (named.has(label.toLowerCase())) continue
    named.add(label.toLowerCase())
    facts.push(`${label}: ${answer.values.join(', ')}`)
  }
  return facts
}
