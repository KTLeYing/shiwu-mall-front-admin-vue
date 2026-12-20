<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import {
  ElAlert,
  ElButton,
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
  getAdminOptions,
  getMenus,
  getPermissions,
  saveMenu,
  type AdminMenu,
  type AdminOptions,
  type AdminPermission,
} from '@/api/management'
import { useAuthStore } from '@/stores/auth'
import { getRequestErrorMessage } from '@/utils/request'

const auth = useAuthStore()
const menus = ref<AdminMenu[]>([])
const permissions = ref<AdminPermission[]>([])
const options = ref<AdminOptions | null>(null)
const busy = ref(false)
const saving = ref(false)
const submitted = ref(false)
const errorMessage = ref('')
const dialogVisible = ref(false)
const editing = ref<AdminMenu | null>(null)
const form = reactive({
  id: '',
  parentId: '0',
  name: '',
  module: 'ADMIN',
  routeName: '',
  routePath: '/',
  permissionCode: '',
  sortOrder: 0,
  status: 1,
})

/**
 * 将表格行转换为菜单模型
 */
function asMenu(value: unknown): AdminMenu {
  return value as AdminMenu
}

/**
 * 将模块编码转换为中文描述
 */
function moduleDescription(code: string) {
  return options.value?.modules.find((item) => item.code === code)?.desc ?? code
}

/**
 * 查询菜单和权限编目
 */
async function load() {
  busy.value = true
  errorMessage.value = ''
  try {
    ;[menus.value, permissions.value, options.value] = await Promise.all([
      getMenus(),
      getPermissions(),
      getAdminOptions(),
    ])
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    busy.value = false
  }
}

/**
 * 打开菜单编辑窗口
 */
function openEditor(menu?: AdminMenu) {
  editing.value = menu ?? null
  form.id = menu?.id ?? ''
  form.parentId = menu?.parentId ?? '0'
  form.name = menu?.name ?? ''
  form.module = menu?.module ?? 'ADMIN'
  form.routeName = menu?.routeName ?? ''
  form.routePath = menu?.routePath ?? '/'
  form.permissionCode = menu?.permissionCode ?? ''
  form.sortOrder = menu?.sortOrder ?? menus.value.length + 1
  form.status = menu?.status ?? 1
  submitted.value = false
  dialogVisible.value = true
}

/**
 * 保存菜单定义
 */
async function submit() {
  submitted.value = true
  if (saving.value || !form.name.trim() || !form.routeName.trim() || !form.routePath.trim()) {
    return
  }
  saving.value = true
  try {
    await saveMenu({
      ...form,
      name: form.name.trim(),
      module: form.module,
      routeName: form.routeName.trim(),
      routePath: form.routePath.trim(),
    })
    ElMessage.success('菜单保存成功')
    dialogVisible.value = false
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
        <span class="section-eyebrow">MENU CATALOG</span>
        <h1>菜单管理</h1>
        <p class="muted">维护后台导航名称、路由和所需权限</p>
      </div>
      <div class="heading-actions">
        <ElButton :loading="busy" @click="load">刷新</ElButton
        ><ElButton
          v-if="auth.user?.roleCodes.includes('SUPER_ADMIN')"
          type="primary"
          @click="openEditor()"
          >新增菜单</ElButton
        >
      </div>
    </div>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon />
    <article class="surface table-surface">
      <ElTable v-loading="busy" :data="menus" row-key="id" empty-text="暂无菜单"
        ><ElTableColumn prop="name" label="菜单名称" min-width="130" /><ElTableColumn label="模块" width="110"
          ><template #default="{ row }">{{ moduleDescription(row.module) }}</template></ElTableColumn
        ><ElTableColumn
          prop="routeName"
          label="路由名称"
          min-width="150"
        /><ElTableColumn prop="routePath" label="路由路径" min-width="160" /><ElTableColumn
          prop="permissionCode"
          label="所需权限"
          min-width="180"
        /><ElTableColumn label="状态" width="90"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 1 ? 'success' : 'info'">{{
              row.status === 1 ? '启用' : '禁用'
            }}</ElTag></template
          ></ElTableColumn
        ><ElTableColumn v-if="auth.user?.roleCodes.includes('SUPER_ADMIN')" label="操作" width="90"
          ><template #default="{ row }"
            ><ElButton link type="primary" @click="openEditor(asMenu(row))"
              >编辑</ElButton
            ></template
          ></ElTableColumn
        ></ElTable
      >
    </article>
    <ElDialog v-model="dialogVisible" :title="editing ? '编辑菜单' : '新增菜单'" width="560px"
      ><ElForm label-width="95px"
          ><ElFormItem label="父菜单" required
          ><ElSelect v-model="form.parentId" style="width: 100%"
            ><ElOption value="0" label="根菜单" /><ElOption
              v-for="menu in menus.filter((item) => item.id !== form.id)"
              :key="menu.id"
              :value="menu.id"
              :label="menu.name" /></ElSelect></ElFormItem
          ><ElFormItem label="菜单名称" required :error="submitted && !form.name.trim() ? '菜单名称不能为空' : ''"><ElInput v-model="form.name" /></ElFormItem
        ><ElFormItem label="所属模块" required :error="submitted && !form.module.trim() ? '所属模块不能为空' : ''"
          ><ElSelect v-model="form.module" style="width: 100%" placeholder="请选择业务模块">
            <ElOption
              v-for="item in options?.modules ?? []"
              :key="item.code"
              :value="item.code"
              :label="item.desc + '（' + item.code + '）'"
            />
          </ElSelect>
          <ElTooltip content="菜单模块用于归类导航，编码由后端枚举统一维护" placement="top">
            <span class="help-mark" aria-label="模块说明">?</span>
          </ElTooltip>
        </ElFormItem
        ><ElFormItem label="路由名称" required :error="submitted && !form.routeName.trim() ? '路由名称不能为空' : ''"><ElInput v-model="form.routeName" /></ElFormItem
        ><ElFormItem label="路由路径" required :error="submitted && !form.routePath.trim() ? '路由路径不能为空' : ''"><ElInput v-model="form.routePath" /></ElFormItem
        ><ElFormItem label="所需权限"
          ><ElSelect v-model="form.permissionCode" clearable style="width: 100%"
            ><ElOption
              v-for="permission in permissions"
              :key="permission.id"
              :value="permission.code"
              :label="`${permission.name}（${permission.code}）`" /></ElSelect></ElFormItem
        ><ElFormItem label="排序值"><ElInputNumber v-model="form.sortOrder" :min="0" /></ElFormItem
        ><ElFormItem label="状态"
          ><ElSelect v-model="form.status" style="width: 100%"
            ><ElOption :value="1" label="启用" /><ElOption
              :value="0"
              label="禁用" /></ElSelect></ElFormItem></ElForm
      ><template #footer
        ><ElButton @click="dialogVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="saving" @click="submit">保存</ElButton></template
      ></ElDialog
    >
  </section>
</template>
