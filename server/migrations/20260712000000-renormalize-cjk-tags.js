import { DataTypes } from '@sequelize/core'

// Recompute `normalizedTag` for every existing tag using the CJK-aware
// normalization (mirrors server/lib/slug.ts cjkSlugify with { replacement: '',
// lower: true }).
//
// Tags created before the CJK fix were normalized with slugify's strict mode,
// which stripped all non-Latin characters, so every CJK tag ended up with
// normalizedTag = ''. findOrCreateTags matches existing tags by normalizedTag,
// so with the fixed normalizeTag it no longer found those rows and tried to
// re-insert them, hitting the `tags.tag` primary-key unique constraint and
// breaking event creation. This backfill makes stored values consistent again.

const LIGATURES = {
  ß: 'ss', ẞ: 'ss',
  æ: 'ae', Æ: 'ae',
  œ: 'oe', Œ: 'oe',
  ø: 'o', Ø: 'o',
  đ: 'd', Đ: 'd',
  ł: 'l', Ł: 'l'
}

function normalizeTag(tag) {
  let s = String(tag).trim()
  s = s.replace(/[ßẞæÆœŒøØđĐłŁ]/g, ch => LIGATURES[ch] ?? ch)
  s = s.normalize('NFKD').replace(/[̀-ͯ]/g, '')
  s = s.toLowerCase()
  // replacement '' (concatenate) — same as normalizeTag in the app
  s = s.replace(/[^\p{L}\p{N}]+/gu, '')
  return s
}

export async function up({ context: queryInterface }) {
  await queryInterface.sequelize.transaction(async (transaction) => {
    const Tag = queryInterface.sequelize.define('Tag', {
      tag: { type: DataTypes.STRING, primaryKey: true },
      normalizedTag: { type: DataTypes.STRING, allowNull: true }
    }, { tableName: 'tags', timestamps: false })

    const tags = await Tag.findAll({ transaction, raw: true })
    for (const row of tags) {
      await Tag.update({ normalizedTag: normalizeTag(row.tag) }, { where: { tag: row.tag }, transaction })
    }
  })
}

export async function down() {
  // no-op: recomputing normalizedTag has no meaningful inverse
}
