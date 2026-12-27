<script setup lang="ts">
import { reactive, ref, onMounted, onBeforeUnmount } from 'vue'
import {
  ElButton,
  ElInput,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElTag,
  ElPagination,
  ElDrawer,
  ElMessage,
  ElMessageBox,
  ElDescriptions,
  ElDescriptionsItem,
} from 'element-plus'
import {
  getMembers,
  getMember,
  getMemberOrders,
  changeMemberStatus,
  type Member,
} from '@/api/operations'
import type { TradePage, Order } from '@/types/trade'
import { formatDateTime } from '@/utils/date-time'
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
const data = ref<TradePage<Member>>()
const busy = ref(false)
const changingId = ref('')
const visible = ref(false)
const detail = ref<Member>()
const orders = ref<TradePage<Order>>()
const orderPage = ref(1)
let generation = 0
let detailGeneration = 0
let orderGeneration = 0
let disposed = false
async function load() {
  const current = ++generation
  busy.value = true
  try {
    const result = await getMembers({ ...query, keyword: query.keyword.trim() })
    if (current === generation) {
      data.value = result
    }
  } catch (error) {
    if (current === generation && !disposed) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    if (current === generation) {
      busy.value = false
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
function closeDetails() {
  detailGeneration++
  orderGeneration++
}
async function showDetail(id: string) {
  const current = ++detailGeneration
  orderGeneration++
  detail.value = undefined
  orders.value = undefined
  orderPage.value = 1
  visible.value = true
  try {
    const result = await getMember(id)
    if (current !== detailGeneration || !visible.value) {
      return
    }
    detail.value = result
    if (auth.can('order:read')) {
      await loadOrders()
    }
  } catch (error) {
    if (current === detailGeneration && visible.value && !disposed) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  }
}
async function loadOrders() {
  const id = detail.value?.id
  const current = detailGeneration
  const orderRequest = ++orderGeneration
  const requestedPage = orderPage.value
  if (!id) {
    return
  }
  try {
    const result = await getMemberOrders(id, requestedPage)
    if (
      current === detailGeneration &&
      orderRequest === orderGeneration &&
      requestedPage === orderPage.value &&
      visible.value &&
      !disposed
    ) {
      orders.value = result
    }
  } catch (error) {
    if (
      current === detailGeneration &&
      orderRequest === orderGeneration &&
      visible.value &&
      !disposed
    ) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  }
}
async function changeStatus(id: string) {
  const item = data.value?.records.find((member) => member.id === id)
  if (!item) {
    return
  }
  if (changingId.value) {
    return
  }
  changingId.value = item.id
  const target = item.status === 1 ? 0 : 1
  try {
    await ElMessageBox.confirm(
      `${target === 0 ? '禁用后该会员现有登录将失效。确认禁用' : '确认启用'}“${item.nickname}”？`,
      '会员状态',
      { type: 'warning', confirmButtonText: '确认', cancelButtonText: '取消' },
    )
    await changeMemberStatus(item.id, target)
    ElMessage.success('会员状态已更新')
    await load()
    if (visible.value && detail.value?.id === item.id && !disposed) {
      await showDetail(item.id)
    }
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    changingId.value = ''
  }
}
onMounted(load)
onBeforeUnmount(() => {
  disposed = true
  generation++
  detailGeneration++
  orderGeneration++
})
</script>
<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">MALL MEMBERS</span>
        <h1>商城会员</h1>
        <p class="muted">查看会员与购买记录，维护账号使用状态</p>
      </div>
      <ElButton :loading="busy" @click="load">刷新</ElButton>
    </div>
    <article class="surface member-filters">
      <ElInput
        v-model="query.keyword"
        clearable
        placeholder="会员编号 / 用户名 / 昵称"
        maxlength="64"
        style="width: 230px"
        @keyup.enter="search"
      /><ElSelect v-model="query.status" clearable placeholder="账号状态" style="width: 140px"
        ><ElOption :value="1" label="启用" /><ElOption :value="0" label="禁用" /></ElSelect
      ><ElButton type="primary" @click="search">查询</ElButton
      ><ElButton @click="reset">重置</ElButton>
    </article>
    <article class="surface table-surface">
      <ElTable
        v-loading="busy"
        :data="data?.records ?? []"
        row-key="id"
        empty-text="暂无符合条件的会员"
        ><ElTableColumn prop="memberNo" label="会员编号" min-width="205" /><ElTableColumn
          prop="nickname"
          label="会员昵称"
          min-width="140"
        /><ElTableColumn prop="username" label="用户名" min-width="150" /><ElTableColumn
          label="状态"
          width="90"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 1 ? 'success' : 'danger'">{{
              row.statusDesc
            }}</ElTag></template
          ></ElTableColumn
        ><ElTableColumn prop="orderCount" label="订单数" width="90" /><ElTableColumn
          label="支付成功金额"
          width="150"
          ><template #default="{ row }"
            >¥ {{ formatMoney(row.paidAmount) }}</template
          ></ElTableColumn
        ><ElTableColumn label="创建时间" width="180"
          ><template #default="{ row }">{{
            formatDateTime(row.createTime)
          }}</template></ElTableColumn
        ><ElTableColumn label="更新时间" width="180"
          ><template #default="{ row }">{{
            formatDateTime(row.updateTime)
          }}</template></ElTableColumn
        ><ElTableColumn label="操作" fixed="right" width="150"
          ><template #default="{ row }"
            ><ElButton link type="primary" @click="showDetail(row.id)">详情</ElButton
            ><ElButton
              v-if="auth.can('member:status')"
              link
              :type="row.status === 1 ? 'danger' : 'primary'"
              :loading="changingId === row.id"
              :disabled="!!changingId"
              @click="changeStatus(row.id)"
              >{{ row.status === 1 ? '禁用' : '启用' }}</ElButton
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
    <ElDrawer v-model="visible" title="会员详情" size="min(850px, 94vw)" @close="closeDetails"
      ><template v-if="detail"
        ><ElDescriptions :column="2" border
          ><ElDescriptionsItem label="会员编号">{{ detail.memberNo }}</ElDescriptionsItem
          ><ElDescriptionsItem label="昵称">{{ detail.nickname }}</ElDescriptionsItem
          ><ElDescriptionsItem label="用户名">{{ detail.username }}</ElDescriptionsItem
          ><ElDescriptionsItem label="状态">{{ detail.statusDesc }}</ElDescriptionsItem
          ><ElDescriptionsItem label="邮箱">{{ detail.emailMasked || '未填写' }}</ElDescriptionsItem
          ><ElDescriptionsItem label="手机号">{{
            detail.phoneMasked || '未填写'
          }}</ElDescriptionsItem
          ><ElDescriptionsItem label="性别">{{ detail.genderDesc || '未填写' }}</ElDescriptionsItem
          ><ElDescriptionsItem label="出生日期">{{
            detail.birthday || '未填写'
          }}</ElDescriptionsItem
          ><ElDescriptionsItem label="订单数">{{ detail.orderCount }}</ElDescriptionsItem
          ><ElDescriptionsItem label="支付金额"
            >¥ {{ formatMoney(detail.paidAmount) }}</ElDescriptionsItem
          ></ElDescriptions
        ><template v-if="auth.can('order:read')"
          ><h3>关联订单</h3>
          <ElTable :data="orders?.records ?? []" empty-text="暂无订单"
            ><ElTableColumn prop="orderNo" label="订单号" min-width="215" /><ElTableColumn
              label="状态"
              ><template #default="{ row }">{{
                row.refundStatus === 'REFUNDED'
                  ? '已退款'
                  : row.refundStatus === 'PENDING'
                    ? '退款审核中'
                    : row.statusDesc
              }}</template></ElTableColumn
            ><ElTableColumn label="实付金额"
              ><template #default="{ row }"
                >¥ {{ formatMoney(row.payAmount) }}</template
              ></ElTableColumn
            ></ElTable
          ><ElPagination
            v-model:current-page="orderPage"
            :page-size="5"
            :total="orders?.total ?? 0"
            layout="total, prev, pager, next"
            @current-change="loadOrders" /></template
      ></template>
      <p v-else class="muted">正在读取会员信息…</p></ElDrawer
    >
  </section>
</template>
<style scoped>
.member-filters {
  padding: 20px;
  margin-bottom: 20px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.el-pagination {
  margin-top: 20px;
}
</style>
