# 在手机上用 AI Fitness

安装后，打开「全身力量 A」，点「开始训练」，记下一组再结束训练。回到「记录」可以看到刚刚输入的实际重量和次数。训练界面随 App 一起安装，首次打开也可以离线使用。

## Android

下载 `AI-Fitness-debug.apk`，在手机的文件管理器里打开，按系统提示允许本次安装。通过 USB 安装也可以运行 `adb install -r AI-Fitness-debug.apk`。这个包用于试用，支持 Android 7.0 及以上版本，Android System WebView 或 Chrome 内核需要 107 及以上版本。长期分发和覆盖升级时，应固定使用同一把签名密钥。

## iPhone

在自己的 iPhone 上试用，需要 Mac、完整的 Xcode 和用于签名的 Apple 账号。手机需要 iOS 16 或更高版本。从源码安装时，在项目目录运行以下命令。

```sh
npm ci
npm run mobile:sync
npm run mobile:ios
```

在 Xcode 里选 **App → Signing & Capabilities**，勾选自动签名，在 **Team** 选择自己的团队。如果默认标识符已被占用，就换成自己唯一的 Bundle Identifier。连接并信任 iPhone，按系统提示打开开发者模式，选择这台 iPhone 并点 **Run**。免费 Apple 账号可以用来在自己的设备上试用。[Apple 真机运行说明](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices)

`AI-Fitness-unsigned.ipa` 是为 iPhone 编译的未签名包，安装到真机前需要签名和相应的描述文件。`AI-Fitness-Simulator.zip` 可以在 Apple 芯片 Mac 上用 Xcode 的 iPhone 模拟器运行。先启动模拟器，解压得到 `App.app` 并拖到模拟器窗口，也可以在解压目录运行以下命令。

```sh
xcrun simctl install booted App.app
xcrun simctl launch booted io.github.yingmingmao.aifitness
```

## 用原来的训练账号，直接在 ChatGPT 里查

1. 打开 App，点「云端账号」并选择管理员提供的训练服务 JSON 文件。核对屏幕上的服务地址，再点「连接此服务」。
2. 用已关联 ChatGPT 的训练邮箱接收登录邮件。普通配置下，在这台手机上长按邮件按钮，复制尚未打开的一次性链接，回到 App 粘贴并点「验证并登录」。邮件提供数字验证码时，也可以输入验证码。已配置 App 回跳的部署支持直接点邮件按钮登录。
3. 在云端账号下记录并结束训练，等记录同步完成。打开已授权 AI Fitness 的 ChatGPT 对话，直接问「我上次器械推胸实际做了几组，每组多少公斤、几次？」。账号已关联同一服务时可以沿用现有授权。[首次连接 ChatGPT](../fitness-plugin/README.md)

本机试记和云端账号各自保存训练。想让 ChatGPT 读到一组，请在云端账号下开练。云端训练中遇到断网时，在同一设备和账号里恢复网络后可继续同步。

### 自托管服务配置

将自己的部署信息保存为 JSON 文件，并分享给该服务的用户。`supabaseUrl` 和 `publishableKey` 必填，可用 Supabase 的 publishable key 或旧版 `anon` key。`bridgeUrl` 可选，填写该部署的 ChatGPT 授权管理页面。服务端密钥应保存在服务器上。

```json
{
  "supabaseUrl": "https://YOUR_PROJECT.supabase.co",
  "publishableKey": "sb_publishable_YOUR_PUBLIC_KEY",
  "bridgeUrl": "https://YOUR_BRIDGE.example/authorize"
}
```

如需点邮件按钮直接回到 App，请将 `io.github.yingmingmao.aifitness://auth/callback` 加入该 Supabase 项目的 Auth Redirect URLs，并在配置中加入 `"nativeRedirect": true`。App 会校验本次设备发起的登录请求。训练服务的搭建步骤见[自托管指南](self-host.md)。

## 从源码生成安装包

使用 Node.js 24。运行 `npm ci` 和 `npm run mobile:sync` 后，可用 `npm run mobile:android` 打开 Android Studio，或用 `npm run mobile:ios` 打开 Xcode。Android 的构建使用 JDK 21 和 Android SDK 36。每次修改训练界面后，再次运行 `npm run mobile:sync`，两端工程就会带上新界面。

也可在 GitHub Actions 手动运行双端构建，从运行页面的 **Artifacts** 下载对应平台文件。仓库中的打包配置允许用户在安装后导入自己的训练服务。[手机 App 构建与测试](https://github.com/Yingming-Mao/ai-fitness-mvp/actions/workflows/mobile.yml)
