<script setup lang="ts">
import { formatTableTime } from '@/utils/date-time'
import { computed, onMounted, reactive, ref } from 'vue'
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
import { availableParentMenus, buildMenuTree } from '@/utils/menu-tree'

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
  menuType: 'PAGE' as 'DIRECTORY' | 'PAGE',
  routeName: '',
  routePath: '/',
  permissionCode: '',
  sortOrder: 0,
  status: 1,
})
const menuTree = computed(() => buildMenuTree(menus.value))
const parentMenus = computed(() => availableParentMenus(menus.value, form.id))
const directory = computed(() => form.menuType === 'DIRECTORY')

/**
 * 使用后端枚举名称展示业务模块与菜单类型
 */
function moduleDescription(code: string) {
  return options.value?.modules.find((item) => item.code === code)?.desc ?? code
}
function typeDescription(code: string) {
  return options.value?.menuTypes.find((item) => item.code === code)?.desc ?? code
}

/**
 * 查询完整菜单及权限下拉项，保留失败后的重试入口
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
    errorMessage.value = getRequestErrorMessage(error)
    ElMessage.error(errorMessage.value)
  } finally {
    busy.value = false
  }
}

/**
 * 打开目录或页面编辑，新增子菜单时预设父目录与模块
 */
function openEditor(menu?: AdminMenu, parent?: AdminMenu) {
  editing.value = menu ?? null
  Object.assign(form, {
    id: menu?.id ?? '',
    parentId: menu?.parentId || parent?.id || '0',
    name: menu?.name ?? '',
    module: menu?.module ?? parent?.module ?? 'ADMIN',
    menuType: menu?.menuType ?? 'PAGE',
    routeName: menu?.routeName ?? '',
    routePath: menu?.routePath ?? '/',
    permissionCode: menu?.permissionCode ?? '',
    sortOrder: menu?.sortOrder ?? 10,
    status: menu?.status ?? 1,
  })
  submitted.value = false
  dialogVisible.value = true
}

/**
 * 切换目录时清空页面路由和独立权限，目录可见性由子菜单决定
 */
function changeMenuType() {
  if (directory.value) {
    form.routePath = ''
    form.permissionCode = ''
  } else if (!form.routePath) {
    form.routePath = '/'
  }
}

/**
 * 保存菜单并刷新当前侧边栏，避免需要重新登录才看到层级变化
 */
