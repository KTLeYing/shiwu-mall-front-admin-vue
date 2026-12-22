<script setup lang="ts">
import { formatTableTime } from '@/utils/date-time'
import { onMounted, reactive, ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElPagination,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTooltip,
} from 'element-plus'
import {
  assignAdminRoles,
  changeAccountStatus,
  createAdminAccount,
  getAccounts,
  getRoles,
  roleNames,
  type AccountPage,
  type AdminAccount,
  type AdminRole,
} from '@/api/management'
import { useAuthStore } from '@/stores/auth'
import { getRequestErrorMessage } from '@/utils/request'

const auth = useAuthStore()
const data = ref<AccountPage | null>(null)
const roles = ref<AdminRole[]>([])
const page = ref(1)
const busy = ref(false)
const changingId = ref('')
const saving = ref(false)
const submittedCreate = ref(false)
const errorMessage = ref('')
const createDialogVisible = ref(false)
const roleDialogVisible = ref(false)
const editingAccount = ref<AdminAccount | null>(null)
const selectedRoleIds = ref<string[]>([])
const createForm = reactive({ username: '', password: '', displayName: '' })

/**
 * 将表格行转换为管理员模型
 */
function asAccount(value: unknown): AdminAccount {
  return value as AdminAccount
}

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
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    busy.value = false
  }
}

/**
 * 二次确认后修改其他管理员的启用状态
 */
async function changeStatus(userId: string) {
  const account: AdminAccount | undefined = data.value?.records.find((item) => item.id === userId)
  if (!account || busy.value || changingId.value || account.id === auth.user?.id) {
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
      ElMessage.error(getRequestErrorMessage(error))
    }
  } finally {
    changingId.value = ''
  }
}

/**
 * 打开新增后台账号窗口
 */
function openCreateDialog() {
  createForm.username = ''
  createForm.password = ''
  createForm.displayName = ''
  submittedCreate.value = false
  createDialogVisible.value = true
}

/**
 * 保存新增后台账号
 */
async function submitCreate() {
  submittedCreate.value = true
  if (
    saving.value ||
    !createForm.username.trim() ||
    !createForm.password ||
    !createForm.displayName.trim()
  ) {
    return
  }
  saving.value = true
  try {
    await createAdminAccount({
      username: createForm.username.trim(),
      password: createForm.password,
      displayName: createForm.displayName.trim(),
    })
    ElMessage.success('后台账号创建成功')
    createDialogVisible.value = false
    await load()
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    saving.value = false
  }
}

/**
 * 打开账号角色授权窗口
 */
async function openRoleDialog(account: AdminAccount) {
  editingAccount.value = account
  saving.value = true
  try {
    roles.value = await getRoles()
    selectedRoleIds.value = roles.value
      .filter((role) => account.roleCodes.includes(role.code))
      .map((role) => role.id)
    roleDialogVisible.value = true
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    saving.value = false
  }
}

/**
 * 保存账号角色授权
 */
async function submitRoles() {
  if (!editingAccount.value || saving.value || selectedRoleIds.value.length === 0) {
    return
  }
  saving.value = true
  try {
    await assignAdminRoles(editingAccount.value.id, selectedRoleIds.value)
    ElMessage.success('角色授权已保存')
    roleDialogVisible.value = false
    await load()
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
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
        <span class="section-eyebrow">ADMINISTRATOR ACCOUNTS</span>
        <h1>管理员账号</h1>
        <p class="muted">查看管理员和角色，维护账号可用状态</p>
      </div>
      <div class="heading-actions">
        <ElButton :loading="busy" :disabled="Boolean(changingId)" @click="load">刷新列表</ElButton>
        <ElButton
          v-if="auth.user?.roleCodes.includes('SUPER_ADMIN')"
          type="primary"
          @click="openCreateDialog"
          >新增后台用户</ElButton
        >
      </div>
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
        ><ElTableColumn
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
        <ElTableColumn
          v-if="auth.user?.roleCodes.includes('SUPER_ADMIN')"
          label="操作"
          width="190"
          fixed="right"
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
            ><ElButton
              link
              type="primary"
              :disabled="busy || Boolean(changingId) || row.id === auth.user?.id"
              @click="openRoleDialog(asAccount(row))"
              >授权</ElButton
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

    <ElDialog v-model="createDialogVisible" title="新增后台用户" width="480px">
      <ElForm label-width="92px">
        <ElFormItem
          label="用户名"
          required
          :error="submittedCreate && !createForm.username.trim() ? '用户名不能为空' : ''"
          ><ElInput
            v-model="createForm.username"
            placeholder="4至32位字母、数字、点、下划线或连字符"
        /></ElFormItem>
        <ElFormItem
          label="初始密码"
          required
          :error="submittedCreate && !createForm.password ? '初始密码不能为空' : ''"
          ><ElInput v-model="createForm.password" type="password" show-password
        /></ElFormItem>
        <ElFormItem
          label="展示名称"
          required
          :error="submittedCreate && !createForm.displayName.trim() ? '展示名称不能为空' : ''"
          ><ElInput v-model="createForm.displayName" />
          <ElTooltip content="展示名称用于后台列表和操作审计识别" placement="top">
            <span class="help-mark" aria-label="展示名称说明">?</span>
          </ElTooltip>
        </ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton @click="createDialogVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="saving" @click="submitCreate">创建</ElButton></template
      >
    </ElDialog>

    <ElDialog
      v-model="roleDialogVisible"
      :title="`角色授权：${editingAccount?.displayName ?? ''}`"
      width="520px"
    >
      <ElCheckboxGroup v-model="selectedRoleIds" class="permission-groups">
        <ElCheckbox v-for="role in roles" :key="role.id" :value="role.id"
          >{{ role.name }}（{{ role.code }}）</ElCheckbox
        >
      </ElCheckboxGroup>
      <template #footer
        ><ElButton @click="roleDialogVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="saving" @click="submitRoles"
          >保存授权</ElButton
        ></template
      >
    </ElDialog>
  </section>
</template>
