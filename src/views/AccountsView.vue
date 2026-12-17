<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElMessage,
  ElMessageBox,
  ElPagination,
  ElTable,
  ElTableColumn,
  ElTag,
} from 'element-plus'
import {
  changeAccountStatus,
  getAccounts,
  roleNames,
  type AccountPage,
  type AdminAccount,
} from '@/api/management'
import { useAuthStore } from '@/stores/auth'
import { getRequestErrorMessage } from '@/utils/request'

const auth = useAuthStore()
const data = ref<AccountPage | null>(null)
const page = ref(1)
const busy = ref(false)
const changingId = ref('')
const errorMessage = ref('')

/**
 * 查询管理员分页，保留失败提示与重试入口
 */
async function load() {
  if (busy.value) {
    return
  }
  busy.value = true
  errorMessage.value = ''
  try {
    data.value = await getAccounts(page.value)
  } catch (error: unknown) {
    errorMessage.value = getRequestErrorMessage(error)
  } finally {
    busy.value = false
  }
}

/**
 * 二次确认后修改其他管理员的启用状态
 */
async function changeStatus(userId: string) {
  const account: AdminAccount | undefined = data.value?.records.find((item) => item.id === userId)
  if (!account) {
    return
  }
  if (
    busy.value ||
    changingId.value ||
    !auth.can('admin:user:status') ||
    account.id === auth.user?.id
  ) {
    return
  }
  changingId.value = account.id
  try {
    const action = account.status === 1 ? '禁用' : '启用'
    await ElMessageBox.confirm(`确定${action}管理员“${account.displayName}”吗？`, `${action}账号`, {
      confirmButtonText: `确认${action}`,
      cancelButtonText: '取消',
      type: 'warning',
    })
    await changeAccountStatus(account.id, account.status === 1 ? 0 : 1)
    ElMessage.success(`已${action}账号`)
    await load()
  } catch (error: unknown) {
    if (error !== 'cancel' && error !== 'close') {
      errorMessage.value = getRequestErrorMessage(error)
    }
  } finally {
    changingId.value = ''
  }
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">ADMINISTRATOR ACCOUNTS</span>
        <h1>管理员账号</h1>
        <p class="muted">查看管理员和角色，维护账号可用状态</p>
      </div>
      <ElButton :loading="busy" :disabled="Boolean(changingId)" @click="load">刷新列表</ElButton>
    </div>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon />
    <article class="surface table-surface">
      <ElTable v-loading="busy" :data="data?.records ?? []" row-key="id" empty-text="暂无管理员账号"
        ><ElTableColumn prop="displayName" label="管理员" min-width="130" /><ElTableColumn
          prop="username"
          label="用户名"
          min-width="150"
        /><ElTableColumn label="角色" min-width="180"
          ><template #default="{ row }"
            ><div class="tag-list">
              <ElTag v-for="code in row.roleCodes" :key="code" effect="plain">{{
                roleNames[code] ?? code
              }}</ElTag>
            </div></template
          ></ElTableColumn
        ><ElTableColumn label="状态" width="100"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 1 ? 'success' : 'info'">{{
              row.status === 1 ? '启用' : '禁用'
            }}</ElTag></template
          ></ElTableColumn
        ><ElTableColumn v-if="auth.can('admin:user:status')" label="操作" width="120" fixed="right"
          ><template #default="{ row }"
            ><ElButton
              link
              :type="row.status === 1 ? 'danger' : 'primary'"
              :loading="changingId === row.id"
              :disabled="busy || Boolean(changingId) || row.id === auth.user?.id"
              @click="changeStatus(String(row.id))"
              >{{
                row.id === auth.user?.id ? '当前账号' : row.status === 1 ? '禁用' : '启用'
              }}</ElButton
            ></template
          ></ElTableColumn
        ></ElTable
      >
      <div v-if="data" class="pagination-row">
        <ElPagination
          v-model:current-page="page"
          :page-size="data.pageSize"
          :total="data.total"
          layout="total, prev, pager, next"
          :disabled="busy || Boolean(changingId)"
          @current-change="load"
        />
      </div>
    </article>
  </section>
</template>
