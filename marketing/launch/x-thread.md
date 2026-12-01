# Launch Thread — X

Seven tweets. Rules baked in: no link until the last tweet (X suppresses
outbound links in the first post), no emoji, no "Introducing", each under
280 characters (counts verified). Tweet 1 carries the video — first two
seconds must show the lock-screen notification lighting up.

Every claim below is source-true: content-free push (`relay-worker` APNs
constant + `Push.swift`), ciphertext-only relay (e2e test name is literal),
LAN racing (`RelayDirectory`/`LocalNetwork`), photo attach up to 4 images
(`Composer.swift`), single-agent honesty (dsh only), revoke semantics
(README).

---

**1/** *(**re-record before posting**: the 30 Sep cut shows app 1.0, and its
home-screen shot has a `RowelUITests-Runner` icon next to Rowel. Run
`ios/demo.sh` on 1.1 and delete the test runner from the simulator first.)*
*(attach `marketing/video/out/rowel-vertical.mp4` — 23 s, and every
frame of it is a recording of the real app answering a real permission
request, produced by `ios/demo.sh`)*

*What it shows, in order: the lock-screen alert arriving on a phone that is
not in use; the conversation, with the write the agent was refused and the
reason it gives for asking; Allow; the card gone and the work continuing.
There is no Mac half — the harness's web UI has no per-session URL, so the
window cannot be aimed at the conversation being approved. The claim survives
without it: the phone shows the agent stopped and then not stopped.*

```
Your coding agent hit a permission prompt 40 minutes ago.

You were on a train. It's still waiting.

Rowel puts that approval on your iPhone — end-to-end encrypted to your own Mac, with the full command and the diff in front of you before you say yes.
```

**2/**

```
The ask reaches your lock screen, but the push carries no content: one fixed sentence from the relay's source, plus your Mac's name. Tap it and the phone opens its own encrypted tunnel to your Mac and shows what the agent is actually asking.
```

**3/**

```
Whiteboard sketch, napkin drawing, an error on someone else's screen — photograph it, attach it, say "build this."

The photo rides the same sealed channel as everything else. It reaches the agent on your Mac and nothing in between can open it.
```

**4/**

```
"The relay can't read your traffic" is a claim about structure, not conduct.

Noise IK, X25519, ChaCha20-Poly1305. Keys live only on your phone and your Mac. A test taps the relay and fails if a method name, session id or chat title ever shows up in what it carries.
```

**5/**

```
On the same Wi-Fi, the phone talks to your Mac directly and the relay never carries the session. Elsewhere, both paths race and the fastest wins.

Through that one tunnel: streaming replies with reasoning, tool cards, approvals, forks, full-text search, model switching.
```

**6/** *(the honesty tweet — historically the most-shared one in dev threads)*

```
The edges, stated plainly: iPhone only. DeepSeek Harness (dsh) 0.2+ only, for now. And a paired phone has the same authority over that Mac as your own terminal — `bridle revoke` on the Mac is what takes it back. Know that before you pair.
```

**7/**

```
Free on the App Store. MIT, all of it. No accounts — pairing is a QR code your terminal prints. Don't trust our relay? Run your own: one Node process. (You give up lock-screen push; Apple only takes ours.)

rowel.novabox.ai
```

*(Then reply to tweet 7 with the two direct links, one reply each:
`https://apps.apple.com/app/id6807263060?ct=x-launch` and
`https://github.com/0x5446/rowel`. The `ct` value shows up under Campaigns in
App Store Connect, so X downloads can be told apart.)*

---

## Posting notes

- After tweet 7, reply to your own thread with the uncut recording —
  `marketing/video/raw/phone.mov`, 35 seconds, no captions and no cut. Threads
  with a follow-up video in replies get a second algorithmic wave, and an
  uncut take is also the answer to "is this edited". It is not committed;
  regenerate it with `ios/demo.sh`.
- The other two shapes are rendered at the same time:
  `rowel-square.mp4` for feeds that crop, `rowel-wide.mp4` for YouTube and the
  site. Posting only 16:9 gives up the feed everywhere that is not YouTube.
- Do not schedule this the same hour as the Show HN — one channel at a time,
  X first or HN first per `GTM.md` §3.7 sequencing.
- Word to avoid on this platform for this product: "control your coding
  agent from your phone" as a standalone pitch — both Anthropic and OpenAI
  ship that sentence about their own products (`GTM.md` §2.5); tweet 1's
  scenario framing exists to dodge it.
