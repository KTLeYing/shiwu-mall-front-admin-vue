<script setup lang="ts">
import { formatTableTime } from '@/utils/date-time'
import { computed, onMounted, reactive, ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTooltip,
} from 'element-plus'
import {
  getPermissions,
  getRoles,
  permissionNames,
  saveRole,
  saveRolePermissions,
  type AdminPermission,
  type AdminRole,
} from '@/api/management'
import { useAuthStore } from '@/stores/auth'
import { getRequestErrorMessage } from '@/utils/request'

const auth = useAuthStore()
const roles = ref<AdminRole[]>([])
const permissions = ref<AdminPermission[]>([])
const busy = ref(false)
const saving = ref(false)
const submitted = ref(false)
const dialogVisible = ref(false)
const permissionDialogVisible = ref(false)
const errorMessage = ref('')
const editingRole = ref<AdminRole | null>(null)
const permissionRole = ref<AdminRole | null>(null)
const selectedPermissionIds = ref<string[]>([])
const roleForm = reactive({ id: '', code: '', name: '', status: 1, sortOrder: 0 })

const groupedPermissions = computed(() => {
  const groups = new Map<string, AdminPermission[]>()
  for (const permission of permissions.value) {
    const group = groups.get(permission.module) ?? []
    group.push(permission)
    groups.set(permission.module, group)
  }
  return [...groups.entries()]
})

/**
 * 将表格行转换为角色模型
 */
function asRole(value: unknown): AdminRole {
  return value as AdminRole
}

/**
 * 查询角色和权限编目
 */
async function load() {
  if (busy.value) {
    return
  }
  busy.value = true
  errorMessage.value = ''
  try {
    ;[roles.value, permissions.value] = await Promise.all([getRoles(), getPermissions()])
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    busy.value = false
  }
}

/**
 * 打开角色编辑对话框
 */
function openRoleEditor(role?: AdminRole) {
  editingRole.value = role ?? null
  roleForm.id = role?.id ?? ''
  roleForm.code = role?.code ?? ''
  roleForm.name = role?.name ?? ''
  roleForm.status = role?.status ?? 1
  roleForm.sortOrder = role?.sortOrder ?? roles.value.length + 1
  submitted.value = false
  dialogVisible.value = true
}

/**
 * 保存角色基本信息
 */
async function submitRole() {
  submitted.value = true
  if (saving.value || !roleForm.name.trim() || !roleForm.code.trim()) {
    return
  }
  saving.value = true
  try {
    await saveRole({ ...roleForm, code: roleForm.code.trim(), name: roleForm.name.trim() })
    ElMessage.success('角色保存成功')
    dialogVisible.value = false
    await load()
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    saving.value = false
  }
}

/**
 * 打开角色权限授权对话框
 */
function openPermissionEditor(role: AdminRole) {
  permissionRole.value = role
  selectedPermissionIds.value = permissions.value
    .filter((permission) => role.permissionCodes.includes(permission.code))
    .map((permission) => permission.id)
  permissionDialogVisible.value = true
}

/**
 * 保存角色权限授权
 */
async function submitPermissions() {
  if (!permissionRole.value || saving.value) {
    return
  }
  saving.value = true
  try {
    await saveRolePermissions(permissionRole.value.id, selectedPermissionIds.value)
    ElMessage.success('权限授权已保存')
    permissionDialogVisible.value = false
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
        <span class="section-eyebrow">ROLES &amp; PERMISSIONS</span>
        <h1>角色与权限</h1>
        <p class="muted">超级管理员可以维护角色基础信息和角色授权范围</p>
      </div>
      <div class="heading-actions">
        <ElButton :loading="busy" @click="load">刷新</ElButton>
        <ElButton
          v-if="auth.user?.roleCodes.includes('SUPER_ADMIN')"
          type="primary"
          @click="openRoleEditor()"
          >新增角色</ElButton
        >
      </div>
    </div>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon />
    <article class="surface table-surface">
      <ElTable v-loading="busy" :data="roles" row-key="id" empty-text="暂无角色">
        <ElTableColumn prop="name" label="角色" min-width="130" />
        <ElTableColumn prop="code" label="角色编码" min-width="170" />
        <ElTableColumn label="权限" min-width="300">
          <template #default="{ row }"
            ><div class="tag-list">
              <ElTag v-for="code in row.permissionCodes" :key="code" effect="plain">{{
                permissionNames[code] ?? code
              }}</ElTag>
            </div></template
          >
        </ElTableColumn>
        <ElTableColumn label="状态" width="100"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 1 ? 'success' : 'info'">{{
              row.status === 1 ? '启用' : '禁用'
            }}</ElTag></template
          ></ElTableColumn
        >
        <ElTableColumn prop="sortOrder" label="排序" width="80" />
        <ElTableColumn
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
        >
          <template #default="{ row }"
            ><ElButton link type="primary" @click="openRoleEditor(asRole(row))">编辑</ElButton
            ><ElButton
              link
              type="primary"
              :disabled="row.code === 'SUPER_ADMIN'"
              @click="openPermissionEditor(asRole(row))"
              >授权</ElButton
            ></template
          >
        </ElTableColumn>
      </ElTable>
    </article>

    <ElDialog v-model="dialogVisible" :title="editingRole ? '编辑角色' : '新增角色'" width="480px">
      <ElForm label-width="92px">
        <ElFormItem
          label="角色编码"
          required
          :error="submitted && !roleForm.code.trim() ? '角色编码不能为空' : ''"
          ><ElInput
            v-model="roleForm.code"
            :disabled="Boolean(editingRole)"
            placeholder="例如 CONTENT_EDITOR"
        /></ElFormItem>
        <ElFormItem
          label="角色名称"
          required
          :error="submitted && !roleForm.name.trim() ? '角色名称不能为空' : ''"
          ><ElInput v-model="roleForm.name" placeholder="请输入角色名称"
        /></ElFormItem>
        <ElFormItem label="状态"
          ><ElSelect v-model="roleForm.status" style="width: 100%"
            ><ElOption :value="1" label="启用" /><ElOption :value="0" label="禁用" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="排序值"
          ><ElInputNumber v-model="roleForm.sortOrder" :min="0" />
          <ElTooltip content="数值越小越靠前，用于角色列表展示排序" placement="top">
            <span class="help-mark" aria-label="排序值说明">?</span>
          </ElTooltip>
        </ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton @click="dialogVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="saving" @click="submitRole">保存</ElButton></template
      >
    </ElDialog>

    <ElDialog
      v-model="permissionDialogVisible"
      :title="`授权：${permissionRole?.name ?? ''}`"
      width="600px"
    >
      <ElCheckboxGroup v-model="selectedPermissionIds" class="permission-groups">
        <div v-for="[module, items] in groupedPermissions" :key="module" class="permission-group">
          <strong>{{ module }}</strong><ElCheckbox
            v-for="permission in items"
            :key="permission.id"
            :value="permission.id"
            >{{ permission.name }}（{{ permission.code }}）</ElCheckbox
          >
        </div>
      </ElCheckboxGroup>
      <template #footer
        ><ElButton @click="permissionDialogVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="saving" @click="submitPermissions"
          >保存授权</ElButton
        ></template
      >
    </ElDialog>
  </section>
</template>
