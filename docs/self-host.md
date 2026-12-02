# 部署自己的训练日志

在同一台设备上保存自己的计划、记录每组和导出复盘，打开[免登录训练日志](https://yingming-mao.github.io/ai-fitness-mvp/?demo=1)即可。下面的步骤会给你一份通过邮箱登录、数据存放在你自己 Supabase 项目里的训练日志。

## 1. 初始化数据库

在一个新的 Supabase 项目中打开 SQL Editor。从仓库根目录运行以下命令，打开生成的 `fitness-setup.sql`，将全部内容粘贴到 SQL Editor 并执行。脚本会把仓库中的七个迁移按依赖顺序拼在一起。

```sh
node scripts/setup-sql.mjs > fitness-setup.sql
```

数据库会创建动作目录、计划、训练场次和逐组记录，并为用户数据启用行级安全策略。可以在 Table Editor 的 `exercises` 里看到六个内置动作。

## 2. 配置网页和邮件登录

在项目根目录运行 `cp .env.example .env.local`，填入项目的 `VITE_SUPABASE_URL` 和 **publishable key**。这些值会打包到浏览器，请仅使用客户端公开密钥。`VITE_FITNESS_BRIDGE_URL` 可以先留空。

1. 在 Supabase 的 Authentication 中启用 Email 登录。网页使用邮件中的登录链接。与桥接共用时，在邮件模板中保留 Supabase 的 `{{ .ConfirmationURL }}` 登录链接，以便按桥接授权页面的提示验证。为站外用户发信须按项目配置 SMTP。[邮件模板](https://supabase.com/docs/guides/auth/auth-email-templates) · [SMTP 配置](https://supabase.com/docs/guides/auth/auth-smtp)
2. 运行 `npm ci` 和 `npm run dev`。把终端显示的本地应用地址加入 Supabase 的 Redirect URLs，例如 `http://localhost:5173/`。部署后把正式 HTTPS 地址设为 Site URL，同时加入 Redirect URLs。如果在子目录部署，包含子目录和末尾的 `/`。
3. 打开应用，输入邮箱，点击收到的登录链接。新账号可以在「新建计划」里添加动作并保存，再点「开始训练」。输入实际次数，保存一组，在「记录」中核对。

## 3. 部署与离线使用

在构建环境提供同样的 `VITE_` 变量，运行 `npm run build`，将 `dist/` 完整部署到 HTTPS 静态托管。若打开的是「免登录体验」，先检查这两个 Supabase 变量是否在**构建时**生效，以及网址是否带了 `?demo=1`。

开练后，断网仍可记录组数。看到「待同步」时保留网站数据，联网后检查同步状态。新建训练、登录和首次载入应用都需要网络。

## 连接本地 AI 客户端

1. 在已登录的训练日志里打开 **账号设置 → 本地 MCP 连接 → 生成新连接码**。同一训练账号共用一个有效码。生成新码会让此前使用旧码的本地客户端或云端桥接需要重新关联。
2. 复制连接码，在仓库根目录运行下面的命令（macOS）。其他系统可将该 64 位码作为标准输入传给 `npm run fitness:connect`。这个命令会用只读的计划查询验证连接，再将凭据写入仅当前用户可读、Git 已忽略的 `.env.agent.local`。

   ```sh
   pbpaste | npm run fitness:connect
   ```

3. 在支持 stdio MCP 的 AI 客户端添加服务器。启动命令为 `npm`，参数如下，替换成本机仓库绝对路径。`--silent` 让标准输出只传 MCP 消息。

   ```json
   ["--prefix", "/absolute/path/to/ai-fitness-mvp", "run", "--silent", "mcp"]
   ```

4. 先试「列出可用动作和最近一次训练实际完成的组数」。需要更改计划时，可以先创建草稿，核对后再要求发布。从账号设置中撤销连接码可终止该码的后续访问。

本地客户端通过标准输入输出连接到本机进程。要供 ChatGPT 网页版直接访问，请按[云端桥接说明](../fitness-plugin/README.md)部署远程 MCP 服务。
