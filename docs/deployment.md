# 部署

**两个域名，故意分开的**：

| 域名 | 是什么 |
|---|---|
| `rowel-relay.novabox.ai` | Relay。app 和 Bridle 拨的就是这个，别的什么都没有 |
| `rowel.novabox.ai` | 官网（单页 + 隐私页，`/help` `/get` 跳转）+ `/install` 重定向。**不承载任何中继路径** |

曾经还有第三个：`rowel-relay-standby.novabox.ai`，北京一台 ECS 上的 Node relay，经 Cloudflare Tunnel 挂出来当备用。2026-09-30 下线并删掉了 DNS 与隧道：它在 Cloudflare 后面，Cloudflare 出事它也不通，算不上独立的故障切换；客户端也从没指向过它。

它们共用过一天同一个域名，那是个错误：站点是公开营销页，Relay 是基础设施，而 Cloudflare 的每一项控制（缓存规则、WAF 规则、"我正被攻击"开关）都是**按主机名生效的**。一条冲着页面去的规则会连 Relay 一起命中，而 Relay 是不能挂的那一半。共用还意味着任一侧的 Worker 写出 `/*` 路由就能把另一侧整个吞掉。

`e2e/tests/site.test.js` 有一条专门盯这个：站点域名上的 `/healthz`、`/v1/*` 必须是 404。

`novabox.ai` 现状（2026-08-15 查）：

| 项 | 值 |
|---|---|
| 注册商 | GoDaddy |
| DNS | Cloudflare（`cameron.ns.cloudflare.com` / `mina.ns.cloudflare.com`） |
| 邮件 | Cloudflare Email Routing |
| 根域 | 没有 A 记录，没在跑网站 |
| 已用子域 | 没有（www / api / app / relay / docs 全空） |
| 到期 | 2026-10-07 |

三样东西要上线：Relay、DNS 记录、iOS app。**前两样已经上线**（2026-08-15），第三样卡在 Apple 那边。

## 当前生产部署

没有自己的主机，两样都是 Cloudflare Worker：

| 项 | 值 |
|---|---|
| `rowel-relay.novabox.ai` | Worker `rowel-relay`（`relay-worker/`，custom domain），Durable Objects，SQLite 后端存储，`observability` 关 |
| `rowel.novabox.ai` | Worker `rowel-site`（`site/`，custom domain），纯静态资源，无源站 |

站点那个域名按路径分：

| 路径 | 谁在服务 | 为什么 |
|---|---|---|
| `/`、`/privacy`、`/_/*` | 静态资源，跑在边缘 | 无源站。Relay 挂了隐私页不能跟着挂，App Store 审核会去拉那个链接 |
| `/help`、`/get` | `site/public/_redirects`，301 到 `/#help`、`/#get` | 旧页面地址，app 帮助按钮、App Store 支持 URL、CLI 还在用 |
| `/install` | `site/public/_redirects`，302 → GitHub raw | 中继和安装链路必须是两个信任域 |

站点绑的是整个 `rowel.novabox.ai`（custom domain），这个域名上没有别的东西；`/install` 是 `_redirects` 里的一行，随站点部署。

验证方式是 `e2e/tests/deployed.test.js`，它打的是真实公网地址而不是进程内的 Relay：

```sh
ROWEL_E2E_RELAY_URL=wss://rowel-relay.novabox.ai npm run build && \
  node --test e2e/tests/deployed.test.js

# 或者跑一致性套件打线上地址：
npm run conformance:deployed
```

没有这个环境变量它会跳过。**别把它从 CI 里删掉再指望别的测试能替代它**——其余 e2e 全跑在 loopback 上，隧道拒绝 WebSocket 升级、代理把流缓冲成没用、容量上限设错，这几种它们一个都发现不了。

---

## 1. Relay

本节讲 Node relay（`relay/`）：自建和测试用的实现。线上跑的是 `relay-worker/`，它的状态写在 SQLite 后端的 Durable Object 存储里（`exchange.ts` 的 `MachineRow`/`OfferSlots`、`pair-code.ts` 的 `HeldOffer`），见 §1.6 的差异表。

Node relay **没有持久内容，但有连接撮合状态**。它不存数据库、不存明文、没有配置文件，全部配置来自环境变量——但设备、线路、待领短码都在进程内存里（`registry.ts` / `offers.ts`）。它往 stdout 打上下线日志（含机器名和 deviceId）。

这个区别在部署时是全部：**进程退出会断掉每一条在线连接，并丢掉所有待领短码。**

### 跑起来

```sh
npm install
npm run build
PORT=8787 node relay/lib/main.js
```

| 环境变量 | 默认 | 说明 |
|---|---|---|
| `PORT` | `8787` | 监听端口 |
| `HOST` | `0.0.0.0` | 监听地址 |
| `ROWEL_INSTALL_SCRIPT` | 不设（关闭） | 指向一个文件，`/install` 才返回它 |

### 路由

| 方法 | 路径 | 用途 |
|---|---|---|
| `GET` | `/healthz` | 健康检查，给负载均衡用 |
| `GET` | `/install` | 安装脚本，**默认关闭**，仅自托管时可开 |
| `GET` | `/v1/machine/<deviceId>` | 这台机器现在在不在线 |
| `POST` | `/v1/pair/offer` | Bridle 挂一个短码邀请 |
| `GET` | `/v1/pair/claim?code=…` | app 用短码换配对载荷 |
| `WS` | `/v1/bridle` | Bridle 的常连 |
| `WS` | `/v1/app` | app 的连接 |

`/install` 这条路由**默认关闭**（不设 `ROWEL_INSTALL_SCRIPT`）。

它存在是给自托管的人用的——自己跑一套时，一个域名一次部署确实省事。但**官方部署不开它**：把安装脚本和公网中继放在同一个部署单元，等于把一次中继入侵放大成对所有新用户的供应链投毒。官方的安装脚本从仓库直接取（§2）。

### 前面要放 TLS

Relay 自己不做 TLS。放在 Caddy / nginx / 云厂商的 LB 后面，证书交给它们。

