<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  ElButton,
  ElInput,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElTag,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInputNumber,
  ElTooltip,
  ElMessage,
  ElMessageBox,
  type FormInstance,
} from 'element-plus'
import {
  getHotKeywords,
  getSearchOptions,
  saveHotKeyword,
  deleteHotKeyword,
  type HotKeyword,
  type SearchStatus,
} from '@/api/search'
import { formatTableTime } from '@/utils/date-time'
import { getRequestErrorMessage } from '@/utils/request'
import { useAuthStore } from '@/stores/auth'
const auth = useAuthStore()
const query = reactive({ keyword: '', status: undefined as number | undefined }),
  form = reactive({ id: '', keyword: '', status: 1, sortOrder: 0, version: 0 })
const rows = ref<HotKeyword[]>([]),
  statuses = ref<SearchStatus[]>([]),
  loading = ref(false),
  busy = ref(false),
  visible = ref(false),
  formRef = ref<FormInstance>()
let alive = true,
  generation = 0
async function load() {
  const current = ++generation
  loading.value = true
  try {
    const [data, options] = await Promise.all([
      getHotKeywords({ keyword: query.keyword?.trim() || '', status: query.status }),
      getSearchOptions(),
    ])
    if (alive && current === generation) {
      rows.value = data
      statuses.value = options.statuses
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
function open(item?: HotKeyword) {
  if (busy.value) {
    return
  }
  Object.assign(form, item ?? { id: '', keyword: '', status: 1, sortOrder: 0, version: 0 })
  visible.value = true
  formRef.value?.clearValidate()
}
async function submit() {
  if (busy.value || !(await formRef.value?.validate().catch(() => false))) {
    return
  }
  busy.value = true
  try {
    await saveHotKeyword({
      ...form,
      id: form.id || undefined,
      keyword: form.keyword.trim().replace(/\s+/gu, ' ').toLowerCase(),
    })
    if (alive) {
      visible.value = false
      ElMessage.success('热门搜索词已保存')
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
async function remove(item: HotKeyword) {
  if (busy.value) {
    return
  }
  try {
    await ElMessageBox.confirm(`确定删除热门搜索词“${item.keyword}”吗？`, '删除热门搜索词', {
      type: 'warning',
    })
    busy.value = true
    await deleteHotKeyword(item.id, item.version)
    if (alive) {
      ElMessage.success('热门搜索词已删除')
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
})
</script>
<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">HELP PEOPLE FIND THEIR FAVORITES</span>
        <h1>热门搜索</h1>
        <p class="muted">配置商城搜索页的热门词，排序值越小越靠前，最多展示10个启用词</p>
      </div>
      <ElButton
        v-if="auth.can('search:write')"
        type="primary"
        :disabled="busy || !statuses.length"
        @click="open()"
        >＋ 新增热门词</ElButton
      >
    </div>
    <article class="surface search-toolbar">
      <ElInput
        v-model="query.keyword"
        clearable
        placeholder="搜索热门词"
        maxlength="64"
        aria-label="搜索热门词"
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
        empty-text="暂无热门词，添加几个好物关键词吧"
        ><ElTableColumn prop="keyword" label="搜索词" min-width="240" /><ElTableColumn
          prop="sortOrder"
          label="排序值"
          width="110"
        /><ElTableColumn label="状态" width="110"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 1 ? 'success' : 'info'">{{
              row.statusDesc
            }}</ElTag></template
          ></ElTableColumn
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
        /><ElTableColumn v-if="auth.can('search:write')" label="操作" width="160" fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" :disabled="busy" @click="open(row as HotKeyword)"
              >编辑</ElButton
            ><ElButton link type="danger" :disabled="busy" @click="remove(row as HotKeyword)"
              >删除</ElButton
            ></template
          ></ElTableColumn
        ></ElTable
      >
    </article>
    <ElDialog
      v-model="visible"
      :title="form.id ? '编辑热门搜索词' : '新增热门搜索词'"
      width="520px"
      :close-on-click-modal="false"
      :close-on-press-escape="!busy"
      :show-close="!busy"
      :before-close="
        (done) => {
          if (!busy) {
            done()
          }
        }
      "
    >
      <ElForm ref="formRef" :model="form" label-position="top" @submit.prevent="submit"
        ><ElFormItem
          label="搜索词"
          prop="keyword"
          :rules="[
            { required: true, message: '请填写搜索词', trigger: 'blur' },
            {
              validator: (_rule, value, callback) =>
                value?.trim() && Array.from(value.trim().replace(/\s+/gu, ' ')).length <= 64
                  ? callback()
                  : callback(new Error('搜索词需1—64个字符')),
              trigger: 'blur',
            },
          ]"
          ><ElInput
            v-model="form.keyword"
            :disabled="busy"
            placeholder="例如：保温杯"
            show-word-limit
            maxlength="128" /></ElFormItem
        ><ElFormItem label="状态" prop="status" :rules="[{ required: true, message: '请选择状态' }]"
          ><ElSelect v-model="form.status" :disabled="busy"
            ><ElOption
              v-for="item in statuses"
              :key="item.code"
              :label="item.desc"
              :value="item.value" /></ElSelect></ElFormItem
        ><ElFormItem
          prop="sortOrder"
          :rules="[{ required: true, message: '请填写排序值', trigger: 'change' }]"
          ><template #label
            >排序值
            <ElTooltip content="数值越小越靠前；同值按记录ID稳定排序"
              ><span class="help-mark" tabindex="0">?</span></ElTooltip
            ></template
          ><ElInputNumber
            v-model="form.sortOrder"
            :min="0"
            :max="1000000"
            :precision="0"
            :disabled="busy" /></ElFormItem
      ></ElForm>
      <template #footer
        ><ElButton :disabled="busy" @click="visible = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="submit">保存</ElButton></template
      >
    </ElDialog>
  </section>
</template>
<style scoped>
.search-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 18px;
  padding: 18px;
}
</style>
