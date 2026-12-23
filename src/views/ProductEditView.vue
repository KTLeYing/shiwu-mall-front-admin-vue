<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import {
  ElAlert,
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElSelect,
  ElOption,
  ElSwitch,
  ElTooltip,
  ElMessage,
  type FormInstance,
  type FormRules,
} from 'element-plus'
import ProductImageUploader from '@/components/ProductImageUploader.vue'
import { getCategories, getProduct, getProductOptions, saveProduct } from '@/api/product'
import { formatMoney, type Category, type ProductImage } from '@/types/product'
import { getRequestErrorMessage } from '@/utils/request'

const route = useRoute()
const router = useRouter()
const isEdit = computed(() => typeof route.params.id === 'string')
const formRef = ref<FormInstance>()
const categories = ref<Category[]>([])
const options = ref<{ code: string; desc: string }[]>([])
const images = ref<ProductImage[]>([])
const busy = ref(true)
const saving = ref(false)
const uploading = ref(false)
const errorMessage = ref('')
const form = reactive({
  id: '',
  categoryId: '',
  name: '',
  subtitle: '',
  description: '',
  priceYuan: '',
  stock: 0,
  status: 'OFF_SALE',
  recommended: 0,
  sortOrder: 0,
  version: 0,
})
const rules: FormRules = {
  name: [{ required: true, whitespace: true, message: '商品名称必填', trigger: 'blur' }],
  categoryId: [{ required: true, message: '请选择商品分类', trigger: 'change' }],
  description: [{ required: true, whitespace: true, message: '商品详情必填', trigger: 'blur' }],
  priceYuan: [
    { required: true, message: '商品售价必填', trigger: 'blur' },
    {
      pattern: /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/,
      message: '请输入最多两位小数的金额',
      trigger: 'blur',
    },
    {
      validator: (_rule, value: string, callback) => {
        const cents = Math.round(Number(value) * 100)
        callback(
          cents >= 1 && cents <= 1000000000
            ? undefined
            : new Error('售价应在 0.01 至 10000000 元之间'),
        )
      },
      trigger: 'blur',
    },
  ],
  stock: [
    {
      required: true,
      type: 'integer',
      min: 0,
      max: 1000000000,
      message: '请输入非负整数库存',
      trigger: 'change',
    },
  ],
}
const imageError = ref('')
onBeforeRouteLeave(() => {
  if (saving.value || uploading.value) {
    ElMessage.warning('请等待上传或保存完成')
    return false
  }
})

/**
 * 编辑时回填完整商品和全部图片
 */
async function load() {
  busy.value = true
  errorMessage.value = ''
  try {
    ;[categories.value, options.value] = await Promise.all([getCategories(), getProductOptions()])
    if (isEdit.value) {
      const product = await getProduct(String(route.params.id))
      Object.assign(form, product, { priceYuan: formatMoney(product.price) })
      images.value = product.images
    }
  } catch (error: unknown) {
    errorMessage.value = getRequestErrorMessage(error)
    ElMessage.error(errorMessage.value)
  } finally {
    busy.value = false
  }
}

/**
 * 校验字段后提交整数分金额和有序图片 ID
 */
async function submit() {
  if (saving.value || uploading.value || busy.value) {
    return
  }
  imageError.value =
    images.value.length < 1 || images.value.length > 10 ? '请上传 1 至 10 张商品图片' : ''
  if (!(await formRef.value?.validate().catch(() => false)) || imageError.value) {
    return
  }
  saving.value = true
  try {
    await saveProduct({
      id: form.id || undefined,
      categoryId: form.categoryId,
      name: form.name.trim(),
      subtitle: form.subtitle.trim(),
      description: form.description.trim(),
      price: Math.round(Number(form.priceYuan) * 100),
      stock: form.stock,
      status: form.status,
      recommended: form.recommended,
      sortOrder: form.sortOrder,
      version: form.version,
      imageIds: images.value.map((image) => image.id),
    })
    ElMessage.success('商品保存成功')
    saving.value = false
    await router.push('/products')
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    saving.value = false
  }
}
onMounted(load)
</script>

