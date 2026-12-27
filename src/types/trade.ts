import type { RecordTimestamps } from './common'

export interface OrderLine {
  skuName?: string
  id: string
  productId: string
  skuId: string
  name: string
  coverUrl: string
  price: number
  quantity: number
  amount: number
}

export interface Order extends RecordTimestamps {
  couponId?: string | null
  couponName?: string | null
  discountAmount?: number
  refundStatus?: string | null
  refundStatusDesc?: string | null
  id: string
  orderNo: string
  memberId: string
  status: string
  statusDesc: string
  totalAmount: number
  shippingAmount: number
  payAmount: number
  recipient: string
  phone: string
  addressText: string
  remark: string
  carrier: string
  trackingNo: string
  expiresTime: string | null
  paidTime: string | null
  shippedTime: string | null
  receivedTime: string | null
  items: OrderLine[]
  operations: {
    id: string
    action: string
    description: string
    operatorId: string
    createTime: string
  }[]
}

export interface TradePage<T> {
  records: T[]
  total: number
  page: number
  pageSize: number
}

export interface Inventory extends RecordTimestamps {
  warningThreshold: number
  warningEnabled: boolean
  warningVersion: number
  lowStock: boolean
  skuName?: string
  skuId: string
  productId: string
  name: string
  stock: number
  reservedStock: number
}

export interface InventoryLog extends RecordTimestamps {
  id: string
  skuId: string
  orderId: string
  action: string
  actionDesc: string
  quantity: number
  stock: number
  reservedStock: number
  reason: string
  operatorId: string
}