Caddy 够用，两行：

```
rowel.novabox.ai {
	reverse_proxy 127.0.0.1:8787
}
```

WebSocket 不用额外配置，Caddy 默认透传 upgrade。

### 走 Cloudflare（novabox.ai 已经在上面）

DNS 在 Cloudflare，所以最省事的两条路：

**A. 有公网机器** —— A 记录 `rowel` 指向那台机器，橙云（proxied）打开。Cloudflare 的代理支持 WebSocket，不用额外开关。源站上放 Caddy 或者直接让 Cloudflare 回源到 8787。

**B. Cloudflare Tunnel** —— 北京那台（已下线）当年用的是这条。理由见下面的备案一节；简单说是：这台机器在中国大陆，备案这条路对 `.ai` 是死的，隧道让执法链条够不着。**注意这是"够不着"，不是"不适用"**——早先这里写的是"不监听公网端口就不构成对外提供服务"，那句话是错的。

```sh
cloudflared tunnel login                      # 浏览器授权，写出 ~/.cloudflared/cert.pem
cloudflared tunnel create rowel-relay
cloudflared tunnel route dns rowel-relay rowel.novabox.ai
sudo cloudflared service install              # 读 /etc/cloudflared/config.yml
```

`config.yml` 里配 ingress（`rowel.novabox.ai` → `http://127.0.0.1:8787`，兜底 `http_status:404`）。

**为什么用本地管理的隧道而不是面板管理的**：面板管理需要写 `PUT /accounts/*/cfd_tunnel/*/configurations`，而 Cloudflare 的 WAF 会拦掉从 dashboard 会话发出的程序化写请求（403 + "Attention Required" 页面），Zero Trust 那套 UI 又要先走 onboarding。`cloudflared tunnel login` 拿到的 `cert.pem` 直接带 DNS 写权限，一条命令建记录，绕开这两处。配置在 `/etc/cloudflared/config.yml` 里也更容易和仓库对上。

两条路都要注意的：

- **心跳 25 秒**，比 Cloudflare 的 WebSocket 空闲超时（100 秒）短得多，连接不会被中途掐掉。
- **单帧上限 32 MiB**，且这不是本机的选择——它是路径上最小的那个天花板（Cloudflare Worker 接收消息的硬限制）。Node relay 本可以更大，但一个 Bridle 不应该因为拨到哪个 relay 而表现不同。
- **超限的表现是断链，不是报错**。每一层 WebSocket 都用 1009 关掉整条连接来执行这个限制，没有可捕获的单请求失败。没有防护的话，结果是隧道掉线→重连→重新打开→再收到同一个大帧→再掉，无限循环，而且哪一层都说不出原因。两层防护：
  1. **Bridle 写之前量一次**（`MAX_FRAME_BYTES`，按线上字节算：明文加 Noise 的 16 字节标签和 Relay 的 5 字节 mux 头）。超限的一元调用答成 `too-large`；超限的流 item 让 Bridle 在 dsh 那边取消这条流，并给手机回这条流的 `too-large`；dsh 的流错误本身超限时改发一个简短的 `too-large`。只失败这一个调用或这一条流，隧道不动（`docs/protocol.md` §4.5）。
  2. **app 收到 `too-large` 就把消息数减半重开**。会话快照（`session/follow`）和向上翻页（`session/page`）都按*消息数*分页，而一条消息可以带着几 MB 的工具输出，页的字节数没有上限。这不是绕路，小页正是 `maxMessages` 的用途。没有分页参数的调用（`$export`、`session/list`）只能走第 1 层。
- **不要开 Cloudflare 的缓存规则去缓存 `/v1/*`**。短码是一次性的，缓存住等于把它变成可重放的。`/install` 那条已经自己带了 `max-age=300`。

### 内建的限制

这些是硬编码的，不是配置项——它们是协议的一部分，调松了会让滥用变便宜：

| 限制 | 值 | 为什么 |
|---|---|---|
| 单帧最大 | 32 MiB | 路径上最小的天花板。附件走 base64 涨 4/3，所以原始文件约 24 MiB 以内安全 |
| 注册超时 | 15 秒 | Bridle 连上后必须在这个时间内签名证明身份 |
| 心跳 | 25 秒 | 比常见的 60 秒空闲超时短，穿得过大多数中间设备 |
| 每台机器的并发线路 | 8 | 一个人的几部设备够用，僵尸线路堆不起来 |
| 每设备待领短码 | 3 | 反复 `bridle pair` 不会把短码空间填满 |
| 短码有效期上限 | 15 分钟 | Bridle 请求更长也会被砍到这个值 |

全局上限是**容量而非协议**，所以可配，默认保守：

| 环境变量 | 默认 | 说明 |
|---|---|---|
| `ROWEL_MAX_MACHINES` | 1000 | 机器身份就是一对密钥，谁都能造一万个。没有全局上限，这个免费中继就是别人出钱的通用加密转发器 |
| `ROWEL_MAX_CIRCUITS` | 4000 | 很多机器各开几条时的内存兜底 |

按每连接约 40 KB 估：1000 台机器 + 4000 条线路 ≈ 200 MB，一台 1 GB 的小机器扛得住。**机器更大就往上调，不要留着默认值假装容量更大。**

全局上限是**硬拒绝**而不是软降级：降级的中继让所有人一起变慢，拒绝一台只让一台失败。已连接的机器重连**不受**上限影响——把正在用的人挤掉是错的那一半。

另有按调用方的令牌桶限流（允许一个突发，然后必须等）。claim、手机接入、Bridle 接入三类各用各的桶——同一个家庭出口地址后面的 Mac 和手机，不会因为手机输错几次短码就耗光 Bridle 的重连额度。Worker 另对每台机器的 `Wake` 限速（突发 5 次，之后约每 6 秒 1 次）：注册一个 Bridle 只需要自己生成一把密钥，不限速就等于任何人都能对已知的 token 刷时效性通知，还会烧掉这个部署的 APNs 额度。

### 容量

一条线路 = 两个 WebSocket + 一个转发循环，没有解析、没有落盘。瓶颈是文件描述符和带宽，不是 CPU。单进程扛几千条线路没问题。

