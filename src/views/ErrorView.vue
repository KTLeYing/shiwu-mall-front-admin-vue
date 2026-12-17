<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { ElButton } from 'element-plus'
defineProps<{ code: string }>()
</script>

<template>
  <section class="error-page">
    <span class="section-eyebrow">WORKSPACE</span><strong>{{ code }}</strong>
    <h1>{{ code === '403' ? '暂无访问权限' : '页面暂未找到' }}</h1>
    <p class="muted">
      {{
        code === '403'
          ? '如需使用此功能，请联系超级管理员'
          : '请检查访问地址，或从侧边导航进入功能页面'
      }}
    </p>
    <RouterLink to="/"><ElButton type="primary">返回工作台</ElButton></RouterLink>
  </section>
</template>
