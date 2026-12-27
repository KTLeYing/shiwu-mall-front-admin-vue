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
  ElDialog,
  ElForm,
  ElFormItem,
  ElMessage,
  ElRate,
  ElTooltip,
  type FormInstance,
} from 'element-plus'
import {
  getReviews,
  getReviewOptions,
  moderateReview,
  replyReview,
  type Review,
} from '@/api/review'
import type { TradePage } from '@/types/trade'
import type { EnumOption } from '@/api/management'
import { useAuthStore } from '@/stores/auth'
import { getRequestErrorMessage } from '@/utils/request'
import { formatDateTime } from '@/utils/date-time'
const auth = useAuthStore(),
  query = reactive({ keyword: '', status: undefined as string | undefined, page: 1, pageSize: 10 }),
  data = ref<TradePage<Review>>(),
  options = ref<EnumOption[]>([]),
  loading = ref(false),
  busy = ref(false),
  errorMessage = ref(''),
  selected = ref<Review>(),
  dialog = ref(false),
  mode = ref<'moderate' | 'reply'>('reply'),
  form = reactive({ text: '', status: 'HIDDEN' }),
  formRef = ref<FormInstance>()
let generation = 0,
  disposed = false
async function load() {
  const current = ++generation
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await getReviews({ ...query, keyword: query.keyword.trim() })
    if (!disposed && current === generation) {
      data.value = result
    }
  } catch (error) {
    if (!disposed && current === generation) {
      errorMessage.value = getRequestErrorMessage(error)
      ElMessage.error(errorMessage.value)
    }
  } finally {
    if (!disposed && current === generation) {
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
function open(id: string, action: 'moderate' | 'reply') {
  const row = data.value?.records.find((item) => item.id === id)
  if (!row) {
    return
  }
  if (busy.value) {
    return
  }
  selected.value = row
  mode.value = action
  form.text = action === 'reply' ? row.reply : ''
  form.status = row.status === 'VISIBLE' ? 'HIDDEN' : 'VISIBLE'
  dialog.value = true
  formRef.value?.clearValidate()
}
async function submit() {
  if (busy.value || !selected.value) {
    return
  }
  busy.value = true
  const row = selected.value
  try {
    if (!(await formRef.value?.validate().catch(() => false)) || disposed || !dialog.value) {
      return
    }
    if (mode.value === 'reply') {
      await replyReview(row.id, row.version, form.text.trim())
    } else {
      await moderateReview(row.id, row.version, form.status, form.text.trim())
    }
    if (!disposed) {
      ElMessage.success(mode.value === 'reply' ? '回复已保存' : '展示状态已更新')
      dialog.value = false
      await load()
    }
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
    const result = await getReviewOptions()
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
  <section class="reviews-page">
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">CUSTOMER VOICES</span>
        <h1>商品评价</h1>
        <p class="muted">认真回应每一份真实的使用感受</p>
      </div>
      <ElButton :loading="loading" @click="load">刷新</ElButton>
    </div>
    <article class="surface review-filters">
      <ElInput
        v-model="query.keyword"
        clearable
        maxlength="128"
        placeholder="商品名称 / 评价内容"
        style="width: 280px"
        @keyup.enter="search"
      /><ElSelect v-model="query.status" clearable placeholder="展示状态" style="width: 150px"
        ><ElOption
          v-for="item in options"
          :key="item.code"
          :value="item.code"
          :label="item.desc" /></ElSelect
      ><ElButton type="primary" @click="search">查询</ElButton
      ><ElButton @click="reset">重置</ElButton
      ><ElTooltip content="仅已完成订单可评价，每个订单明细一次；隐藏后不参与商品公开评分和评价计数"
        ><span class="help-mark">?</span></ElTooltip
      >
    </article>
    <p v-if="errorMessage" class="review-error">
      {{ errorMessage }} <ElButton link type="primary" @click="load">重试</ElButton>
    </p>
    <article class="surface table-surface">
      <ElTable
        v-loading="loading"
        :data="data?.records ?? []"
        row-key="id"
        empty-text="暂无商品评价"
        ><ElTableColumn
          prop="productName"
          label="商品"
          min-width="200"
          show-overflow-tooltip
        /><ElTableColumn
          prop="skuName"
          label="规格"
          min-width="160"
          show-overflow-tooltip
        /><ElTableColumn prop="nickname" label="评价会员" min-width="140" /><ElTableColumn
          label="评分"
          width="150"
          ><template #default="{ row }"
            ><ElRate :model-value="row.rating" disabled /></template></ElTableColumn
        ><ElTableColumn
          prop="content"
          label="评价内容"
          min-width="240"
          show-overflow-tooltip
        /><ElTableColumn label="展示状态" width="110"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 'VISIBLE' ? 'success' : 'info'">{{
              row.statusDesc
            }}</ElTag></template
          ></ElTableColumn
        ><ElTableColumn
          prop="reply"
          label="商家回复"
          min-width="220"
          show-overflow-tooltip
        /><ElTableColumn label="回复时间" width="180"
          ><template #default="{ row }">{{
            formatDateTime(row.replyTime)
          }}</template></ElTableColumn
        ><ElTableColumn label="创建时间" width="180"
          ><template #default="{ row }">{{
            formatDateTime(row.createTime)
          }}</template></ElTableColumn
        ><ElTableColumn label="更新时间" width="180"
          ><template #default="{ row }">{{
            formatDateTime(row.updateTime)
          }}</template></ElTableColumn
        ><ElTableColumn label="操作" width="170" fixed="right"
          ><template #default="{ row }"
            ><ElButton
              v-if="auth.can('review:reply')"
              link
              type="primary"
              @click="open(row.id, 'reply')"
              >{{ row.reply ? '编辑回复' : '回复' }}</ElButton
            ><ElButton
              v-if="auth.can('review:moderate')"
              link
              :type="row.status === 'VISIBLE' ? 'danger' : 'primary'"
              @click="open(row.id, 'moderate')"
              >{{ row.status === 'VISIBLE' ? '隐藏' : '恢复' }}</ElButton
            ></template
          ></ElTableColumn
        ></ElTable
      ><ElPagination
        v-model:current-page="query.page"
        :total="data?.total ?? 0"
        :page-size="query.pageSize"
        layout="total,prev,pager,next"
        @current-change="load"
      />
    </article>
    <ElDialog
      v-model="dialog"
      :title="mode === 'reply' ? '回复评价' : form.status === 'HIDDEN' ? '隐藏评价' : '恢复评价'"
      width="min(600px,94vw)"
      :close-on-click-modal="!busy"
      :close-on-press-escape="!busy"
      :show-close="!busy"
      ><template v-if="selected"
        ><p class="muted">
          {{ selected.productName }} · {{ selected.skuName }} · {{ selected.rating }} 星
        </p>
        <blockquote class="review-content">{{ selected.content }}</blockquote>
        <ElForm ref="formRef" :model="form" label-position="top"
          ><ElFormItem
            :label="mode === 'reply' ? '商家回复' : '操作原因'"
            prop="text"
            :rules="[
              {
                required: true,
                whitespace: true,
                message: mode === 'reply' ? '请填写回复内容' : '请填写操作原因',
                trigger: 'blur',
              },
            ]"
            ><ElInput
              v-model="form.text"
              type="textarea"
              :rows="5"
              :maxlength="mode === 'reply' ? 1000 : 256"
              show-word-limit
              :disabled="busy"
              :placeholder="
                mode === 'reply' ? '礼貌回应使用感受，回复将公开展示' : '说明本次调整展示状态的原因'
              " /></ElFormItem
        ></ElForm>
        <p v-if="mode === 'moderate'" class="muted">
          {{
            form.status === 'HIDDEN'
              ? '隐藏后评价不会展示在商品详情，会员仍可在自己的记录中查看'
              : '恢复后重新参与商品公开评分与计数'
          }}
        </p></template
      ><template #footer
        ><ElButton :disabled="busy" @click="dialog = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="submit">保存</ElButton></template
      ></ElDialog
    >
  </section>
</template>
<style scoped>
.reviews-page {
  min-width: 0;
}
.review-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 20px;
  margin: 20px 0;
}
.review-content {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: #f5f7f2;
  padding: 16px;
  margin: 16px 0;
  line-height: 1.9;
}
.review-error {
  color: var(--el-color-danger);
}
.el-pagination {
  margin-top: 20px;
}
</style>