### 升级：排空，不要重启

单实例阶段用双进程切换：

1. 新进程起在另一个端口，`/healthz` 通过
2. 旧进程停止接受新线路（关掉它的 upgrade 处理）
3. 等已有线路自然结束，或到超时上限
4. 切流量，关旧进程

客户端会自动重连，重新打开各条流并拿到新的基线（dsh 的流不续传，app 本来就靠重开收敛，`docs/protocol.md` §4.5）——但**待领短码不会迁移**，升级窗口内正在配对的人要重新拿一个码。这是可接受的，只要升级不在高峰。

**不做这个的后果**：每次部署都把所有在线的手机同时踢下去，一起重连、一起重开流、一起拉快照。

### 横向扩展：现在做不到，原因要说清楚

Node relay 按 deviceId 在**进程内存**里撮合两条 socket，app 和 Bridle 必须落到同一个进程。（线上的 Worker 用 Exchange 这个 Durable Object 做设备目录，已经解决了这个问题。）

早期文档建议"按 deviceId 做一致性哈希的 L4 分流"。**那行不通**：Bridle 建连时 URL 里没有 deviceId，它在 WebSocket 建立**之后**的注册消息里，四层负载均衡在建连时拿不到。

要真的多实例，得二选一：

- **把路由键放进建连请求**（URL 查询参数或子域名），代理据此分流，Bridle 随后再用签名证明这个键确实是它的
- **共享设备目录**（Redis 之类），实例间转发

两者都是真实工作量。**在有真实负载之前，跑一个实例并把排空做对，比提前分片更诚实。**

### 它拿不到什么

Relay 看不到明文、看不到你的 dsh 地址、看不到会话内容。它知道的是：deviceId、明文机器名、Bridle 版本、IP、哪条线路何时建立、字节数与时序；振铃时的 device token；短码配对时持有的 bundle（公钥、局域网地址）。

内容看不到不是承诺，是结构上做不到——加密在 Bridle 和 app 之间，Relay 只有密文。`e2e/tests/security.test.js` 里的 `the relay only ever sees ciphertext` 盯着这一条（在本机有 dsh 时跑，打 Node relay，不在 CI 里）。

---

## 1.5 ICP 备案：现状是"违规但够不着"，不是"不适用"

这一节存在的原因是**上一版文档在这里写错了**，而错的方式很典型：把云厂商帮助文档的口径当成了法规口径。留着这段，是因为下一个人多半会犯同一个错。

### 法条怎么说

《非经营性互联网信息服务备案管理办法》（信产部令 33 号）第五条的触发要件是：

> **在中华人民共和国境内的组织或个人**，利用通过互联网域名访问的网站……提供非经营性互联网信息服务

要件是**境内主体 + 域名可访问的网站 + 提供信息服务**。条文里**没有"服务器在境内"这几个字**。域名在境内主体名下、站点公网可达，字面上就落进去了——机器监听哪个地址不改变这一点。

阿里云帮助文档里那句"域名解析至中国内地服务器并开通 Web 访问"是**云厂商自己的判定口径**，用来决定它要不要替你阻断，不是法规的构成要件。把两者当成一回事是上一版的错误。

### 为什么 `.ai` 让备案变成不可能

不是"麻烦"，是路径根本不存在：

- `.ai` 不在工信部批复的可备案顶级域清单里（工信部「中国互联网域名体系」只列 CN 体系；阿里云核验要求附录也不含 `.ai`）
- 依据是工信部信管〔2017〕264 号：2018-01-01 起新增备案的顶级域必须经批复
- 另一道锁：注册商也须是工信部批复机构，GoDaddy 不在列

### 为什么现在没事

备案的强制执行靠**境内接入服务提供者代为核查与阻断**（264 号文），而阻断作用在**入站** HTTP Host / TLS SNI 上。这套机制看不见当前架构：域名解析到 Cloudflare 的 Anycast IP，阿里云侧只有一条出站加密长连接，没有入站 80/443，没有 Host 可查。

调研没有找到任何一手案例是"因跑 cloudflared 出站隧道被阿里云关停"。找到的关停案例都是：违规内容、挖矿、未备案域名解析到内地 IP 且走 80/443。

### 真实风险在别处

按严重度排：

1. **中国区 App Store 上架强校验 ICP 备案号**（苹果 2023-09 起；2024-04 起还校验 App 名称与工信部记录一致）。`.ai` 无法备案 ⇒ **这个域名下的产品上不了中国区**。

   换个可备案域名是必要条件，不是充分条件。备案是**通过境内接入服务商**办理的，所以中国区版本要凑齐三样：可备案域名（`.com` / `.cn`，注册商也须在工信部批复名单里）、境内备案主体、以及**跑在境内服务器上的服务**——最后这条意味着不能指向境外 Relay。再加上 App 备案。

   所以中国区不是"改个域名指向"，是**另一套部署**：境内 Relay + 另一个域名 + 独立备案。好在它和现在这套不冲突——Bridle 和 app 代码不变，变的只是 app 里那一个 relay 地址（`ios/Rowel/Net/RelayDirectory.swift` 的 `defaultRelayURL`，以及 `bridle/src/identity.ts` 的 `DEFAULT_RELAY_URL`）。真要做的时候按 §1.5 这一节重新评估一遍，不要照抄现在这套的结论。
2. **被动牵连停机**：他人把未备案域名解析到这台 ECS 的公网 IP，触发平台巡检直接停机。跟我们怎么部署无关，纯看运气，有真实案例。
3. **配合调查时无法自证**：一台境内机器跑端到端加密中继、拿不出明文、没有日志。真被问到时，解释成本远高于备案本身。
4. 备案罚则本身（33 号令：责令改正 + 1 万元罚款）——需要管局立案，常规入口是接入商转达，而那条链断了。

### 决定（2026-08-15）

**维持现状**，明确接受上述灰色状态。评估过的替代方案：

