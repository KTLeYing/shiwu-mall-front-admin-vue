<script setup lang="ts">
import { onMounted, onBeforeUnmount, reactive, ref } from 'vue'
import {
  ElButton,
  ElInput,
  ElInputNumber,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElTag,
  ElPagination,
  ElDialog,
  ElForm,
  ElFormItem,
  ElDatePicker,
  ElTooltip,
  ElMessage,
  ElMessageBox,
  type FormInstance,
} from 'element-plus'
import {
  getCoupons,
  createCoupon,
  changeCouponStatus,
  grantCoupon,
  type CouponTemplate,
} from '@/api/coupon'
import type { TradePage } from '@/types/trade'
import { formatDateTime } from '@/utils/date-time'
import { toUtcQueryTime } from '@/api/trade'
import { formatMoney } from '@/types/product'
import { getRequestErrorMessage } from '@/utils/request'
import { useAuthStore } from '@/stores/auth'
const auth = useAuthStore()
const query = reactive({
  keyword: '',
  status: undefined as number | undefined,
  page: 1,
  pageSize: 10,
})
const data = ref<TradePage<CouponTemplate>>()
const loading = ref(false),
  busy = ref(false),
  createVisible = ref(false),
  grantVisible = ref(false)
const selected = ref<CouponTemplate>()
const memberId = ref('')
const form = reactive({
  name: '',
  threshold: 100,
  discount: 10,
  totalCount: 100,
  validity: [] as string[],
})
const formRef = ref<FormInstance>(),
  grantRef = ref<FormInstance>()
let generation = 0,
  disposed = false
