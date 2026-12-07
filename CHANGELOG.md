# Changelog

What changed between releases, from the point of view of someone using it. The
commit log has the rest.

Versions are the tags `install.sh` can install. `ROWEL_REF` in that script names
the one it installs by default, so a release here and a change to that line are
the same decision.

A change someone using Rowel would notice adds a bullet under `## Unreleased`
in the same pull request. Releasing turns that section into the version's
heading (`.github/workflows/release.yml`, via `scripts/release.mjs`).

## Unreleased

## 0.2.4 — 2026-12-07

- **A relay in mainland China.** On a Mac in mainland China, `bridle relay cn`
  moves the machine to `wss://relay.maodou.me`, which runs the same blind
  switchboard on an ICP-filed host there and sends lock-screen pushes too.
  `bridle relay default` moves it back; `bridle relay` shows which one is in
  use. Phones paired before the switch need pairing again.

## 0.2.3 — 2026-12-03

- **`bridle plugin install` from an npm install points at `dsh plugin add`.**
  An npm install has no checkout beside the CLI for that command to find,
  and it used to say the plugin was not built.

## 0.2.2 — 2026-12-01

- **Bridle recognises dsh 0.2.3.** dsh 0.2.3 answers a request without a
  cookie with an HTML sign-in page instead of the line "dsh web
  authentication required", and Bridle, which knew dsh by that line, took
  it for some other service: `bridle status` could not name it, and there
  was no relay connection and no pairing link. Both pages are recognised
  now; a plain 401 from anything else is still refused. (#29)

- **Also on npm, as a dsh plugin** (since 2026-12-03): `dsh plugin add
  @rowel/bridle-plugin`, then `npx @rowel/bridle pair`. Same 0.2.2; the
  install script keeps working, and one of the two is enough.

## 0.2.1 — 2026-10-12

- **`bridle --version` prints the version.** It used to fall through to
  starting a Bridle — and, with no dsh running, launching one, which on a Mac
  part-way through upgrading dsh was the old dsh, holding the port the new one
  needed. `--version`/`-v` and `--help`/`-h` now do what they say, and an
  option no command reads is refused instead of ignored.

- **The installer builds the dsh plugin.** `bridle plugin install` — how
  Bridle signs in to a dsh that is already running — needs it, and a fresh
  0.2.0 install answered it with "the plugin is not built". (The installer
  is served from the repository, so this was live within the hour; the note
  is here for anyone who installed 0.2.0 in that window: run the installer
  again.)

- **Contact: rowel@novabox.ai**, for questions, conduct and security reports.

## 0.2.0 — 2026-10-12

**For dsh 0.2, and only dsh 0.2.** dsh 0.2 replaced its whole API — how a
client signs in, every method name, the event stream — and this Bridle, with
app 1.1, speaks the new one. dsh 0.1 stays served by Bridle 0.1.x and app 1.0
(`ROWEL_REF=v0.1.7`). Back up `~/.dsh` before upgrading dsh: it rewrites the
directory, and 0.1 cannot read what 0.2 writes. The README's *Upgrading from
dsh 0.1* has the steps, including putting back gateway models (Command Code,
OpenRouter, …) that dsh 0.2's import drops.

- **Signs in to dsh.** dsh 0.2 answers nothing without the token it prints.
  Bridle reads it when it starts dsh itself, or receives it as dsh's plugin —
  `bridle plugin install` puts it there, for a dsh that is already running.
  `bridle status` and `bridle doctor` say which dsh this is and whether Bridle
  is signed in to it.

- **Passes dsh through instead of translating it.** The phone calls dsh's own
  endpoints and opens its own streams through the tunnel (tunnel version 2), so
  a new dsh feature needs an app update, not a Bridle one. The replay buffer and
  the history thinning are gone: after a reconnect the app opens each stream
  again and dsh sends it the whole current state.

- **Rings the phone from dsh's own requests.** Bridle listens to dsh's
  approval and question requests itself, rings once per request when no phone
  is attached, and forgets a request the moment anyone answers it — across dsh
  restarts and network blips without ringing twice.

- **The installer says when Bridle and dsh do not match**, rather than
  installing a Bridle that cannot talk to the dsh on this Mac.

- **Search and folder browsing instructions corrected** on the site: the search
  index takes `path: ':memory:'` (dsh does not expand `~`, and makes a folder
  named `~`), and dsh has to be stopped before adding it — added while dsh runs,
  it takes every conversation offline until dsh restarts.

## 0.1.7 — 2026-09-30

- **`bridle pair --code` works on a fresh install too.** The app's "Enter a
  code instead" sends people to it, and with no Bridle running it only said
  one was needed. It now becomes that Bridle, as `bridle pair` does since
  0.1.6: it publishes the code once it is registered at the Relay, asks you to
  accept the phone in the same terminal, and keeps running after.

## 0.1.6 — 2026-09-30

- **`bridle pair` works on a fresh install.** It is what the installer, the
  app and the site tell a new person to run, but it only printed a pairing
  code and exited — and a code is answered by the running Bridle, so with none
  running, the phone that scanned it waited on nothing. With no Bridle running
  it now becomes one, like `bridle --pair`: the code first, then it keeps
  running. `bridle pair --code` still needs a Bridle already running, and says
  so. The installer's last lines now say how to move it into the background.

## 0.1.5 — 2026-09-29

- **The dsh plugin says the version it is.** It reported 0.1.2 to `bridle
  status` and the Relay through every release since, because the number was
  written into the code; it now reads its package version, as the CLI does.

- **Limits where anyone could reach.** The local-network listener, open to
  everyone on the same Wi-Fi, now holds at most eight connections that have
  not completed a handshake and drops any that take longer than ten seconds;
  its message ceiling matches the tunnel's 32 MB instead of 64. Exporting a
  conversation too big for the tunnel stops reading at the limit rather than
  loading the whole archive (three times over) before refusing it. On the
  hosted Relay, a phone and a Mac behind the same home address no longer share
  one rate-limit bucket, and wakes are rate-limited per machine with the
  machine name capped at 64 characters. The self-hosted Node relay no longer
  keeps the APNs tokens its wakes carry, and the deployment notes now say
  plainly that it does not send notifications.

- **The screen keeps up while the agent writes a long file into a code
  block.** A code block was drawn as one piece of text, laid out whole every
  time it grew — thirty times a second while streaming. At 60 KB that took
  about a second, so the app showed roughly three frames a second and ignored
  taps for as long as the file was being written. Code is now drawn in slices
  of 40 lines and only the last one is redrawn: measured on the simulator, 95%
  of frames dropped became 7–9%, and the longest freeze went from about a
  second to under 100 ms. An opened thinking block that is still streaming
  shows its last 8 KB for the same reason, and all of it once the step ends.
  Selecting text in a long code block now stays within 40 lines. Two identical
  blocks in one reply — two `---` rules, say — no longer confuse the layout.

- **Scanning a new code after the Mac refused this phone works.** The refused
  screen says to run `bridle pair` and scan again; doing so saved the new code
  and kept using the connection built from the old one, which stayed refused
  until the app was killed. A scan now always starts a fresh connection.

- **Opening a conversation that is mid-answer no longer scrambles it.** The
  live stream almost always beats the history page, and what it delivered was
  folded first — so the answer being written landed *above* the messages it
  follows, and a tool result that arrived live was dropped. Live events now
  wait for the page and are folded behind it. A page that fills in above no
  longer adds a second, never-finishing copy of a reply already on screen.

- **A conversation opened during a dropout finishes loading when the
  connection returns**, instead of spinning until the app is restarted — and
  its command list is fetched again, so `/permission` goes to the Mac rather
  than to the model as words. A refetch after a long gap now reloads only the
  conversation on screen (the app keeps at most eight in memory), where it
  used to reload every conversation opened since launch.

- **A message cut off by a dropout is not reported as unsent when it may have
  arrived.** If the connection died after the message left the phone, the
  bubble stays until the Mac's copy replaces it; only if nothing comes within
  30 seconds does the app say it may not have reached the Mac. Approval and
  question cards from before a reconnect are cleared and rebuilt from what the
  Mac is still waiting on, and renaming a conversation on the phone no longer
  stops later renames on the Mac from showing.

- **Nothing is lost when the Bridle restarts, or when one event is too big to
  send.** Event numbers start again at 1 in every Bridle process, and a phone
  reconnecting after a restart asked to resume from its old number — which the
  new process, already past it, answered with its own later events as if
  nothing had happened. Whatever came first, a question included, never
  arrived. The phone now says which process its number came from, and a
  different one is answered with a refetch. An event over the 32 MB tunnel
  limit used to be dropped on the assumption that the phone would notice the
  gap; it could not when that event was the last one, so the Bridle now says so
  itself.

- **The Relay can no longer pair itself with your Mac.** `bridle pair`
  published the pairing bundle to the Relay for the short code, and that bundle
  carried the same one-time token as the QR — so whoever ran the Relay, or got
  into it, could present the token first and become a paired phone: a shell on
  the Mac. Scanning the QR did not protect you, because the token had already
  left. The QR's token now never leaves the Mac, and the short code carries a
  different one that only earns a *request*: `bridle pair --code` shows the
  requesting phone's key and asks `Accept? [y/N]`, and the app shows its own
  key while it waits. `bridle start` and plain `bridle pair` show only the QR.
  An invitation made by an older Bridle is discarded on upgrade, since its
  token may already be at the Relay.

- **Revoking a phone sticks.** `bridle revoke` in one terminal and a running
  Bridle in another both write `~/.rowel/bridle.json`, and each used to write
  back its whole copy of the file. A copy read before the revoke put the phone
  back the next time the daemon saved anything — a push token, a last-seen
  time. Every change is now made to what is on disk at that moment, under a
  lock, so neither writer can undo the other. The same fix keeps a
  `ROWEL_RELAY_URL` or `ROWEL_DSH_URL` set for one run from being written into
  the file as the machine's configuration, and makes the plugin's `relay: ''`
  do what its description says: no Relay.

- **A question the agent can no longer ask stops showing up, and a phone is
  rung once per question.** A pending approval lives in the dsh process; when
  dsh restarted, the Bridle kept offering it to every phone that connected and
  rang for it on every Relay reconnect, for a question nobody could answer.
  The Bridle now notices which requests dsh does not re-send after it comes
  back, drops them, and tells any phone that is connected, so the card goes.
  Separately, a phone that was already rung for a question is not rung again
  just because the Mac woke from sleep or changed network. And a phone that
  disappears without closing its connection is let go after about a minute,
  instead of being counted as listening — which silenced its notifications.

- **A command typed into the message field is now run, instead of being handed
  to the agent as words.** The composer has always offered skills under a slash,
  and for a skill that is the whole mechanism: it is text, and the model reads
  it. A *command* is not text — `/permission`, `/compact`, `/goal`, `/plan` and
  `/export` are things the Mac runs — and a `session.prompt` carrying a slash
  line lands in the log as an ordinary user message and starts a turn. So typing
  `/permission read-only` used to send those words to the model, which quietly
  did nothing. The list now comes from the machine's own `commands/list`, so it
  also says what a command takes (`/permission <preset>`); a line naming one of
  them goes to the command path; and the machine's answer appears in the
  transcript as its own line — `/permission read-only — preset read-only`.
  Everything else still goes to the model, including a path, a sentence, a
  skill, and a command name the Mac does not list. A command with a photo
  attached is refused with a line saying so: a command takes no attachments, and
  nothing can un-attach one once it has been sent.

- **A running conversation's access mode can now be changed from the phone.**
  Session ▸ Access was a badge that said the mode is fixed when a conversation
  starts, and that was wrong — it was measured through the only write the app
  had, `settings.update {ns: permission, patch: {defaultPreset}}`, which sets the
  mode *new* conversations begin in and by design leaves a running one alone. The
  mode of a conversation is changed by the Mac's `/permission` command, which
  writes to that one session's log, so the three presets are now a picker: read
  only, workspace write, and full access, that last one behind a confirmation
  because it drops the sandbox *and* the approval prompts. Only this conversation
  moves — every other one keeps what it was running under — and the checkmark
  follows the Mac's own `permissions` projection rather than a local guess, so it
  cannot claim a mode the agent is not actually running under.

- **A fast reply no longer freezes the screen.** The harness streams chunks far
  faster than a screen refreshes — two hundred a second is ordinary, and the
  field report that produced the diagnostic came from exactly that rate. Each
  chunk was folded into the transcript on its own, and every change to the
  transcript is a SwiftUI update pass: the bubble being written was re-parsed and
  re-laid-out once per token. A TestFlight build was killed by iOS for spending
  more than its ten-second scene-update allowance on the main thread inside
  `AttributeGraph`, and the person holding the phone saw a screen that would not
  scroll and a button that would not take a tap. Chunks are now held for one
  frame and folded together — the transcript ends up identical, because the fold
  is order-preserving and additive — following the tail is the scroll view's own
  bottom anchor rather than a `scrollTo` per chunk (which was the other half of
  the same cost: each call made the lazy stack lay itself out to the end again),
  and the live line under "Thinking…" reads the end of the reasoning block rather
  than all of it. Measured on the starvation rig at the rate the harness actually
  streams (condition K, 200 chunks a second into a 190 KB open bubble): frames
  delivered went from 58% to 83%, and the worst stall from 314 ms to 183 ms.

- **A question card taller than the screen no longer hides its own Send
  button, or its first question.** The card sits in a band above the composer —
  an approval, a question, the queue — and that band was a plain stack: nothing
  in it had a height cap and nothing in it could scroll. Three questions with
  ten described options is taller than a phone, so the column overflowed at both
  ends. The first options slid under the navigation bar where no drag could
  reach them, and the composer and the card's Send button were pushed past the
  bottom edge into the strip iOS keeps for the home gesture — where a tap is
  the system's, not the button's, which is why Send looked dead rather than
  merely low. The band now measures itself, takes at most half the screen, and
  scrolls inside when its content needs more, and a question card keeps its
  questions in a scroll region with the Send button pinned below them.
  `InterruptLayoutTests` renders the real screen and fails if an accent-coloured
  button is ever drawn inside the bottom inset again.

- **Opening a conversation no longer says it is empty first.** The view was
  handed a conversation with no messages and no reason given, because the flag
  that says "still loading" was set one Task later — so every conversation
  opened by flashing "Nothing here yet" before its contents arrived.

- **A conversation started from the phone is now in the Mac's sidebar under its
  folder, not under Ungrouped.** The phone seats conversations by working
  directory — dsh's own rule, and the reason the two screens read the same — but
  the Mac's sidebar reads dsh's workspace ledger, which is written only when a
  conversation is created *into* a workspace and is never backfilled. A
  conversation started in a folder that had no workspace yet was therefore
  missing from the Mac for good. Starting a conversation now claims its folder
  first, so the ledger write has something to name. What it costs is a section
  on the Mac nobody made there by hand — a row in a list, removable, with
  nothing on disk behind it. Conversations already stranded that way stay
  stranded: nothing on the wire backfills them. `WorkspaceWriteTests` pins the
  claim-then-join sequence and both refusals.

## 0.1.4 — 2026-09-01

- **A machine that was plainly running could report itself offline to the
  phone, forever.** The machine id is a hash of the signing key, domain-separated
  by the project's name — so the rename changed it, while the copy cached in
  `bridle.json` stayed on the old value. The Relay never reads that copy (it
  derives the id from the signature), so registering kept working; the pairing
  bundle does read it, so the phone was sent looking for a machine that could
  not exist. The id is derived on load now and the stale copy corrected once.

## 0.1.3 — 2026-09-01

- **Reins is now Rowel, and 0.1.2 cannot reach anything any more.** The project
  was renamed after 0.1.2 was tagged, and the installer went on handing out
  0.1.2 for the rest of the day — so a fresh install printed "scan this in the
  Reins app", built its identity in `~/.reins`, and dialled
  `wss://reins-relay.novabox.ai`, which no longer exists. Nothing about the
  failure said "you installed the wrong version": the QR simply never worked.
  **Upgrade by re-running the installer.** Then note what moved:
  - the home is `~/.rowel`, not `~/.reins`, and the environment variables are
    `ROWEL_*`
  - the relay is `wss://rowel-relay.novabox.ai`; an install that still names
    an old address is moved to it on load, so a config you did not write
    yourself needs no attention
  - the identity does **not** move with the rename, so the machine is new to
    your phone and each device pairs once more. `~/.reins` can be deleted
    after that.
- **Photos in a conversation are drawn instead of standing as grey squares.**
  A history page names its images rather than carrying them, and the app had
  the parser for the reference and the call for the bytes but nothing joining
  them, so every image read back from the log showed the placeholder forever.
  The bytes are now fetched when a thumb is about to draw, once per image, and
  downsampled while decoding — a phone that kept full-size photos to fill
  56-point squares would run out of memory on a conversation with a few.
- **A failure talking to the harness says which call failed and why.** Node
  reports every connection-level failure as the three words "fetch failed" and
  puts the reason one level down; the phone was shown only the three words. It
  now gets the method and the root cause.

## 0.1.2 — 2026-09-01

- **Two Bridles claiming one identity now lose quickly instead of fighting all
  night.** A leftover copy of a `ROWEL_HOME` used to displace the real machine
  in a tight loop — thousands of relay requests in two hours, and a machine
  that never stayed online. A second daemon now refuses to start against a home
  that already has a live one, a tunnel earns its backoff reset by staying up
  rather than by merely connecting, and the relay rate-limits a machine that
  redials too hot.
- **A full disk no longer silently kills the daemon.** The heartbeat tolerates
  a state file it cannot write instead of throwing out of a timer.
- **`bridle instances` lists every identity on this Mac — which dsh each one
  fronts, which is running — and `bridle reset` retires one deliberately.**
- **A Bridle can bind a dsh by its home, not just by a port.** `bridle start
  --dsh-home <dir>` reads the address the home itself declares, so the binding
  follows the world rather than whatever answered first. When the harness moves,
  the daemon says so out loud.
- **`bridle pair` says which dsh the invitation is for.** A `harness:` line
  under the QR code names the URL and, when bound by home, the `DSH_HOME` — so
  a Mac running two of them hands its phone the right one.
- **The phone can tell same-named Macs apart, and you can rename one.** Paired
  machines with identical names grow a fingerprint suffix; the machine's detail
  page shows the fingerprint and harness port, takes a new name that survives
  re-pairing, and moves Forget to the bottom where it stops being the only
  button left to press.
- **When a machine is unreachable, the app says which layer died and what to
  type.** The empty state distinguishes "Bridle isn't connected to the relay"
  from "Bridle is up but dsh isn't", and the rescue card prints commands with
  the right `ROWEL_HOME` already filled in.
- **Rescue commands are spelled in a way that exists.** They said
  `npx @rowel/bridle`, but no such npm package is published — that path ends in
  a 404 at the worst possible moment. Bare `bridle` is what the installer puts
  on the PATH, and the pairing sheet now says the install line is what provides
  it.

## 0.1.1 — 2026-08-20

- **Conversations resume where they left off.** Reopening a session starts at the
  last thing said rather than at the top.
- **A model that declines to answer says so.** The transcript used to show the
  space where a reply would have been.
- **Push notifications work on a phone that is not running.** The membership that
  gates the entitlement is live, so the wake path is enabled rather than
  commented out. The push itself carries no content — the phone opens its own
  tunnel and asks the machine what happened, and posts a local notification with
  the real words.
- **`bridle` says when the running process is older than the code on disk.** An
  update that never restarted used to look like a bug in the new code.
- Repository scaffolding for being public: `SECURITY.md` with the threat model
  and a disclosure process, `CONTRIBUTING.md`, a code of conduct, issue and pull
  request templates, and CI.
- **The app stops promising a check the Mac never offered.** Pairing told you to
  compare six digits against something `bridle pair` has never printed. It points
  at the key fingerprint instead, which both ends do show and which catches the
  same substitution.
- **Four purpose strings were missing from every build.** `INFOPLIST_KEY_*` build
  settings are ignored when a target ships its own `Info.plist`, so scanning a
  pairing code terminated the app rather than asking for the camera, and direct
  connections on the local network failed with no prompt and no error.
- **Continuing a conversation no longer starts with a folder picker.** The button
  opens where the last one was; hold it to choose somewhere else.
- An app icon.

## 0.1.0 — 2026-08-19

The first tag anyone can install from.

`install.sh` had always pointed at this name and it had never existed, so the one
line the app tells people to paste would have failed at the clone the moment this
repository went public. A tag rather than a branch, because `main` moves and an
installer that follows it installs whatever was pushed most recently — onto a
machine that is about to be handed the same authority as its own shell.

**Pairing.** A QR code in the terminal, or an 8-character short code for when the
camera is not an option. One-time tokens. No accounts, no server address to type,
no password.

**One tunnel, everything through it.** A single
`Noise_IK_25519_ChaChaPoly_SHA256` channel carries every interaction with the
harness. The relay switches sealed frames by circuit number and holds no key
material. The protocol is implemented twice, in TypeScript and in Swift, and
pinned to itself by deterministic test vectors.

**Reachability without configuration.** Bridle dials out, so there is nothing to
open on the router. On a shared network the app talks to the Mac directly; the
two paths are raced with the relay given a head start delay, and the local one
wins. Tailscale addresses are found automatically, and `--advertise` covers a
tunnel hostname the machine cannot discover for itself.

**Reading and driving.** The event log folds into a transcript on the phone —
diffs, terminal output, file reads, to-do lists, and reasoning as it arrives.
Sessions grouped by workspace with anything waiting on you above everything else.
Approvals and questions, including the ones raised while nobody was attached.
Model and reasoning-effort pickers, slash commands, subagents, a trace view, and
what the session cost.

**Resume without gaps.** Reconnecting replays what was missed from a ring buffer.
When the buffer cannot cover the gap the machine says so and the phone refetches,
rather than silently rendering a transcript that is missing a piece.

**Waking a phone that is not running,** without telling anyone what it is about.

**The app locks itself,** because a paired phone that is unlocked in someone
else's hands is a shell with no further challenge. Face ID, Touch ID, or a
passcode, on launch and after an idle timeout, and the screen is covered the
moment the app stops being frontmost.

**Two relays, one wire format.** A Node process and a Cloudflare Worker on
Durable Objects. The public relay runs the Worker; the same acceptance suite runs
against both.

**Identity backup.** `bridle backup` and `bridle restore`, encrypted under a
passphrase, because a machine that loses its static key is indistinguishable from
an impostor to every phone paired with it.
