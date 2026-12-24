<script setup lang="ts">
import { onMounted, onBeforeUnmount, reactive, ref } from 'vue'
import {
  ElButton,
  ElInput,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElTag,
  ElPagination,
  ElDialog,
  ElDrawer,
  ElForm,
  ElFormItem,
  ElMessage,
  ElAlert,
  type FormInstance,
} from 'element-plus'
import { getRefunds, getRefundOptions, reviewRefund, type Refund } from '@/api/refund'
import type { TradePage } from '@/types/trade'
import type { EnumOption } from '@/api/management'
import { formatDateTime } from '@/utils/date-time'
import { formatMoney } from '@/types/product'
import { getRequestErrorMessage } from '@/utils/request'
import { useAuthStore } from '@/stores/auth'
const auth = useAuthStore()
const query = reactive({
  orderNo: '',
  status: undefined as string | undefined,
  page: 1,
  pageSize: 10,
})
const data = ref<TradePage<Refund>>()
const options = ref<EnumOption[]>([])
const loading = ref(false)
const busy = ref(false)
const dialog = ref(false)
const drawer = ref(false)
const selected = ref<Refund>()
const form = reactive({ approved: true, reviewReason: '' })
const formRef = ref<FormInstance>()
let generation = 0
let disposed = false
async function load() {
  const current = ++generation
  loading.value = true
  try {
    const result = await getRefunds({ ...query, orderNo: query.orderNo.trim() })
    if (current === generation && !disposed) {
      data.value = result
    }
  } catch (error) {
    if (current === generation && !disposed) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    if (current === generation && !disposed) {
      loading.value = false
    }
  }
}
function search() {
  query.page = 1
  void load()
}
function reset() {
  query.orderNo = ''
  query.status = undefined
  search()
}
function open(id: string, review = false) {
  const item = data.value?.records.find((row) => row.id === id)
  if (!item || busy.value) {
    return
  }
  selected.value = item
  form.approved = true
  form.reviewReason = ''
  if (review) {
    dialog.value = true
  } else {
    drawer.value = true
  }
}
async function submit() {
  if (busy.value || !selected.value) {
    return
  }
  busy.value = true
  const id = selected.value.id
  const version = selected.value.version
  try {
    const valid = await formRef.value?.validate().catch(() => false)
    if (!valid || disposed || !dialog.value || selected.value?.id !== id) {
      return
    }
    await reviewRefund(id, version, form.approved, form.reviewReason.trim())
    if (disposed) {
      return
    }
    ElMessage.success(form.approved ? '模拟退款已完成' : '已拒绝退款申请')
    dialog.value = false
    await load()
  } catch (error) {
    if (!disposed) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    busy.value = false
  }
}
onMounted(async () => {
  void load()
  try {
    const result = await getRefundOptions()
    if (!disposed) {
      options.value = result
    }
  } catch (error) {
    if (!disposed) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  }
})
onBeforeUnmount(() => {
  disposed = true
  generation++
})
</script>
<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">AFTER SALES</span>
        <h1>售后退款</h1>
        <p class="muted">处理已支付未发货订单的整单退款</p>
      </div>
      <ElButton :loading="loading" @click="load">刷新</ElButton>
    </div>
    <ElAlert
      title="当前退款为开发环境模拟处理，不产生真实资金流转；通过后恢复库存，优惠券不退回"
      type="info"
      :closable="false"
      show-icon
    />
    <article class="surface refund-filters">
      <ElInput
        v-model="query.orderNo"
        placeholder="订单号"
        clearable
        maxlength="64"
        style="width: 260px"
        @keyup.enter="search"
      /><ElSelect v-model="query.status" placeholder="售后状态" clearable style="width: 150px"
        ><ElOption
          v-for="item in options"
          :key="item.code"
          :value="item.code"
          :label="item.desc" /></ElSelect
      ><ElButton type="primary" @click="search">查询</ElButton
      ><ElButton @click="reset">重置</ElButton>
    </article>
    <article class="surface table-surface">
      <ElTable
        v-loading="loading"
        :data="data?.records ?? []"
        row-key="id"
        empty-text="暂无退款申请"
        ><ElTableColumn prop="orderNo" label="订单号" min-width="225" /><ElTableColumn
          label="退款金额"
          width="130"
          ><template #default="{ row }">¥ {{ formatMoney(row.amount) }}</template></ElTableColumn
        ><ElTableColumn label="状态" width="110"
          ><template #default="{ row }"
            ><ElTag
              :type="
                row.status === 'REFUNDED'
                  ? 'success'
                  : row.status === 'REJECTED'
                    ? 'danger'
                    : 'warning'
              "
              >{{ row.statusDesc }}</ElTag
            ></template
          ></ElTableColumn
        ><ElTableColumn
          prop="reason"
          label="申请原因"
          min-width="200"
          show-overflow-tooltip
        /><ElTableColumn label="创建时间" width="180"
          ><template #default="{ row }">{{
            formatDateTime(row.createTime)
          }}</template></ElTableColumn
        ><ElTableColumn label="更新时间" width="180"
          ><template #default="{ row }">{{
            formatDateTime(row.updateTime)
          }}</template></ElTableColumn
        ><ElTableColumn label="操作" width="150" fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" @click="open(row.id)">详情</ElButton
            ><ElButton
              v-if="auth.can('refund:review') && row.status === 'PENDING'"
              link
              type="primary"
              @click="open(row.id, true)"
              >审核</ElButton
            ></template
          ></ElTableColumn
        ></ElTable
      ><ElPagination
        v-model:current-page="query.page"
        :total="data?.total ?? 0"
        :page-size="query.pageSize"
        layout="total, prev, pager, next"
        @current-change="load"
      />
    </article>
    <ElDialog
      v-model="dialog"
      title="审核退款"
      width="min(540px,94vw)"
      :close-on-click-modal="!busy"
      :close-on-press-escape="!busy"
      :show-close="!busy"
      ><p>订单 {{ selected?.orderNo }} · 退款 ¥ {{ formatMoney(selected?.amount ?? 0) }}</p>
      <p class="muted">申请原因：{{ selected?.reason }}</p>
      <ElForm ref="formRef" :model="form" label-position="top"
        ><ElFormItem label="审核结果" required
          ><ElSelect v-model="form.approved" :disabled="busy"
            ><ElOption :value="true" label="通过并模拟退款" /><ElOption
              :value="false"
              label="拒绝申请" /></ElSelect></ElFormItem
        ><ElFormItem
          label="审核说明"
          prop="reviewReason"
          :rules="[
            { required: true, whitespace: true, message: '请填写审核说明', trigger: 'blur' },
          ]"
          ><ElInput
            v-model="form.reviewReason"
            type="textarea"
            maxlength="256"
            show-word-limit
            :disabled="busy"
            placeholder="说明退款或拒绝的原因" /></ElFormItem></ElForm
      ><template #footer
        ><ElButton :disabled="busy" @click="dialog = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="submit">确认审核</ElButton></template
      ></ElDialog
    >
    <ElDrawer v-model="drawer" title="退款详情" size="min(650px,94vw)"
      ><template v-if="selected"
        ><h2>{{ selected.statusDesc }}</h2>
        <p>订单：{{ selected.orderNo }}</p>
        <p>退款：¥ {{ formatMoney(selected.amount) }}</p>
        <p>申请原因：{{ selected.reason }}</p>
        <p>审核说明：{{ selected.reviewReason || '待审核' }}</p>
        <p>审核时间：{{ formatDateTime(selected.reviewTime) }}</p>
        <h3>处理记录</h3>
        <div v-for="item in selected.operations" :key="item.id" class="operation">
          <p>{{ item.description }}</p>
          <small class="muted">{{ formatDateTime(item.createTime) }}</small>
        </div></template
      ></ElDrawer
    >
  </section>
</template>
<style scoped>
.refund-filters {
  padding: 20px;
  margin: 20px 0;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.el-pagination {
  margin-top: 20px;
}
.operation {
  padding: 12px 0;
  border-bottom: 1px solid #eee;
}
</style>
