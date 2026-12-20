import { describe, expect, it } from 'vitest'
import { validateImageSelection } from '../product-image'

describe('商品图片上传约束', () => {
  const png = { type: 'image/png', size: 1024 }

  it('保留已有图片后，批量选择最多可以补足到十张', () => {
    expect(validateImageSelection(8, [png, png])).toBeUndefined()
    expect(validateImageSelection(8, [png, png, png])).toContain('最多上传 10 张')
  })

  it('单张图片最大允许 5 MB，超出一字节也拒绝', () => {
    expect(validateImageSelection(0, [{ ...png, size: 5 * 1024 * 1024 }])).toBeUndefined()
    expect(validateImageSelection(0, [{ ...png, size: 5 * 1024 * 1024 + 1 }])).toContain('5 MB')
  })

  it('拒绝空文件、不支持格式以及混合选择中的无效文件', () => {
    expect(validateImageSelection(0, [{ ...png, size: 0 }])).toBeDefined()
    expect(validateImageSelection(0, [png, { type: 'image/svg+xml', size: 1024 }])).toBeDefined()
  })

  it('轮播图片使用同一校验入口并限制为一张', () => {
    expect(validateImageSelection(0, [png], 1)).toBeUndefined()
    expect(validateImageSelection(1, [png], 1)).toContain('最多上传 1 张')
  })
})