async function load() {
  const current = ++generation
  loading.value = true
  try {
    const result = await getCoupons({ ...query, keyword: query.keyword.trim() })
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
  query.keyword = ''
  query.status = undefined
  search()
}
function openCreate() {
  if (busy.value) {
    return
  }
  Object.assign(form, { name: '', threshold: 100, discount: 10, totalCount: 100, validity: [] })
  createVisible.value = true
  formRef.value?.clearValidate()
}
function openGrant(id: string) {
  if (busy.value) {
    return
  }
  selected.value = data.value?.records.find((item) => item.id === id)
  memberId.value = ''
  grantVisible.value = true
  grantRef.value?.clearValidate()
}
async function save() {
  if (busy.value) {
    return
  }
  busy.value = true
  try {
    const valid = await formRef.value?.validate().catch(() => false)
    if (!valid || disposed || !createVisible.value) {
      return
    }
    const thresholdAmount = Math.round(form.threshold * 100),
      discountAmount = Math.round(form.discount * 100)
    if (
      !Number.isSafeInteger(thresholdAmount) ||
      !Number.isSafeInteger(discountAmount) ||
      discountAmount <= 0 ||
      discountAmount >= thresholdAmount
    ) {
      ElMessage.error('减免金额须大于0且小于使用门槛')
      return
    }
    await createCoupon({
      name: form.name.trim(),
      thresholdAmount,
      discountAmount,
      totalCount: form.totalCount,
      startTime: toUtcQueryTime(form.validity[0] ?? ''),
      endTime: toUtcQueryTime(form.validity[1] ?? ''),
    })
    if (disposed) {
      return
    }
    ElMessage.success('优惠券已创建')
    createVisible.value = false
    await load()
  } catch (error) {
    if (!disposed) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    busy.value = false
  }
}
async function grant() {
  if (busy.value || !selected.value) {
    return
  }
  busy.value = true
  const templateId = selected.value.id
  try {
    const valid = await grantRef.value?.validate().catch(() => false)
    if (!valid || disposed || !grantVisible.value || selected.value?.id !== templateId) {
      return
    }
    await grantCoupon(templateId, memberId.value.trim())
    if (disposed) {
      return
    }
    ElMessage.success('发放成功，同一会员每种券限一张')
    grantVisible.value = false
    await load()
  } catch (error) {
    if (!disposed) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    busy.value = false
  }
}
async function changeStatus(id: string) {
  const item = data.value?.records.find((row) => row.id === id)
  if (!item || busy.value) {
    return
  }
  busy.value = true
  try {
    await ElMessageBox.confirm(
      item.status === 1
        ? '停用后不能新领取或用于新订单，已有订单仍可支付。确认停用？'
        : '确认启用这张优惠券？',
      '优惠券状态',
      { type: 'warning', confirmButtonText: '确认', cancelButtonText: '取消' },
    )
    if (disposed) {
      return
    }
    await changeCouponStatus(item.id, item.status === 1 ? 0 : 1)
    if (disposed) {
      return
    }
    ElMessage.success('状态已更新')
    await load()
  } catch (error) {
    if (!disposed && error !== 'cancel' && error !== 'close') {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    busy.value = false
  }
}
onMounted(load)
onBeforeUnmount(() => {
  disposed = true
  generation++
})
</script>
<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">COUPON CAMPAIGNS</span>
        <h1>优惠券管理</h1>
        <p class="muted">全场满减，每会员每种券限领一张；发放后保留原规则</p>
      </div>
      <ElButton v-if="auth.can('coupon:write')" type="primary" @click="openCreate"
        >创建优惠券</ElButton
      >
    </div>
    <article class="surface coupon-filters">
      <ElInput
        v-model="query.keyword"
        placeholder="优惠券名称"
        clearable
        maxlength="64"
        style="width: 240px"
        @keyup.enter="search"
      /><ElSelect v-model="query.status" placeholder="状态" clearable style="width: 140px"
        ><ElOption :value="1" label="启用" /><ElOption :value="0" label="停用" /></ElSelect
      ><ElButton type="primary" @click="search">查询</ElButton
      ><ElButton @click="reset">重置</ElButton>
    </article>
    <article class="surface table-surface">
      <ElTable v-loading="loading" :data="data?.records ?? []" row-key="id" empty-text="暂无优惠券"
        ><ElTableColumn prop="name" label="优惠券名称" min-width="160" /><ElTableColumn
          label="优惠规则"
          min-width="150"
          ><template #default="{ row }"
            >满{{ formatMoney(row.thresholdAmount) }}减{{
              formatMoney(row.discountAmount)
            }}</template
          ></ElTableColumn
        ><ElTableColumn label="已发 / 总量" width="130"
          ><template #default="{ row }"
            >{{ row.issuedCount }} / {{ row.totalCount }}</template
          ></ElTableColumn
        ><ElTableColumn label="状态" width="90"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 1 ? 'success' : 'info'">{{
              row.statusDesc
            }}</ElTag></template
          ></ElTableColumn
        ><ElTableColumn label="使用有效期" width="310"
          ><template #default="{ row }"
            >{{ formatDateTime(row.startTime) }} 至 {{ formatDateTime(row.endTime) }}</template
          ></ElTableColumn
        ><ElTableColumn label="创建时间" width="180"
          ><template #default="{ row }">{{
            formatDateTime(row.createTime)
          }}</template></ElTableColumn
        ><ElTableColumn label="更新时间" width="180"
          ><template #default="{ row }">{{
            formatDateTime(row.updateTime)
          }}</template></ElTableColumn
        ><ElTableColumn label="操作" width="150" fixed="right"
          ><template #default="{ row }"
            ><ElButton
              v-if="auth.can('coupon:grant')"
              link
              type="primary"
              :disabled="busy || row.status !== 1 || row.issuedCount >= row.totalCount"
              @click="openGrant(row.id)"
              >发放</ElButton
            ><ElButton
              v-if="auth.can('coupon:write')"
              link
              :type="row.status === 1 ? 'danger' : 'primary'"
              :disabled="busy"
              @click="changeStatus(row.id)"
              >{{ row.status === 1 ? '停用' : '启用' }}</ElButton
            ></template
          ></ElTableColumn
        ></ElTable
      ><ElPagination
        v-model:current-page="query.page"
        :page-size="query.pageSize"
        :total="data?.total ?? 0"
        layout="total, prev, pager, next"
        @current-change="load"
      />
    </article>
    <ElDialog
      v-model="createVisible"
      title="创建满减券"
      width="min(600px,94vw)"
      :show-close="!busy"
      :close-on-click-modal="!busy"
      :close-on-press-escape="!busy"
      ><ElForm ref="formRef" :model="form" label-position="top"
        ><ElFormItem
          label="优惠券名称"
          prop="name"
          :rules="[{ required: true, whitespace: true, message: '请填写优惠券名称' }]"
          ><ElInput v-model="form.name" maxlength="64" :disabled="busy" /></ElFormItem
        ><ElFormItem
          label="使用门槛（元）"
          prop="threshold"
          :rules="[{ required: true, message: '请填写使用门槛' }]"
          ><ElInputNumber
            v-model="form.threshold"
            :min="0.02"
            :max="1000000"
            :precision="2"
            :disabled="busy" /></ElFormItem
        ><ElFormItem
          label="减免金额（元）"
          prop="discount"
          :rules="[
            { required: true, message: '请填写减免金额' },
            {
              validator: (_rule, _value, callback) =>
                form.discount > 0 && form.discount < form.threshold
                  ? callback()
                  : callback(new Error('减免金额须大于0且小于门槛')),
              trigger: 'change',
            },
          ]"
          ><ElInputNumber
            v-model="form.discount"
            :min="0.01"
            :max="999999"
            :precision="2"
            :disabled="busy" /></ElFormItem
        ><ElFormItem
          label="发放总量"
          prop="totalCount"
          :rules="[{ required: true, message: '请填写发放总量' }]"
          ><ElInputNumber
            v-model="form.totalCount"
            :min="1"
            :max="1000000"
            :precision="0"
            :disabled="busy" /></ElFormItem
        ><ElFormItem
          label="领取与使用有效期（北京时间）"
          prop="validity"
          :rules="[{ type: 'array', required: true, len: 2, message: '请选择完整的有效期' }]"
          ><ElDatePicker
            v-model="form.validity"
            type="datetimerange"
            value-format="YYYY-MM-DD HH:mm:ss"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            :disabled="busy"
        /></ElFormItem>
        <p class="muted">规则创建后不能修改，可通过停用控制新领取与新订单使用</p></ElForm
      ><template #footer
        ><ElButton :disabled="busy" @click="createVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="save">创建</ElButton></template
      ></ElDialog
    >
    <ElDialog
      v-model="grantVisible"
      title="向会员发放"
      width="min(500px,94vw)"
      :show-close="!busy"
      :close-on-click-modal="!busy"
      :close-on-press-escape="!busy"
      ><p>{{ selected?.name }}</p>
      <ElForm ref="grantRef" :model="{ memberId }" label-position="top"
        ><ElFormItem
          prop="memberId"
          :rules="[
            { required: true, message: '请填写会员ID' },
            { pattern: /^[1-9]\d{0,18}$/, message: '请输入正确的会员ID' },
          ]"
          ><template #label
            >会员ID
            <ElTooltip content="可在商城会员详情中复制会员ID；已领过同种券时不会重复发放"
              ><span class="coupon-help">?</span></ElTooltip
            ></template
          ><ElInput
            v-model="memberId"
            maxlength="19"
            :disabled="busy"
            placeholder="填写商城会员ID" /></ElFormItem></ElForm
      ><template #footer
        ><ElButton :disabled="busy" @click="grantVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="grant">确认发放</ElButton></template
      ></ElDialog
    >
  </section>
</template>
<style scoped>
.coupon-filters {
  padding: 20px;
  margin-bottom: 20px;
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.el-pagination {
  margin-top: 20px;
}
.coupon-help {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #9aa8a1;
  color: #7b8a81;
  border-radius: 50%;
  width: 15px;
  height: 15px;
  font-size: 11px;
  vertical-align: middle;
}
</style>