| 方案 | 边际成本 | 状态 |
|---|---|---|
| 现状：北京 ECS + CF Tunnel | ¥0（机器已存在） | **采用** |
| 境外 VPS（香港/新加坡） | ¥24/月起 | 未采用。合规干净，且中国用户少一跳折返 |
| Cloudflare Workers + Durable Objects，无源站 | ¥0（免费版：10 万请求/天、13,000 GB-s/天；入站 WS 消息 20:1 折算；休眠连接不计时长） | 未采用。免费额度对个人量级绰绰有余，但 Relay 要按 Hibernation API 重写，绑死 Cloudflare。单帧上限本来就已经按它的 32 MiB 对齐了，所以这一条不再是迁移的代价 |
| 老实备案 | — | 不可行，`.ai` 出局 |

**扩大规模前重新评估这一节。**上面的风险评估建立在"个人、小流量、不公开推广"之上；有真实用户之后每一条的概率都变。

**后续**：2026-08 Relay 迁到了上表第三行（Cloudflare Workers + Durable Objects），北京 ECS 先降为备用，2026-09-30 下线。境内已经没有我们的机器，上面第 2、3 条风险随之不再适用；第 1 条（中国区 App Store 要备案号）仍然成立。

### 中国大陆 Relay（2026-12-03 上线）

上面第 1 条的解法落地了：**可备案域名 + 境内主体 + 境内服务**三样凑齐。

| 项 | 值 |
|---|---|
| 主体 | 北京瞳聆智能科技有限公司，京ICP备2025126012号；网站 maodou.me 为 -2 |
| 地址 | `wss://relay.maodou.me`（maodou.me 的 `*` 泛解析已指向这台机器） |
| 机器 | 阿里云北京 ECS `ali-bj-01`（39.107.254.206，Ubuntu 26.04），与 Lingome 共用 |
| 进程 | systemd `rowel-relay`（`deploy/relay.service` + 覆盖 `/etc/systemd/system/rowel-relay.service.d/china.conf`：Node 用 `/opt/node24`，环境读 `/etc/rowel/relay.env`），只听 127.0.0.1:8787 |
| TLS | Caddy（apt 2.6.2），`/etc/caddy/Caddyfile` 反代到 8787，Let's Encrypt 自动续期；安全组本来就放行 80/443 |
| maodou.me 首页 | 同一个 Caddyfile 用 `/var/www/maodou/index.html` 服务 `maodou.me`、`www.maodou.me`：只有公司名、Rowel 链接和页脚备案号（链到 beian.miit.gov.cn）。备案要求主体下已备案网站可访问，此前 maodou.me 打不开。是占位页，正式官网替换这个文件即可 |
| 同机的 Lingome | `lingome.service` 在 :8790，`PUBLIC_URL=https://lingome.maodou.me`，目前没有对外入口。要上线就在 Caddyfile 加 `lingome.maodou.me { reverse_proxy 127.0.0.1:8790 }` 再 `systemctl reload caddy`；Caddy 现在独占 80/443，别另起一个监听它们的进程 |
| App 备案 | 订单 2032896617402（App 名称 Rowel，iOS，接入 relay.maodou.me）2026-12-03 提交；2026-12-11 北京管局审核通过，App 备案号 **`京ICP备2025126012号-3A`** |
| 推送 | 配了 APNs 密钥（key id 8RJFJBVZXF，`/etc/rowel/apns.p8`，属主 root:rowel 0640），从北京到 APNs 已验证可达 |
| 每日检查 | `deployed.yml` 对它跑同一套 `deployed.test.js` |

**部署/升级**（代码在本机打包上传，依赖走 npmmirror——境内拉 GitHub 和 npm 官方源都不可靠）：

```sh
git archive --format=tar HEAD | gzip > /tmp/rowel-src.tgz
scp /tmp/rowel-src.tgz deploy/install-relay.sh ali-bj-01:/tmp/
ssh ali-bj-01 'sudo env PATH=/opt/node24/bin:$PATH npm_config_registry=https://registry.npmmirror.com ROWEL_TARBALL=/tmp/rowel-src.tgz bash /tmp/install-relay.sh'
```

**谁用它**：Mac 在中国大陆的人执行 `bridle relay cn`（Bridle 0.2.4 起），机器改到这里注册；扫码配对的链接自带 relay 地址，app 跟着走；手输短码时 app 同时问两个 relay（`RelayDirectory.claimAnywhere`）。默认永远是全球 relay——不按网络位置自动切换，免得境外用户的元数据被悄悄送进境内机器。

**还差的**：2026-12-11 已完成：App 备案号 `京ICP备2025126012号-3A` 已下发并填入 App Store Connect（App Compliance），中国大陆区域已开启（`CHN: available=true, PROCESSING_TO_AVAILABLE`），`1.1.1`（build `245`，含 dsh 0.2.2+ 队列实时同步修复、`zh-Hans` 本地化与备案名 `Rowel`）已提交 App Review（`WAITING_FOR_REVIEW`）。接下来等苹果审核与 CHN 区生效（若审核中问及 AIGC 声明再据实说明 Rowel 仅为用户本机 `dsh` 的加密遥控器、自身不提供生成式 AI 服务）。

---

## 1.6 Node relay 与 Worker 的差异

线上的 `rowel-relay.novabox.ai` 是 Cloudflare Worker（`relay-worker/`）。`relay/` 里的 Node relay 是本地与 e2e 测试用的 relay、也是自建 relay 的参考实现；它没有公开部署（北京那台备用已于 2026-09-30 下线，见文首）。

**推送：配了 APNs 密钥才发。**Node relay 读 `ROWEL_APNS_KEY`（或 `ROWEL_APNS_KEY_FILE`）、`ROWEL_APNS_KEY_ID`、`ROWEL_APNS_TEAM_ID`、`ROWEL_APNS_TOPIC`，四个都给才发推送（`relay/src/apns.ts`，行为与 Worker 的 `apns.ts` 一致：先生产后沙盒、两边都说 `BadDeviceToken` 或 410 才通知 Bridle 删 token、provider token 复用 40 分钟；APNs 只走 HTTP/2，所以用 `node:http2`）。只给一部分进程直接退出。一个都不给就不发——这是**自建者**的情况：推送只认开发者的密钥，自建的 relay 拿不到，手机不在前台时机器停下来提问不会叫醒人；配对、隧道、历史照常。我们自己的中国大陆 relay（`relay.maodou.me`，见 §1.5）配了密钥。

