<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import { ElButton, ElImage, ElMessage } from 'element-plus'
import { request, getRequestErrorMessage } from '@/utils/request'
import { parseApiResponse } from '@/utils/api-response'
import { validateImageSelection } from '@/utils/product-image'
import type { ProductImage } from '@/types/product'

const props = withDefaults(
  defineProps<{
    modelValue: ProductImage[]
    limit?: number
    disabled?: boolean
    uploadPath?: string
  }>(),
  { limit: 10, disabled: false, uploadPath: '/product/image/upload' },
)
const emit = defineEmits<{ 'update:modelValue': [ProductImage[]]; busy: [boolean] }>()
const input = ref<HTMLInputElement>()
const uploading = ref(false)
let alive = true
onBeforeUnmount(() => {
  alive = false
})

/**
 * 在队列入场时校验总数，逐张使用带 CSRF 的共享请求客户端上传
 */
async function selectFiles(event: Event) {
  const target = event.target as HTMLInputElement
  const files = Array.from(target.files ?? [])
  target.value = ''
  if (uploading.value || props.disabled || !files.length) {
    return
  }
  const selectionError = validateImageSelection(props.modelValue.length, files, props.limit)
  if (selectionError) {
    ElMessage.error(selectionError)
    return
  }
  uploading.value = true
  emit('busy', true)
  try {
    for (const file of files) {
      if (!alive) {
        break
      }
      const data = new FormData()
      data.append('file', file)
      const result = await request.post<unknown>(props.uploadPath, data, { timeout: 60_000 })
      const image = parseApiResponse(
        result.data,
        (value): value is ProductImage =>
          typeof value === 'object' &&
          value !== null &&
          'id' in value &&
          typeof value.id === 'string' &&
          'url' in value &&
          typeof value.url === 'string',
        result.status,
      ).data
      if (alive) {
        emit('update:modelValue', [...props.modelValue, image])
      }
    }
  } catch (error: unknown) {
    if (alive) {
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    if (alive) {
      uploading.value = false
      emit('busy', false)
    }
  }
}

/**
 * 调整图片顺序，列表第一张自动作为封面
 */
function move(index: number, direction: number) {
  const images = [...props.modelValue]
  const destination = index + direction
  if (destination < 0 || destination >= images.length) {
    return
  }
  const image = images.splice(index, 1)[0]
  if (image) {
    images.splice(destination, 0, image)
    emit('update:modelValue', images)
  }
}
</script>

<template>
  <div class="image-uploader">
    <div class="image-grid">
      <article v-for="(image, index) in modelValue" :key="image.id" class="image-tile">
        <ElImage
          :src="image.url"
          :alt="`商品图片 ${index + 1}`"
          fit="cover"
          :preview-src-list="modelValue.map((item) => item.url)"
          :initial-index="index"
          preview-teleported
        >
          <template #error><span>图片加载失败</span></template>
        </ElImage>
        <span class="image-badge">{{ index === 0 ? '封面' : `第 ${index + 1} 张` }}</span>
        <div class="image-actions">
          <ElButton
            size="small"
            :disabled="disabled || uploading || index === 0"
            @click="move(index, -1)"
            aria-label="向前移动图片"
            >←</ElButton
          >
          <ElButton
            size="small"
            :disabled="disabled || uploading || index === modelValue.length - 1"
            @click="move(index, 1)"
            aria-label="向后移动图片"
            >→</ElButton
          >
          <ElButton
            size="small"
            type="danger"
            link
            :disabled="disabled || uploading"
            @click="
              emit(
                'update:modelValue',
                modelValue.filter((item) => item.id !== image.id),
              )
            "
            >移除</ElButton
          >
        </div>
      </article>
      <button
        v-if="modelValue.length < limit"
        class="upload-tile"
        type="button"
        :disabled="disabled || uploading"
        @click="input?.click()"
      >
        <strong>{{ uploading ? '上传中…' : '＋' }}</strong><span>{{
          uploading ? '请稍候' : '上传图片'
        }}</span>
      </button>
    </div>
    <input
      ref="input"
      type="file"
      accept="image/jpeg,image/png"
      multiple
      hidden
      :disabled="disabled || uploading"
      @change="selectFiles"
    />
    <p class="upload-hint">
      {{ modelValue.length }} / {{ limit }} 张 · JPG / PNG · 每张 ≤ 5 MB<span v-if="limit > 1">
        · 第一张为封面，可点击图片预览</span
      >
    </p>
  </div>
</template>

<style scoped>
.image-uploader {
  width: 100%;
}
.image-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.image-tile {
  position: relative;
  width: 142px;
  border: 1px solid #e3e9e5;
  border-radius: 10px;
  overflow: hidden;
  background: #fff;
}
.image-tile .el-image {
  display: block;
  width: 140px;
  height: 130px;
}
.image-badge {
  position: absolute;
  left: 7px;
  top: 7px;
  background: #285d54;
  color: white;
  border-radius: 5px;
  font-size: 11px;
  padding: 0 6px;
}
.image-actions {
  display: flex;
  justify-content: space-around;
  align-items: center;
  padding: 6px;
}
.image-actions .el-button + .el-button {
  margin-left: 3px;
}
.upload-tile {
  width: 142px;
  height: 173px;
  display: grid;
  align-content: center;
  gap: 10px;
  border: 1px dashed #a3b9b0;
  border-radius: 10px;
  background: #f6faf7;
  color: #285d54;
  cursor: pointer;
}
.upload-tile strong {
  font-size: 29px;
  font-weight: 400;
}
.upload-hint {
  color: #849187;
  font-size: 12px;
  margin: 10px 0 0;
}
</style>
