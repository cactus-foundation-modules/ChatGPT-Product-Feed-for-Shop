// Reads product attributes from product-attributes-for-shop, which this module
// does not require: where its tables are absent every answer here is empty.
// Plain SQL rather than an import, so a shop without it still builds.
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db/prisma'
import type { AttributeValues } from '@/modules/chatgpt-product-feed-for-shop/lib/attribute-fields'

async function hasAttributeTables(): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ present: boolean }>>`
    SELECT (to_regclass('pat_attributes') IS NOT NULL
        AND to_regclass('pat_attribute_values') IS NOT NULL
        AND to_regclass('pat_attribute_groups') IS NOT NULL
        AND to_regclass('pat_product_attributes') IS NOT NULL
        AND to_regclass('pat_product_values') IS NOT NULL) AS "present"
  `
  return rows[0]?.present === true
}

export type AttributeChoice = { id: string; name: string; group: string | null }

/** Every attribute the owner can pick from, or null with no attributes module. */
export async function listAttributeChoices(): Promise<AttributeChoice[] | null> {
  if (!(await hasAttributeTables())) return null
  return prisma.$queryRaw<AttributeChoice[]>`
    SELECT a."id", a."name", g."name" AS "group"
    FROM "pat_attributes" a
    LEFT JOIN "pat_attribute_groups" g ON g."id" = a."group_id"
    ORDER BY g."name" NULLS FIRST, a."name"
  `
}

const BATCH = 5000

/** The picked attributes' values for these products, and nothing else's. */
export async function readAttributeValues(productIds: string[], attributeIds: string[]): Promise<AttributeValues> {
  const out: AttributeValues = new Map()
  if (productIds.length === 0 || attributeIds.length === 0 || !(await hasAttributeTables())) return out

  for (let start = 0; start < productIds.length; start += BATCH) {
    const batch = productIds.slice(start, start + BATCH)
    // The name each product's page shows an attribute under, where it differs.
    const names = await prisma.$queryRaw<Array<{ product_id: string; attribute_id: string; name: string }>>`
      SELECT "product_id", "attribute_id", MIN(BTRIM("name_override")) AS "name"
      FROM "pat_product_attributes"
      WHERE "product_id" IN (${Prisma.join(batch)}) AND "attribute_id" IN (${Prisma.join(attributeIds)})
        AND BTRIM(COALESCE("name_override", '')) <> ''
      GROUP BY "product_id", "attribute_id"
    `
    for (const row of names) {
      const byAttribute = out.get(row.product_id) ?? new Map()
      out.set(row.product_id, byAttribute)
      byAttribute.set(row.attribute_id, { label: row.name, values: [], renamed: true })
    }
    const rows = await prisma.$queryRaw<Array<{ product_id: string; attribute_id: string; name: string; label: string }>>`
      SELECT pv."product_id", av."attribute_id", a."name", av."label"
      FROM "pat_product_values" pv
      JOIN "pat_attribute_values" av ON av."id" = pv."value_id"
      JOIN "pat_attributes" a ON a."id" = av."attribute_id"
      WHERE pv."product_id" IN (${Prisma.join(batch)}) AND av."attribute_id" IN (${Prisma.join(attributeIds)})
      ORDER BY pv."product_id", av."attribute_id", av."position", av."label"
    `
    for (const row of rows) {
      const value = row.label.trim()
      if (!value) continue
      const byAttribute = out.get(row.product_id) ?? new Map()
      out.set(row.product_id, byAttribute)
      const answer = byAttribute.get(row.attribute_id) ?? { label: row.name.trim(), values: [] }
      byAttribute.set(row.attribute_id, answer)
      // The same value ticked under two helpings is one fact, not two.
      if (!answer.values.includes(value)) answer.values.push(value)
    }
  }
  return out
}
