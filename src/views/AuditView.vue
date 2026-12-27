<script setup lang="ts">
import { formatDateTime, formatTableTime } from '@/utils/date-time'
import { onMounted, reactive, ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElDescriptions,
  ElDescriptionsItem,
  ElDialog,
  ElInput,
  ElMessage,
  ElPagination,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTooltip,
} from 'element-plus'
import {
  getAdminOptions,
  getAuditLogs,
  type AdminAuditLog,
  type AdminOptions,
  type AuditLogPage,
} from '@/api/management'
import { getRequestErrorMessage } from '@/utils/request'

const data = ref<AuditLogPage | null>(null)
const busy = ref(false)
const errorMessage = ref('')
const detailVisible = ref(false)
const detail = ref<AdminAuditLog | null>(null)
const options = ref<AdminOptions | null>(null)
const page = ref(1)
const filters = reactive({ module: '', action: [] as string[], operatorUsername: '', uri: '' })

/**
 * 将表格行转换为审计日志模型
 */
function asAuditLog(value: unknown): AdminAuditLog {
  return value as AdminAuditLog
}

/**
 * 查询审计日志分页
 */
async function load() {
  busy.value = true
  errorMessage.value = ''
  try {
    data.value = await getAuditLogs(page.value, 20, {
      module: (filters.module ?? '').trim() || undefined,
      actions: filters.action?.length > 0 ? filters.action : undefined,
      operatorUsername: (filters.operatorUsername ?? '').trim() || undefined,
      uri: (filters.uri ?? '').trim() || undefined,
    })
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    busy.value = false
  }
}

/**
 * 重置页码并查询审计日志
 */
function search() {
  page.value = 1
  void load()
}

/**
 * 清空筛选条件并重新查询
 */
function resetSearch() {
  filters.module = ''
  filters.action = []
  filters.operatorUsername = ''
  filters.uri = ''
  search()
}

/**
 * 打开审计详情
 */
function openDetail(log: AdminAuditLog) {
  detail.value = log
  detailVisible.value = true
}

/**
 * 格式化审计请求数据
 */
function formatRequestData(value: string) {
  try {
    return JSON.stringify(JSON.parse(value), null, 2)
  } catch {
    return value
  }
}

/**
 * 将模块编码转换为中文描述
 */
function moduleDescription(code: string) {
  return options.value?.modules.find((item) => item.code === code)?.desc ?? code
}

/**
 * 将动作编码转换为中文描述
 */
function actionDescription(code: string) {
  return options.value?.auditActions.find((item) => item.code === code)?.desc ?? code
}

/**
 * 将目标类型编码转换为中文描述
 */
function targetDescription(code: string) {
  return options.value?.auditTargets.find((item) => item.code === code)?.desc ?? code
}

onMounted(async () => {
  try {
    options.value = await getAdminOptions()
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  }
  await load()
})
</script>

