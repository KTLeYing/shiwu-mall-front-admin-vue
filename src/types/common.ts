/**
 * 列表记录的持久化时间，兼容历史空值及后端滚动升级
 */
export interface RecordTimestamps {
  createTime?: string | null
  updateTime?: string | null
}
