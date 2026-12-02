# 在 ChatGPT 里使用 AI Fitness

连接完成后，可以先问「列出我最近一次训练实际完成了哪些组」，再试「参考这次记录草拟下次计划，等我确认再发布」。发布后的计划会出现在训练网页里。本文面向希望用自己账号读写训练记录的部署者。首次体验可以直接打开[仓库首页](../README.md)的演示。

## 部署前准备

需要一套已初始化的 AI Fitness / Supabase、一台可以持久保存 SQLite 文件的 Node.js 主机、桥接服务的 HTTPS 域名，以及一个 Auth0 租户。桥接服务运行一个 Node 进程，执行工具时直接调用 Supabase，服务端无需配置模型 API Key。域名、主机及托管账户费用依你的服务商和用量而定。

ChatGPT 网页端的自定义 MCP 读写能力取决于订阅和工作区权限。Business 由管理员或所有者配置，Enterprise/Edu 也可以授权指定开发者。这里的安装流程是「添加自定义 MCP」，公共插件目录另有审核流程。[OpenAI 的连接与权限说明](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) · [插件发布](https://developers.openai.com/plugins/deploy/submission)

## 1. 配置两个 OAuth 客户端

下文用 `https://bridge.example.com` 代表你自己的域名。两个客户端使用同一个 Auth0 租户和用户登录方式。桥接服务将两边登录的同一个用户 ID 关联到同一份训练授权。

| 在 Auth0 中创建 | 需要填写的内容 |
| --- | --- |
| 一个 API | Identifier 填 `https://bridge.example.com/mcp`，选择 Auth0 默认 JWT 配置和 RS256 签名，添加 `fitness:read` 与 `fitness:write` 两项 API 权限。 |
| 一个 Regular Web Application 用于桥接网页 | 允许的回调地址填 `https://bridge.example.com/auth/callback`，登出地址填 `https://bridge.example.com`。其 Client ID 和 Secret 分别填入服务端的 `AUTH0_CLIENT_ID` 和 `AUTH0_CLIENT_SECRET`。 |
| 另一个 Regular Web Application 用于 ChatGPT | 使用授权码流程及 PKCE，启用同一用户登录方式；在 API 的 Application Access 中允许此客户端申请上述权限。其 Client ID 填入 `FITNESS_MCP_CLIENT_ID`。该客户端的 Secret 用于稍后配置 ChatGPT。 |

在 Auth0 租户 Settings → Advanced 开启 **Resource Parameter Compatibility Profile**，让授权客户端发出的 `resource` 与 API 的 Identifier 对上。需要保持长期登录时，在 API 开启 Allow Offline Access，也在 ChatGPT 的客户端允许 Refresh Token grant。把 **ChatGPT 设置页实际显示的 OAuth 回调地址** 完整加入该客户端的 Allowed Callback URLs。可以在第 3 步打开设置页时再补这一项。[Auth0 的 resource 配置](https://support.auth0.com/center/s/article/mcp-audience-error-with-auth0) · [Auth0 网页登录](https://auth0.com/docs/quickstart/webapp/nextjs) · [OpenAI OAuth 接入要求](https://developers.openai.com/plugins/build/auth)

## 2. 启动桥接

先按[仓库说明](../README.md)建好 Supabase 数据表和训练网页。在 Supabase 的 Authentication → URL Configuration 中，将桥接首页 `https://bridge.example.com/` 加入允许跳转地址。用于测试的训练邮箱应已在训练网页注册并能收取登录邮件。

在 Node.js 22.13 或更新版本的主机中执行：

```sh
cd fitness-plugin
cp .env.example .env.local
chmod 600 .env.local
npm ci
```

填好 `.env.local`。将 Supabase 地址和 **publishable key**、训练网页地址、桥接 origin、两个 Auth0 客户端参数替换成你自己的值。保留 `FITNESS_AUTH_MODE=auth0`。用 `openssl rand -hex 32` 生成 `AUTH0_SECRET`，用于加密浏览器会话。将 `FITNESS_CONNECTION_DB` 指向服务用户拥有的私有持久目录下的 SQLite 文件。登录令牌会保存在这个文件里，请一并保护备份。

```sh
npm test
npm run build
npm start -- --hostname 127.0.0.1 --port 3000
```

将域名指向这台主机，让 HTTPS 反向代理转发到本机 3000 端口。例如使用 Caddy 时，站点配置为：

```caddyfile
bridge.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

用浏览器或以下命令打开 OAuth 发现地址，应看到你自己的 `resource`、Auth0 `authorization_servers` 和两项权限。再将训练网页的 `VITE_FITNESS_BRIDGE_URL` 设为桥接首页并重新构建网页。

```sh
curl -fsS https://bridge.example.com/.well-known/oauth-protected-resource/mcp
```

## 3. 在 ChatGPT 添加并试用

1. 打开 ChatGPT 网页的 **Plugins → ＋ → Add custom MCP server**。名称可填 AI Fitness，Endpoint 填 `https://bridge.example.com/mcp`。
2. 选择 OAuth 和预配置客户端，填写留给 ChatGPT 的 Client ID 和 Secret。确认回调地址已加入这个客户端的允许列表，然后完成登录并检查发现的工具。授权页使用你的 Auth0 登录方式。
3. 在浏览器打开 `https://bridge.example.com/`，使用**与上一步相同的 Auth0 账号**登录，再验证自己的训练邮箱，核对关联账号并确认。每个训练账号同时只有一个有效的训练连接码，重新授权会替换此前签发的本地或云端连接码。
4. 在新对话里选择 AI Fitness，问「检查我的训练账号连接情况，然后列出最近一次训练实际完成的组」。新账号可能返回空历史。继续试「用已有动作拟一份明天的计划，先给我看」；检查草稿后说「发布这份计划」，打开训练网页核对。
5. 随时可以在桥接首页撤销云端关联。若需让已经签发的训练码在 Supabase 端也立即失效，可在训练网页的 AI 连接设置中撤销该码。当前云端关联的本地有效期为 89 天，届满后重新关联训练账号。

## 连接诊断

| 现象 | 核对位置 |
| --- | --- |
| ChatGPT 找不到工具 | 用公网 HTTPS 打开发现地址，检查 MCP URL 的 `/mcp` 路径。静态演示地址只提供网页体验。 |
| OAuth 回调被拒绝 | 逐字核对 ChatGPT 显示的回调地址、Auth0 租户/客户端和启用的授权类型。网页端回调只填入网页客户端。 |
| 工具提示重新登录或权限不足 | 检查 API Identifier 与发现文档的 `resource`、客户端 ID、已授予的 scope、资源参数开关；在 ChatGPT 重新授权。仅授予 `fitness:read` 时可读取历史，写入需要 `fitness:write`。 |
| 登录后仍显示未关联 | 核对浏览器和 ChatGPT 是否选择了同一个 Auth0 身份。连接码过期或由其他客户端重新签发后，需要重新验证训练账号。 |
| 邮件或训练请求失败 | 检查训练账号是否存在、Supabase 邮件与重定向设置、数据库脚本是否已完整执行。 |

## 已有受信网关的部署

之前使用身份网关的实例可以设置 `FITNESS_AUTH_MODE=gateway` 并沿用原来的 SQLite 文件。未设置模式的旧配置仍走网关路径。网关负责浏览器登录、回调和每次 MCP 请求的客户端及用户认证，须剥离外部请求自带的身份头，重新设置经过验证的 `oai-authenticated-user-id`、`oai-authenticated-user-email` 及与桥接一致的随机 `x-fitness-gateway-secret`（至少 32 字符）。网关还需提供 `/signin-with-chatgpt` 和 `/signout-with-chatgpt`。切换至 Auth0 后，用户需以新身份重新关联一次。

## 已关联但查询失败

如果关联页面显示已绑定，但获取历史或动作目录时出现 `1016`，先在 Supabase Dashboard 检查桥接配置的项目是否在线，并核对 Supabase URL。项目暂停时，在控制台恢复原项目，等其健康后用同一个对话再查一次。只有服务返回连接码过期或撤销时，才需要重新关联。 [Supabase 项目暂停与恢复](https://supabase.com/docs/guides/platform/free-project-pausing) · [Cloudflare 1016](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1016/)
