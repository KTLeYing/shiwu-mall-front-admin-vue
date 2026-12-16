# shiwu-mall-front-admin-vue

拾物商城-前端-运营管理后台（Vue生态）

## 技术栈

Vue 3、TypeScript、Vite、Vue Router、Pinia、Element Plus、Axios，使用 ESLint 和 Prettier 管理代码规范。

## 本地开发

- Node.js：`^22.18.0 || >=24.12.0`，当前开发环境为 `24.14.0`。
- 包管理器：pnpm `12.29.0`，版本记录在 `package.json` 的 `packageManager` 字段中。

在本目录打开终端：

```powershell
pnpm.cmd install
pnpm.cmd dev
```

开发地址为 <http://localhost:5173>。端口被占用时会报错，不会自动切换端口。

PowerShell 若阻止执行 `pnpm.ps1`，使用上面的 `pnpm.cmd`；在 cmd 中可以使用 `pnpm`。

## 常用命令

```powershell
pnpm.cmd lint          # 检查代码
pnpm.cmd lint:fix      # 自动修复可修复的问题
pnpm.cmd format        # 格式化代码
pnpm.cmd format:check  # 检查格式
pnpm.cmd build         # 类型检查并构建到 dist
pnpm.cmd preview       # 预览构建结果，默认 http://localhost:4173
```

## 目录说明

- `src/main.ts`：应用入口，注册 Pinia、路由并引入公共样式。
- `src/App.vue`：根组件，通过 `RouterView` 显示当前页面。
- `src/router`：路由定义。
- `src/views`：页面组件。
- `src/stores`：Pinia 状态；当前保留一个计数示例。
- `src/assets`：公共样式和资源。
- `vite.config.ts`：开发端口、路径别名等构建配置。

Element Plus 组件在页面中显式导入，样式在入口统一引入。Axios 已安装，后端地址、API 代理与请求封装留待接口联调时配置。
