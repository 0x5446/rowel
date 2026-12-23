# Reddit Launch — Rowel (Phase 2 / Week 2)

> Sequencing (per `GTM.md` §4): Phase 2 (Week 2, after Show HN + Linux.do / V2EX).
> Account: User's established Reddit account already logged into HomePC shared Chrome.
> Posting rules to avoid spam filters / mod removal:
> - **Stagger by 24–48 hours** across subreddits — NEVER dump all 3 on the same day or use identical copy/crosspost.
> - Always pick the right subreddit flair right before submitting and double-check each sub's current sidebar rules (especially self-promo / weekend / showcase rules).
> - Always disambiguate `Rowel (rowel.novabox.ai / github.com/0x5446/rowel)` from the unrelated `rowel.app`.
> - Stay around for the first 2–3 hours to answer technical & skeptical questions candidly.

---

## Post 1: `r/DeepSeek` (highest ecosystem fit — go first)

- **Timing**: Week 2, Tue/Wed ~09:00–11:00 US Eastern (22:00–00:00 Beijing)
- **Format**: Text post (or short clip `site/public/_/media/approve.mp4` + top-level comment if video posts are enabled; text post with links is safest against AutoMod)
- **Campaign tag**: `?ct=reddit-deepseek`

### Title

```
I built Rowel, an open-source E2EE iPhone client for DeepSeek Harness (dsh) so you can approve tool calls and steer runs away from your desk
```

### Body

```
Hey everyone — I kept running into the same annoyance with DeepSeek Harness (`dsh`): kick off a long coding task, step away from my desk, and come back 30 minutes later to find it paused two minutes in waiting for permission to run a shell command.

I built **Rowel** (`https://rowel.novabox.ai` / `https://github.com/0x5446/rowel`) as a native iOS client for `dsh` (0.2+ and 0.3) running on your own Mac or Linux machine.

**What it does:**
- **Permission approvals with full context**: see the exact tool call / diff / reason on your iPhone and tap Allow or Don't.
- **Lock-screen notifications without leaking content**: the push only sends a fixed string ("Your agent is waiting on you") plus your machine name; tapping it opens the encrypted tunnel to fetch the real prompt.
- **Native mobile workflow**: streaming replies with reasoning blocks, tool cards, step-by-step traces, context/token breakdowns, queue steering (promote a queued follow-up mid-turn), and snapping a whiteboard/note photo straight to the agent.

**Why full-stack MIT + E2EE mattered to me:**
A paired phone has the same execution authority over your computer as your own terminal. I didn't want to hand that to a closed-source mobile app or pipe code/prompts in plaintext through an IM bot, so the whole stack — iOS app (Swift/SwiftUI), Mac/Linux `dsh` plugin (TypeScript), protocol, and both relays — is MIT-licensed.

- Direct `Noise_IK_25519_ChaChaPoly_SHA256` handshake between phone and machine using only platform crypto (`CryptoKit` + `node:crypto`, zero third-party crypto deps).
- On the same Wi-Fi, LAN direct races the relay with a 250ms head start, so local traffic usually never leaves your network.
- No accounts anywhere — pair with a QR code or short code. Self-hosting the Node relay (`relay/`) is also supported if you don't want to touch the hosted relay.

**Quick setup (macOS or Linux):**

    dsh plugin add @rowel/bridle-plugin
    # restart dsh, then:
    npx @rowel/bridle pair

**Links:**
- Source (MIT): https://github.com/0x5446/rowel
- Website & threat model: https://rowel.novabox.ai
- App Store (free, iOS 17+, worldwide): https://apps.apple.com/app/id6807263060?ct=reddit-deepseek

**Honest limitations up front:**
- iPhone only for now (no iPad/Android yet).
- `dsh` only — it speaks `dsh`'s native event/projection/queue APIs rather than wrapping a terminal PTY.
- Metadata the hosted relay still sees (deviceId, machine name, IPs, timing, byte counts, APNs token) is documented plainly in `SECURITY.md`.

Would love feedback from other `dsh` users — especially if you've hit pain points with mobile web remote or IM plugins, or if anything in the pairing/security model looks off.
```

---

## Post 2: `r/selfhosted` (stagger +24–48h — self-hosting & E2EE architecture angle)

- **Timing**: 24–48 hours after `r/DeepSeek`
- **Format**: Text post (strictly respect `r/selfhosted` rules: lead with self-hosting, zero hype, explicitly disclose hosted components & tradeoffs)
- **Campaign tag**: `?ct=reddit-selfhosted`

### Title

```
Rowel (MIT): Self-hostable E2EE relay + native iOS client for controlling a local DeepSeek Harness (dsh) coding agent on Mac/Linux
```

### Body

```
Sharing an open-source project I built and run daily: **Rowel** (`https://github.com/0x5446/rowel`, site: `https://rowel.novabox.ai`).

It connects an iPhone to a local **DeepSeek Harness (`dsh`)** coding agent running on your own Mac or Linux machine — letting you review diffs, approve shell commands, stream replies/traces, and steer queued prompts when you're away from your desk.

Posting here because the transport and self-hosting architecture might be interesting to folks in this sub:

