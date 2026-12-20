<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { isMenuActive, type MenuItem } from '@/utils/authorization'

const props = withDefaults(
  defineProps<{
    item: MenuItem
    currentPath: string
    depth?: number
  }>(),
  { depth: 0 },
)
const expanded = ref(false)
const active = computed(() => isMenuActive(props.item, props.currentPath))
const directory = computed(() => Boolean(props.item.children?.length))

/**
 * 路由变化或刷新菜单时自动展开当前页面所在的父目录
 */
watch(
  [() => props.currentPath, () => props.item],
  () => {
    if (active.value) {
      expanded.value = true
    }
  },
  { immediate: true },
)
</script>

<template>
  <li class="sidebar-menu-node" :style="{ '--menu-level': depth }">
    <template v-if="directory">
      <button
        class="nav-item nav-group"
        :class="{ 'has-active': active }"
        type="button"
        :aria-expanded="expanded"
        :aria-controls="`menu-children-${item.id}`"
        @click="expanded = !expanded"
      >
        <span class="nav-symbol" aria-hidden="true">{{ item.name.slice(0, 1) }}</span>
        <span class="nav-name">{{ item.name }}</span>
        <svg class="nav-chevron" :class="{ expanded }" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m5 6 3 3 3-3" />
        </svg>
      </button>
      <ul v-show="expanded" :id="`menu-children-${item.id}`" class="sidebar-menu-children">
        <SidebarMenuNode
          v-for="child in item.children"
          :key="child.id"
          :item="child"
          :current-path="currentPath"
          :depth="depth + 1"
        />
      </ul>
    </template>
    <RouterLink
      v-else
      :to="item.routePath"
      class="nav-item"
      :class="{ selected: active, 'nav-child': depth > 0 }"
      :aria-current="active ? 'page' : undefined"
    >
      <span class="nav-symbol" aria-hidden="true">{{
        depth === 0 ? item.name.slice(0, 1) : ''
      }}</span>
      <span class="nav-name">{{ item.name }}</span>
    </RouterLink>
  </li>
</template>

<style scoped>
.sidebar-menu-node,
.sidebar-menu-children {
  margin: 0;
  padding: 0;
  list-style: none;
}
.sidebar-menu-node > .nav-item {
  padding-left: calc(14px + var(--menu-level) * 18px);
}
.nav-group {
  width: 100%;
  border: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font: inherit;
  font-size: 14px;
}
.nav-group.has-active {
  color: #e8eee3;
}
.nav-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nav-chevron {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  transform: rotate(-90deg);
  transition: transform 0.18s;
}
.nav-chevron.expanded {
  transform: rotate(0);
}
.sidebar-menu-children {
  padding: 1px 0 5px;
}
.nav-child {
  padding-top: 11px;
  padding-bottom: 11px;
  font-size: 13px;
}
.nav-child .nav-symbol {
  width: 5px;
  height: 5px;
  margin: 0 8px;
  border: 0;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.6;
}
.nav-item:focus-visible {
  outline: 2px solid #a4bc89;
  outline-offset: -2px;
}
@media (prefers-reduced-motion: reduce) {
  .nav-chevron {
    transition: none;
  }
}
</style>
