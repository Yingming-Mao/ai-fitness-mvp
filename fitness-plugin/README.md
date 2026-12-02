# AI Fitness 云端桥接

这个服务提供训练账号授权页面和远程 MCP 入口 `/mcp`。用户验证自己的训练邮箱并同意关联后，ChatGPT 可以管理训练计划、读取训练和运动历史，以及按用户要求补记和纠正记录。

## 部署

1. 按仓库根目录的说明初始化自己的 Supabase 和手机端应用。
2. 在 Node.js 22.13 或更新版本的主机上，复制 `.env.example` 为 `.env.local`。填入自己的 Supabase URL 和公开密钥、手机端 URL、桥接站点地址和 SQLite 文件路径。SQLite 所在目录应持久化并限制为服务账户可访问。使用公开密钥，切勿把 Supabase 管理密钥填入浏览器变量。
3. 配置能验证 ChatGPT 用户身份的网关。网关负责登录回调和 MCP 客户端认证，请求转发前须删除客户端提交的下列请求头，再根据已验证的会话设置它们：
   - `oai-authenticated-user-id` 和 `oai-authenticated-user-email` 使用经过验证的用户身份。
   - `x-fitness-gateway-secret` 使用部署者生成的随机共享密钥，至少 32 字符，与服务端的 `FITNESS_TRUSTED_GATEWAY_SECRET` 一致。
   - 网关须提供 `/signin-with-chatgpt` 和 `/signout-with-chatgpt`，并处理登录回调。保持浏览器请求的 Origin 与 `FITNESS_BRIDGE_ORIGIN` 一致。
4. 运行 `npm ci`、`npm run build` 和 `npm start`。让网关通过 HTTPS 对外提供授权页面及 MCP 入口。把手机端的 `VITE_FITNESS_BRIDGE_URL` 配置为桥接站点地址并重新构建。

桥接服务只信任受验证网关注入的身份，部署时需要自行提供该网关。SQLite 保存账号关联与受限训练连接令牌。请将数据库和网关密钥保存在私有部署环境中。取消关联可通过桥接授权页面完成。
