<script setup lang="ts">
import { formatTableTime } from '@/utils/date-time'
import { onMounted, reactive, ref } from 'vue'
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
  ElImage,
  ElTag,
  ElMessage,
  ElMessageBox,
  ElTooltip,
  type FormInstance,
} from 'element-plus'
import ProductImageUploader from '@/components/ProductImageUploader.vue'
import { getBanners, getProducts, saveBanner, deleteResource } from '@/api/product'
import { type Banner, type Product, type ProductImage } from '@/types/product'
import { getRequestErrorMessage } from '@/utils/request'

const banners = ref<Banner[]>([])
const products = ref<Product[]>([])
const visible = ref(false)
const saving = ref(false)
const uploading = ref(false)
const busy = ref(false)
const errorMessage = ref('')
const imageError = ref('')
const formRef = ref<FormInstance>()
const images = ref<ProductImage[]>([])
const form = reactive({ id: '', title: '', productId: '', status: 1, sortOrder: 0, version: 0 })
let productGeneration = 0
async function load() {
  busy.value = true
  errorMessage.value = ''
  try {
    banners.value = await getBanners()
  } catch (error: unknown) {
    errorMessage.value = getRequestErrorMessage(error)
    ElMessage.error(errorMessage.value)
  } finally {
    busy.value = false
  }
}
async function searchProducts(keyword = '') {
  const generation = ++productGeneration
  try {
    const result = await getProducts({ keyword, pageSize: 30, status: 'ON_SALE' })
    if (generation === productGeneration) {
      products.value = result.records
    }
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  }
}
function open(banner?: Banner) {
  Object.assign(
    form,
    banner
      ? { ...banner, productId: banner.productId === '0' ? '' : banner.productId }
      : { id: '', title: '', productId: '', status: 1, sortOrder: 0, version: 0 },
  )
  images.value = banner ? [{ id: banner.imageId, url: banner.imageUrl }] : []
  imageError.value = ''
  visible.value = true
  void searchProducts()
}
async function submit() {
  if (saving.value || uploading.value) {
    return
  }
  imageError.value = images.value.length !== 1 ? '请上传一张轮播图片' : ''
  if (
    !(await formRef.value?.validate().catch(() => false)) ||
    imageError.value ||
    !images.value[0]
  ) {
    return
  }
  saving.value = true
  try {
    await saveBanner({
      ...form,
      id: form.id || undefined,
      productId: form.productId || '',
      imageId: images.value[0].id,
    })
    ElMessage.success('轮播图保存成功')
    visible.value = false
    await load()
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    saving.value = false
  }
}
async function remove(banner: Banner) {
  if (saving.value) {
    return
  }
  try {
    await ElMessageBox.confirm(`确定删除轮播图「${banner.title}」吗？`, '删除轮播图', {
      type: 'warning',
    })
    saving.value = true
    await deleteResource('banner', banner.id, banner.version)
    ElMessage.success('轮播图已删除')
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
        <span class="section-eyebrow">CURATE THE FIRST IMPRESSION</span>
        <h1>首页运营</h1>
        <p class="muted">维护首页轮播图，推荐商品可在商品编辑页面设置</p>
      </div>
      <div>
        <ElButton :loading="busy" @click="load">刷新</ElButton
        ><ElButton type="primary" @click="open()">＋ 新增轮播图</ElButton>
      </div>
    </div>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" />
    <article class="surface table-surface">
      <ElTable
        v-loading="busy"
        :data="banners"
        row-key="id"
        empty-text="暂无轮播图，添加一张图片布置商城首页"
      >
        <ElTableColumn label="轮播图片" width="200"
          ><template #default="{ row }"
            ><ElImage
              :src="row.imageUrl"
              :preview-src-list="[row.imageUrl]"
              preview-teleported
              fit="cover"
              style="width: 160px; height: 86px; border-radius: 8px"
              ><template #error>图片加载失败</template></ElImage
            ></template
          ></ElTableColumn
        >
        <ElTableColumn prop="title" label="标题" min-width="200" /><ElTableColumn
          label="点击跳转"
          width="150"
          ><template #default="{ row }">{{
            row.productId && row.productId !== '0' ? '关联商品详情' : '不跳转'
          }}</template></ElTableColumn
        >
        <ElTableColumn prop="sortOrder" label="排序值" width="100" /><ElTableColumn
          label="状态"
          width="110"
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
        <ElTableColumn label="操作" width="160" fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" :disabled="saving" @click="open(row as Banner)"
              >编辑</ElButton
            ><ElButton link type="danger" :disabled="saving" @click="remove(row as Banner)"
              >删除</ElButton
            ></template
          ></ElTableColumn
        >
      </ElTable>
    </article>
    <ElDialog
      v-model="visible"
      :title="form.id ? '编辑轮播图' : '新增轮播图'"
      width="560px"
      destroy-on-close
      :close-on-click-modal="false"
      :show-close="!saving && !uploading"
      :close-on-press-escape="!saving && !uploading"
    >
      <ElForm
        ref="formRef"
        :model="form"
        label-position="top"
        :disabled="saving"
        @submit.prevent="submit"
      >
        <ElFormItem
          label="轮播标题"
          prop="title"
          :rules="[{ required: true, whitespace: true, message: '轮播标题必填', trigger: 'blur' }]"
          ><ElInput v-model="form.title" maxlength="128" show-word-limit
        /></ElFormItem>
        <ElFormItem label="轮播图片" required :error="imageError"
          ><ProductImageUploader
            v-model="images"
            :limit="1"
            :disabled="saving"
            @busy="uploading = $event"
        /></ElFormItem>
        <p class="muted">建议使用横版图片，主体居中，移动端展示更自然</p>
        <ElFormItem label="关联商品"
          ><ElSelect
            v-model="form.productId"
            remote
            filterable
            clearable
            :remote-method="searchProducts"
            placeholder="输入商品名称搜索，可留空"
            ><ElOption
              v-if="form.productId && !products.some((product) => product.id === form.productId)"
              :label="'当前关联商品（可重新选择）'"
              :value="form.productId" /><ElOption
              v-for="product in products"
              :key="product.id"
              :label="product.name"
              :value="product.id" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="排序值"
          ><ElInputNumber
            v-model="form.sortOrder"
            :min="0"
            :max="1000000"
            :precision="0"
          /><ElTooltip
            content="数字越小越靠前；关联商品下架或分类停用后，轮播会自动在 H5 隐藏"
            placement="top"
            ><span class="help-mark" aria-label="轮播排序说明">?</span></ElTooltip
          ></ElFormItem
        >
        <ElFormItem label="启用状态"
          ><ElSwitch v-model="form.status" :active-value="1" :inactive-value="0"
        /></ElFormItem> </ElForm
      ><template #footer
        ><ElButton :disabled="saving || uploading" @click="visible = false">取消</ElButton
        ><ElButton type="primary" :loading="saving" :disabled="uploading" @click="submit"
          >保存</ElButton
        ></template
      >
    </ElDialog>
  </section>
</template>
