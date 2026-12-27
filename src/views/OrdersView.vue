<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElSelect,
  ElOption,
  ElDatePicker,
  ElTable,
  ElTableColumn,
  ElTag,
  ElPagination,
  ElDrawer,
  ElDescriptions,
  ElDescriptionsItem,
  ElImage,
  ElMessage,
  ElAlert,
  ElDialog,
  type FormInstance,
} from 'element-plus'
import {
  getOrders,
  getOrder,
  getOrderOptions,
  toUtcQueryTime,
  shipOrder,
  exportOrders,
} from '@/api/trade'
import { useAuthStore } from '@/stores/auth'
import type { Order } from '@/types/trade'
import type { EnumOption } from '@/api/management'
import { formatMoney } from '@/types/product'
import { formatDateTime, formatTableTime } from '@/utils/date-time'
import { getRequestErrorMessage } from '@/utils/request'

const filters = reactive({ orderNo: '', memberId: '', status: '' })
const auth = useAuthStore()
const shipmentVisible = ref(false)
const shipmentBusy = ref(false)
const shipmentFormRef = ref<FormInstance>()
const shipmentOrder = ref<Order | null>(null)
const shipment = reactive({ carrier: '', trackingNo: '' })
const range = ref<[string, string] | null>(null)
const rows = ref<Order[]>([])
const options = ref<EnumOption[]>([])
const page = ref(1)
const total = ref(0)
const loading = ref(false)
const exporting = ref(false)

/**
 * 导出当前筛选条件对应的订单，文件内容不写浏览器存储
 */
async function downloadOrders() {
  if (exporting.value) {
    return
  }
  exporting.value = true
  try {
    const file = await exportOrders({
      orderNo: (filters.orderNo ?? '').trim(),
      memberId: (filters.memberId ?? '').trim(),
      status: filters.status ?? '',
      startTime: range.value?.[0] ? toUtcQueryTime(range.value[0]) : '',
      endTime: range.value?.[1] ? toUtcQueryTime(range.value[1]) : '',
    })
    const url = URL.createObjectURL(new Blob([file.content], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = file.fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    ElMessage.success('订单已导出')
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    exporting.value = false
  }
}
const errorMessage = ref('')
const detail = ref<Order | null>(null)
const detailVisible = ref(false)
const detailLoading = ref(false)
let generation = 0
let detailGeneration = 0
watch(detailVisible, (visible) => {
  if (!visible) {
    detailGeneration++
    detailLoading.value = false
  }
})
async function load() {
  const current = ++generation
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await getOrders({
      orderNo: filters.orderNo.trim(),
      memberId: filters.memberId.trim(),
      status: filters.status ?? '',
      page: page.value,
      pageSize: 20,
      startTime: range.value?.[0] ? toUtcQueryTime(range.value[0]) : '',
      endTime: range.value?.[1] ? toUtcQueryTime(range.value[1]) : '',
    })
    if (current === generation) {
      rows.value = result.records
      total.value = result.total
    }
  } catch (error) {
    if (current === generation) {
      errorMessage.value = getRequestErrorMessage(error)
      ElMessage.error(errorMessage.value)
    }
  } finally {
    if (current === generation) {
      loading.value = false
    }
  }
}
function search() {
  page.value = 1
  void load()
}
function reset() {
  Object.assign(filters, { orderNo: '', memberId: '', status: '' })
  range.value = null
  search()
}
async function open(row: Order) {
  const current = ++detailGeneration
  detail.value = null
  detailVisible.value = true
  detailLoading.value = true
  try {
    const result = await getOrder(row.id)
    if (current === detailGeneration) {
      detail.value = result
    }
  } catch (error) {
    if (current === detailGeneration) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    if (current === detailGeneration) {
      detailLoading.value = false
    }
  }
}
function openShipment(row: Order) {
  if (shipmentBusy.value) {
    return
  }
  shipmentOrder.value = row
  shipment.carrier = ''
  shipment.trackingNo = ''
  shipmentVisible.value = true
  shipmentFormRef.value?.clearValidate()
}

async function saveShipment() {
  if (shipmentBusy.value || !shipmentOrder.value) {
    return
  }
  shipmentBusy.value = true
  if (!(await shipmentFormRef.value?.validate().catch(() => false))) {
    shipmentBusy.value = false
    return
  }
  const targetOrder = shipmentOrder.value
  try {
    await shipOrder(targetOrder.id, shipment.carrier.trim(), shipment.trackingNo.trim())
    shipmentVisible.value = false
    ElMessage.success('订单已发货')
    await load()
    if (detailVisible.value && detail.value?.id === targetOrder.id) {
      await open(targetOrder)
    }
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    shipmentBusy.value = false
  }
}
onMounted(async () => {
  try {
    options.value = await getOrderOptions()
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error))
  }
  await load()
})
</script>