**1. LAN-first, zero-account pairing**
- No user accounts, OAuth, or cloud database anywhere. Pairing is a QR code or short code between your host (`@rowel/bridle-plugin`) and your phone.
- On the same network, the iOS app races a direct LAN connection (250ms head start) against the relay — so at home/office, traffic stays purely local.

**2. Structural E2EE with zero third-party crypto dependencies**
- Phone and host run `Noise_IK_25519_ChaChaPoly_SHA256` end-to-end using only `CryptoKit` (iOS) and `node:crypto` (Node.js).
- The Swift and TypeScript implementations are pinned against each other by deterministic cross-language test vectors (`npm run vectors`).
- There's an e2e wire-tap test (`the relay only ever sees ciphertext`) that inspects every frame crossing the relay and fails if any method name, session ID, or title appears in plaintext.

**3. Self-hosting the relay (and the one honest tradeoff)**
- The reference relay (`relay/` in the repo) is a single stateless Node process under MIT — point your host and app at your own `wss://` URL and you never touch my hosted Cloudflare Workers relay.
- **Full disclosure on the tradeoff**: if you self-host the relay, you give up APNs lock-screen wake notifications, because Apple only accepts pushes signed with the app developer's APNs key. On the hosted relay, the APNs push carries zero prompt content — just a hardcoded `"Your agent is waiting on you"` + machine display name — and the phone pulls the actual request over the Noise tunnel when you tap it.
- Everything the hosted relay can still observe (IPs, deviceId, plaintext machine display name, timing/byte counts, APNs token when ringing) is listed in `SECURITY.md`.

**Current boundaries:**
- iPhone only (iOS 17+), MIT-licensed full stack (iOS + TypeScript host + Node/CF relays).
- Currently supports DeepSeek Harness (`dsh` 0.2+ / 0.3) only, not Claude Code/Codex yet.
- Revoking a lost phone is host-side only (`bridle revoke <prefix>`).

- Repo (MIT): https://github.com/0x5446/rowel
- Docs & security notes: https://rowel.novabox.ai
- iOS App Store (free): https://apps.apple.com/app/id6807263060?ct=reddit-selfhosted

Happy to get critique on the Noise IK implementation, threat model, or self-hosting ergonomics.
```

---

## Post 3: `r/LocalLLaMA` (stagger +24–48h — optional if Posts 1–2 get traction)

- **Timing**: 24–48 hours after `r/selfhosted` (note: check if `r/LocalLLaMA` still enforces specific project/self-promo flair rules before posting)
- **Format**: Text post (technical architecture writeup + open question on agent support)
- **Campaign tag**: `?ct=reddit-localllama`

### Title

```
Built a full-stack MIT, E2EE native iOS client for DeepSeek Harness (dsh) — zero third-party crypto deps, LAN-first + Noise IK
```

### Body

```
I built **Rowel** (`https://github.com/0x5446/rowel` / `https://rowel.novabox.ai`) because I wanted to approve tool calls, read streaming reasoning/diffs, and queue follow-ups for my local coding agent (`dsh` on Mac/Linux) from my phone without trusting a closed-source remote app or sending code in plaintext through a Telegram/Feishu/Discord bot.

A few architecture choices that might be useful if you're building remote mobile UIs for local agents:

1. **Native protocol client instead of wrapping a PTY or IM chat**: speaking `dsh`'s structured event/projection/queue APIs lets the phone render real tool-approval cards, collapsible reasoning/tool traces, token/context meters, mid-turn queue steering, and image attachments cleanly on a small screen.
2. **Noise IK end-to-end encryption using only OS primitives**: `Noise_IK_25519_ChaChaPoly_SHA256` written against `CryptoKit` on iOS and `node:crypto` on Node, verified with shared cross-language test vectors (`npm run vectors`) and a relay wire-tap e2e test asserting zero plaintext leakage.
3. **Content-free lock-screen wake**: when the agent blocks on permission, APNs only gets a static sentence + machine name; opening the app fetches the real prompt over the encrypted tunnel.
4. **LAN race + self-hostable relay**: on the same Wi-Fi, direct LAN gets a 250ms head start over the relay. If you want to self-host remote access too, `relay/` is a single Node process (tradeoff: no APNs push on self-hosted relays).

**Setup (macOS or Linux):**

    dsh plugin add @rowel/bridle-plugin
    # restart dsh, then:
    npx @rowel/bridle pair

- GitHub (100% MIT — iOS, plugin, protocol, relays): https://github.com/0x5446/rowel
- Site: https://rowel.novabox.ai
- App Store (free, iOS 17+): https://apps.apple.com/app/id6807263060?ct=reddit-localllama

**Current scope & open question:**
Right now Rowel is **iPhone only** and **`dsh` only** (`0.2+ / 0.3`). The companion daemon (`bridle`) has an adapter layer (`bridle/src/agents/`), so I'm trying to gauge whether folks actually want the same open-source E2EE mobile workflow for **Claude Code / Codex / OpenCode / local Ollama-backed harnesses**, or if you're already happy with SSH/tmux/Tailscale. Curious what your mobile workflow looks like today.
```