<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">OPERATION AUDIT</span>
        <h1>操作审计</h1>
        <p class="muted">查看后台业务操作记录，支持按模块、动作、操作人和请求路径筛选</p>
      </div>
      <ElButton :loading="busy" @click="load">刷新日志</ElButton>
    </div>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon />
    <article class="surface audit-toolbar">
      <ElSelect v-model="filters.module" placeholder="业务模块" clearable style="width: 170px">
        <ElOption
          v-for="item in options?.modules ?? []"
          :key="item.code"
          :value="item.code"
          :label="item.desc + '（' + item.code + '）'"
        />
      </ElSelect>
      <ElSelect
        v-model="filters.action"
        placeholder="操作动作（可多选）"
        clearable
        multiple
        collapse-tags
        collapse-tags-tooltip
        style="width: 240px"
      >
        <ElOption
          v-for="item in options?.auditActions ?? []"
          :key="item.code"
          :value="item.code"
          :label="item.desc + '（' + item.code + '）'"
        />
      </ElSelect>
      <ElInput
        v-model="filters.operatorUsername"
        placeholder="操作人用户名"
        clearable
        style="width: 180px"
      />
      <ElInput
        v-model="filters.uri"
        placeholder="请求路径"
        aria-label="请求路径"
        clearable
        :maxlength="256"
        style="width: 260px"
        @keyup.enter="search"
      />
      <ElTooltip content="支持组合筛选，请求路径按包含匹配，例如 /api/admin/product" placement="top">
        <span class="help-mark" aria-label="筛选说明">?</span>
      </ElTooltip>
      <ElButton type="primary" :loading="busy" @click="search">查询</ElButton>
      <ElButton :disabled="busy" @click="resetSearch">重置</ElButton>
    </article>
    <article class="surface table-surface">
      <ElTable v-loading="busy" :data="data?.records ?? []" row-key="id" empty-text="暂无审计记录">
        <ElTableColumn prop="operatorUsername" label="操作人" width="130" />
        <ElTableColumn label="模块" width="100"
          ><template #default="{ row }">{{
            moduleDescription(row.module)
          }}</template></ElTableColumn
        >
        <ElTableColumn label="动作" width="170"
          ><template #default="{ row }">{{
            actionDescription(row.action)
          }}</template></ElTableColumn
        >
        <ElTableColumn prop="uri" label="请求路径" min-width="220" show-overflow-tooltip />
        <ElTableColumn label="目标" min-width="170"
          ><template #default="{ row }"
            >{{ targetDescription(row.targetType)
            }}<span v-if="row.targetId"> / {{ row.targetId }}</span></template
          ></ElTableColumn
        >
        <ElTableColumn prop="operationSummary" label="摘要" min-width="180" />
        <ElTableColumn label="结果" width="100"
          ><template #default="{ row }"
            ><ElTag :type="row.resultCode === 0 ? 'success' : 'danger'">{{
              row.resultCode === 0 ? '成功' : row.resultCode
            }}</ElTag></template
          ></ElTableColumn
        >
        <ElTableColumn
          prop="createTime"
          label="创建时间"
          width="180"
          :formatter="formatTableTime"
        />
        <ElTableColumn
          prop="updateTime"
          label="更新时间"
          width="180"
          :formatter="formatTableTime"
        />
        <ElTableColumn label="详情" width="80" fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" @click="openDetail(asAuditLog(row))"
              >查看</ElButton
            ></template
          ></ElTableColumn
        >
      </ElTable>
      <div v-if="data" class="pagination-row">
        <ElPagination
          v-model:current-page="page"
          :page-size="data.pageSize"
          :total="data.total"
          layout="total, prev, pager, next"
          :disabled="busy"
          @current-change="load"
        />
      </div>
    </article>

    <ElDialog v-model="detailVisible" title="审计详情" width="720px">
      <ElDescriptions v-if="detail" :column="2" border>
        <ElDescriptionsItem label="操作人"
          >{{ detail.operatorUsername }}（{{ detail.operatorRoleCodes }}）</ElDescriptionsItem
        >
        <ElDescriptionsItem label="创建时间">{{
          formatDateTime(detail.createTime)
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="更新时间">{{
          formatDateTime(detail.updateTime)
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="模块">{{ moduleDescription(detail.module) }}</ElDescriptionsItem>
        <ElDescriptionsItem label="动作">{{ actionDescription(detail.action) }}</ElDescriptionsItem>
        <ElDescriptionsItem label="目标类型">{{
          targetDescription(detail.targetType)
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="目标ID">{{ detail.targetId || '无' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="请求编号">{{ detail.requestId }}</ElDescriptionsItem>
        <ElDescriptionsItem label="请求路径" :span="2">{{ detail.uri || '无' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="客户端IP">{{ detail.clientIp }}</ElDescriptionsItem>
        <ElDescriptionsItem label="操作结果" :span="2"
          >{{ detail.resultMessage }}（{{ detail.resultCode }}）</ElDescriptionsItem
        >
        <ElDescriptionsItem label="请求数据" :span="2">
          <pre class="audit-request-data">{{ formatRequestData(detail.requestData) }}</pre>
        </ElDescriptionsItem>
      </ElDescriptions>
    </ElDialog>
  </section>
</template>
