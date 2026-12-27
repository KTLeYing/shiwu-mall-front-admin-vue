import { describe, expect, it, vi } from 'vitest'
vi.mock('@/utils/request', () => ({ request: { get: vi.fn(), post: vi.fn() } }))
import { member, pageCheck, getDashboard } from '@/api/operations'
import { request } from '@/utils/request'

const row = {
  id: '2135433656244531201',
  memberNo: 'SW0123456789ABCDEF',
  username: 'member',
  nickname: '会员',
  status: 1,
  statusDesc: '启用',
  orderCount: 2,
  paidAmount: 3900,
}
describe('运营接口合同', () => {
  it('保留雪花字符串ID，拒绝数值ID与未知状态', () => {
    expect(member(row)).toBe(true)
    expect(member({ ...row, id: Number(row.id) })).toBe(false)
    expect(member({ ...row, status: 2 })).toBe(false)
  })
  it('拒绝缺少分页边界及负数总量的响应', () => {
    const page = { records: [row], page: 1, pageSize: 10, total: 1 }
    expect(pageCheck(member)(page)).toBe(true)
    expect(pageCheck(member)({ ...page, total: -1 })).toBe(false)
    expect(pageCheck(member)({ ...page, page: 0 })).toBe(false)
    expect(
      pageCheck(member)({
        ...page,
        records: [{ ...row, paidAmount: Number.MAX_SAFE_INTEGER + 1 }],
      }),
    ).toBe(false)
  })
  it('图表接口拒绝无效金额，避免误展示运营数据', async () => {
    vi.mocked(request.get).mockResolvedValueOnce({
      status: 200,
      data: {
        code: 0,
        message: '成功',
        requestId: 'test',
        data: { orderCount: 1, paidAmount: '3900' },
      },
    })
    await expect(getDashboard(7)).rejects.toThrow('业务字段')
  })
})
