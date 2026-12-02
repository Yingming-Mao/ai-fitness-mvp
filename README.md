# AI Fitness

用于制定训练计划、记录力量训练和有氧运动的手机端 PWA。支持离线暂存训练组，以及通过本地 MCP 服务读取训练历史和管理计划。

## 本地运行

1. 创建一个 Supabase 项目并开通 Email OTP 登录。依次执行 `supabase/` 下的 `schema.sql`、`plans.sql`、`activities.sql`、`plan-editor.sql`、`record-editor.sql`、`agent-records.sql` 和 `custom-exercises.sql`。
2. 复制 `.env.example` 为 `.env.local`，填入自己的 Supabase URL 和 publishable key。将应用地址加入 Supabase 的认证重定向配置。
3. 使用 Node.js 22.9 或更新版本运行 `npm ci`、`npm run dev`。生产构建运行 `npm run build`，静态输出位于 `dist/`。

## ChatGPT 云端管理

通过云端桥接关联训练账号后，ChatGPT 可以直接查询训练、管理计划和补记记录。桥接服务提供授权页面及远程 MCP 入口，部署时需要配置经过验证的身份网关。参见 [云端桥接部署说明](fitness-plugin/README.md)。

## 本地 MCP

登录自己的应用后，可通过 Supabase SQL RPC `issue_fitness_agent_token` 创建当前用户的连接码。使用已登录用户的会话调用，随后运行 `npm run fitness:connect` 并按提示输入连接码。本地 MCP 客户端以项目目录为工作目录启动 `npm run mcp`。连接码可通过 `revoke_fitness_agent_token` 撤销。

`VITE_FITNESS_BRIDGE_URL` 可选，用于添加自托管的 ChatGPT 授权页面链接。将其设为已部署桥接服务的 HTTPS 地址。

## 验证

运行 `npm test` 检查离线队列和数据库规则。浏览器测试使用模拟 Supabase，运行 `npx playwright install chromium` 后执行 `npx playwright test`。

本项目使用 MIT 许可证。
