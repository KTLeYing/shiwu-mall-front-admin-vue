<script setup lang="ts">
import { formatTableTime } from '@/utils/date-time'
import { computed, onMounted, reactive, ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElSelect,
  ElOption,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTag,
  ElMessage,
  ElMessageBox,
  ElTooltip,
  type FormInstance,
} from 'element-plus'
import { getCategories, saveCategory, deleteResource } from '@/api/product'
import type { Category } from '@/types/product'
import { getRequestErrorMessage } from '@/utils/request'

const categories = ref<Category[]>([])
const keyword = ref('')
const query = ref('')
const busy = ref(false)
const saving = ref(false)
const visible = ref(false)
const errorMessage = ref('')
const formRef = ref<FormInstance>()
const form = reactive({ id: '', parentId: '0', name: '', status: 1, sortOrder: 0, version: 0 })

function reset() {
  keyword.value = ''
  query.value = ''
}
interface CategoryNode extends Category {
  children: CategoryNode[]
}
const tree = computed(() => {
  const index = new Map<string, CategoryNode>(
    categories.value.map((item) => [item.id, { ...item, children: [] }]),
  )
  const roots: CategoryNode[] = []
  for (const category of index.values()) {
    if (query.value) {
      if (category.name.includes(query.value)) {
        roots.push(category)
      }
      continue
    }
    const parent = index.get(category.parentId)
    if (parent && parent !== category) {
      parent.children.push(category)
    } else {
      roots.push(category)
    }
  }
  return roots
})
const parents = computed(() => {
  const blocked = new Set([form.id])
  let changed: boolean
  do {
    changed = false
    for (const category of categories.value) {
      if (blocked.has(category.parentId) && !blocked.has(category.id)) {
        blocked.add(category.id)
        changed = true
      }
    }
  } while (changed)
  return categories.value.filter((category) => !blocked.has(category.id))
})

async function load() {
  busy.value = true
  errorMessage.value = ''
  try {
    categories.value = await getCategories()
  } catch (error: unknown) {
    errorMessage.value = getRequestErrorMessage(error)
    ElMessage.error(errorMessage.value)
  } finally {
    busy.value = false
  }
}
function open(category?: Category) {
  Object.assign(
    form,
    category ?? { id: '', parentId: '0', name: '', status: 1, sortOrder: 0, version: 0 },
  )
  visible.value = true
}
async function submit() {
  if (saving.value || !(await formRef.value?.validate().catch(() => false))) {
    return
  }
  saving.value = true
  try {
    await saveCategory({ ...form, id: form.id || undefined, name: form.name.trim() })
    ElMessage.success('分类保存成功')
    visible.value = false
    await load()
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    saving.value = false
  }
}
async function remove(category: Category) {
  if (saving.value) {
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定删除分类「${category.name}」吗？有关联商品或子分类时不能删除`,
      '删除分类',
      { type: 'warning' },
    )
    saving.value = true
    await deleteResource('category', category.id, category.version)
    ElMessage.success('分类已删除')
    await load()
  } catch (error: unknown) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    saving.value = false
  }
}
onMounted(load)
</script>

<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">ORGANIZE YOUR COLLECTION</span>
        <h1>商品分类</h1>
        <p class="muted">清晰的分类，让每件好物都容易被发现</p>
      </div>
      <ElButton type="primary" :disabled="saving" @click="open()">＋ 新增分类</ElButton>
    </div>
    <article class="surface category-filters">
      <ElInput
        v-model="keyword"
        placeholder="搜索分类名称"
        maxlength="64"
        clearable
        style="width: 260px"
        @keyup.enter="query = keyword.trim()"
      /><ElButton type="primary" @click="query = keyword.trim()">查询</ElButton
      ><ElButton @click="reset">重置</ElButton
      ><ElButton :loading="busy" @click="load">刷新</ElButton>
    </article>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" />
    <article class="surface table-surface">
      <ElTable
        v-loading="busy"
        :data="tree"
        row-key="id"
        default-expand-all
        empty-text="还没有分类，先创建一个分类吧"
      >
        <ElTableColumn prop="name" label="分类名称" min-width="250" /><ElTableColumn
          prop="sortOrder"
          label="排序值"
          width="120"
        />
        <ElTableColumn label="状态" width="140"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 1 ? 'success' : 'info'">{{
              row.status === 1 ? '已启用' : '已停用'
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
        <ElTableColumn label="操作" width="180" fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" :disabled="saving" @click="open(row as Category)"
              >编辑</ElButton
            ><ElButton link type="danger" :disabled="saving" @click="remove(row as Category)"
              >删除</ElButton
            ></template
          ></ElTableColumn
        >
      </ElTable>
    </article>
    <ElDialog
      v-model="visible"
      :title="form.id ? '编辑分类' : '新增分类'"
      width="520px"
      destroy-on-close
      :close-on-click-modal="false"
      :show-close="!saving"
      :close-on-press-escape="!saving"
    >
      <ElForm
        ref="formRef"
        :model="form"
        label-position="top"
        :disabled="saving"
        @submit.prevent="submit"
      >
        <ElFormItem
          label="分类名称"
          prop="name"
          :rules="[{ required: true, whitespace: true, message: '分类名称必填', trigger: 'blur' }]"
          ><ElInput v-model="form.name" maxlength="64" show-word-limit
        /></ElFormItem>
        <ElFormItem label="上级分类"
          ><ElSelect v-model="form.parentId" filterable
            ><ElOption label="顶级分类" value="0" /><ElOption
              v-for="parent in parents"
              :key="parent.id"
              :label="parent.name"
              :value="parent.id" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="排序值"
          ><ElInputNumber
            v-model="form.sortOrder"
            :min="0"
            :max="1000000"
            :precision="0"
          /><ElTooltip content="数字越小越靠前，修改后首页分类顺序同步变化" placement="top"
            ><span class="help-mark" aria-label="分类排序说明">?</span></ElTooltip
          ></ElFormItem
        >
        <ElFormItem label="启用状态"
          ><ElSwitch v-model="form.status" :active-value="1" :inactive-value="0" /><ElTooltip
            content="停用后，该分类及子分类中的商品会在 H5 隐藏，不会删除商品"
            placement="top"
            ><span class="help-mark" aria-label="分类启用状态说明">?</span></ElTooltip
          ></ElFormItem
        > </ElForm
      ><template #footer
        ><ElButton :disabled="saving" @click="visible = false">取消</ElButton
        ><ElButton type="primary" :loading="saving" @click="submit">保存</ElButton></template
      >
    </ElDialog>
  </section>
</template>

<style scoped>
.category-filters {
  display: flex;
  gap: 12px;
  padding: 20px;
  margin-bottom: 18px;
}
</style>
