# 拾物商城运营管理后台

Vue 3 + TypeScript + Vite + Element Plus + Pinia + Vue Router + Axios

## 当前功能

- 管理员登录、退出、刷新恢复身份和独立会话
- 后台布局、服务端菜单与静态路由白名单
- 真实工作台统计、管理员分页、账号启停
- 超级管理员专属的后台用户新增、角色授权、权限编目、菜单管理、操作审计、403 和 404 页面
- 根据服务端权限编码控制页面与按钮，所有操作仍由后端独立校验

密码重置仍安排在后续迭代；后台账号新增、角色授权、角色权限、权限编目和菜单维护均由超级管理员专属页面提供

## 启动

在本目录打开 PowerShell：

```powershell
pnpm.cmd install
pnpm.cmd dev
```

默认地址为 [http://localhost:5173](http://localhost:5173)，端口被占用时不会自动切换；停止服务按 Ctrl + C

后台账号由后端初始化或后续管理功能创建，本端没有公开注册入口；MySQL、Redis 及初始化凭据配置见同级 `shiwu-mall-backend/README.md`

## 初始角色

| 角色                     | 默认权限                                             |
| ------------------------ | ---------------------------------------------------- |
| 运营人员 `OPERATOR`      | 工作台                                               |
| 普通管理员 `ADMIN`       | 工作台、管理员列表                                   |
| 超级管理员 `SUPER_ADMIN` | 全部本期功能，包含账号启停、角色授权、权限和菜单维护 |

前端不按角色名或等级授权，仅精确匹配 `permissionCodes`：

- `workbench:read`：工作台
- `admin:user:read`：管理员列表
- `admin:user:status`：账号启停
- `admin:role:read`：角色权限页

角色、权限、菜单的写操作由后端再次校验当前会话的 `SUPER_ADMIN` 角色，不能仅依赖前端按钮隐藏

普通管理员能查看列表但看不到启停按钮；超管不能禁用自己，最后可用超管由后端并发保护

## 页面与路由

| 路径           | 页面       | 所需权限          |
| -------------- | ---------- | ----------------- |
| `/login`       | 登录       | 允许匿名          |
| `/`            | 工作台     | `workbench:read`  |
| `/accounts`    | 管理员账号 | `admin:user:read` |
| `/roles`       | 角色权限   | `admin:role:read` |
| `/permissions` | 权限编目   | `admin:role:read` |
| `/menus`       | 菜单管理   | `admin:role:read` |
| `/403`         | 无权限提示 | 已登录            |
| 其他路径       | 页面未找到 | 已登录            |

路由组件在前端代码中登记，后端菜单只提供路由标识与展示信息；不会根据服务端返回的任意组件路径加载代码

菜单过滤会再次核对当前权限并使用本地路由路径；隐藏按钮不代表后端授权，直接调用接口也必须满足后端权限要求

## API 代理与会话

`.env.development` 默认配置：

```dotenv
API_PROXY_TARGET=http://127.0.0.1:8080
```

需要其他端口时使用 Git 忽略的 `.env.development.local` 覆盖并重启 Vite；浏览器通过当前域名请求 `/api/admin/...`，Vite 原样转发

Axios 的 `baseURL` 为 `/api/admin`，与 H5 的 `/api/h5` 请求实例、CSRF 状态、Cookie 和会话完全分开

页面启动先获取 `GET /auth/csrf`，再合并恢复 `/auth/me` 和 `/auth/menus`；登录后刷新 Token 和身份，写请求统一携带 CSRF，不自动重放

未登录或身份失效统一清理当前端状态并前往登录页；无权限只提示 403；返回地址仅允许本应用已登记路径，不接受外部 URL

服务端确认切换账号后立即清除旧权限，后续网络错误不能留下上一账号的可操作状态；初始化期间显示加载提示

## 主要代码

| 路径                           | 职责                                           |
| ------------------------------ | ---------------------------------------------- |
| `src/utils/session-client.ts`  | CSRF、独立会话请求、失效和竞态处理             |
| `src/utils/authorization.ts`   | 精确权限与菜单白名单                           |
| `src/utils/auth-navigation.ts` | 安全返回地址                                   |
| `src/api/auth.ts`              | 登录、身份、菜单与退出                         |
| `src/api/management.ts`        | 工作台、账号、角色、权限和菜单 API             |
| `src/stores/auth.ts`           | 当前管理员、角色、权限和菜单                   |
| `src/router/index.ts`          | 认证与权限路由守卫                             |
| `src/layouts/AdminLayout.vue`  | 菜单、页头和退出                               |
| `src/views`                    | 登录、工作台、管理员、角色、权限、菜单及错误页 |

`code` 使用整数，`0` 成功、非零失败、`-1` 系统异常，页面只展示业务或可理解的网络提示，请求编号保留在响应与错误对象中供内部排查；不在 localStorage 保存密码、会话 ID 或权限快照

## 检查命令

```powershell
pnpm.cmd test
pnpm.cmd lint
pnpm.cmd build
pnpm.cmd format:check
```

测试覆盖独立 CSRF、并发身份恢复、精确权限、菜单白名单、站内返回地址、迟到 401 和账号切换失败；浏览器还需配合真实后端检查各角色可见功能

生产环境提供静态资源与同源 API 代理，后端启用 HTTPS Secure Cookie，并由部署配置管理数据库及初始化凭据
