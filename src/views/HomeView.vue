<script setup lang="ts">
import { ElButton, ElCard } from 'element-plus'
import { useCounterStore } from '@/stores/counter'

const counter = useCounterStore()
</script>

<template>
  <main class="home">
    <ElCard>
      <h1>拾物商城 · 运营管理后台</h1>
      <p>Vue 3 + TypeScript + Vite + Element Plus</p>
      <p>基础工程已就绪，点击按钮体验 Pinia 状态更新。</p>
      <ElButton type="primary" @click="counter.increment">点击次数：{{ counter.count }}</ElButton>
    </ElCard>
  </main>
</template>

<style scoped>
.home {
  max-width: 960px;
  margin: 64px auto;
  padding: 0 24px;
}

h1 {
  margin-top: 0;
  font-size: 24px;
}

p {
  color: #606266;
  line-height: 1.6;
}
</style>