<template>
  <section class="page-stack">
    <header class="page-heading">
      <div>
        <p class="eyebrow">ORDER OPERATIONS</p>
        <h1>订单管理</h1>
        <p class="page-description">从下单到收货，清晰追踪每一份期待</p>
      </div>
      <ElButton
        v-if="auth.can('order:export') && auth.can('order:read')"
        :loading="exporting"
        @click="downloadOrders"
        >导出订单</ElButton
      >
    </header>
    <article class="surface filter-surface">
      <ElForm class="order-filter-form" inline @submit.prevent="search"
        ><ElFormItem label="订单编号"
          ><ElInput
            v-model="filters.orderNo"
            placeholder="输入订单编号"
            clearable
            @keyup.enter="search" /></ElFormItem
        ><ElFormItem label="会员编号"
          ><ElInput
            v-model="filters.memberId"
            placeholder="输入会员编号"
            clearable
            @keyup.enter="search" /></ElFormItem
        ><ElFormItem label="订单状态"
          ><ElSelect
            v-model="filters.status"
            placeholder="全部状态"
            clearable
            class="order-status-select"
            ><ElOption
              v-for="option in options"
              :key="option.code"
              :label="option.desc"
              :value="option.code" /></ElSelect></ElFormItem
        ><ElFormItem label="创建时间"
          ><ElDatePicker
            v-model="range"
            type="datetimerange"
            value-format="YYYY-MM-DD HH:mm:ss"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            class="order-date-range" /></ElFormItem
        ><ElFormItem
          ><ElButton type="primary" :loading="loading" @click="search">查询</ElButton
          ><ElButton :disabled="loading" @click="reset">重置</ElButton></ElFormItem
        ></ElForm
      >
    </article>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" show-icon :closable="false" />
    <article class="surface table-surface">
      <ElTable v-loading="loading" :data="rows" row-key="id" empty-text="暂无订单"
        ><ElTableColumn prop="orderNo" label="订单编号" min-width="220" /><ElTableColumn
          prop="memberId"
          label="会员编号"
          min-width="190"
        /><ElTableColumn label="状态" width="110"
          ><template #default="{ row }"
            ><ElTag>{{
              row.refundStatus === 'REFUNDED'
                ? '已退款'
                : row.refundStatus === 'PENDING'
                  ? '退款审核中'
                  : row.statusDesc
            }}</ElTag></template
          ></ElTableColumn
        ><ElTableColumn label="订单金额" width="120"
          ><template #default="{ row }">¥ {{ formatMoney(row.payAmount) }}</template></ElTableColumn
        ><ElTableColumn prop="recipient" label="收货人" width="120" /><ElTableColumn
          prop="createTime"
          label="创建时间"
          width="180"
          :formatter="formatTableTime"
        /><ElTableColumn
          prop="updateTime"
          label="更新时间"
          width="180"
          :formatter="formatTableTime"
        /><ElTableColumn label="操作" width="170" fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" @click="open(row as Order)">查看详情</ElButton
            ><ElButton
              v-if="
                auth.can('order:ship') &&
                row.status === 'PENDING_SHIPMENT' &&
                !['PENDING', 'REFUNDED'].includes(row.refundStatus ?? '')
              "
              link
              type="primary"
              :disabled="shipmentBusy"
              @click="openShipment(row as Order)"
              >发货</ElButton
            ></template
          ></ElTableColumn
        ></ElTable
      >
      <div class="pagination-row">
        <ElPagination
          v-model:current-page="page"
          :page-size="20"
          :total="total"
          layout="total, prev, pager, next"
          :disabled="loading"
          @current-change="load"
        />
      </div>
    </article>
    <ElDrawer v-model="detailVisible" title="订单详情" size="min(820px,100%)"
      ><div v-loading="detailLoading">
        <template v-if="detail"
          ><ElDescriptions :column="2" border
            ><ElDescriptionsItem label="订单编号" :span="2">{{ detail.orderNo }}</ElDescriptionsItem
            ><ElDescriptionsItem label="状态">{{
              detail.refundStatus === 'REFUNDED'
                ? '已退款'
                : detail.refundStatus === 'PENDING'
                  ? '退款审核中'
                  : detail.statusDesc
            }}</ElDescriptionsItem
            ><ElDescriptionsItem label="会员编号">{{ detail.memberId }}</ElDescriptionsItem
            ><ElDescriptionsItem label="收货人">{{ detail.recipient }}</ElDescriptionsItem
            ><ElDescriptionsItem label="手机号码">{{ detail.phone }}</ElDescriptionsItem
            ><ElDescriptionsItem label="收货地址" :span="2">{{
              detail.addressText
            }}</ElDescriptionsItem
            ><ElDescriptionsItem label="实付 / 应付金额"
              >¥ {{ formatMoney(detail.payAmount) }}</ElDescriptionsItem
            ><ElDescriptionsItem label="运费"
              >¥ {{ formatMoney(detail.shippingAmount) }}</ElDescriptionsItem
            ><ElDescriptionsItem label="商品总金额"
              >¥ {{ formatMoney(detail.totalAmount) }}</ElDescriptionsItem
            ><ElDescriptionsItem label="优惠券减免"
              >{{ detail.couponName || '未使用优惠券' }} · ¥
              {{ formatMoney(detail.discountAmount ?? 0) }}</ElDescriptionsItem
            ><ElDescriptionsItem label="创建时间">{{
              formatDateTime(detail.createTime)
            }}</ElDescriptionsItem
            ><ElDescriptionsItem label="更新时间">{{
              formatDateTime(detail.updateTime)
            }}</ElDescriptionsItem
            ><ElDescriptionsItem label="支付时间">{{
              formatDateTime(detail.paidTime)
            }}</ElDescriptionsItem
            ><ElDescriptionsItem label="发货时间">{{
              formatDateTime(detail.shippedTime)
            }}</ElDescriptionsItem
            ><ElDescriptionsItem label="物流公司">{{ detail.carrier || '—' }}</ElDescriptionsItem
            ><ElDescriptionsItem label="物流单号">{{ detail.trackingNo || '—' }}</ElDescriptionsItem
            ><ElDescriptionsItem label="买家备注" :span="2">{{
              detail.remark || '—'
            }}</ElDescriptionsItem></ElDescriptions
          >
          <h3>商品快照</h3>
          <ElTable :data="detail.items"
            ><ElTableColumn label="图片" width="88"
              ><template #default="{ row }"
                ><ElImage
                  :src="row.coverUrl"
                  fit="cover"
                  style="width: 56px; height: 56px; border-radius: 8px" /></template></ElTableColumn
            ><ElTableColumn prop="name" label="商品" min-width="180" /><ElTableColumn
              prop="quantity"
              label="数量"
              width="80"
            /><ElTableColumn label="小计" width="110"
              ><template #default="{ row }"
                >¥ {{ formatMoney(row.amount) }}</template
              ></ElTableColumn
            ></ElTable
          >
          <h3>订单操作记录</h3>
          <ElTable :data="detail.operations"
            ><ElTableColumn prop="description" label="操作说明" min-width="200" /><ElTableColumn
              prop="operatorId"
              label="操作人编号"
              min-width="180" /><ElTableColumn
              prop="createTime"
              label="操作时间"
              width="180"
              :formatter="formatTableTime" /></ElTable
        ></template></div
    ></ElDrawer>
    <ElDialog
      v-model="shipmentVisible"
      title="订单发货"
      width="min(520px,95vw)"
      :close-on-click-modal="!shipmentBusy"
      :show-close="!shipmentBusy"
      ><p class="page-description">订单 {{ shipmentOrder?.orderNo }}</p>
      <ElForm ref="shipmentFormRef" :model="shipment" label-width="100px" :disabled="shipmentBusy"
        ><ElFormItem
          label="物流公司"
          prop="carrier"
          required
          :rules="[
            { required: true, whitespace: true, message: '请填写物流公司', trigger: 'blur' },
          ]"
          ><ElInput
            v-model="shipment.carrier"
            maxlength="64"
            placeholder="例如：顺丰速运" /></ElFormItem
        ><ElFormItem
          label="物流单号"
          prop="trackingNo"
          required
          :rules="[
            { required: true, whitespace: true, message: '请填写物流单号', trigger: 'blur' },
          ]"
          ><ElInput
            v-model="shipment.trackingNo"
            maxlength="128"
            placeholder="请输入完整物流单号" /></ElFormItem></ElForm
      ><template #footer
        ><ElButton :disabled="shipmentBusy" @click="shipmentVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="shipmentBusy" @click="saveShipment"
          >确认发货</ElButton
        ></template
      ></ElDialog
    >
  </section>
</template>

<style scoped>
.order-filter-form {
  width: 100%;
  min-width: 0;
}
.order-status-select {
  width: 160px;
  max-width: 100%;
}
.order-date-range {
  width: 360px;
  max-width: 100%;
}
@media (max-width: 767px) {
  .order-filter-form :deep(.el-form-item) {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    margin-right: 0;
  }
  .order-filter-form :deep(.el-form-item__label) {
    justify-content: flex-start;
  }
  .order-filter-form :deep(.el-form-item__content) {
    min-width: 0;
  }
  .order-status-select,
  .order-date-range {
    width: 100%;
    min-width: 0;
  }
}
</style>
