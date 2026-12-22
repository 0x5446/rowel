# Product Hunt Launch — Rowel

> Sequencing (per `GTM.md` §4): Phase 2 (Week 2) after Show HN and Linux.do / V2EX, reusing real discussion and social proof. Always link `rowel.novabox.ai` / `github.com/0x5446/rowel` to disambiguate from the unrelated `rowel.app`.

## Name

```
Rowel
```

## Tagline (limit 60 chars)

```
Open-source, E2EE iPhone client for DeepSeek Harness
```
(52 characters)

Fallback (51 chars):

```
Drive the coding agent on your Mac from your iPhone
```

## Description (limit 260 chars)

```
The agent runs on your Mac or Linux machine, with your code and keys. Rowel is the open-source iPhone side: approve commands with full diffs, steer queued prompts, get woken only when it needs you. End-to-end encrypted — the relay only sees ciphertext.
```
(251 characters)

## Topics

Developer Tools, Artificial Intelligence, Open Source, iOS, Privacy

## Links

- App Store: https://apps.apple.com/app/id6807263060?ct=producthunt (live
  worldwide, including mainland China under `京ICP备2025126012号-3A`; `ct` shows
  up under Campaigns in App Store Connect)
- GitHub: https://github.com/0x5446/rowel
- Website: https://rowel.novabox.ai

## Gallery

Reuse the six App Store screenshots (full-bleed UI), with the clean 1.1+ clip
`site/public/_/media/approve.mp4` (or rendered `marketing/video/out/rowel-wide.mp4`)
in the first slot — recorded from the real app answering a real permission
request. First image = the approval card, `marketing/shots/approval.png`; it is
the one screen that explains the product without words.

Worth adding after the six: `marketing/shots/dashboard.png`, the page an agent
built from a metrics file while being driven from a phone.

## First comment (maker comment — post immediately after launch goes live)

```
Hi PH — maker here.

Rowel (https://rowel.novabox.ai) exists because of one repeating moment: you leave your desk while a coding agent is mid-task, and forty minutes later you discover it stopped almost immediately — to ask permission to run a command. The work didn't fail. It just waited, because you weren't there to say yes.

A paired phone has the same authority over your computer as your own terminal. Handing that authority to a closed-source app or a plaintext cloud relay felt wrong, so I built Rowel as a 100% MIT open-source, end-to-end encrypted native iPhone client for DeepSeek Harness (dsh 0.2+ / 0.3) running on your Mac or Linux machine:

- Approvals arrive with the full command and diff — you see exactly what will run before it runs. Anything asked while you were away is pinned on top when you come back.
- Streaming replies with the model's reasoning, tool-call cards, traces, cost/context breakdowns, and live queue steering (promote a queued follow-up mid-turn), laid out natively for iPhone.
- Photograph a whiteboard sketch, attach it, say "build this."
- When the app is closed, a push wakes the phone — but the push carries no content: one fixed sentence from the relay's source, plus the machine's name. Open it and the phone reconnects over its own encrypted tunnel to fetch the real request.

The part I care most about: the relay cannot read any of this. Phone and host run a Noise IK handshake with each other (X25519, ChaCha20-Poly1305 — CryptoKit and node:crypto only, zero third-party crypto deps), and the relay just switches sealed frames it has no keys for. That's a property of the structure, not a policy — an end-to-end test literally named "the relay only ever sees ciphertext" taps the relay and fails if a method name, session id or conversation title ever appears. On the same Wi-Fi, phone and host connect directly and the relay doesn't carry the session at all.

No accounts anywhere. Install in two commands:
  dsh plugin add @rowel/bridle-plugin
  npx @rowel/bridle pair   (or `npx @rowel/bridle relay cn` for mainland China)

The honest edges: iPhone only (iOS 17+), dsh 0.2+ / 0.3 only, for now. And revoking a phone happens on your computer (`bridle revoke`), where it can't be faked.

Everything is MIT and public, for audit — iOS app, Mac/Linux companion & dsh plugin, relays, protocol. Self-host the relay if you don't trust ours (one Node process; you give up lock-screen push because Apple only accepts pushes signed with the developer's key):
https://github.com/0x5446/rowel

I'll be here all day — happy to answer anything, especially the skeptical questions about the crypto and what metadata the relay can still observe (documented plainly at https://rowel.novabox.ai/privacy).
```

## Launch logistics

- Launch 00:01 PT in Phase 2 (after Show HN and Linux.do / V2EX); maker comment within the first 5 minutes.
- Reply to every comment day one; skeptical crypto and threat-model questions are the conversion moments (`GTM.md` §5 has the full objection playbook).
- Do not mention future pricing anywhere ("free, MIT open source" is the complete answer).