<template>
  <section v-loading="busy">
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">EDIT YOUR COLLECTION</span>
        <h1>{{ isEdit ? '编辑商品' : '新增商品' }}</h1>
        <p class="muted">好物的每个细节，都值得认真呈现</p>
      </div>
      <ElButton :disabled="saving || uploading" @click="router.push('/products')"
        >返回列表</ElButton
      >
    </div>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" :closable="false"
      ><ElButton link @click="load">重新加载</ElButton></ElAlert
    >
    <ElForm
      v-else
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      :disabled="saving"
      @submit.prevent="submit"
    >
      <article class="surface editor-section">
        <h2>基本信息 <span>01</span></h2>
        <div class="editor-grid">
          <ElFormItem label="商品名称" prop="name"
            ><ElInput
              v-model="form.name"
              maxlength="128"
              show-word-limit
              placeholder="给这件好物一个名字"
          /></ElFormItem>
          <ElFormItem label="商品分类" prop="categoryId"
            ><ElSelect v-model="form.categoryId" placeholder="请选择分类" filterable
              ><ElOption
                v-for="category in categories"
                :key="category.id"
                :label="`${category.name}${category.status === 0 ? '（已停用）' : ''}`"
                :value="category.id" /></ElSelect
          ></ElFormItem>
        </div>
        <ElFormItem label="商品简述" prop="subtitle"
          ><ElInput
            v-model="form.subtitle"
            maxlength="256"
            show-word-limit
            placeholder="用一句话介绍商品特点"
        /></ElFormItem>
      </article>
      <article class="surface editor-section">
        <h2>商品图片 <span>02</span></h2>
        <ElFormItem label="商品图片" required :error="imageError"
          ><ProductImageUploader v-model="images" :disabled="saving" @busy="uploading = $event"
        /></ElFormItem>
      </article>
      <article class="surface editor-section">
        <h2>价格与库存 <span>03</span></h2>
        <div class="editor-grid">
          <ElFormItem label="售价（元）" prop="priceYuan"
            ><ElInput v-model="form.priceYuan" inputmode="decimal" placeholder="0.00"
              ><template #prefix>¥</template></ElInput
            ></ElFormItem
          >
          <ElFormItem label="可用库存" prop="stock"
            ><ElInputNumber
              v-model="form.stock"
              :min="0"
              :max="1000000000"
              :precision="0"
              controls-position="right"
          /></ElFormItem>
        </div>
        <p class="muted">
          当前采用默认规格，此处为可售数量，不含订单已预占的库存；日常盘点请使用库存管理记录调整原因
        </p>
      </article>
      <article class="surface editor-section">
        <h2>商品详情 <span>04</span></h2>
        <ElFormItem label="详情介绍" prop="description"
          ><ElInput
            v-model="form.description"
            type="textarea"
            :rows="8"
            maxlength="16000"
            show-word-limit
            placeholder="介绍材质、尺寸、使用方式和注意事项"
        /></ElFormItem>
      </article>
      <article class="surface editor-section">
        <h2>发布设置 <span>05</span></h2>
        <div class="editor-grid">
          <ElFormItem label="上架状态" required
            ><ElSelect v-model="form.status"
              ><ElOption
                v-for="status in options"
                :key="status.code"
                :label="status.desc"
                :value="status.code" /></ElSelect
          ></ElFormItem>
          <ElFormItem label="排序值"
            ><ElInputNumber
              v-model="form.sortOrder"
              :min="0"
              :max="1000000"
              :precision="0"
            /><ElTooltip content="数字越小越靠前；相同排序值按最新商品优先" placement="top"
              ><span class="help-mark" aria-label="商品排序说明">?</span></ElTooltip
            ></ElFormItem
          >
          <ElFormItem label="首页推荐"
            ><ElSwitch v-model="form.recommended" :active-value="1" :inactive-value="0" /><ElTooltip
              content="上架且分类启用的推荐商品，会展示在 H5 首页精选区域"
              placement="top"
              ><span class="help-mark" aria-label="首页推荐说明">?</span></ElTooltip
            ></ElFormItem
          >
        </div>
      </article>
      <div class="editor-footer">
        <span class="muted">{{
          uploading ? '图片上传中，请稍候' : '保存前请确认商品信息与图片顺序'
        }}</span><ElButton :disabled="saving || uploading" @click="router.push('/products')"
          >取消</ElButton
        ><ElButton
          native-type="submit"
          type="primary"
          :loading="saving"
          :disabled="busy || uploading"
          >保存商品</ElButton
        >
      </div>
    </ElForm>
  </section>
</template>

<style scoped>
.editor-section {
  padding: 26px 30px;
  margin-bottom: 18px;
}
.editor-section h2 {
  display: flex;
  justify-content: space-between;
  font-size: 17px;
  font-weight: 600;
  margin: 0 0 25px;
}
.editor-section h2 span {
  color: #adbbb2;
  font-size: 14px;
}
.editor-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 22px;
}
.editor-grid .el-input-number {
  width: 100%;
}
.editor-footer {
  position: sticky;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 26px;
  background: #fffffff5;
  border: 1px solid #e5eae5;
  border-radius: 12px;
  box-shadow: 0 -5px 24px #20352a08;
  z-index: 5;
}
.editor-footer > span {
  margin-right: auto;
}
.editor-grid :deep(.help-mark) {
  flex-shrink: 0;
}
.editor-grid :deep(.el-form-item__content) {
  flex-wrap: nowrap;
}
@media (max-width: 800px) {
  .editor-grid {
    grid-template-columns: 1fr;
    gap: 0;
  }
}
</style>
