# Show HN Launch — Rowel

> Post at ~08:00–09:30 US Eastern (21:00–22:30 Beijing, Tue–Thu).
> Submit the GitHub repository (HN strongly prefers source-first links over landing pages) and post the maker comment within 3 minutes.
> Always disambiguate `Rowel (rowel.novabox.ai / 0x5446/rowel)` because `rowel.app` is an unrelated open-source secret manager.

## Title (keep factual, zero marketing hype)

```
Show HN: Rowel – Open-source, E2EE iPhone client for DeepSeek Harness (dsh)
```
(75 characters — under HN's 80-char limit)

## URL

```
https://github.com/0x5446/rowel
```

## Maker First Comment (post immediately)

```
Hi HN — I built Rowel (https://rowel.novabox.ai) to solve one recurring problem: leaving my desk while a coding agent is mid-task, and coming back 40 minutes later to find it stopped two minutes in to ask permission to run a shell command.

Rowel is a native iOS client for DeepSeek Harness (dsh 0.2+ / 0.3) running on your own Mac or Linux machine. The agent, your code, and your API keys never leave your machine. The phone gets the part that shouldn't require sitting at a desk:

- Permission prompts with the full tool call / diff and reason — tap Allow or Don't, and the machine keeps going.
- Streaming replies with reasoning, tool cards, step-by-step traces, context/token breakdowns, queue steering (promote a queued follow-up mid-turn), and photo attachments (snap a whiteboard sketch and send it straight to the agent).
- Lock-screen wake notifications that carry no content: the relay sends a fixed string ("Your agent is waiting on you") plus the machine's name. Tapping it opens the encrypted tunnel to fetch the real request.

The design decision I cared most about: a paired phone has the same authority over your machine as your own terminal. Handing that authority to a closed-source mobile app or a plaintext cloud relay felt wrong to me, so the whole stack — iOS app (Swift/SwiftUI), Mac/Linux companion & dsh plugin (TypeScript), both relays (Cloudflare Workers DO + reference Node server), and the protocol — is MIT-licensed.

Transport security is structural rather than policy-based:
- Phone and machine run a Noise_IK_25519_ChaChaPoly_SHA256 handshake directly with each other, using only platform primitives (CryptoKit on iOS, node:crypto on Node — zero third-party crypto dependencies).
- The TypeScript and Swift implementations are pinned against each other by deterministic cross-language test vectors (`npm run vectors`).
- An e2e test literally named "the relay only ever sees ciphertext" taps traffic through the relay and fails if a method name, session id, or conversation title ever appears in plaintext.
- On the same Wi-Fi, direct LAN and relay paths race (with a 250ms head start for LAN), so local sessions usually never touch the relay at all.
- No accounts anywhere; pairing is a QR code or short code. If you don't trust the hosted relays, `relay/` is a single Node process you can self-host (the only tradeoff is losing APNs lock-screen push, since Apple only accepts pushes signed with the developer's key).

Honest edges and tradeoffs:
- dsh 0.2+ / 0.3 only — not Claude Code, Codex, or Cursor (it speaks dsh's native event/projection/queue APIs rather than wrapping a PTY).
- iPhone only (iOS 17+), no iPad or Android yet.
- What the relay *can* still see is metadata (deviceId, machine display name, IPs, timing, byte counts, and the APNs token when ringing). Everything it observes is documented plainly in SECURITY.md and https://rowel.novabox.ai/privacy.
- Because a paired phone is effectively a shell on your machine, the app supports Face ID lock and revocation only happens on the host (`bridle revoke`).

Install on Mac or Linux:
  dsh plugin add @rowel/bridle-plugin   # restart dsh, then: npx @rowel/bridle pair

App Store (free, worldwide including mainland China):
  https://apps.apple.com/app/id6807263060?ct=showhn

Happy to answer any questions — especially skeptical ones on the Noise implementation, threat model, or why this is a native protocol client instead of a terminal wrapper or IM bot.
```