两套实现的行为差异不止推送，改其中一边时要看另一边：

| 项 | Worker | Node |
|---|---|---|
| 推送（`Wake` → APNs） | 发，并限速（每台机器每分钟 10 次，突发 5） | 配了 APNs 密钥才发，同样限速；没配不发 |
| 限流 | claim / attach / bridle 三个桶按 `kind:ip` 分开 | 三个独立的限流器 |
| 半开连接清扫 | 靠运行时关闭；Bridle 侧 62.5 秒无应答自断（`protocol.md` `pong`） | 心跳清扫 |

## 2. DNS

两个域名都是 Worker 的 custom domain，由 `wrangler deploy` 按各自 `wrangler.jsonc` 里的 `routes` 建好，不用手动加记录：

| 域名 | 配置 |
|---|---|
| `rowel-relay.novabox.ai` | `relay-worker/wrangler.jsonc` |
| `rowel.novabox.ai` | `site/wrangler.jsonc` |

验证：

```sh
curl -fsSL https://rowel-relay.novabox.ai/healthz
curl -fsSI https://rowel.novabox.ai/ | head -1
```

`dig` 出来了但 `curl` 说解析不了，是本机解析器缓存了之前那次 NXDOMAIN（SOA 的 negative TTL 是 1800 秒）。macOS 上 `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder`。

### 安装脚本挂哪

**不挂在 Relay 上**（见 §1）。仓库转公开后直接从 GitHub 取：

```sh
curl -fsSL https://raw.githubusercontent.com/0x5446/rowel/main/install.sh | sh
```

短地址是 `site/public/_redirects` 里的一行，随站点部署（不是面板里点出来的规则，所以仓库里有记录）：

```
rowel.novabox.ai/install  →  302  https://raw.githubusercontent.com/0x5446/rowel/main/install.sh
```

这样 app 里那行 `curl -fsSL https://rowel.novabox.ai/install | sh` 仍然成立，但中继被攻破**不会**污染安装链路——两者是不同的信任域。

指向 `main` 而不是某个 tag，是有意的：这一层是引导脚本，永远取最新；`install.sh` 内部再用 `ROWEL_REF` 把真正 checkout 的源码钉到发布 tag 上。两层分开，改发布版本不用动重定向。发布时 `ROWEL_REF` 和 tag 要一起推（`git push --atomic origin HEAD:main vX.Y.Z`），否则中间那几秒装的人会 clone 一个还不存在的 tag。

### 发版（Bridle、npm 包、install.sh）与部署

**发版是一条命令**，由 `.github/workflows/release.yml` 完成（2026-12 起）：

```sh
gh workflow run release.yml -f version=X.Y.Z -f dry-run=true   # 先空跑：除了推送和发布，全部照做
gh workflow run release.yml -f version=X.Y.Z                   # 正式发
```

前提：这一版的变化已经写在 CHANGELOG.md 的 `## Unreleased` 下（空的会被拒绝）。流程依次是：

1. `scripts/release.mjs` 一次改好 5 个工作区的版本号、锁文件、`install.sh` 的 `ROWEL_REF`，把 `## Unreleased` 改成 `## X.Y.Z — 日期` 并在上面新开一个空的 `## Unreleased`；在改完的树上跑全量 `npm test` 和不依赖 dsh 的 e2e；提交 `Release X.Y.Z`、打 tag，`git push --atomic origin HEAD:main vX.Y.Z` 一起推。
2. `scripts/pack-npm.mjs` 打出 3 个包（内部依赖在副本里钉成同一版本），按 protocol → bridle → bridle-plugin 的顺序经 **npm trusted publishing**（GitHub OIDC，不存 token，附 provenance）发布。已在 npm 上的版本跳过，失败后可以直接重跑。发完从 npm 装一遍，确认插件能加载、CLI 版本对。
3. 建 GitHub Release，说明取自 CHANGELOG 该版本的小节，附 3 个 tarball。
4. 确认官网 `/install` 已默认装新 tag（经 GitHub raw 缓存，最多几分钟）。

本地也能只做第 1 步的改动看效果：`npm run release X.Y.Z`，再 `git diff`。

**trusted publishing 的绑定**：npm 上每个包都信任 `0x5446/rowel` 仓库的 `release.yml`。**改这个文件名就会发不出去**，要同时在 npm 上改信任设置（`npm trust github <包> --repository 0x5446/rowel --file <新文件名>`，需要 owner 的 2FA 确认）。npm 组织 `rowel`，owner `flynntian`。

**仓库里内部依赖始终写 `*`**（`check-docs` 会查），钉版本只发生在打包出来的副本里。插件包靠 `package.json` 的 `dsh.bundle` 和 `cordis.patch.yml` 被 dsh 当成一层 bundle 加载，`engines.dsh` 声明兼容的 dsh 版本。

**部署**：`.github/workflows/deploy.yml` 在 main 上改了 `site/` 就部署官网、改了 `relay-worker/` 就部署中继，先跑单元测试，部署后用 `deployed.yml` 同一套测试查线上。手动部署：`gh workflow run deploy.yml -f target=site|relay|both`。wrangler 固定在 4.80.0。需要仓库 secret `CLOUDFLARE_API_TOKEN`（只给 Workers 和 novabox.ai zone 的权限）和 `CLOUDFLARE_ACCOUNT_ID`。中继出问题回滚：`npx wrangler@4.80.0 rollback --config relay-worker/wrangler.jsonc`，再在 main 上 revert，免得下次部署又带回来。中继自己的 secret（APNs、`ROWEL_STATS_TOKEN`）挂在 Worker 上，部署不会动它们。官网里不进 git 的大文件（`site/public/review/demo-1.0.mp4`，App 审核演示视频）放在 GitHub Release `site-assets` 上，部署前下载；要换文件就 `gh release upload site-assets <文件> --clobber`。缺了它的部署会把线上那份删掉，所以下载失败时部署直接停下。

