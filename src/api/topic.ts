import { request } from '@/utils/request'
import { parseApiResponse } from '@/utils/api-response'
import { getData, isObject } from './operations'
import type { RecordTimestamps } from '@/types/common'
export interface TopicProduct {
  id: string
  name: string
}
export interface TopicStatus {
  code: string
  desc: string
  value: number
}
export interface Topic extends RecordTimestamps {
  id: string
  title: string
  description: string
  imageId: string
  imageUrl: string
  status: number
  statusDesc: string
  sortOrder: number
  startsAt: string
  endsAt: string
  version: number
  productIds: string[]
  products?: TopicProduct[]
}
export interface TopicInput {
  id?: string
  title: string
  description: string
  imageId: string
  status: number
  sortOrder: number
  startsAt: string
  endsAt: string
  version: number
  productIds: string[]
}
export function isTopic(value: unknown): value is Topic {
  return (
    isObject(value) &&
    ['id', 'title', 'description', 'imageId', 'imageUrl', 'startsAt', 'endsAt', 'statusDesc'].every(
      (key) => typeof value[key] === 'string',
    ) &&
    (value.status === 0 || value.status === 1) &&
    Number.isSafeInteger(value.sortOrder) &&
    Number.isSafeInteger(value.version) &&
    Array.isArray(value.productIds) &&
    value.productIds.every((id) => typeof id === 'string')
  )
}
function isProducts(value: unknown): value is TopicProduct[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) => isObject(item) && typeof item.id === 'string' && typeof item.name === 'string',
    )
  )
}
export function getTopics(params: { keyword?: string; status?: number }) {
  return getData(
    '/operations/topic/list',
    params,
    (value): value is Topic[] => Array.isArray(value) && value.every(isTopic),
  )
}
export function getTopic(id: string) {
  return getData(
    '/operations/topic/detail/' + encodeURIComponent(id),
    {},
    (value): value is Topic => isTopic(value) && isProducts(value.products),
  )
}
export function getTopicProducts(keyword: string) {
  return getData('/operations/topic/product-options', { keyword }, isProducts)
}
export function getTopicOptions() {
  return getData(
    '/operations/topic/options',
    {},
    (value): value is { statuses: TopicStatus[] } =>
      isObject(value) &&
      Array.isArray(value.statuses) &&
      value.statuses.every(
        (item) =>
          isObject(item) &&
          typeof item.code === 'string' &&
          typeof item.desc === 'string' &&
          (item.value === 0 || item.value === 1),
      ),
  )
}
export async function saveTopic(input: TopicInput) {
  const result = await request.post<unknown>('/operations/topic/save', input)
  return parseApiResponse(
    result.data,
    (value): value is string => typeof value === 'string',
    result.status,
  ).data
}
export async function deleteTopic(id: string, version: number) {
  await request.post('/operations/topic/delete', { id, version })
}
