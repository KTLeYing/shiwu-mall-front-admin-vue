<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  ElButton,
  ElInput,
  ElInputNumber,
  ElSelect,
  ElOption,
  ElDatePicker,
  ElTable,
  ElTableColumn,
  ElTag,
  ElImage,
  ElDialog,
  ElForm,
  ElFormItem,
  ElTooltip,
  ElMessage,
  ElMessageBox,
  type FormInstance,
} from 'element-plus'
import ProductImageUploader from '@/components/ProductImageUploader.vue'
import {
  getTopics,
  getTopic,
  getTopicOptions,
  getTopicProducts,
  saveTopic,
  deleteTopic,
  type Topic,
  type TopicStatus,
  type TopicProduct,
} from '@/api/topic'
import type { ProductImage } from '@/types/product'
import { formatDateTime, formatTableTime } from '@/utils/date-time'
import { toUtcQueryTime } from '@/api/trade'
import { validTopicPeriod, validTopicProducts, moveTopicProduct } from '@/utils/topic-editor'
import { getRequestErrorMessage } from '@/utils/request'
import { useAuthStore } from '@/stores/auth'
const auth = useAuthStore(),
  query = reactive({ keyword: '', status: undefined as number | undefined })
const rows = ref<Topic[]>([]),
  statuses = ref<TopicStatus[]>([]),
  options = ref<TopicProduct[]>([]),
  selected = ref<TopicProduct[]>([])
const images = ref<ProductImage[]>([]),
  imageError = ref(''),
  loading = ref(false),
  busy = ref(false),
  uploading = ref(false),
  visible = ref(false),
  editorLoading = ref(false),
  productLoading = ref(false),
  formRef = ref<FormInstance>()
const form = reactive({
  id: '',
  title: '',
  description: '',
  status: 1,
  sortOrder: 0,
  period: [] as string[],
  version: 0,
  productIds: [] as string[],
})
const choices = computed(() => [
  ...new Map([...selected.value, ...options.value].map((item) => [item.id, item])).values(),
])
let alive = true,
  generation = 0,
  editorGeneration = 0,
  productGeneration = 0