**版本一致性**：`check-docs` 在每个 PR 上检查 5 个工作区版本相同、`install.sh` 默认版本等于包版本、CHANGELOG 有这个版本的条目且 `## Unreleased` 在最前、插件包的 bundle 声明完整、README 和官网的安装命令一致。

iOS app 不走这条流水线（`ios/release.sh`、App Store Connect）。

### 转公开之前必须做完的（仓库已公开，留作记录）

仓库一旦公开，提交历史收不回来。这几条是不可绕过的：

- [ ] **全历史秘密扫描**（`gitleaks detect --no-git` 与 `--log-opts=--all` 各一遍）
- [x] **打 tag**：`install.sh` 默认 checkout `ROWEL_REF`（见 `install.sh` 里那一行）。这个 tag 不存在的话，安装脚本会在 `git clone --branch` 那步失败
- [x] LICENSE 就位（MIT）
- [x] 包元数据不再是 `UNLICENSED` / `private`
- [ ] 依赖许可证核对（`npm ls --all` 里没有 GPL 传染项）
- [ ] `/privacy` 页面已写：Relay 能观测到在线状态、连接关系、流量计数；推送落地后还会知道 device token 与机器的关联
- [ ] 至少两名发布维护者，或明确写出当前是单人维护及其后果

### 安装脚本本身

经 `rowel.novabox.ai/install` 重定向到 GitHub raw；Relay 不提供它（Worker 的 `/install` 回 404，Node relay 默认关闭）。脚本是幂等的（重跑是更新不是重装），装完把 `bridle` 链接到 `~/.local/bin`（不可写时退到 `/usr/local/bin`，或 `ROWEL_BIN`）。app 里那行命令要改的话，改 `ios/Rowel/App/Links.swift` 一处。

---

## 3. iOS app

### 上真机 / TestFlight

签名已开。bundle id 是 `ai.novabox.rowel`，team 从环境变量来：

```sh
ROWEL_TEAM_ID=<你的 Team ID> xcodegen generate
```

**免费个人 team 与付费的区别，是整个发布计划的分水岭：**

| | 免费个人 team | 付费 Developer Program（$99/年） |
|---|---|---|
| 装到自己设备 | ✓ | ✓ |
| profile 有效期 | **7 天**，过期即闪退 | 1 年 |
| TestFlight | ✗ | ✓ |
| 推送（`aps-environment`） | ✗ 后台 Keys 页面也不开放 | ✓ |
| 上架 | ✗ | ✓ |

**一个决策卡三件事**：TestFlight、推送、上架的共同前置都是这 $99。

付费会员**可能是另一个 team，也可能就是原来那个**，取决于用哪个 Apple ID 入会。本仓库这个账号属于后者：会员 2026-08-19 激活后 team id **没有变**，`AVKUVD4FPN` 同时是付费 team 和个人 team。（2026-09-21 实测更正：本段原先写死「付费会员是另一个 team……`AVKUVD4FPN` 就是它（免费那个）」，与本账号事实相反。）

`ROWEL_TEAM_ID` 要填哪个，用下面三条**事实**核对，别照抄任何一段文字：

- **Store 分发 profile 的 `application-identifier` 前缀就是 team id**：本机 `~/Library/Developer/Xcode/UserData/Provisioning Profiles/` 里那份 `iOS Team Store Provisioning Profile: ai.novabox.rowel` 写的是 `AVKUVD4FPN.ai.novabox.rowel`——**免费 team 发不出 Store 分发 profile**，所以这个 id 是付费的；
- `xcodebuild archive` 出来的归档：`codesign -dv --verbose=2 <…>/Rowel.app` 里的 `TeamIdentifier`；
- developer.apple.com → Account → **Membership details** 上的 Team ID。

只有当你用**另一个 Apple ID** 入会（那种情况下确实是另一个 team），`ROWEL_TEAM_ID` 才要换成新的 10 位 id；填错的症状是**一路签到导出才报错**。

### 用 API key 发布，不要用 Xcode 登录

`ios/release.sh` 做归档、导出、校验、上传，认证走 App Store Connect API key：

```sh
ROWEL_TEAM_ID=<付费 team id> \
ASC_KEY_ID=<key id> ASC_ISSUER_ID=<issuer id> \
ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_<key id>.p8 \
ios/release.sh
```

key 在 App Store Connect → Users and Access → Integrations 生成，`.p8` **只能下载一次**。选 API key 而不是在 Xcode 里登 Apple ID，是因为 key 不需要有人在键盘前回双因素验证码，重装机器也不失效，还能单独吊销。

**这把 key 的权限要 Admin，App Manager 不够。** 归档之后的导出（`xcodebuild -exportArchive`）要能通过云签名（cloud signing）建出分发证书，用 App Manager 的 key 会停在这里：

```
error: exportArchive Cloud signing permission error
error: exportArchive No signing certificate "iOS Distribution" found
```

（2026-09-21 实测：同一个团队、同一台从未登录过 Xcode 的机器、同一个归档，`rowel-release`（App Manager）失败，换成 `rowel-release-admin`（Admin）立刻 `EXPORT SUCCEEDED`。所以"App Manager 就够"只对**上传与提交**成立，对**导出**不成立。）

**`--no-upload` 只能验到一半，别把它当"没问题的证明"。** 这个模式按设计**不传 key**，于是在本机没有分发证书时会直接 `error: exportArchive No Accounts`——它跳过的恰恰是最容易出问题的那一步。它能证明的是：Release 配置能归档、`DEVELOPMENT_TEAM` 认得这个 team、构建号戳记与 `git rev-list --count HEAD` 一致。上传前真正的校验是脚本里那道 `altool --validate-app`（成功时日志里是 `VERIFY SUCCEEDED`）。

判断成败也要看日志标记（`** ARCHIVE SUCCEEDED **` / `** EXPORT FAILED **` / `VERIFY SUCCEEDED` / `UPLOAD SUCCEEDED`），不要只看退出码——把脚本接进管道时，退出码会变成管道末尾那个命令的。

