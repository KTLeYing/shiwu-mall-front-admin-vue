<script setup lang="ts">
import { RouterView } from 'vue-router'
import { ElConfigProvider } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { useAuthStore } from '@/stores/auth'
const auth = useAuthStore()
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <div v-if="!auth.ready" class="app-loading" role="status" aria-live="polite">
      <span class="loading-ring" />
      <p>正在准备管理工作空间…</p>
    </div>
    <RouterView v-else />
  </ElConfigProvider>
</template>

<style scoped>
.app-loading {
  display: grid;
  align-content: center;
  justify-items: center;
  min-height: 100dvh;
  gap: 12px;
  color: #72847b;
  background: #f4f6f5;
  font-size: 14px;
}
.loading-ring {
  width: 28px;
  height: 28px;
  border: 2px solid #dde6df;
  border-top-color: #285d54;
  border-radius: 50%;
  animation: turn 1s linear infinite;
}
@keyframes turn {
  to {
    transform: rotate(360deg);
  }
}
</style>
