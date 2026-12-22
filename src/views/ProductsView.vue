<script setup lang="ts">
import { formatTableTime } from '@/utils/date-time'
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElTag,
  ElImage,
  ElPagination,
  ElMessage,
  ElMessageBox,
  ElAlert,
} from 'element-plus'
import {
  getCategories,
  getProducts,
  getProductOptions,
  changeProductStatus,
  deleteResource,
} from '@/api/product'
import { formatMoney, type Category, type Product } from '@/types/product'
import { useAuthStore } from '@/stores/auth'
import { getRequestErrorMessage } from '@/utils/request'

const auth = useAuthStore()
const router = useRouter()
const filters = reactive({ keyword: '', categoryId: '', status: '' })
const rows = ref<Product[]>([])
const categories = ref<Category[]>([])
const options = ref<{ code: string; desc: string }[]>([])
const total = ref(0)
const page = ref(1)
const busy = ref(false)
const acting = ref('')
const errorMessage = ref('')
let generation = 0

/**
 * 加载商品分页并丢弃过期查询结果
 */
async function load() {
  const current = ++generation
  busy.value = true
  errorMessage.value = ''
  try {
    const result = await getProducts({ ...filters, page: page.value, pageSize: 20 })
    if (current === generation) {
      rows.value = result.records
      total.value = result.total
    }
  } catch (error: unknown) {
    if (current === generation) {
      errorMessage.value = getRequestErrorMessage(error)
      ElMessage.error(errorMessage.value)
    }
  } finally {
    if (current === generation) {
      busy.value = false
    }
  }
}
function search() {
  page.value = 1
  void load()
}
function reset() {
  Object.assign(filters, { keyword: '', categoryId: '', status: '' })
  search()
}

/**
 * 确认后修改上下架，失败时恢复可操作状态
 */
async function toggle(product: Product) {
  if (acting.value) {
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定${product.status === 'ON_SALE' ? '下架' : '上架'}「${product.name}」吗？`,
      '商品状态',
      { type: 'warning' },
    )
    acting.value = product.id
    await changeProductStatus(product, product.status === 'ON_SALE' ? 'OFF_SALE' : 'ON_SALE')
    ElMessage.success('商品状态已更新')
    await load()
  } catch (error: unknown) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    acting.value = ''
  }
}

async function remove(product: Product) {
  if (acting.value) {
    return
  }
  try {
    await ElMessageBox.confirm(`确定删除「${product.name}」吗？删除后无法恢复`, '删除商品', {
      type: 'warning',
    })
    acting.value = product.id
    await deleteResource('product', product.id, product.version)
    ElMessage.success('商品已删除')
    if (rows.value.length === 1 && page.value > 1) {
      page.value -= 1
    }
    await load()
  } catch (error: unknown) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    acting.value = ''
  }
}
onMounted(async () => {
  try {
    ;[categories.value, options.value] = await Promise.all([getCategories(), getProductOptions()])
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  }
  await load()
})
</script>

<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">PRODUCT COLLECTION</span>
        <h1>商品管理</h1>
        <p class="muted">从一件好物开始，管理商品的价格、图片与上架状态</p>
      </div>
      <ElButton
        v-if="auth.can('product:write')"
        type="primary"
        @click="router.push('/products/new')"
        >＋ 新增商品</ElButton
      >
    </div>
    <article class="surface product-query">
      <ElForm inline @submit.prevent="search">
        <ElFormItem label="商品名称"
          ><ElInput v-model="filters.keyword" placeholder="输入商品名称" maxlength="128" clearable
        /></ElFormItem>
        <ElFormItem label="分类"
          ><ElSelect
            v-model="filters.categoryId"
            placeholder="全部分类"
            clearable
            style="width: 170px"
            ><ElOption
              v-for="category in categories"
              :key="category.id"
              :label="category.name"
              :value="category.id" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="状态"
          ><ElSelect v-model="filters.status" placeholder="全部状态" clearable style="width: 140px"
            ><ElOption
              v-for="status in options"
              :key="status.code"
              :label="status.desc"
              :value="status.code" /></ElSelect
        ></ElFormItem>
        <ElFormItem
          ><ElButton type="primary" native-type="submit" :loading="busy">查询</ElButton
          ><ElButton @click="reset">重置</ElButton></ElFormItem
        >
      </ElForm>
    </article>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon />
    <article class="surface table-surface">
      <ElTable
        v-loading="busy"
        :data="rows"
        row-key="id"
        empty-text="还没有商品，点击新增商品开始维护"
      >
        <ElTableColumn label="商品" min-width="270"
          ><template #default="{ row }"
            ><div class="product-cell">
              <ElImage :src="row.coverUrl" fit="cover" class="product-thumb"
                ><template #error>暂无图片</template></ElImage
              >
              <div>
                <strong>{{ row.name }}</strong><small>{{ row.subtitle }}</small>
              </div>
            </div></template
          ></ElTableColumn
        >
        <ElTableColumn prop="categoryName" label="分类" width="130" />
        <ElTableColumn label="售价" width="110"
          ><template #default="{ row }">¥ {{ formatMoney(row.price) }}</template></ElTableColumn
        >
        <ElTableColumn prop="stock" label="库存" width="90" />
        <ElTableColumn label="状态" width="105"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 'ON_SALE' ? 'success' : 'info'">{{
              row.statusDesc
            }}</ElTag></template
          ></ElTableColumn
        >
        <ElTableColumn label="首页推荐" width="100"
          ><template #default="{ row }">{{
            row.recommended === 1 ? '推荐' : '—'
          }}</template></ElTableColumn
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
        <ElTableColumn label="操作" min-width="210" fixed="right"
          ><template #default="{ row }"
            ><template v-if="auth.can('product:write')">
              <ElButton
                link
                type="primary"
                :disabled="!!acting"
                @click="router.push(`/products/${row.id}/edit`)"
                >编辑</ElButton
              ><ElButton
                link
                :type="row.status === 'ON_SALE' ? 'warning' : 'success'"
                :disabled="!!acting"
                @click="toggle(row as Product)"
                >{{ row.status === 'ON_SALE' ? '下架' : '上架' }}</ElButton
              ><ElButton
                link
                type="danger"
                :disabled="!!acting || row.status === 'ON_SALE'"
                @click="remove(row as Product)"
                >删除</ElButton
              > </template
            ><span v-else class="muted">只读</span></template
          ></ElTableColumn
        >
      </ElTable>
      <div class="product-pagination">
        <ElPagination
          v-model:current-page="page"
          :page-size="20"
          :total="total"
          layout="total, prev, pager, next"
          @current-change="load"
        />
      </div>
    </article>
  </section>
</template>

<style scoped>
.product-query {
  padding: 20px 22px 0;
  margin-bottom: 18px;
}
.product-cell {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 6px 0;
}
.product-thumb {
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  border-radius: 8px;
  background: #f2f5f1;
  font-size: 10px;
}
.product-cell strong {
  display: block;
  font-weight: 500;
}
.product-cell small {
  display: block;
  max-width: 260px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #8d968f;
}
.product-pagination {
  display: flex;
  justify-content: flex-end;
  padding: 24px 0 8px;
}
</style>
