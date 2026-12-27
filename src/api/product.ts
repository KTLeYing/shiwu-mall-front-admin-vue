import { request } from '@/utils/request'
import { parseApiResponse } from '@/utils/api-response'
import type {
  Category,
  Product,
  ProductPage,
  ProductFilters,
  Banner,
  ProductSpecification,
  ProductSku,
} from '@/types/product'

/**
 * 校验商品列表项的必要字段
 */
function isProduct(value: unknown): value is Product {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'price' in value &&
    Number.isSafeInteger(value.price) &&
    'stock' in value &&
    Number.isSafeInteger(value.stock) &&
    'coverUrl' in value &&
    typeof value.coverUrl === 'string'
  )
}

/**
 * 查询分类数据
 */
export async function getCategories(): Promise<Category[]> {
  const result = await request.get<unknown>('/product/category/list')
  return parseApiResponse(
    result.data,
    (value): value is Category[] =>
      Array.isArray(value) &&
      value.every(
        (item) =>
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.parentId === 'string',
      ),
    result.status,
  ).data
}

/**
 * 查询商品分页
 */
export async function getProducts(params: ProductFilters = {}): Promise<ProductPage> {
  const result = await request.get<unknown>('/product/page', { params })
  return parseApiResponse(
    result.data,
    (value): value is ProductPage =>
      typeof value === 'object' &&
      value !== null &&
      'records' in value &&
      Array.isArray(value.records) &&
      value.records.every(isProduct) &&
      'total' in value &&
      typeof value.total === 'number',
    result.status,
  ).data
}

/**
 * 查询商品详情及全部有序图片
 */
export async function getProduct(id: string): Promise<Product> {
  const result = await request.get<unknown>(`/product/detail/${encodeURIComponent(id)}`)
  return parseApiResponse(result.data, isProduct, result.status).data
}

/**
 * 查询首页轮播数据
 */
export async function getBanners(): Promise<Banner[]> {
  const result = await request.get<unknown>('/product/banner/list')
  return parseApiResponse(
    result.data,
    (value): value is Banner[] =>
      Array.isArray(value) &&
      value.every(
        (item) =>
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.imageUrl === 'string',
      ),
    result.status,
  ).data
}

/**
 * 保存分类基础信息
 */
export async function saveCategory(
  input: Omit<Category, 'id' | 'createTime' | 'updateTime'> & { id?: string },
) {
  await request.post('/product/category/save', input)
}

/**
 * 删除已满足业务约束的资源
 */
export async function deleteResource(
  type: 'category' | 'product' | 'banner',
  id: string,
  version: number,
) {
  const path = type === 'product' ? '/product/delete' : `/product/${type}/delete`
  await request.post(path, { id, version })
}

/**
 * 保存商品与图片顺序
 */
export async function saveProduct(input: {
  specifications?: ProductSpecification[]
  skus?: ProductSku[]
  id?: string
  categoryId: string
  name: string
  subtitle: string
  description: string
  price: number
  stock: number
  status: string
  recommended: number
  sortOrder: number
  version: number
  imageIds: string[]
}) {
  await request.post('/product/save', input)
}

/**
 * 通过版本校验执行商品上下架
 */
export async function changeProductStatus(product: Product, status: string) {
  await request.post('/product/change-status', { id: product.id, status, version: product.version })
}

/**
 * 批量上下架并返回逐项业务结果
 */
export async function batchProductStatus(products: Product[], status: string) {
  const result = await request.post<unknown>('/product/batch-status', {
    status,
    items: products.map(({ id, version }) => ({ id, version })),
  })
  return parseApiResponse(
    result.data,
    (value): value is { id: string; code: number; message: string }[] =>
      Array.isArray(value) &&
      value.every(
        (item) =>
          typeof item.id === 'string' &&
          typeof item.code === 'number' &&
          typeof item.message === 'string',
      ),
    result.status,
  ).data
}

/**
 * 保存轮播配置
 */
export async function saveBanner(input: {
  id?: string
  title: string
  imageId: string
  productId: string
  status: number
  sortOrder: number
  version: number
}) {
  await request.post('/product/banner/save', input)
}

/**
 * 获取后端枚举维护的商品状态名称
 */
export async function getProductOptions(): Promise<{ code: string; desc: string }[]> {
  const result = await request.get<unknown>('/product/options')
  return parseApiResponse(
    result.data,
    (value): value is { code: string; desc: string }[] =>
      Array.isArray(value) &&
      value.every((item) => typeof item.code === 'string' && typeof item.desc === 'string'),
    result.status,
  ).data
}
