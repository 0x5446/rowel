# Launch Thread — X

Seven tweets. Rules baked in: no link until the last tweet (X suppresses
outbound links in the first post), no emoji, no "Introducing", each under
280 characters (counts verified). Tweet 1 carries the clean 1.1+ recording
`site/public/_/media/approve.mp4` (recorded on real 1.1 with no test-runner
icon). Always include `rowel.novabox.ai` / `github.com/0x5446/rowel` in the
links to disambiguate from the unrelated `rowel.app`.

Sequencing (per `GTM.md` §4): Phase 2 (after Show HN and Linux.do / V2EX),
leveraging real community discussion as social proof.

---

**1/** *(attach `site/public/_/media/approve.mp4` — clean real recording of Rowel answering a live permission request)*

```
Your coding agent hit a permission prompt 40 minutes ago.

You were on a train. It's still waiting.

Rowel puts that approval on your iPhone — end-to-end encrypted to your own Mac or Linux machine, with the full command and diff before you say yes.
```

**2/**

```
A paired phone has the same authority over your computer as your own terminal.

Handing that to a closed-source app or a plaintext IM bot felt wrong — so the whole stack (iOS app, dsh plugin, protocol, relay) is MIT open source and auditable.
```

**3/**

```
The ask reaches your lock screen, but the push carries no content: one fixed sentence from the relay's source, plus your machine's name. Tap it and the phone opens its own encrypted tunnel to fetch what the agent is actually asking.
```

**4/**

```
"The relay can't read your traffic" is a claim about structure, not conduct.

Noise IK, X25519, ChaCha20-Poly1305. Platform crypto only, zero third-party crypto deps. An e2e test taps the relay and fails if a method name, session id or title ever appears.
```

**5/**

```
On the same Wi-Fi, the phone talks to your machine directly and the relay never carries the session.

Through one tunnel: streaming replies with reasoning, tool cards, live queue steering, whiteboard photo attach, traces, forks, model switching.
```

**6/** *(the honesty tweet — highest trust & share rate in dev threads)*

```
The edges, stated plainly: iPhone only (iOS 17+). DeepSeek Harness (dsh 0.2+ / 0.3) only, for now. And revoking a paired phone happens on your computer (`bridle revoke`) — never trust the lost phone to revoke itself.
```

**7/**

```
Free on the App Store worldwide (incl. mainland China with a dedicated CN relay). MIT, all of it. No accounts — install with `dsh plugin add @rowel/bridle-plugin`, scan one QR code. Self-host the relay if you prefer.

rowel.novabox.ai
```

*(Then reply to tweet 7 with the two direct links, one reply each:
`https://apps.apple.com/app/id6807263060?ct=x-launch` and
`https://github.com/0x5446/rowel`. The `ct` value shows up under Campaigns in
App Store Connect, so X downloads can be told apart.)*

---

## Posting notes

- Reuse `site/public/_/media/approve.mp4` on Tweet 1 (clean 1.1+ clip, already verified free of `RowelUITests-Runner`).
- Post in Phase 2 after Show HN / Linux.do / V2EX; optionally reply to Tweet 7 with a link to the Show HN discussion or a highlight comment.
- Word to avoid on this platform for this product: "control your coding agent from your phone" as a standalone pitch — big labs own that sentence; Tweet 1's scenario framing + Tweet 2's full-stack-MIT trust wedge differentiate Rowel immediately.
