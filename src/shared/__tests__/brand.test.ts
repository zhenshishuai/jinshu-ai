import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_BRAND } from '../brand'

const visibleBrandSurfaces = [
  'index.html',
  'src/services/safe-call-diagnostic.ts',
  'src/i18n/messages/zh-CN.ts',
  'src/i18n/messages/en-US.ts',
]

const legacyNamePattern = new RegExp('\\bVe' + 'la\\b')
const legacyHiddenDirPattern = new RegExp('\\.' + 've' + 'la(?!API)', 'i')
const legacyPrefixPattern = new RegExp('ve' + 'la-', 'i')
const formerNamePattern = /AI ?小说作家|AI Novel Writer|书童|Pagekin/

describe('APP_BRAND', () => {
  it('uses 锦书AI / SilkLetter visible product language', () => {
    expect(APP_BRAND.zhName).toBe('锦书AI')
    expect(APP_BRAND.enName).toBe('SilkLetter')
    expect(APP_BRAND.shortName).toBe('锦书')
    expect(Object.values(APP_BRAND).join(' ')).not.toMatch(legacyNamePattern)
  })

  it('品牌不含旧名沿革字段，产品身份登记含新名与历代旧名', () => {
    const identity = readFileSync(resolve(process.cwd(), 'scripts/product-identity.mjs'), 'utf8')

    expect(APP_BRAND).not.toHaveProperty('formerZhName')
    expect(APP_BRAND).not.toHaveProperty('formerEnName')
    expect(identity).toContain(`export const PRODUCT_NAME = '${APP_BRAND.zhName}'`)
    expect(identity).toContain(`const LEGACY_PRODUCT_NAME = 'AI小说作家'`)
  })

  it('does not expose legacy product naming in visible brand surfaces', () => {
    for (const file of visibleBrandSurfaces) {
      const source = readFileSync(resolve(process.cwd(), file), 'utf8')

      expect(source, file).not.toMatch(legacyNamePattern)
      expect(source, file).not.toMatch(legacyHiddenDirPattern)
      expect(source, file).not.toMatch(legacyPrefixPattern)
      expect(source, file).not.toMatch(formerNamePattern)
    }
  })
})
