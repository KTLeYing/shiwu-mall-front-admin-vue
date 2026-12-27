import { it, expect } from 'vitest'
import { generateSkuCombinations, validateSkuRows } from '@/utils/product-skus'
it('重新生成保留已有组合ID和库存，不以行号错误匹配', () => {
  const old = { id: '123', specValues: ['白', '大'], price: 1900, stock: 7, status: 1 }
  const rows = generateSkuCombinations(
    [
      { name: '颜色', values: ['绿', '白'] },
      { name: '尺寸', values: ['大', '小'] },
    ],
    [old],
  )
  expect(rows).toHaveLength(4)
  expect(rows.find((row) => row.specValues.join() === '白,大')).toEqual(old)
  expect(old.specValues).toEqual(['白', '大'])
})
it('拒绝重复值、超过100个组合和有预占的停用操作', () => {
  expect(() => generateSkuCombinations([{ name: '颜色', values: ['白', ' 白 '] }], [])).toThrow(
    '不重复',
  )
  expect(() =>
    generateSkuCombinations(
      ['甲', '乙', '丙'].map((name) => ({
        name,
        values: Array.from({ length: 5 }, (_, i) => String(i)),
      })),
      [],
    ),
  ).toThrow('100')
  expect(() =>
    validateSkuRows([], [{ specValues: [], price: 100, stock: 0, status: 0, reservedStock: 1 }]),
  ).toThrow('预占')
})
it('规格维度改名后不得沿用旧组合编号，防止历史SKU身份改绑', () => {
  const old = { id: '123', specValues: ['白'], price: 1900, stock: 7, status: 1 }
  const rows = generateSkuCombinations(
    [{ name: '款式', values: ['白'] }],
    [old],
    [{ name: '颜色', values: ['白'] }],
  )
  expect(rows[0]?.id).toBeUndefined()
  expect(old.id).toBe('123')
})
