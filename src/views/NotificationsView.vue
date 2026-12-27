<script setup lang="ts">
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import {
  ElButton,
  ElInput,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElTag,
  ElPagination,
  ElTooltip,
  ElMessage,
  ElMessageBox,
} from 'element-plus'
import {
  getNotificationOptions,
  getNotificationDeliveries,
  retryNotification,
  type NotificationDelivery,
  type NotificationOptions,
} from '@/api/notification'
import { useAuthStore } from '@/stores/auth'
import { formatTableTime, formatDateTime } from '@/utils/date-time'
import { getRequestErrorMessage } from '@/utils/request'
const auth = useAuthStore()
const filters = reactive({ type: '', deliveryStatus: '', orderNo: '' })
const options = ref<NotificationOptions>({ types: [], deliveryStatuses: [] })
const rows = ref<NotificationDelivery[]>([])
const page = ref(1),
  total = ref(0),
  loading = ref(false),
  acting = ref('')
let generation = 0,
  disposed = false
async function load() {
  const current = ++generation
  loading.value = true
  try {
    const result = await getNotificationDeliveries({
      type: filters.type ?? '',
      deliveryStatus: filters.deliveryStatus ?? '',
      orderNo: (filters.orderNo ?? '').trim(),
      page: page.value,
      pageSize: 20,
    })
    if (!disposed && current === generation) {
      rows.value = result.records
      total.value = result.total
    }
  } catch (error) {
    if (!disposed && current === generation) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    if (!disposed && current === generation) {
      loading.value = false
    }
  }
}
function search() {
  page.value = 1
  void load()
}
function reset() {
  Object.assign(filters, { type: '', deliveryStatus: '', orderNo: '' })
  search()
}
async function retry(row: NotificationDelivery) {
  if (acting.value) {
    return
  }
  try {
    await ElMessageBox.confirm(
      '确认重新尝试发送该失败邮件？请先确认邮件服务配置已恢复',
      '重试邮件',
      { type: 'warning' },
    )
    acting.value = row.deliveryId
    await retryNotification(row.deliveryId)
    ElMessage.success('已重新加入投递队列')
    await load()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close' && !disposed) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    acting.value = ''
  }
}
onMounted(async () => {
  try {
    const result = await getNotificationOptions()
    if (!disposed) {
      options.value = result
    }
  } catch (error) {
    if (!disposed) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  }
  if (!disposed) {
    await load()
  }
})
onBeforeUnmount(() => {
  disposed = true
  generation++
})
</script>
<template>
  <section class="page-stack">
    <header class="page-heading">
      <div>
        <span class="section-eyebrow">MEMBER NOTIFICATIONS</span>
        <h1>消息通知</h1>
        <p class="muted">跟踪发货与退款通知，查看邮件投递结果及失败重试</p>
      </div>
      <ElButton :loading="loading" @click="load">刷新记录</ElButton>
    </header>
    <article class="surface filter-surface">
      <ElSelect v-model="filters.type" clearable placeholder="通知类型" style="width: 180px"
        ><ElOption
          v-for="item in options.types"
          :key="item.code"
          :label="item.desc"
          :value="item.code"
      /></ElSelect>
      <ElSelect
        v-model="filters.deliveryStatus"
        clearable
        placeholder="邮件状态"
        style="width: 160px"
        ><ElOption
          v-for="item in options.deliveryStatuses"
          :key="item.code"
          :label="item.desc"
          :value="item.code"
      /></ElSelect>
      <ElInput
        v-model="filters.orderNo"
        clearable
        maxlength="64"
        placeholder="订单编号"
        style="width: 240px"
        @keyup.enter="search"
      />
      <ElButton type="primary" :loading="loading" @click="search">查询</ElButton
      ><ElButton :disabled="loading" @click="reset">重置</ElButton>
      <ElTooltip
        content="邮件在后台异步投递，失败自动重试；仅失败任务支持手动重试，收件地址始终脱敏"
        placement="top"
        ><span class="help-mark" aria-label="投递说明">?</span></ElTooltip
      >
    </article>
    <article class="surface table-surface">
      <ElTable v-loading="loading" :data="rows" row-key="id" empty-text="暂无通知投递记录">
        <ElTableColumn prop="typeDesc" label="通知类型" width="140" /><ElTableColumn
          prop="title"
          label="通知标题"
          min-width="180"
        /><ElTableColumn prop="orderNo" label="订单编号" min-width="220" /><ElTableColumn
          prop="emailMasked"
          label="收件邮箱"
          min-width="190"
        />
        <ElTableColumn label="邮件状态" width="120"
          ><template #default="{ row }"
            ><ElTag
              :type="
                row.deliveryStatus === 'SENT'
                  ? 'success'
                  : row.deliveryStatus === 'FAILED'
                    ? 'danger'
                    : 'info'
              "
              >{{ row.deliveryStatusDesc }}</ElTag
            ></template
          ></ElTableColumn
        >
        <ElTableColumn prop="attempts" label="尝试次数" width="100" /><ElTableColumn
          prop="lastError"
          label="处理说明"
          min-width="210"
          show-overflow-tooltip
        />
        <ElTableColumn label="下次尝试时间" width="180"
          ><template #default="{ row }">{{
            formatDateTime(row.nextAttemptTime)
          }}</template></ElTableColumn
        >
        <ElTableColumn
          prop="createTime"
          label="创建时间"
          width="180"
          :formatter="formatTableTime"
        /><ElTableColumn
          prop="updateTime"
          label="更新时间"
          width="180"
          :formatter="formatTableTime"
        />
        <ElTableColumn label="操作" width="100" fixed="right"
          ><template #default="{ row }"
            ><ElButton
              v-if="auth.can('notification:retry') && row.deliveryStatus === 'FAILED'"
              link
              type="primary"
              :disabled="!!acting"
              :loading="acting === row.deliveryId"
              @click="retry(row as NotificationDelivery)"
              >重试</ElButton
            ><span v-else class="muted">—</span></template
          ></ElTableColumn
        >
      </ElTable>
      <div class="pagination-row">
        <ElPagination
          v-model:current-page="page"
          :page-size="20"
          :total="total"
          :disabled="loading"
          layout="total, prev, pager, next"
          @current-change="load"
        />
      </div>
    </article>
  </section>
</template>
