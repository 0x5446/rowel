# Product Hunt Launch — Rowel

## Name

```
Rowel
```

## Tagline (limit 60 chars)

```
Drive the coding agent on your Mac from your iPhone
```
(51 characters)

Fallback if a sharper edge is wanted (44 chars):

```
Your Mac runs the agent. Your phone answers.
```

## Description (limit 260 chars)

```
The agent runs on your Mac, with your code and your keys. Rowel is the iPhone side: approve commands with the full diff, read streaming output, get woken only when it needs you. End-to-end encrypted — the relay only ever sees ciphertext. Free, open source.
```
(256 characters)

## Topics

Developer Tools, Artificial Intelligence, Open Source, iOS, Privacy

## Links

- App Store: https://apps.apple.com/app/id6807263060?ct=producthunt (live
  since 30 Nov 2026, everywhere except mainland China; `ct` shows up under
  Campaigns in App Store Connect)
- GitHub: https://github.com/0x5446/rowel
- Website: https://rowel.novabox.ai

## Gallery

Reuse the six App Store screenshots (they're full-bleed UI, they work here),
with `marketing/video/out/rowel-wide.mp4` in the first slot (re-record on 1.1
first — see the note in `x-thread.md`) — 23 seconds,
recorded from the real app answering a real permission request. First image =
the approval card, `marketing/shots/approval.png`; it is the one screen that
explains the product without words.

Worth adding after the six: `marketing/shots/dashboard.png`, the page an agent
built from a metrics file while being driven from a phone. The screenshots
show the app working; that one shows what came out of it.

## First comment (maker comment — post immediately after launch goes live)

```
Hi PH — maker here.

Rowel exists because of a specific, repeating moment: you leave your desk
while a coding agent is mid-task, and forty minutes later you discover it
stopped almost immediately — to ask permission to run a command. The work
didn't fail. It just waited, because you weren't there to say yes.

Rowel is the iPhone side of the agent already running on your Mac (currently
DeepSeek Harness / dsh). The Mac keeps the code, the API keys, and the agent.
The phone gets the part that shouldn't require a desk:

- Approvals arrive with the full command and the diff — you see exactly what
  will run before it runs. Anything asked while you were away is pinned on
  top when you come back. Nothing gets auto-answered on your behalf.
- Streaming replies with the model's reasoning, tool-call cards, traces, and
  cost/context breakdowns, laid out for a phone instead of shrunk to fit one.
- Photograph a whiteboard sketch, attach it, say "build this."
- When the app is closed, a push wakes the phone — but the push carries no
  content: one fixed sentence from the relay's source, plus the Mac's name.
  Open it and the phone reconnects over its own encrypted tunnel to show
  what is actually being asked.

The part I care most about: the relay cannot read any of this. Phone and Mac
run a Noise IK handshake with each other (X25519, ChaCha20-Poly1305, all
platform crypto — CryptoKit and node:crypto, zero third-party crypto deps),
and the relay just switches sealed frames it has no keys for. That's a
property of the structure, not a policy — an end-to-end test named "the relay
only ever sees ciphertext" taps the relay and fails if a method name, a
session id or a conversation title ever appears in what it carries. On the
same Wi-Fi the relay doesn't carry the session at all; the phone connects to
the Mac directly.

No accounts anywhere. Pairing is a QR code your terminal prints.

The honest edges: iPhone only, dsh 0.2 or later only, for now. And a paired phone has the
same authority over that Mac as your own terminal — that's what makes it
useful, and it's why the app locks itself behind Face ID and why revoking a
phone happens on the Mac, where it can't be faked.

Everything is MIT and public, for audit — the iOS app, the Mac companion and
its dsh plugin, the relay, the protocol. Self-host the relay if you don't
trust ours (one Node process; you give up lock-screen push, because Apple
only delivers pushes signed with the developer's key):
https://github.com/0x5446/rowel

I'll be here all day — happy to answer anything, especially the skeptical
questions about the crypto and what the relay can still observe (metadata:
that's in the privacy page, stated plainly).
```

## Launch logistics

- Launch 00:01 PT; maker comment within the first 5 minutes.
- Don't launch the same day as Show HN; PH after HN reuses the HN discussion
  as social proof (or vice versa — just not simultaneously).
- Reply to every comment day one; the skeptical crypto questions are the
  conversion moments, not attacks — the e2e-test answer and the metadata
  honesty are the two prepared responses (`GTM.md` §四 has the full
  objection playbook).
- Do not mention future pricing anywhere (`GTM.md` §2.3-⑦: category price
  mode is zero; "free, open source" is the correct complete answer today).
