import { describe, expect, it } from 'vitest'
import {
  VALUES_LISTED,
  addonsText,
  choicesText,
  listingChoices,
  readablePrice,
  selectedText,
  type ChoiceOption,
} from '@/modules/chatgpt-product-feed-for-shop/lib/listing-choices'
import { withDetails } from '@/modules/chatgpt-product-feed-for-shop/lib/feed-format'

const options: ChoiceOption[] = [
  { name: 'Headrest', values: [{ id: 'h1', label: 'With Headrest' }, { id: 'h0', label: 'Without Headrest' }] },
  { name: 'Arm Option', values: [{ id: 'a0', label: 'No Arms' }, { id: 'a1', label: 'Height Adjustable Arms' }] },
  { name: 'Colour', values: [{ id: 'c1', label: 'Black' }, { id: 'c2', label: 'Teal' }, { id: 'c3', label: 'Discontinued' }] },
]

const variants = [
  { optionValueIds: ['h1', 'a0', 'c1'], price: 200 },
  { optionValueIds: ['h1', 'a1', 'c1'], price: 240 },
  { optionValueIds: ['h0', 'a0', 'c2'], price: 180 },
  { optionValueIds: ['h0', 'a1', 'c2'], price: 220 },
]

describe('listingChoices', () => {
  it('lists every option with the values a buyable variation uses, each from its lowest price', () => {
    expect(listingChoices(options, variants)).toEqual([
      { name: 'Headrest', values: [{ label: 'With Headrest', from: 200 }, { label: 'Without Headrest', from: 180 }] },
      { name: 'Arm Option', values: [{ label: 'No Arms', from: 180 }, { label: 'Height Adjustable Arms', from: 220 }] },
      { name: 'Colour', values: [{ label: 'Black', from: 200 }, { label: 'Teal', from: 180 }] },
    ])
  })
  it('drops an option nothing on sale uses', () => {
    const extra: ChoiceOption[] = [...options, { name: 'Castors', values: [{ id: 'x', label: 'Hard floor' }] }]
    expect(listingChoices(extra, variants).map((c) => c.name)).toEqual(['Headrest', 'Arm Option', 'Colour'])
  })
  it('merges two values with the same label into one choice', () => {
    const twins: ChoiceOption[] = [{ name: 'Colour', values: [{ id: 'k1', label: 'Black' }, { id: 'k2', label: 'Black' }] }]
    expect(listingChoices(twins, [{ optionValueIds: ['k1'], price: 50 }, { optionValueIds: ['k2'], price: 40 }]))
      .toEqual([{ name: 'Colour', values: [{ label: 'Black', from: 40 }] }])
  })
  it('ignores variations without a price', () => {
    expect(listingChoices(options.slice(1, 2), [{ optionValueIds: ['a1'], price: 0 }])).toEqual([])
  })
})

describe('choicesText', () => {
  it('names every choice, with prices only where they differ', () => {
    const text = choicesText(listingChoices(options, variants), 'GBP')
    expect(text).toContain('Arm Option (2 choices): No Arms (from £180.00) or Height Adjustable Arms (from £220.00)')
    expect(text).toContain('Headrest (2 choices): With Headrest (from £200.00) or Without Headrest (from £180.00)')
    expect(text.startsWith('Available options on this product: ')).toBe(true)
  })
  it('leaves prices off when every value costs the same', () => {
    const text = choicesText([{ name: 'Colour', values: [{ label: 'Black', from: 10 }, { label: 'Teal', from: 10 }] }], 'GBP')
    expect(text).toBe('Available options on this product: Colour (2 choices): Black or Teal.')
  })
  it('states a single choice as a fact about every variation', () => {
    expect(choicesText([{ name: 'Base', values: [{ label: 'Chrome', from: 10 }] }], 'GBP')).toBe('Available options on this product: Base: Chrome only.')
  })
  it('summarises a very long list', () => {
    const many = Array.from({ length: VALUES_LISTED + 5 }, (_, i) => ({ label: `C${i}`, from: 10 }))
    expect(choicesText([{ name: 'Colour', values: many }], 'GBP')).toContain('C59 and 5 more.')
  })
  it('says nothing for a listing with no choices', () => {
    expect(choicesText([], 'GBP')).toBe('')
  })
})

describe('readablePrice', () => {
  it('writes the amount as a shopper would', () => {
    expect(readablePrice(1234.5, 'gbp')).toBe('£1,234.50')
    expect(readablePrice(1500, 'JPY')).toBe('¥1,500')
  })
})

describe('selectedText', () => {
  it('labels the row’s own facts', () => {
    expect(selectedText(['Arm Option: No Arms', 'Colour: Black'])).toBe('This variation: Arm Option: No Arms; Colour: Black.')
    expect(selectedText([])).toBe('')
  })
})

describe('addonsText', () => {
  it('lists extras by name, with a select’s choices', () => {
    expect(addonsText([
      { type: 'CHECKBOX', label: 'Assembly', required: false },
      { type: 'SELECT', label: 'Castors', required: true, choices: [{ label: 'Carpet' }, { label: 'Hard floor' }] },
      { type: 'TEXT', label: '  ', required: false },
    ])).toBe('Extras and personalisation you can add: Assembly; Castors (Carpet or Hard floor), required.')
    expect(addonsText([])).toBe('')
  })
})

describe('withDetails', () => {
  it('puts the facts and listing text ahead of the prose', () => {
    expect(withDetails('A chair.', ['Arm Option: No Arms'], 5000, ['Available options on this product: x.']))
      .toBe('Arm Option: No Arms. Available options on this product: x. A chair.')
  })
  it('gives up the prose, not the facts, when room runs out', () => {
    const out = withDetails('word '.repeat(100), [], 60, ['Facts here.'])
    expect(out.startsWith('Facts here. ')).toBe(true)
    expect(out.length).toBeLessThanOrEqual(60)
  })
  it('leaves a description with no facts alone', () => {
    expect(withDetails('A chair.', [])).toBe('A chair.')
  })
})