`.gitignore` 拦了 `*.p8`、`*.mobileprovision`、`*.certSigningRequest`。

构建号默认取 `git rev-list --count HEAD`——单调递增，不用记上次传到几。

也可以完全不依赖本地 Mac，直接从 GitHub Actions 的 `macos-latest` 跑同一份 `ios/release.sh`（`.github/workflows/ios-release.yml`）：

```sh
gh workflow run ios-release.yml -f dry-run=true   # 跑单测 + 归档 + 云签名导出，不上传
gh workflow run ios-release.yml                   # 仅限 main，跑完上传 TestFlight / ASC
```

需要在仓库 Settings → Secrets and variables → Actions 配好四个 Secrets：`ROWEL_TEAM_ID`、`ASC_KEY_ID`、`ASC_ISSUER_ID`、`ASC_KEY_P8`（`AuthKey_<id>.p8` 原文）。workflow 使用 `fetch-depth: 0` 保证构建号与提交数一致，且不会把签名 `.ipa` 作为公开 artifact 上传。

### 推送（APNs）

推送要四个值，全都配上才生效，缺一个 Relay 就不叫醒任何人 —— 其余功能不受影响。

```sh
npx wrangler secret put ROWEL_APNS_KEY --config relay-worker/wrangler.jsonc   # .p8 全文，粘进去
npx wrangler secret put ROWEL_APNS_KEY_ID --config relay-worker/wrangler.jsonc
npx wrangler secret put ROWEL_APNS_TEAM_ID --config relay-worker/wrangler.jsonc
npx wrangler secret put ROWEL_APNS_TOPIC --config relay-worker/wrangler.jsonc  # ai.novabox.rowel
```

密钥在 https://developer.apple.com/account/resources/authkeys/list 建，勾 **Apple Push Notifications service (APNs)**。`.p8` **只能下载一次**。

四个都用 `secret` 而不是 `var`：`.p8` 是私钥，另外三个虽然不是秘密，但放一起才不会有人下次只 rotate 一半。

**为什么签名在 Relay 而不在 Bridle。** APNs 只收开发者密钥签的推送。那把密钥不能塞进跑在别人笔记本上的 Bridle —— 否则每个用户都握着能推给所有其他用户的钥匙。所以 Relay 签，Relay 也因此成了唯一会知道 device token 的组件。

**它不会知道推送的内容。** Worker 只从 wake 请求里读 `token` 和 `machine`（截到 64 字符），其余字段忽略；横幅 = `relay-worker/src/apns.ts` 里的常量 + 机器名。推送不会运行 app：用户点开后 app 重连隧道才显示真实请求——那句话既没经过 Relay，也没到过苹果。

**用 alert 不用 silent。** `content-available` 是更诱人的设计（醒来、取、发真实文案），但 iOS 把静默推送当可丢弃的：限流、低电量模式下丢、app 被划掉后干脆不送。"能删掉这个吗"不能等系统心情好了再送。

### 每日用量（`/v1/stats`）

Worker 按 UTC 日数两件事：当天在线过的机器数（`machines`）和当天有手机连上的机器数（`used`）。注册和手机连上时各记一次，每次清扫（10 分钟）再给仍在线的机器补记，所以连续在线几天的 Bridle 每天都算。当天用 `seen:<日>:<deviceId>` / `used:<日>:<deviceId>` 标记，过了那天的下一次清扫（≤10 分钟）折成 `day:<日>` 两个数字并删掉标记。看不了留存：那要跨天保留 id，隐私页承诺不留。

```sh
openssl rand -base64 32 | npx wrangler secret put ROWEL_STATS_TOKEN --config relay-worker/wrangler.jsonc
curl -s -H "authorization: Bearer $TOKEN" https://rowel-relay.novabox.ai/v1/stats
```

没配 token 时这个路由回 404。只有 Worker 有；Node relay 不做。

### 提审时会被问到的

- **相机权限**：扫配对二维码。`INFOPLIST_KEY_NSCameraUsageDescription` 里已经写清了用途。
- **本地网络权限**：同 Wi-Fi 直连电脑。`INFOPLIST_KEY_NSLocalNetworkUsageDescription` 说明了为什么。
- **ATS 例外**：`NSAllowsLocalNetworking: true`。直连是局域网内的明文 WebSocket，里面搬的全是 Noise 密文——底下再套一层 TLS 是给一个没人能签发证书的名字做认证，没有意义。走 Relay 的路径是 `wss`，没有例外。
- **加密出口合规**：`ITSAppUsesNonExemptEncryption: true` 已写进 Info.plist。这是实话——app 用 CryptoKit 实现 Noise（Curve25519 + ChaCha20-Poly1305）加密用户输入，不属于苹果列出的任何一项豁免（非医疗、非仅认证、非版权保护、非 56 位以下）。填 false 能少答一道题，但那是在出口声明上说假话。代价是 App Store Connect 会问一次是否按大众市场自分类（ECCN 5D992.c，是），随之而来的是每年一次给 BIS 的自分类报告。不阻塞任何构建。
- **隐私清单**：`ios/Rowel/PrivacyInfo.xcprivacy`。不追踪、不收集、无第三方 SDK；唯一需要声明理由的 API 是 `UserDefaults`，理由码 `CA92.1`（本 app 自己的数据，不用于追踪）。
- **后台模式**：一个都不声明。曾经写着 `remote-notification` 却没有一行注册推送的代码，那是 Guideline 2.5.4 的直接拒审理由。推送已实现，用的是 alert 推送，不需要 `remote-notification` 后台模式。

### 发布关键路径

上市是当前最大的杠杆，所以它不是部署文档的附录，是一条有顺序、有门槛的路径。每一项做完才能做下一项。

