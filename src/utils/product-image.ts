/**
 * 在上传前校验商品图片队列，后端继续执行真实格式与数量校验
 */
export function validateImageSelection(
  existingCount: number,
  files: readonly Pick<File, 'type' | 'size'>[],
  limit = 10,
): string | undefined {
  if (existingCount + files.length > limit) {
    return `最多上传 ${limit} 张图片，请减少选择数量`
  }
  if (
    files.some(
      (file) =>
        !['image/jpeg', 'image/png'].includes(file.type) ||
        file.size > 5 * 1024 * 1024 ||
        file.size === 0,
    )
  ) {
    return '请选择 JPG/PNG 图片，单张不超过 5 MB'
  }
  return undefined
}