async function submit() {
  submitted.value = true
  if (
    saving.value ||
    !form.name.trim() ||
    !form.module ||
    !form.routeName.trim() ||
    (!directory.value && !form.routePath.trim())
  ) {
    return
  }
  saving.value = true
  try {
    await saveMenu({
      ...form,
      id: form.id || undefined,
      name: form.name.trim(),
      routeName: form.routeName.trim(),
      routePath: directory.value ? '' : form.routePath.trim(),
      permissionCode: directory.value ? '' : form.permissionCode || '',
    })
    ElMessage.success('菜单保存成功')
    dialogVisible.value = false
    await Promise.all([load(), auth.refreshMenus()])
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
        <p class="muted">按功能模块组织目录和页面，目录随可见子菜单自动显示</p>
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
      <ElTable
        v-loading="busy"
        :data="menuTree"
        row-key="id"
        default-expand-all
        empty-text="暂无菜单"
      >
        <ElTableColumn prop="name" label="菜单名称" min-width="200" />
        <ElTableColumn label="类型" width="90"
          ><template #default="{ row }"
            ><ElTag :type="row.menuType === 'DIRECTORY' ? 'info' : 'success'">{{
              typeDescription(row.menuType)
            }}</ElTag></template
          ></ElTableColumn
        >
        <ElTableColumn label="模块" width="110"
          ><template #default="{ row }">{{
            moduleDescription(row.module)
          }}</template></ElTableColumn
        >
        <ElTableColumn prop="routeName" label="路由名称 / 目录标识" min-width="160" />
        <ElTableColumn label="路由路径" min-width="160"
          ><template #default="{ row }">{{ row.routePath || '—' }}</template></ElTableColumn
        >
        <ElTableColumn label="所需权限" min-width="180"
          ><template #default="{ row }">{{
            row.menuType === 'DIRECTORY' ? '跟随子菜单' : row.permissionCode || '未设置'
          }}</template></ElTableColumn
        >
        <ElTableColumn prop="sortOrder" label="排序值" width="90" />
        <ElTableColumn label="状态" width="90"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 1 ? 'success' : 'info'">{{
              row.status === 1 ? '启用' : '禁用'
            }}</ElTag></template
          ></ElTableColumn
        >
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
          width="165"
          fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" :disabled="saving" @click="openEditor(row as AdminMenu)"
              >编辑</ElButton
            ><ElButton
              v-if="row.menuType === 'DIRECTORY'"
              link
              type="primary"
              :disabled="saving"
              @click="openEditor(undefined, row as AdminMenu)"
              >新增子菜单</ElButton
            ></template
          ></ElTableColumn
        >
      </ElTable>
    </article>
    <ElDialog
      v-model="dialogVisible"
      :title="editing ? '编辑菜单' : '新增菜单'"
      width="580px"
      :close-on-click-modal="false"
      :show-close="!saving"
      :close-on-press-escape="!saving"
    >
      <ElForm label-width="110px" :disabled="saving" @submit.prevent="submit">
        <ElFormItem label="菜单类型" required
          ><ElSelect v-model="form.menuType" @change="changeMenuType"
            ><ElOption
              v-for="item in options?.menuTypes ?? []"
              :key="item.code"
              :label="item.desc"
              :value="item.code" /></ElSelect
          ><ElTooltip
            content="目录只负责展开分组；页面对应实际路由，父级只能选择目录"
            placement="top"
            ><span class="help-mark" aria-label="菜单类型说明">?</span></ElTooltip
          ></ElFormItem
        >
        <ElFormItem label="父目录" required
          ><ElSelect v-model="form.parentId" filterable
            ><ElOption value="0" label="顶级菜单" /><ElOption
              v-for="menu in parentMenus"
              :key="menu.id"
              :value="menu.id"
              :label="menu.name" /></ElSelect
        ></ElFormItem>
        <ElFormItem
          label="菜单名称"
          required
          :error="submitted && !form.name.trim() ? '菜单名称不能为空' : ''"
          ><ElInput v-model="form.name" maxlength="64"
        /></ElFormItem>
        <ElFormItem
          label="所属模块"
          required
          :error="submitted && !form.module ? '所属模块不能为空' : ''"
          ><ElSelect v-model="form.module"
            ><ElOption
              v-for="item in options?.modules ?? []"
              :key="item.code"
              :value="item.code"
              :label="item.desc" /></ElSelect
          ><ElTooltip content="模块编码由后端枚举维护，目录层级通过父目录设置" placement="top"
            ><span class="help-mark" aria-label="模块说明">?</span></ElTooltip
          ></ElFormItem
        >
        <ElFormItem
          :label="directory ? '目录标识' : '路由名称'"
          required
          :error="submitted && !form.routeName.trim() ? '请填写唯一标识' : ''"
          ><ElInput
            v-model="form.routeName"
            maxlength="64"
            :placeholder="
              directory ? '例如 content-group，不对应页面路由' : '填写已在前端登记的路由名称'
            "
        /></ElFormItem>
        <ElFormItem
          v-if="!directory"
          label="路由路径"
          required
          :error="submitted && !form.routePath.trim() ? '路由路径不能为空' : ''"
          ><ElInput v-model="form.routePath" maxlength="256" placeholder="例如 /products"
        /></ElFormItem>
        <ElFormItem v-if="!directory" label="所需权限"
          ><ElSelect v-model="form.permissionCode" clearable filterable
            ><ElOption
              v-for="permission in permissions"
              :key="permission.id"
              :value="permission.code"
              :label="`${permission.name}（${permission.code}）`" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="排序值"
          ><ElInputNumber v-model="form.sortOrder" :min="0" :precision="0" /><ElTooltip
            content="数值越小越靠前，排序在同一父目录下生效"
            placement="top"
            ><span class="help-mark" aria-label="菜单排序说明">?</span></ElTooltip
          ></ElFormItem
        >
        <ElFormItem label="状态"
          ><ElSelect v-model="form.status"
            ><ElOption :value="1" label="启用" /><ElOption :value="0" label="禁用" /></ElSelect
          ><ElTooltip content="禁用父目录后，该目录下所有子菜单会一起隐藏" placement="top"
            ><span class="help-mark" aria-label="菜单状态说明">?</span></ElTooltip
          ></ElFormItem
        > </ElForm
      ><template #footer
        ><ElButton :disabled="saving" @click="dialogVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="saving" @click="submit">保存</ElButton></template
      >
    </ElDialog>
  </section>
</template>

<style scoped>
:deep(.el-form-item__content) {
  flex-wrap: nowrap;
}
:deep(.el-form-item__content > .el-select) {
  flex: 1;
  min-width: 0;
}
.help-mark {
  flex-shrink: 0;
}
</style>