async function load() {
  const current = ++generation
  loading.value = true
  try {
    const [data, config] = await Promise.all([
      getTopics({ keyword: query.keyword?.trim() || '', status: query.status }),
      getTopicOptions(),
    ])
    if (alive && current === generation) {
      rows.value = data
      statuses.value = config.statuses
    }
  } catch (error) {
    if (alive && current === generation) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    if (alive && current === generation) {
      loading.value = false
    }
  }
}
function reset() {
  query.keyword = ''
  query.status = undefined
  void load()
}
async function searchProducts(keyword = '') {
  const current = ++productGeneration,
    editor = editorGeneration
  productLoading.value = true
  try {
    const data = await getTopicProducts(keyword)
    if (alive && visible.value && editor === editorGeneration && current === productGeneration) {
      options.value = data
    }
  } catch (error) {
    if (alive && editor === editorGeneration && current === productGeneration) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    if (alive && editor === editorGeneration && current === productGeneration) {
      productLoading.value = false
    }
  }
}
async function open(item?: Topic) {
  if (busy.value || uploading.value) {
    return
  }
  const current = ++editorGeneration
  productGeneration++
  Object.assign(form, {
    id: '',
    title: '',
    description: '',
    status: 1,
    sortOrder: 0,
    period: [],
    version: 0,
    productIds: [],
  })
  images.value = []
  imageError.value = ''
  selected.value = []
  options.value = []
  visible.value = true
  editorLoading.value = true
  try {
    if (item) {
      const detail = await getTopic(item.id)
      if (!alive || current !== editorGeneration || !visible.value) {
        return
      }
      Object.assign(form, {
        ...detail,
        period: [formatDateTime(detail.startsAt), formatDateTime(detail.endsAt)],
        productIds: [...detail.productIds],
      })
      selected.value = detail.products ?? []
      images.value = [{ id: detail.imageId, url: detail.imageUrl }]
    }
    if (alive && current === editorGeneration && visible.value) {
      await searchProducts()
    }
  } catch (error) {
    if (alive && current === editorGeneration) {
      ElMessage.error(getRequestErrorMessage(error))
      visible.value = false
    }
  } finally {
    if (alive && current === editorGeneration) {
      editorLoading.value = false
      formRef.value?.clearValidate()
    }
  }
}
function rememberSelection() {
  selected.value = choices.value.filter((item) => form.productIds.includes(item.id))
}
async function submit() {
  if (busy.value || uploading.value || editorLoading.value) {
    return
  }
  imageError.value = images.value.length === 1 ? '' : '请上传一张专题封面'
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid || imageError.value || !images.value[0] || busy.value || uploading.value) {
    return
  }
  busy.value = true
  try {
    await saveTopic({
      id: form.id || undefined,
      title: form.title.trim(),
      description: form.description.trim(),
      imageId: images.value[0].id,
      status: form.status,
      sortOrder: form.sortOrder,
      startsAt: toUtcQueryTime(form.period[0]!),
      endsAt: toUtcQueryTime(form.period[1]!),
      productIds: [...form.productIds],
      version: form.version,
    })
    if (alive) {
      visible.value = false
      ElMessage.success('专题已保存')
      await load()
    }
  } catch (error) {
    if (alive) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    busy.value = false
  }
}
async function remove(item: Topic) {
  if (busy.value) {
    return
  }
  try {
    await ElMessageBox.confirm(`确定删除专题“${item.title}”吗？`, '删除专题', { type: 'warning' })
    busy.value = true
    await deleteTopic(item.id, item.version)
    if (alive) {
      ElMessage.success('专题已删除')
      await load()
    }
  } catch (error) {
    if (alive && error !== 'cancel' && error !== 'close') {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    busy.value = false
  }
}
onMounted(load)
onBeforeUnmount(() => {
  alive = false
  generation++
  editorGeneration++
  productGeneration++
})
</script>
<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">A COLLECTION WITH A STORY</span>
        <h1>专题管理</h1>
        <p class="muted">将喜欢的好物整理成专题，按北京时间设置首页展示时段</p>
      </div>
      <ElButton
        v-if="auth.can('operations:topic:write')"
        type="primary"
        :disabled="busy || !statuses.length"
        @click="open()"
        >＋ 新增专题</ElButton
      >
    </div>
    <article class="surface topic-toolbar">
      <ElInput
        v-model="query.keyword"
        clearable
        placeholder="搜索专题标题"
        maxlength="64"
        aria-label="搜索专题标题"
        style="width: 260px"
        @keyup.enter="load"
      /><ElSelect
        v-model="query.status"
        clearable
        placeholder="全部状态"
        aria-label="状态"
        style="width: 150px"
        ><ElOption
          v-for="item in statuses"
          :key="item.code"
          :label="item.desc"
          :value="item.value" /></ElSelect
      ><ElButton type="primary" :loading="loading" @click="load">查询</ElButton
      ><ElButton @click="reset">重置</ElButton>
    </article>
    <article class="surface table-surface">
      <ElTable
        v-loading="loading"
        :data="rows"
        row-key="id"
        empty-text="暂无专题，创建一组日常好物吧"
        ><ElTableColumn label="封面" width="130"
          ><template #default="{ row }"
            ><ElImage
              :src="row.imageUrl"
              fit="cover"
              style="width: 96px; height: 64px; border-radius: 8px"
              ><template #error>图片暂缺</template></ElImage
            ></template
          ></ElTableColumn
        ><ElTableColumn
          prop="title"
          label="专题标题"
          min-width="200"
          show-overflow-tooltip
        /><ElTableColumn label="关联商品" width="100"
          ><template #default="{ row }">{{ row.productIds.length }} 件</template></ElTableColumn
        ><ElTableColumn label="状态" width="100"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 1 ? 'success' : 'info'">{{
              row.statusDesc
            }}</ElTag></template
          ></ElTableColumn
        ><ElTableColumn prop="sortOrder" label="排序值" width="100" /><ElTableColumn
          prop="startsAt"
          label="开始时间"
          width="180"
          :formatter="formatTableTime"
        /><ElTableColumn
          prop="endsAt"
          label="结束时间"
          width="180"
          :formatter="formatTableTime"
        /><ElTableColumn
          prop="createTime"
          label="创建时间"
          width="180"
          :formatter="formatTableTime"
        /><ElTableColumn
          prop="updateTime"
          label="更新时间"
          width="180"
          :formatter="formatTableTime"
        /><ElTableColumn
          v-if="auth.can('operations:topic:write')"
          label="操作"
          width="150"
          fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" :disabled="busy" @click="open(row as Topic)"
              >编辑</ElButton
            ><ElButton link type="danger" :disabled="busy" @click="remove(row as Topic)"
              >删除</ElButton
            ></template
          ></ElTableColumn
        ></ElTable
      >
    </article>
    <ElDialog
      v-model="visible"
      :title="form.id ? '编辑专题' : '新增专题'"
      width="760px"
      :close-on-click-modal="false"
      :close-on-press-escape="!busy && !uploading"
      :show-close="!busy && !uploading"
      :before-close="
        (done) => {
          if (!busy && !uploading) {
            done()
          }
        }
      "
      @closed="editorGeneration++"
    >
      <ElForm
        ref="formRef"
        v-loading="editorLoading"
        :model="form"
        :disabled="busy || editorLoading"
        label-position="top"
        @submit.prevent="submit"
      >
        <ElFormItem
          label="专题标题"
          prop="title"
          :rules="[
            { required: true, message: '请填写专题标题', trigger: 'blur' },
            {
              validator: (_rule, value, callback) =>
                value?.trim() && Array.from(value.trim()).length <= 64
                  ? callback()
                  : callback(new Error('标题需1—64个字符')),
              trigger: 'blur',
            },
          ]"
          ><ElInput
            v-model="form.title"
            maxlength="128"
            show-word-limit
            placeholder="例如：春日里的自然好物"
        /></ElFormItem>
        <ElFormItem
          label="专题简介"
          prop="description"
          :rules="[
            { required: true, message: '请填写专题简介', trigger: 'blur' },
            {
              validator: (_rule, value, callback) =>
                value?.trim() && Array.from(value.trim()).length <= 512
                  ? callback()
                  : callback(new Error('简介需1—512个字符')),
              trigger: 'blur',
            },
          ]"
          ><ElInput
            v-model="form.description"
            type="textarea"
            :rows="3"
            maxlength="512"
            show-word-limit
            placeholder="用一小段文字，说说这组好物的故事"
        /></ElFormItem>
        <ElFormItem label="专题封面" required :error="imageError"
          ><ProductImageUploader
            v-model="images"
            :limit="1"
            :disabled="busy || editorLoading"
            upload-path="/operations/topic/image/upload"
            @busy="uploading = $event"
        /></ElFormItem>
        <ElFormItem
          label="展示时段（北京时间）"
          prop="period"
          :rules="[
            { required: true, message: '请选择开始和结束时间' },
            {
              validator: (_rule, value, callback) =>
                validTopicPeriod(value)
                  ? callback()
                  : callback(new Error('结束时间必须晚于开始时间')),
              trigger: 'change',
            },
          ]"
          ><ElDatePicker
            v-model="form.period"
            type="datetimerange"
            value-format="YYYY-MM-DD HH:mm:ss"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            range-separator="至"
            style="width: 100%"
          /><ElTooltip content="启用且处于开始时间（含）至结束时间（不含）之间才会在商城展示"
            ><span class="help-mark" tabindex="0">?</span></ElTooltip
          ></ElFormItem
        >
        <div class="topic-inline">
          <ElFormItem
            label="状态"
            prop="status"
            :rules="[{ required: true, message: '请选择状态' }]"
            ><ElSelect v-model="form.status"
              ><ElOption
                v-for="item in statuses"
                :key="item.code"
                :label="item.desc"
                :value="item.value" /></ElSelect></ElFormItem
          ><ElFormItem prop="sortOrder" :rules="[{ required: true, message: '请填写排序值' }]"
            ><template #label
              >排序值
              <ElTooltip content="数值越小越靠前；首页最多展示6个当前生效专题"
                ><span class="help-mark" tabindex="0">?</span></ElTooltip
              ></template
            ><ElInputNumber v-model="form.sortOrder" :min="0" :max="1000000" :precision="0"
          /></ElFormItem>
        </div>
        <ElFormItem
          label="关联商品"
          prop="productIds"
          :rules="[
            { required: true, message: '请至少选择一件商品' },
            {
              validator: (_rule, value, callback) =>
                validTopicProducts(value)
                  ? callback()
                  : callback(new Error('请选择1—50件不同商品')),
              trigger: 'change',
            },
          ]"
          ><ElSelect
            v-model="form.productIds"
            multiple
            filterable
            remote
            reserve-keyword
            :remote-method="searchProducts"
            :loading="productLoading"
            :multiple-limit="50"
            placeholder="输入商品名称搜索，最多50件"
            style="width: 100%"
            @change="rememberSelection"
            ><ElOption
              v-for="item in choices"
              :key="item.id"
              :label="item.name"
              :value="item.id" /></ElSelect
        ></ElFormItem>
        <ol class="topic-products">
          <li v-for="(id, index) in form.productIds" :key="id">
            <span
              >{{ index + 1 }}.
              {{ choices.find((item) => item.id === id)?.name || '失效商品' }}</span
            ><ElButton
              link
              :disabled="busy || index === 0"
              @click="form.productIds = moveTopicProduct(form.productIds, index, -1)"
              >上移</ElButton
            ><ElButton
              link
              :disabled="busy || index === form.productIds.length - 1"
              @click="form.productIds = moveTopicProduct(form.productIds, index, 1)"
              >下移</ElButton
            ><ElButton
              link
              type="danger"
              :disabled="busy"
              @click="form.productIds = form.productIds.filter((item) => item !== id)"
              >移除</ElButton
            >
          </li>
        </ol>
        <p class="muted">
          商品下架、分类停用或被删除后，商城会自动隐藏对应商品；此处可移除失效关联
        </p>
      </ElForm>
      <template #footer
        ><ElButton :disabled="busy || uploading" @click="visible = false">取消</ElButton
        ><ElButton
          type="primary"
          :loading="busy"
          :disabled="uploading || editorLoading"
          @click="submit"
          >保存</ElButton
        ></template
      >
    </ElDialog>
  </section>
</template>
<style scoped>
.topic-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 18px;
  margin-bottom: 18px;
}
.topic-inline {
  display: flex;
  flex-wrap: wrap;
  gap: 30px;
}
.topic-products {
  list-style: none;
  padding: 0;
}
.topic-products li {
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid #edf0eb;
  padding: 10px 0;
}
.topic-products li > span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
