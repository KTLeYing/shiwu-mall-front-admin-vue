import { afterEach, expect, it } from 'vitest'
import { validTopicPeriod, validTopicProducts, moveTopicProduct } from '@/utils/topic-editor'
import { isTopic, saveTopic } from '@/api/topic'
import { request, session } from '@/utils/request'
const originalAdapter = request.defaults.adapter
afterEach(() => {
  request.defaults.adapter = originalAdapter
  session.clearCsrf()
})
it('展示时段校验清空、逆序、相等和非法自然日，跨年北京时间有效', () => {
  for (const period of [
    null,
    undefined,
    [],
    [''],
    ['2026-01-01 10:00:00', '2026-01-01 10:00:00'],
    ['2026-01-02 10:00:00', '2026-01-01 10:00:00'],
    ['2026-02-30 10:00:00', '2026-03-05 10:00:00'],
  ]) {
    expect(validTopicPeriod(period)).toBe(false)
  }
  expect(validTopicPeriod(['2026-12-31 23:30:00', '2027-01-01 00:30:00'])).toBe(true)
})
it('商品集合最多五十件且不能重复，移动不改变商品身份或原数组', () => {
  expect(validTopicProducts(null)).toBe(false)
  expect(validTopicProducts([])).toBe(false)
  expect(validTopicProducts(['1', '1'])).toBe(false)
  expect(validTopicProducts(['0'])).toBe(false)
  expect(validTopicProducts(Array.from({ length: 50 }, (_, index) => String(index + 1)))).toBe(true)
  expect(validTopicProducts(Array.from({ length: 51 }, (_, index) => String(index + 1)))).toBe(
    false,
  )
  const original = ['9007199254740993', '2', '3']
  expect(moveTopicProduct(original, 1, -1)).toEqual(['2', '9007199254740993', '3'])
  expect(moveTopicProduct(original, 0, -1)).toEqual(original)
  expect(original).toEqual(['9007199254740993', '2', '3'])
})
it('专题保存保留有序字符串ID、UTC展示时段和编辑版本，使用CSRF', async () => {
  let payload: unknown
  request.defaults.adapter = async (config) => {
    if (config.url === '/operations/topic/save') {
      expect(config.headers.get('X-CSRF-TOKEN')).toBe('topic-test')
      payload = JSON.parse(config.data)
    }
    return {
      data: {
        code: 0,
        message: '成功',
        requestId: 'topic-test',
        data:
          config.url === '/auth/csrf'
            ? { token: 'topic-test', headerName: 'X-CSRF-TOKEN' }
            : '9007199254740995',
      },
      status: 200,
      statusText: '',
      headers: {},
      config,
    }
  }
  const input = {
    id: '9007199254740995',
    title: '专题',
    description: '简介',
    imageId: '9007199254740994',
    status: 1,
    sortOrder: 0,
    startsAt: '2026-01-01 00:00:00',
    endsAt: '2026-01-02 00:00:00',
    version: 3,
    productIds: ['9007199254740993', '2'],
  }
  expect(await saveTopic(input)).toBe(input.id)
  expect(payload).toEqual(input)
  expect(
    isTopic({
      ...input,
      id: input.id,
      statusDesc: '启用',
      imageUrl: '/api/admin/operations/topic/image/1',
    }),
  ).toBe(true)
  expect(isTopic({ ...input, version: '3', statusDesc: '启用', imageUrl: '' })).toBe(false)
})
