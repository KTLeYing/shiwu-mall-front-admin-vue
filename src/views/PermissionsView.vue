<script setup lang="ts">
import { formatTableTime } from '@/utils/date-time'
import { onMounted, reactive, ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTooltip,
} from 'element-plus'
import {
  getAdminOptions,
  getPermissions,
  savePermission,
  type AdminOptions,
  type AdminPermission,
} from '@/api/management'
import { useAuthStore } from '@/stores/auth'
import { getRequestErrorMessage } from '@/utils/request'

const auth = useAuthStore()
const permissions = ref<AdminPermission[]>([])
const options = ref<AdminOptions | null>(null)
const busy = ref(false)
const saving = ref(false)
const submitted = ref(false)
const errorMessage = ref('')
const dialogVisible = ref(false)
const editing = ref<AdminPermission | null>(null)
const form = reactive({ id: '', code: '', name: '', module: '', description: '' })

/**
 * 将表格行转换为权限模型
 */
function asPermission(value: unknown): AdminPermission {
  return value as AdminPermission
}

/**
 * 将模块编码转换为中文描述
 */
function moduleDescription(code: string) {
  return options.value?.modules.find((item) => item.code === code)?.desc ?? code
}

/**
 * 查询权限编目
 */
async function load() {
  busy.value = true
  errorMessage.value = ''
  try {
    ;[permissions.value, options.value] = await Promise.all([getPermissions(), getAdminOptions()])
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    busy.value = false
  }
}

/**
 * 打开权限编辑窗口
 */
function openEditor(permission?: AdminPermission) {
  editing.value = permission ?? null
  form.id = permission?.id ?? ''
  form.code = permission?.code ?? ''
  form.name = permission?.name ?? ''
  form.module = permission?.module ?? ''
  form.description = permission?.description ?? ''
  submitted.value = false
  dialogVisible.value = true
}

/**
 * 保存权限定义
 */
async function submit() {
  submitted.value = true
  if (saving.value || !form.code.trim() || !form.name.trim() || !form.module.trim()) {
    return
  }
  saving.value = true
  try {
    await savePermission({
      ...form,
      code: form.code.trim(),
      name: form.name.trim(),
      module: form.module.trim(),
    })
    ElMessage.success('权限保存成功')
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
        <span class="section-eyebrow">PERMISSION CATALOG</span>
        <h1>权限编目</h1>
        <p class="muted">维护后端接口和前端按钮使用的权限编码</p>
      </div>
      <div class="heading-actions">
        <ElButton :loading="busy" @click="load">刷新</ElButton
        ><ElButton
          v-if="auth.user?.roleCodes.includes('SUPER_ADMIN')"
          type="primary"
          @click="openEditor()"
          >新增权限</ElButton
        >
      </div>
    </div>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon />
    <article class="surface table-surface">
      <ElTable v-loading="busy" :data="permissions" row-key="id" empty-text="暂无权限"
        ><ElTableColumn prop="name" label="权限名称" min-width="150" /><ElTableColumn
          prop="code"
          label="权限编码"
          min-width="230"
        /><ElTableColumn label="模块" width="140"
          ><template #default="{ row }">{{
            moduleDescription(row.module)
          }}</template></ElTableColumn
        ><ElTableColumn prop="description" label="说明" min-width="240" /><ElTableColumn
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
          width="90"
          fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" @click="openEditor(asPermission(row))"
              >编辑</ElButton
            ></template
          ></ElTableColumn
        ></ElTable
      >
    </article>
    <ElDialog v-model="dialogVisible" :title="editing ? '编辑权限' : '新增权限'" width="500px"
      ><ElForm label-width="90px"
        ><ElFormItem
          label="权限编码"
          required
          :error="submitted && !form.code.trim() ? '权限编码不能为空' : ''"
          ><ElInput
            v-model="form.code"
            :disabled="Boolean(editing)"
            placeholder="例如 content:article:read" /></ElFormItem
        ><ElFormItem
          label="权限名称"
          required
          :error="submitted && !form.name.trim() ? '权限名称不能为空' : ''"
          ><ElInput v-model="form.name" /></ElFormItem
        ><ElFormItem
          label="所属模块"
          required
          :error="submitted && !form.module.trim() ? '所属模块不能为空' : ''"
          ><ElSelect v-model="form.module" style="width: 100%" placeholder="请选择业务模块">
            <ElOption
              v-for="item in options?.modules ?? []"
              :key="item.code"
              :value="item.code"
              :label="item.desc + '（' + item.code + '）'"
            />
          </ElSelect>
          <ElTooltip
            content="模块编码由后端枚举统一维护，新增模块需要先扩展后端枚举"
            placement="top"
          >
            <span class="help-mark" aria-label="模块说明">?</span>
          </ElTooltip> </ElFormItem
        ><ElFormItem label="权限描述"
          ><ElInput v-model="form.description" type="textarea" /></ElFormItem></ElForm
      ><template #footer
        ><ElButton @click="dialogVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="saving" @click="submit">保存</ElButton></template
      ></ElDialog
    >
  </section>
</template>