| # | 事项 | 门槛（做完的判据） | 阻塞于 |
|---|---|---|---|
| 1 | 版本协商落地 | 新旧双向互通测试通过 | — ✅ 已完成 |
| 2 | 部署 Relay | `deployed.test.js` 打公网地址全绿 | — ✅ 已完成 |
| 3 | 写 `/help` 与 `/privacy` | 隐私页说清 Relay 能观测到什么 | — ✅ 已完成 |
| 4 | 仓库转公开 | 全历史秘密扫描通过、LICENSE 就位、包元数据非 UNLICENSED、打出 `install.sh` 里 `ROWEL_REF` 指的那个 tag | 只差打 tag |
| 5 | 购买 Developer Program | 账号可签发 APNs key | — ✅ 已完成 |
| 6 | 签 Paid Applications 协议 | ASC → Business → Agreements 显示 Active | 人工 |
| 7 | 建 ASC API key | `ios/release.sh` 能跑到上传 | 人工 |
| 8 | TestFlight 外测 | 一个非自己的设备装上并完成一次配对 | 6、7 |
| 9 | 提交审核 | 加密出口声明、隐私清单、权限说明齐备 | 8 |

第 9 项的三样都已就位，见上一节。

### 如果一直不买那 $99

这不是"推迟"，是**换一个产品定位**，必须说清楚而不是含糊过去：

- 阶段目标降为**源码开发预览**：会用 Xcode 的人自己 clone、自己签、每 7 天重装一次
- README 与所有对外表述**不得**宣称"可发布产品"或"上架中"
- 推送与定时任务**从路线图移除**，不是标为"待做"——没有付费账号它们永远不会做完
- 分发只能靠源码；浏览器插件（Chrome Store $5 一次性、无设备限制）反而成为唯一能真正上架的客户端

**这条路可以走，但它是一个不同的产品。**混着说会让所有计划都建立在一个没做的决策上。

### 对外页面

官网是单页 `site/public/index.html`（安装、获取、帮助、FAQ 都在里面），另有独立的隐私政策 `privacy.html` 和 `404.html`，全站一份样式 `_/site.css`。`/help`、`/get` 已并入首页，由 `_redirects` 301 到 `/#help`、`/#get`——这两个地址被 app 的帮助按钮、App Store 的技术支持 URL、CLI 输出引用着，不能删。首页的截图由 `ios/screenshots.sh` 生成到 `_/shots/`；首屏的循环短片 `_/media/approve.mp4` 截自 `ios/demo.sh` 录的 `marketing/video/raw/phone.mov`（从会话列表出现到结束，约 20 秒），界面变了就重录再截：

```sh
ffmpeg -ss <列表出现的秒数> -to <ended> -i marketing/video/raw/phone.mov \
  -vf "fps=30,scale=590:-2" -c:v libx264 -profile:v main -pix_fmt yuv420p \
  -crf 27 -preset slow -an -movflags +faststart site/public/_/media/approve.mp4
```

截之前逐帧看一遍：画面里不能出现真实用户名、主机名或工程路径。

**访问统计（2026-10-03）**：官网用 PostHog（与 Mnemo、Save2Plaud 共用 US「Default project」，事件规范见 `mnemo/docs/ANALYTICS_EVENTS.md`）。所有事件带 `product=rowel`、`surface=website`、`site_lang`；自定义事件 `download_click`（`placement`：nav / hero / get / closing）、`install_copy`（`command`：install / pair / pair-code）、`github_click`。脚本自托管 `_/posthog.js`（posthog-js 1.435.8 no-external，取自 npm），配置在 `_/analytics.js`：无 Cookie（sessionStorage）、不录屏、不加载远端脚本。上报走同源 `/ingest/*`，由 `site/worker.js` 转发到 PostHog——这是站点唯一的脚本，`run_worker_first` 只让 `/ingest/*` 进它，其余页面仍是纯静态资源。代理不转发访客 IP 和 Cookie，国家取 `CF-IPCountry` 写进事件（JSON 和 sendBeacon 的 base64 表单两种格式都处理）。**App 不接任何统计**（隐私标签是 Data Not Collected）。无界面浏览器验收要去掉 `navigator.webdriver`，否则 posthog-js 当成机器人不发。

部署命令：

```sh
npx wrangler deploy --config site/wrangler.jsonc
```

隐私页（`site/public/privacy.html`）是**唯一一份对外承诺 Relay 能看到什么的文档**，所以它里面每一条都要能在代码里对上，而不是能自圆其说。写的时候核对过这几处，改动 Relay 或配对流程时要一起改：

| 页面上的说法 | 权威在哪 |
|---|---|
| 日志不留存；只在重复注册（带 deviceId）和推送失败时打一行 | `relay-worker/wrangler.jsonc` 的 `observability: false`、`exchange.ts` 的 `console.warn`、`switchboard.ts` 的 `console.error` |
| Relay 存了什么、何时删 | `exchange.ts` 的 `MachineRow`/`OfferSlots` 与十分钟清扫、`pair-code.ts` 的 `HeldOffer`；Cloudflare 对这类存储有 30 天恢复窗口，代码里没有任何调用 |
| 机器名是明文，知道 deviceId 就能查 | `switchboard.ts` 的注册、`index.ts` 的 `/v1/machine/:deviceId` |
| 配对码 10 分钟，Relay 最多持有 15 分钟 | `protocol/src/pairing.ts` 的 `PAIRING_TTL_MS`、`relay-worker/src/limits.ts` |
| 推送是固定横幅，不运行 app | `relay-worker/src/apns.ts`（alert 类型，无 `content-available`）、`ios/Rowel/App/Notifier.swift` |
| 手机端解除配对是单向的 | `AppModel.unpair` 只动本地；Mac 侧要 `bridle revoke` |

**不要在隐私页上写代码没做到的事。**"手机上解除配对会同时通知电脑" 这种话写起来顺手，但它是假的——一部想被遗忘的手机，恰恰是最不该听它自称的那一部。

---

## 域名本身

`novabox.ai` 的注册到期日是 **2026-10-07**，从今天（2026-08-15）算还有 53 天。GoDaddy 那边确认一下自动续费是开的——域名一掉，所有已配对的 Bridle 会同时连不上 Relay（局域网直连还能用，因为那条路不经过域名）。
