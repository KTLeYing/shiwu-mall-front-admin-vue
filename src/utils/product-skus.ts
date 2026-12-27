import type { ProductSpecification, ProductSku } from '@/types/product'
export function normalizeSpecifications(input: ProductSpecification[]): ProductSpecification[] {
  if (input.length > 3) {
    throw new Error('最多设置3个规格维度')
  }
  const names = new Set<string>()
  return input.map((item) => {
    const name = item.name.trim(),
      values = item.values.map((value) => value.trim())
    if (!name || name.length > 16 || names.has(name)) {
      throw new Error('规格名称必填、最多16字且不能重复')
    }
    if (
      !values.length ||
      values.length > 10 ||
      values.some((value) => !value || value.length > 32) ||
      new Set(values).size !== values.length
    ) {
      throw new Error('每个规格须有1至10个不重复的值，每值最多32字')
    }
    names.add(name)
    return { name, values }
  })
}
export function generateSkuCombinations(
  specifications: ProductSpecification[],
  previous: ProductSku[],
  previousSpecifications?: ProductSpecification[],
): ProductSku[] {
  const specs = normalizeSpecifications(specifications)
  let combinations: string[][] = [[]]
  for (const spec of specs) {
    if (combinations.length * spec.values.length > 100) {
      throw new Error('规格组合不能超过100个')
    }
    combinations = combinations.flatMap((values) => spec.values.map((value) => [...values, value]))
  }
  const sameDimensions =
    !previousSpecifications ||
    JSON.stringify(previousSpecifications.map((spec) => spec.name)) ===
      JSON.stringify(specs.map((spec) => spec.name))
  const existing = new Map(
    (sameDimensions ? previous : []).map((item) => [JSON.stringify(item.specValues), item]),
  )
  return combinations.map((specValues) => {
    const old = existing.get(JSON.stringify(specValues))
    return old
      ? { ...old, specValues: [...specValues] }
      : { specValues, price: 0, stock: 0, status: 1 }
  })
}
export function validateSkuRows(specifications: ProductSpecification[], rows: ProductSku[]): void {
  const specs = normalizeSpecifications(specifications)
  if (!rows.length || rows.length > 100) {
    throw new Error('请生成1至100个SKU组合')
  }
  const combinations = new Set<string>()
  for (const row of rows) {
    const key = JSON.stringify(row.specValues)
    if (
      row.specValues.length !== specs.length ||
      row.specValues.some((value, index) => !specs[index]?.values.includes(value)) ||
      combinations.has(key)
    ) {
      throw new Error('规格组合无效或重复，请重新生成')
    }
    if (!Number.isInteger(row.price) || row.price < 1 || row.price > 1_000_000_000) {
      throw new Error('每个SKU售价必填，范围0.01至10000000元')
    }
    if (!Number.isInteger(row.stock) || row.stock < 0 || row.stock > 1_000_000_000) {
      throw new Error('每个SKU库存须为0至1000000000的整数')
    }
    if (row.status !== 0 && row.status !== 1) {
      throw new Error('请选择SKU启用状态')
    }
    if (row.status === 0 && (row.reservedStock ?? 0) > 0) {
      throw new Error('仍有订单预占的SKU不能停用')
    }
    combinations.add(key)
  }
  if (!rows.some((row) => row.status === 1)) {
    throw new Error('至少保留一个启用SKU')
  }
}
