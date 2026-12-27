<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ElButton,
  ElInput,
  ElInputNumber,
  ElTable,
  ElTableColumn,
  ElSwitch,
  ElAlert,
  ElTooltip,
} from 'element-plus'
import type { ProductSpecification, ProductSku } from '@/types/product'
import {
  generateSkuCombinations,
  normalizeSpecifications,
  validateSkuRows,
} from '@/utils/product-skus'
const props = defineProps<{
  specifications: ProductSpecification[]
  skus: ProductSku[]
  disabled?: boolean
}>()
const emit = defineEmits<{
  'update:specifications': [value: ProductSpecification[]]
  'update:skus': [value: ProductSku[]]
}>()
const drafts = ref<{ name: string; valuesText: string }[]>([])
const error = ref(''),
  batchPrice = ref<number | null>(null),
  batchStock = ref<number | null>(null)
const validated = ref(false)
const rowErrors = computed(() =>
  props.skus.map((row, index) => ({
    combination: props.skus.some(
      (other, otherIndex) =>
        otherIndex !== index && JSON.stringify(other.specValues) === JSON.stringify(row.specValues),
    )
      ? '规格组合重复，请重新生成'
      : '',
    price:
      Number.isInteger(row.price) && row.price >= 1 && row.price <= 1_000_000_000
        ? ''
        : '售价必填，范围0.01至10000000元',
    stock:
      Number.isInteger(row.stock) && row.stock >= 0 && row.stock <= 1_000_000_000
        ? ''
        : '库存必填，须为非负整数',
  })),
)
watch(
  () => props.specifications,
  (specs) => {
    drafts.value = specs.map((spec) => ({ name: spec.name, valuesText: spec.values.join('，') }))
  },
  { immediate: true },
)
function definitions() {
  return drafts.value.map((item) => ({
    name: item.name,
    values: item.valuesText
      .split(/[,，]/)
      .map((value) => value.trim())
      .filter(Boolean),
  }))
}
function generate() {
  try {
    const specs = normalizeSpecifications(definitions())
    const rows = generateSkuCombinations(specs, props.skus, props.specifications)
    emit('update:specifications', specs)
    emit('update:skus', rows)
    error.value = ''
  } catch (failure) {
    error.value = (failure as Error).message
  }
}
function update(index: number, key: 'price' | 'stock' | 'status', value: number) {
  emit(
    'update:skus',
    props.skus.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
  )
}
function batch() {
  if (props.disabled) {
    return
  }
  emit(
    'update:skus',
    props.skus.map((row) => ({
      ...row,
      ...(batchPrice.value != null ? { price: Math.round(batchPrice.value * 100) } : {}),
      ...(batchStock.value != null ? { stock: batchStock.value } : {}),
    })),
  )
}
function validate() {
  validated.value = true
  try {
    const specs = normalizeSpecifications(definitions())
    if (JSON.stringify(specs) !== JSON.stringify(props.specifications)) {
      throw new Error('规格已修改，请先重新生成组合')
    }
    validateSkuRows(specs, props.skus)
    error.value = ''
    return true
  } catch (failure) {
    error.value = (failure as Error).message
    return false
  }
}
defineExpose({ validate })
</script>
<template>
  <div class="sku-editor">
    <p class="muted">最多3个规格维度、100个组合。修改后点击生成；已有SKU编号与历史订单保持关联</p>
    <div v-for="(draft, index) in drafts" :key="index" class="spec-draft">
      <ElInput
        v-model="draft.name"
        maxlength="16"
        placeholder="* 规格名称，例如颜色"
        :disabled="disabled"
      /><ElInput
        v-model="draft.valuesText"
        placeholder="* 规格值，用逗号分隔，例如米白，森绿"
        :disabled="disabled"
      /><ElButton :disabled="disabled" type="danger" link @click="drafts.splice(index, 1)"
        >移除维度</ElButton
      >
    </div>
    <div class="sku-actions">
      <ElButton
        :disabled="disabled || drafts.length >= 3"
        @click="drafts.push({ name: '', valuesText: '' })"
        >添加规格维度</ElButton
      ><ElButton :disabled="disabled" @click="generate">{{
        drafts.length ? '生成规格组合' : '使用默认规格'
      }}</ElButton
      ><ElTooltip content="相同组合保留编号、价格和库存；移除的旧SKU由后端停用，不会删除历史订单"
        ><span class="help-mark">?</span></ElTooltip
      >
    </div>
    <div class="sku-actions">
      <ElInputNumber
        v-model="batchPrice"
        :step="0.01"
        class="batch-field"
        aria-label="批量售价（元）"
        controls-position="right"
        :min="0.01"
        :max="10000000"
        :precision="2"
        placeholder="批量售价（元）"
        :disabled="disabled"
      /><ElInputNumber
        v-model="batchStock"
        class="batch-field"
        aria-label="批量可用库存"
        controls-position="right"
        :min="0"
        :max="1000000000"
        :precision="0"
        placeholder="批量可用库存"
        :disabled="disabled"
      /><ElButton :disabled="disabled" @click="batch">应用到全部组合</ElButton>
    </div>
    <ElAlert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <ElTable :data="skus" empty-text="请先生成组合" class="sku-table" :max-height="480"
      ><ElTableColumn label="规格组合" min-width="210"
        ><template #default="{ row, $index }"
          >{{ row.specValues.length ? row.specValues.join(' / ') : '默认规格'
          }}<small v-if="row.id" class="sku-id">{{ row.id }}</small
          ><small v-if="validated && rowErrors[$index]?.combination" class="field-error"
            >规格组合重复，请重新生成</small
          ></template
        ></ElTableColumn
      ><ElTableColumn label="售价（元）" width="210"
        ><template #header><span class="required-mark">*</span> 售价（元）</template
        ><template #default="{ row, $index }"
          ><ElInputNumber
            :model-value="Number.isFinite(row.price) ? row.price / 100 : null"
            :step="0.01"
            :value-on-clear="null"
            :min="0.01"
            :max="10000000"
            :precision="2"
            controls-position="right"
            :disabled="disabled"
            @update:model-value="
              (value) => update($index, 'price', value == null ? NaN : Math.round(value * 100))
            "
          /><small v-if="validated && rowErrors[$index]?.price" class="field-error">{{
            rowErrors[$index]?.price
          }}</small></template
        ></ElTableColumn
      ><ElTableColumn label="可用库存" width="205"
        ><template #header><span class="required-mark">*</span> 可用库存</template
        ><template #default="{ row, $index }"
          ><ElInputNumber
            :model-value="Number.isFinite(row.stock) ? row.stock : null"
            :value-on-clear="null"
            :min="0"
            :max="1000000000"
            :precision="0"
            controls-position="right"
            :disabled="disabled"
            @update:model-value="(value) => update($index, 'stock', value ?? NaN)"
          /><small v-if="validated && rowErrors[$index]?.stock" class="field-error">{{
            rowErrors[$index]?.stock
          }}</small></template
        ></ElTableColumn
      ><ElTableColumn label="预占库存" width="100"
        ><template #default="{ row }">{{ row.reservedStock ?? 0 }}</template></ElTableColumn
      ><ElTableColumn label="启用" width="95" fixed="right"
        ><template #default="{ row, $index }"
          ><ElSwitch
            :model-value="row.status"
            :active-value="1"
            :inactive-value="0"
            :disabled="disabled || (row.reservedStock ?? 0) > 0"
            @update:model-value="
              (value) => update($index, 'status', Number(value))
            " /></template></ElTableColumn
    ></ElTable>
  </div>
</template>
<style scoped>
.sku-editor {
  min-width: 0;
}
.spec-draft {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr) auto;
  gap: 12px;
  margin-bottom: 12px;
}
.sku-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin: 16px 0;
}
.sku-id {
  display: block;
  color: #98a49c;
  margin-top: 6px;
}
.sku-table {
  width: 100%;
}
.batch-field {
  width: 210px;
}
.required-mark,
.field-error {
  color: var(--el-color-danger);
}
.field-error {
  display: block;
  line-height: 1.6;
  margin-top: 4px;
}
@media (max-width: 700px) {
  .spec-draft {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
