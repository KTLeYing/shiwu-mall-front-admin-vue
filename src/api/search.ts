import { request } from '@/utils/request'
import { parseApiResponse } from '@/utils/api-response'
import { getData, isObject } from './operations'
import type { RecordTimestamps } from '@/types/common'
export interface SearchStatus {
  code: string
  desc: string
  value: number
}
export interface HotKeyword extends RecordTimestamps {
  id: string
  keyword: string
  status: number
  statusDesc: string
  sortOrder: number
  version: number
}
export interface HotKeywordInput {
  id?: string
  keyword: string
  status: number
  sortOrder: number
  version: number
}
export function isHotKeyword(value: unknown): value is HotKeyword {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.keyword === 'string' &&
    (value.status === 0 || value.status === 1) &&
    typeof value.statusDesc === 'string' &&
    Number.isSafeInteger(value.version) &&
    Number.isSafeInteger(value.sortOrder)
  )
}
export function getHotKeywords(params: { keyword?: string; status?: number }) {
  return getData(
    '/search/hot/list',
    params,
    (value): value is HotKeyword[] => Array.isArray(value) && value.every(isHotKeyword),
  )
}
export function getSearchOptions() {
  return getData(
    '/search/options',
    {},
    (value): value is { statuses: SearchStatus[] } =>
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
export async function saveHotKeyword(input: HotKeywordInput) {
  const result = await request.post<unknown>('/search/hot/save', input)
  return parseApiResponse(
    result.data,
    (value): value is string => typeof value === 'string',
    result.status,
  ).data
}
export async function deleteHotKeyword(id: string, version: number) {
  await request.post('/search/hot/delete', { id, version })
}
