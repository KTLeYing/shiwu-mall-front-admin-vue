import type { RecordTimestamps } from './common'

/**
 * 分类、商品和图片的接口模型，金额统一为整数分
 */
export interface Category extends RecordTimestamps {
  id: string
  parentId: string
  name: string
  status: number
  sortOrder: number
  version: number
}

export interface ProductImage {
  id: string
  url: string
}

export interface Product extends RecordTimestamps {
  specifications?: ProductSpecification[]
  skus?: ProductSku[]
  maxPrice?: number
  totalStock?: number
  id: string
  categoryId: string
  categoryName: string
  name: string
  subtitle: string
  description: string
  skuId: string
  price: number
  stock: number
  status: string
  statusDesc: string
  recommended: number
  sortOrder: number
  version: number
  coverId: string
  coverUrl: string
  images: ProductImage[]
}

export interface ProductPage {
  records: Product[]
  total: number
  page: number
  pageSize: number
}
export interface ProductSpecification {
  name: string
  values: string[]
}
export interface ProductSku {
  currentDefinition?: boolean
  id?: string
  name?: string
  specValues: string[]
  price: number
  stock: number
  reservedStock?: number
  status: number
  statusDesc?: string
}

export interface Banner extends RecordTimestamps {
  id: string
  title: string
  imageId: string
  imageUrl: string
  productId: string
  status: number
  sortOrder: number
  version: number
}

export interface ProductFilters {
  page?: number
  pageSize?: number
  keyword?: string
  categoryId?: string
  status?: string
  sort?: string
  recommended?: boolean
  minPrice?: number
  maxPrice?: number
}

/**
 * 将整数分转换为展示金额
 */
export function formatMoney(cents: number): string {
  return (cents / 100).toFixed(2)
}
