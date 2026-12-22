# 中文技术社区首发稿（Linux.do / V2EX 分享创造）

> 发布节奏：与 Show HN 错开 2–3 天，由创始人真人账号发布。
> 调性：技术与安全架构复盘为主、克制坦诚、零广告腔；直接回应「手机握有电脑终端权限不敢用闭源 App」和「官方 Web 远程在 iOS Safari / 公网 / 推送上的痛点」。
> 注意：配图/短视频可直接复用 `site/public/_/media/approve.mp4`（1.1 真机录屏，无多余图标）或转成 GIF，并在文中明确写清 `Rowel (rowel.novabox.ai / github.com/0x5446/rowel)` 避免与同名 `rowel.app` 混淆。

---

## 一、V2EX（节点：分享创造 `/go/create`）

### 标题

```
给 DeepSeek Harness (dsh) 写了个全栈 MIT 开源 + 端到端加密的原生 iOS 遥控器 Rowel（已上国区 App Store + 北京中继）
```

### 正文

```markdown
先说为什么会造这个轮子：

平时在电脑上跑 DeepSeek Harness (`dsh`) 写代码，最常遇到的挫败不是 Agent 跑挂了，而是离开工位 40 分钟回来发现它第 2 分钟就停住了——卡在一条 `bash` / 写文件权限审批上等你点允许。

后来 `dsh` 生态里陆续有了官方 Web 远程、飞书/TG 机器人和几款第三方手机 App，但我自己用下来一直有两个迈不过去的坎：

1. **权限与信任**：配对后的手机实质上拥有你电脑完整的终端执行权限（能跑命令、读写文件）。把这把钥匙交给一个闭源的客户端或明文经过第三方 IM 服务器，心里实在不踏实；
2. **公网与锁屏唤醒**：官方 Web 远程在公网得自己折腾内网穿透，没有锁屏推送，在 iOS Safari/PWA 里也常遇到键盘遮挡或重连问题；IM 机器人看长 diff、思考过程、Tool Trace 和排队中途插队（steer）体验都很别扭。

所以我自己写了 **Rowel**（官网：https://rowel.novabox.ai ，仓库：https://github.com/0x5446/rowel ），目前已经迭代到 **1.1.2**，刚刚把 ICP 备案和国区 App Store、国内北京中继全链路跑通，发出来给同样在用 `dsh` 的 V 友试用和拍砖。

### 做了哪些架构取舍

- **100% MIT 全栈开源可审计**：iOS 客户端（Swift/SwiftUI）、电脑端伴侣/插件（TypeScript，支持 macOS & Linux）、两套中继（Cloudflare Workers DO + 自建 Node 版）以及通信协议全在同一个仓库。
- **结构性端到端加密（中继读不到明文）**：手机和电脑直接跑 `Noise_IK_25519_ChaChaPoly_SHA256` 握手，两端只用系统原生密码库（iOS `CryptoKit` + Node `node:crypto`，零第三方加密依赖），TypeScript 和 Swift 两端用确定性测试向量逐字节对齐；仓库里甚至有一条字面叫 `the relay only ever sees ciphertext` 的端到端抓包测试，只要中继里出现方法名、会话 ID 或标题就报错。
- **零内容锁屏推送（国内外双中继开箱即用）**：当 `dsh` 停下来等审批时，中继发一条固定文案的 APNs 推送（`"Your agent is waiting on you"` + 机器名），**不携带任何代码或问题明文**；点开通知后手机再走加密隧道直接向电脑拉取完整命令和 diff。同 Wi-Fi 下默认局域网直连，会话不经过中继。
- **为手机重写的原生交互**：流式输出限频防卡死、完整 diff 与工具卡片、Step Trace、上下文与 Token 费用分布、白板拍照直传、排队消息中途一键 `steer` 插队、Face ID 冷启动锁屏。
- **零账号，不收集任何数据**：无需注册，终端扫码即连；不信任托管中继的话 `relay/` 就是单进程 Node，可自建（唯一代价是自建中继无法签发开发者 APNs 推送）。

### 国内 3 行命令上手（macOS / Linux 均支持，需 Node 22+ 与 dsh 0.2+）

```sh
npm config set registry https://registry.npmmirror.com
dsh plugin add @rowel/bridle-plugin    # 装完重启 dsh
npx @rowel/bridle relay cn             # 切到北京合规中继 wss://relay.maodou.me（含推送），再重启 dsh
npx @rowel/bridle pair                 # 打印配对二维码
```

（如果没有 `pnpm`，也可以用独立安装脚本：`curl -fsSL https://rowel.novabox.ai/install | sh`，再 `bridle plugin install && bridle relay cn && bridle pair`。）

iOS 端直接在**中国大陆 App Store 免费下载**（备案号 `京ICP备2025126012号-3A`）：
https://apps.apple.com/app/id6807263060?ct=v2ex

### 坦诚说清目前的短板（避坑）

1. **目前只支持 DeepSeek Harness (`dsh` 0.2+ / 0.3)**，不支持 Claude Code / Codex / Cursor（因为是直接对接 `dsh` 原生事件流与队列投影，不是包壳终端）。
2. **仅支持 iPhone（iOS 17+）**，暂不支持 iPad 和 Android；App 界面目前是英文。
3. **中继仍能看到元数据**（deviceId、机器显示名、IP、连接时序与字节数、振铃时的 APNs token），具体范围全部公开写在 `SECURITY.md` 和 https://rowel.novabox.ai/privacy 里。
4. 手机端删除机器不会影响电脑端信任，真正撤销权限必须在电脑上执行 `bridle revoke <prefix>`。

欢迎各位安全向、iOS 向、以及正在重度用 `dsh` 的朋友提 Issue 或直接在这帖里拷打架构与体验。
```

---

## 二、Linux.do（开发调优 / 开源分享版块）

### 标题

```
【开源自荐】Rowel：全栈 MIT + Noise IK 端到端加密的 DeepSeek Harness (dsh) 原生 iOS 遥控器（支持 macOS/Linux + 国内北京中继直连）
```

### 正文调整点（在 V2EX 版本基础上做 3 处针对 Linux.do 的微调）

1. **App Store 归因链接改为 `?ct=linuxdo`**：`https://apps.apple.com/app/id6807263060?ct=linuxdo`
2. **突出 Linux 服务器 / 工作站场景**：
   - 在上手命令下方补一行：
     > 如果你的 `dsh` 跑在无图形界面的 Linux 服务器上，终端不方便扫二维码时可以直接用 `npx @rowel/bridle pair --code`（生成 8 位一次性短码，在电脑终端核对手机指纹后确认放行）或 `--link` 打印原始链接；常驻后台支持 `bridle service install`（Linux 下自动写 `systemd --user`）。
3. **增加一段「为什么不做成套壳 SSH / IM 机器人」的技术对比小节**（Linux.do 读者极吃深度架构取舍）：
   - 套壳 SSH：在手机竖屏上看流式 Markdown、折叠 Reasoning、长 diff 审批体验极差，且断网重连容易丢状态；
   - IM 机器人（飞书 / Telegram / QQ）：免装 App 很香，但所有代码片段和审批内容都会明文经过 IM 服务器，而且很难做实时 `steer` 插队与 Tool Trace；
   - Rowel 直接消费 `dsh` 的 append-only 事件日志 + projection 流，在手机端纯函数折叠渲染（文档 `docs/fold.md` 全中文开源），断网重连全量快照恢复、零状态丢失。
