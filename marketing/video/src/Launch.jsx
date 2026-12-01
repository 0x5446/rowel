/**
 * The launch video: an agent stopped on a permission request, and a person
 * unblocking it from a phone. One shot, three shapes (see Root.jsx).
 */

import React from 'react'
import { Cut } from './Cut.jsx'

const LINES = [
  { beat: 'notified', offset: 0.7, text: 'It found you.' },
  { beat: 'opened', offset: 0.2, text: 'Your agent stopped to ask.' },
  { beat: 'asked', offset: 1.2, text: 'What it wants to run, and why.' },
  { beat: 'allowed', offset: 0.1, text: 'One tap, from wherever you are.' },
  { beat: 'allowed', offset: 3.4, text: 'The Mac carries on.' },
]

// The approval card sits at the bottom of the screen and Allow at its right.
// Fractions of the recorded screen, read off a 1.1 take; re-check them when
// the card moves.
const FOCUS = {
  from: 'asked', fromOffset: 0.4,
  to: 'allowed', toOffset: 1.3,
  x: 0.5, y: 0.84,
  // The card spans nearly the full width, so this is about as far in as the
  // camera can go before it cuts the card's sides. The landscape cut already
  // shows the phone overscaled, so it does not move in at all.
  scale: 1.18, wideScale: 1,
  // The card is gone the moment Allow registers, so the ring starts just before.
  tap: { beat: 'allowed', offset: -0.2, x: 0.72, y: 0.84 },
}

export function Launch({ timeline, wide = false }) {
  return <Cut timeline={timeline} lines={LINES} video="phone.mp4" wide={wide} focus={FOCUS} />
}
