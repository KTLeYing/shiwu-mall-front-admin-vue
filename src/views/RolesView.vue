<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElAlert, ElButton, ElTable, ElTableColumn, ElTag } from 'element-plus'
import { getRoles, permissionNames, type AdminRole } from '@/api/management'
import { getRequestErrorMessage } from '@/utils/request'

const roles = ref<AdminRole[]>([])
const busy = ref(false)
const errorMessage = ref('')

/**
 * 读取角色及其当前权限集合
 */
async function load() {
  if (busy.value) {
    return
  }
  busy.value = true
  errorMessage.value = ''
  try {
    roles.value = await getRoles()
  } catch (error: unknown) {
    errorMessage.value = getRequestErrorMessage(error)
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">ROLES &amp; PERMISSIONS</span>
        <h1>角色与权限</h1>
        <p class="muted">查看三个初始角色的职责与权限分配</p>
      </div>
      <ElButton :loading="busy" @click="load">刷新权限</ElButton>
    </div>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon />
    <article class="surface table-surface">
      <ElTable v-loading="busy" :data="roles" row-key="id" empty-text="暂无角色"
        ><ElTableColumn prop="name" label="角色" min-width="130" /><ElTableColumn
          prop="code"
          label="角色编码"
          min-width="170"
        /><ElTableColumn label="权限" min-width="300"
          ><template #default="{ row }"
            ><div class="tag-list">
              <ElTag v-for="code in row.permissionCodes" :key="code" effect="plain">{{
                permissionNames[code] ?? code
              }}</ElTag>
            </div></template
          ></ElTableColumn
        ><ElTableColumn label="状态" width="100"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 1 ? 'success' : 'info'">{{
              row.status === 1 ? '启用' : '禁用'
            }}</ElTag></template
          ></ElTableColumn
        ></ElTable
      >
    </article>
  </section>
</template>
