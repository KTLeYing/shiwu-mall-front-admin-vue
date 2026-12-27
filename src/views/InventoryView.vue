<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import {
  ElButton,
  ElInput,
  ElInputNumber,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElDialog,
  ElForm,
  ElFormItem,
  ElTooltip,
  ElMessage,
  ElSwitch,
  ElTag,
  type FormInstance,
} from 'element-plus'
import { getInventory, getInventoryLogs, adjustInventory, saveInventoryWarning } from '@/api/trade'
import type { Inventory, InventoryLog } from '@/types/trade'
import { useAuthStore } from '@/stores/auth'
import { formatTableTime } from '@/utils/date-time'
import { getRequestErrorMessage } from '@/utils/request'

const auth = useAuthStore()
const keyword = ref('')
const lowStockOnly = ref(false)
const warningVisible = ref(false)
const warningFormRef = ref<FormInstance>()
const warningForm = reactive({ threshold: 0, enabled: true })
const rows = ref<Inventory[]>([])
const page = ref(1)
const total = ref(0)
const loading = ref(false)
const busy = ref(false)
const visible = ref(false)
const formRef = ref<FormInstance>()
const selected = ref<Inventory | null>(null)
const form = reactive({ quantity: 1, reason: '' })
const logsVisible = ref(false)
const logsLoading = ref(false)
const logs = ref<InventoryLog[]>([])
const logPage = ref(1)
const logTotal = ref(0)
const logSkuId = ref('')
let generation = 0
let logGeneration = 0
async function load() {
  const current = ++generation
  loading.value = true
  try {
    const result = await getInventory({
      keyword: keyword.value.trim(),
      lowStockOnly: lowStockOnly.value,
      page: page.value,
      pageSize: 20,
    })
    if (current === generation) {
      rows.value = result.records
      total.value = result.total
    }
  } catch (error) {
    if (current === generation) {
      ElMessage.error(getRequestErrorMessage(error))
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
  keyword.value = ''
  lowStockOnly.value = false
  search()
}
function open(row: Inventory) {
  selected.value = row
  form.quantity = 1
  form.reason = ''
  visible.value = true
  formRef.value?.clearValidate()
}

/**
 * 编辑预警配置并携带查询时的版本
 */
function openWarning(row: Inventory) {
  selected.value = row
  warningForm.threshold = row.warningThreshold
  warningForm.enabled = row.warningEnabled
  warningVisible.value = true
  warningFormRef.value?.clearValidate()
}

/**
 * 保存预警阈值，过期配置由后端拒绝
 */
async function saveWarning() {
  if (
    !selected.value ||
    busy.value ||
    !(await warningFormRef.value?.validate().catch(() => false))
  ) {
    return
  }
  busy.value = true
  try {
    await saveInventoryWarning({
      skuId: selected.value.skuId,
      version: selected.value.warningVersion,
      ...warningForm,
    })
    warningVisible.value = false
    ElMessage.success('预警配置已保存')
    await load()
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    busy.value = false
  }
}
async function save() {
  if (!selected.value || busy.value) {
    return
  }
  busy.value = true
  if (!(await formRef.value?.validate().catch(() => false))) {
    busy.value = false
    return
  }
  try {
    await adjustInventory(selected.value.skuId, form.quantity, form.reason.trim())
    visible.value = false
    ElMessage.success('库存已调整')
    await load()
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    busy.value = false
  }
}
async function loadLogs() {
  const current = ++logGeneration
  logsLoading.value = true
  try {
    const result = await getInventoryLogs({
      skuId: logSkuId.value,
      page: logPage.value,
      pageSize: 20,
    })
    if (current === logGeneration) {
      logs.value = result.records
      logTotal.value = result.total
    }
  } catch (error) {
    if (current === logGeneration) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    if (current === logGeneration) {
      logsLoading.value = false
    }
  }
}
function showLogs(row: Inventory) {
  logSkuId.value = row.skuId
  logs.value = []
  logPage.value = 1
  logsVisible.value = true
  void loadLogs()
}
onMounted(load)
</script>

<template>
  <section class="page-stack">
    <header class="page-heading">
      <div>
        <p class="eyebrow">INVENTORY CONTROL</p>
        <h1>库存管理</h1>
        <p class="page-description">查看可用与预占库存，每一次变动都有记录</p>
      </div>
    </header>
    <article class="surface filter-surface">
      <ElInput
        v-model="keyword"
        style="width: 260px"
        placeholder="搜索商品名称"
        clearable
        @keyup.enter="search"
      /><ElSwitch v-model="lowStockOnly" active-text="仅看低库存" />
      <ElButton type="primary" :loading="loading" @click="search">查询</ElButton
      ><ElButton :disabled="loading" @click="reset">重置</ElButton
      ><ElTooltip content="可用库存可被下单预占；预占库存由订单支付、取消或超时自动处理"
        ><span class="help-mark" aria-label="库存规则">?</span></ElTooltip
      >
    </article>
    <article class="surface table-surface">
      <ElTable v-loading="loading" :data="rows" row-key="skuId" empty-text="暂无库存数据"
        ><ElTableColumn prop="name" label="商品名称" min-width="230" /><ElTableColumn
          prop="skuName"
          label="规格"
          min-width="160"
        /><ElTableColumn prop="skuId" label="SKU编号" min-width="190" /><ElTableColumn
          prop="stock"
          label="可用库存"
          width="120"
        /><ElTableColumn prop="reservedStock" label="预占库存" width="120" />
        <ElTableColumn label="库存预警" width="160">
          <template #default="{ row }">
            <ElTag v-if="row.lowStock" type="danger">低库存 ≤ {{ row.warningThreshold }}</ElTag>
            <span v-else>{{ row.warningEnabled ? `阈值 ${row.warningThreshold}` : '未启用' }}</span>
          </template> </ElTableColumn
        ><ElTableColumn
          prop="createTime"
          label="创建时间"
          width="180"
          :formatter="formatTableTime"
        /><ElTableColumn
          prop="updateTime"
          label="更新时间"
          width="180"
          :formatter="formatTableTime"
        /><ElTableColumn label="操作" width="260" fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" @click="showLogs(row as Inventory)">流水</ElButton
            ><ElButton
              v-if="auth.can('inventory:warning')"
              link
              type="primary"
              :disabled="busy"
              @click="openWarning(row as Inventory)"
              >预警配置</ElButton
            ><ElButton
              v-if="auth.can('inventory:write')"
              link
              type="primary"
              @click="open(row as Inventory)"
              >调整库存</ElButton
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
    <ElDialog
      v-model="warningVisible"
      title="库存预警配置"
      width="min(480px,95vw)"
      :show-close="!busy"
      :close-on-click-modal="!busy"
    >
      <p>{{ selected?.name }} · {{ selected?.skuName }}</p>
      <ElForm ref="warningFormRef" :model="warningForm" label-width="100px" :disabled="busy">
        <ElFormItem label="启用预警"><ElSwitch v-model="warningForm.enabled" /></ElFormItem>
        <ElFormItem
          label="预警阈值"
          prop="threshold"
          required
          :rules="[
            {
              type: 'integer',
              required: true,
              min: 0,
              max: 1000000000,
              message: '请输入0至1000000000的整数',
              trigger: 'change',
            },
          ]"
        >
          <ElInputNumber
            v-model="warningForm.threshold"
            :min="0"
            :max="1000000000"
            :precision="0"
          />
        </ElFormItem>
        <p class="muted">启用后，可用库存小于等于阈值时提示低库存</p>
      </ElForm>
      <template #footer
        ><ElButton :disabled="busy" @click="warningVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="saveWarning">保存</ElButton></template
      >
    </ElDialog>
    <ElDialog
      v-model="visible"
      title="调整可用库存"
      width="min(500px,95vw)"
      :close-on-click-modal="!busy"
      :show-close="!busy"
      ><p>{{ selected?.name }}</p>
      <ElForm ref="formRef" :model="form" label-width="90px" :disabled="busy"
        ><ElFormItem
          label="调整数量"
          prop="quantity"
          required
          :rules="[
            {
              validator: (_rule, value, callback) =>
                Number.isInteger(value) && value !== 0
                  ? callback()
                  : callback(new Error('请输入非零整数')),
              trigger: 'blur',
            },
          ]"
          ><ElInputNumber
            v-model="form.quantity"
            :min="-1000000000"
            :max="1000000000"
            :precision="0" /></ElFormItem
        ><ElFormItem
          label="调整原因"
          prop="reason"
          required
          :rules="[
            { required: true, whitespace: true, message: '请填写调整原因', trigger: 'blur' },
          ]"
          ><ElInput
            v-model="form.reason"
            type="textarea"
            maxlength="256"
            show-word-limit
            placeholder="例如：盘点补录、损耗调整"
        /></ElFormItem>
        <p class="page-description">正数增加、负数减少可用库存，预占库存由订单流程维护</p></ElForm
      ><template #footer
        ><ElButton :disabled="busy" @click="visible = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="save">保存</ElButton></template
      ></ElDialog
    ><ElDialog
      v-model="logsVisible"
      title="库存流水"
      width="min(1100px,96vw)"
      @closed="logGeneration++"
      ><ElTable v-loading="logsLoading" :data="logs" row-key="id" empty-text="暂无库存流水"
        ><ElTableColumn prop="actionDesc" label="动作" width="120" /><ElTableColumn
          prop="quantity"
          label="变动数量"
          width="110" /><ElTableColumn prop="stock" label="可用库存" width="110" /><ElTableColumn
          prop="reservedStock"
          label="预占库存"
          width="110" /><ElTableColumn
          prop="orderId"
          label="关联订单编号"
          min-width="190" /><ElTableColumn
          prop="reason"
          label="原因"
          min-width="180" /><ElTableColumn
          prop="operatorId"
          label="操作人编号"
          min-width="190" /><ElTableColumn
          prop="createTime"
          label="创建时间"
          width="180"
          :formatter="formatTableTime" /><ElTableColumn
          prop="updateTime"
          label="更新时间"
          width="180"
          :formatter="formatTableTime"
      /></ElTable>
      <div class="pagination-row">
        <ElPagination
          v-model:current-page="logPage"
          :page-size="20"
          :total="logTotal"
          layout="total, prev, pager, next"
          :disabled="logsLoading"
          @current-change="loadLogs"
        /></div
    ></ElDialog>
  </section>
</template>
