# DeepSeek Harness (`deepseek-ai/deepseek-harness`) GitHub Discussions Outreach

> Rules:
> - DO NOT open a duplicate Show & Tell thread — `#14720` already exists (opened 2026-12-02).
> - Update `#14720` with the 1.1.2 / China App Store / Beijing relay / Linux support milestones.
> - Leave ONE restrained, factual, high-signal comment in each of the three high-intent pain-point discussions (`#13724`, `#15583`, `#15413`) disclosing authorship plainly.

---

## 1. Update comment on existing `#14720`

```markdown
Quick update since the Dec 2 post — **Rowel 1.1.2** is now live worldwide on the App Store (including mainland China under `京ICP备2025126012号-3A`):

- **Direct npm plugin install**: `dsh plugin add @rowel/bridle-plugin` (restart `dsh`, then `npx @rowel/bridle pair`). Works on both macOS and Linux.
- **Mainland China relay with APNs push**: `npx @rowel/bridle relay cn` switches your host to `wss://relay.maodou.me` (Beijing ECS, same content-blind E2EE protocol, full lock-screen wake notifications).
- **1.1.1 / 1.1.2 fixes**: live `dsh 0.2.2+` batched `session/control` queue projections (instant mid-turn `steer` button and immediate strip cleanup when claimed) and fixed a `pending ↔ inbox` ordering race on rapid follow-ups.

App Store: https://apps.apple.com/app/id6807263060?ct=dsh-disc
Source (MIT, iOS + plugin + relay): https://github.com/0x5446/rowel
```

---

## 2. Reply to `#13724` (official mobile request / security concern about trusting closed-source 3rd-party plugins)

```markdown
Totally share the trust concern raised here — a paired mobile client effectively has the same shell/file authority over your machine as your local terminal, so asking users to trust a closed-source app or a plaintext cloud relay is a real blocker.

Full disclosure: I built an independent open-source iOS client for `dsh` called **Rowel** (https://github.com/0x5446/rowel , https://rowel.novabox.ai) specifically around that threat model:

- **100% MIT open source across the whole stack**: the iOS SwiftUI app, the Mac/Linux companion & `dsh` plugin (`@rowel/bridle-plugin`), the protocol, and both relay implementations (Cloudflare Workers + single-process Node).
- **Structural E2EE**: phone and host run a `Noise_IK_25519_ChaChaPoly_SHA256` handshake using only platform crypto (`CryptoKit` + `node:crypto`, zero third-party crypto deps). The relay only forwards sealed frames and holds no keys — covered by an e2e wire-tap test (`the relay only ever sees ciphertext`).
- **Content-free push**: lock-screen alerts carry a fixed string plus machine name only; the actual approval/diff is fetched over the encrypted tunnel after opening.
- **Self-hostable relay** (Node) if you don't want to use our hosted global or Beijing (`relay.maodou.me`) relays (tradeoff: Apple only delivers APNs signed with the developer's key).

Honest caveats: iPhone only (iOS 17+, no Android/iPad yet), English UI for now, and `dsh` 0.2+ / 0.3 only. Sharing in case an auditable open-source option helps while waiting on an official mobile client.

App Store (free, incl. CN): https://apps.apple.com/app/id6807263060?ct=dsh-disc
```

---

## 3. Reply to `#15583` (iOS Safari Cookie / `/api/remote.mux` 401 reconnect loop)

```markdown
If you're hitting iOS Safari's WebSocket/Cookie quirks on mobile and just need a reliable way to monitor/approve `dsh` sessions from an iPhone, disclosure: I maintain an open-source native iOS client for `dsh` (**Rowel**, MIT: https://github.com/0x5446/rowel).

Because it connects via a plugin running inside `dsh` (`dsh plugin add @rowel/bridle-plugin`) over a direct Noise IK encrypted tunnel (LAN-first on local Wi-Fi, with hosted or self-hosted relay fallback + APNs lock-screen push), it bypasses browser cookie/WebSocket limitations completely. Free on the App Store (iOS 17+): https://apps.apple.com/app/id6807263060?ct=dsh-disc
```

---

## 4. Reply to `#15413` (mobile browser / PWA keyboard covering composer input)

```markdown
For iPhone users running into mobile Safari / PWA viewport & keyboard issues: disclosure, I built a native SwiftUI client for `dsh` (**Rowel**, MIT open source: https://github.com/0x5446/rowel) that avoids browser keyboard/scrolling quirks and also adds content-free APNs lock-screen alerts when an approval is waiting.

Setup is `dsh plugin add @rowel/bridle-plugin` (restart `dsh`, then `npx @rowel/bridle pair`), free on the App Store (iOS 17+): https://apps.apple.com/app/id6807263060?ct=dsh-disc
```
