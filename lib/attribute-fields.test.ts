import { describe, expect, it } from 'vitest'
import {
  answerFor,
  attributeFieldsOf,
  detailsOf,
  dimensionsOf,
  parseMeasure,
  selectedAttributeIds,
  type AttributeSelection,
  type AttributeValues,
} from '@/modules/chatgpt-product-feed-for-shop/lib/attribute-fields'

const values: AttributeValues = new Map([
  ['child', new Map([
    ['col', { label: 'Colour', values: ['Oak'] }],
    ['w', { label: 'Overall Width', values: ['160cm'] }],
  ])],
  ['listing', new Map([
    ['col', { label: 'Colour', values: ['Oak', 'White'] }],
    ['mat', { label: 'Material', values: ['MDF'] }],
    ['h', { label: 'Overall Height', values: ['730mm'] }],
    ['cost', { label: 'Cost', values: ['12.00'] }],
  ])],
])

const selection: AttributeSelection = {
  colorAttributeId: 'col',
  materialAttributeId: 'mat',
  lengthAttributeId: null,
  widthAttributeId: 'w',
  heightAttributeId: 'h',
  descriptionAttributeIds: ['h'],
}

describe('answerFor', () => {
  it('borrows from the listing only when it gives one value', () => {
    expect(answerFor(values, 'mat', 'child', 'listing')?.values).toEqual(['MDF'])
    expect(answerFor(values, 'col', 'other', 'listing')).toBeUndefined()
  })
})

describe('measurements', () => {
  it('reads a number with a unit and nothing vaguer', () => {
    expect(parseMeasure('133.5 cm')).toEqual({ value: 133.5, unit: 'cm' })
    expect(parseMeasure('160')).toBeUndefined()
    expect(parseMeasure('88 - 100cm')).toBeUndefined()
    expect(parseMeasure('0cm')).toBeUndefined()
  })
  it('needs two axes', () => {
    expect(dimensionsOf({ width: { label: 'W', values: ['160cm'] } })).toBeUndefined()
  })
  it('puts mixed units into the first one', () => {
    expect(dimensionsOf({ width: { label: 'W', values: ['160cm'] }, height: { label: 'H', values: ['730mm'] } }))
      .toEqual({ width: '160', height: '73', unit: 'cm' })
  })
})

describe('row fields', () => {
  it('says only what was picked', () => {
    expect(attributeFieldsOf(values, selection, 'child', 'listing')).toEqual({
      color: 'Oak',
      material: 'MDF',
      dimensions: { width: '160', height: '73', unit: 'cm' },
    })
    expect(selectedAttributeIds(selection)).not.toContain('cost')
  })
  it('uses the name the product page shows, from the listing if need be', () => {
    const named: AttributeValues = new Map([
      ['child', new Map([['h', { label: 'Height (spec)', values: ['73cm'] }]])],
      ['listing', new Map([['h', { label: 'Height', values: [], renamed: true }]])],
    ])
    expect(detailsOf(named, ['h'], 'child', 'listing')).toEqual(['Height: 73cm'])
  })
  it('lists the options first and does not repeat one as an attribute', () => {
    expect(detailsOf(values, ['col', 'h'], 'child', 'listing', { colour: 'Oak' }))
      .toEqual(['colour: Oak', 'Overall Height: 730mm'])
  })
})
