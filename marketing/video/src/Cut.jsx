/**
 * A cut: one recording of the real app, framed as a phone, with captions.
 *
 * Shared by the launch video and the App Review walkthrough. The footage is a
 * real recording; everything added here is framing and words, and the words
 * are placed against the beats the recording wrote down rather than against
 * timings typed in by hand.
 *
 * The captions say what is happening rather than what to think about it — the
 * footage carries the claim, so the text only has to keep out of its way and
 * name the moment.
 */

import React from 'react'
import {
  AbsoluteFill, Easing, OffthreadVideo, interpolate, staticFile,
  useCurrentFrame, useVideoConfig,
} from 'remotion'
import { at, has } from './timeline.js'

const INK = '#101114'
const PAPER = '#f7f7f5'
const ACCENT = '#2f6bff'

/**
 * Fade a value in and out around a window.
 * @param {number} frame - current frame.
 * @param {number} from - first frame of the window.
 * @param {number} to - last frame of the window.
 * @param {number} fade - frames of fade at each end.
 * @returns {number} opacity between 0 and 1.
 */
function around(frame, from, to, fade) {
  return interpolate(frame, [from, from + fade, to - fade, to], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  })
}

/**
 * How far the camera has moved in on the focus, 0 to 1.
 *
 * Ease in after `from`, hold, ease back out before `to`. A phone in a feed is
 * a few hundred pixels tall, and at that size the card the whole video is
 * about is a grey smudge; moving in on it is what lets the command be read.
 */
function closeness(frame, from, to, fps) {
  const move = Math.round(0.6 * fps)
  return interpolate(frame, [from, from + move, to - move, to], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
  })
}

/**
 * Where a finger landed: a ring that opens and fades. The recording is driven
 * by a UI test, so there is no finger in it to see.
 */
function Tap({ x, y, start, fps, height }) {
  const frame = useCurrentFrame()
  const life = Math.round(0.55 * fps)
  if (frame < start || frame > start + life) return null
  const t = (frame - start) / life
  const size = height * (0.03 + 0.05 * Easing.out(Easing.cubic)(t))
  return (
    <div style={{
      position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%`,
      width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2,
      borderRadius: '50%', border: `${height * 0.004}px solid ${ACCENT}`,
      background: 'rgba(47,107,255,0.18)', opacity: 1 - t, pointerEvents: 'none',
    }} />
  )
}

/** The recording, in a frame that reads as a phone without pretending to be one. */
function Phone({ height, video, focus, timeline, fps }) {
  const frame = useCurrentFrame()
  const radius = height * 0.055
  const near = focus === undefined
    ? 0
    : closeness(frame, at(timeline, focus.from, fps, focus.fromOffset), at(timeline, focus.to, fps, focus.toOffset), fps)
  const scale = 1 + (focus === undefined ? 0 : (focus.scale - 1) * near)
  return (
    <div style={{
      height,
      aspectRatio: '1320 / 2868',
      borderRadius: radius,
      overflow: 'hidden',
      background: '#000',
      boxShadow: '0 30px 90px rgba(0,0,0,0.28), 0 0 0 1px rgba(0,0,0,0.06)',
    }}>
      {/* Already trimmed on disk. `render.mjs` cuts the lead-in with ffmpeg
          rather than asking the player to skip it: the recording's frame rate
          is whatever the simulator felt like, and trimming by frame against an
          unknown rate is how an edit drifts a few frames every take. */}
      <div style={{
        position: 'relative', width: '100%', height: '100%',
        transform: `scale(${scale})`,
        transformOrigin: focus === undefined ? 'center' : `${focus.x * 100}% ${focus.y * 100}%`,
      }}>
        <OffthreadVideo
          src={staticFile(video)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        {focus?.tap !== undefined && has(timeline, focus.tap.beat) && (
          <Tap x={focus.tap.x} y={focus.tap.y} start={at(timeline, focus.tap.beat, fps, focus.tap.offset)} fps={fps} height={height} />
        )}
      </div>
    </div>
  )
}

/** One caption, on screen until the next one takes over. */
function Caption({ timeline, line, next, fps, width, wide, total }) {
  const frame = useCurrentFrame()
  const from = at(timeline, line.beat, fps, line.offset)
  const to = next === undefined ? total : at(timeline, next.beat, fps, next.offset)
  const opacity = around(frame, from, to, Math.round(0.28 * fps))
  if (opacity <= 0.001) return null
  const rise = interpolate(frame, [from, from + Math.round(0.4 * fps)], [10, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  })
  return (
    <div style={{
      opacity,
      transform: `translateY(${rise}px)`,
      color: INK,
      fontFamily: 'ui-sans-serif, -apple-system, "Segoe UI", system-ui, sans-serif',
      fontWeight: 600,
      fontSize: wide ? width * 0.026 : width * 0.052,
      lineHeight: 1.25,
      letterSpacing: '-0.01em',
      textAlign: wide ? 'left' : 'center',
      maxWidth: wide ? '100%' : '86%',
    }}>
      {line.text}
    </div>
  )
}

/** The last two seconds: what it is, and where to get it. */
function Endplate({ fps, width, total }) {
  const frame = useCurrentFrame()
  const from = total - Math.round(2.2 * fps)
  const opacity = around(frame, from, total, Math.round(0.3 * fps))
  if (opacity <= 0.001) return null
  return (
    <AbsoluteFill style={{
      opacity,
      background: PAPER,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'column',
      gap: width * 0.018,
      fontFamily: 'ui-sans-serif, -apple-system, "Segoe UI", system-ui, sans-serif',
    }}>
      <div style={{ fontSize: width * 0.075, fontWeight: 700, color: INK, letterSpacing: '-0.03em' }}>
        Rowel
      </div>
      <div style={{ fontSize: width * 0.027, color: '#5d6069', fontWeight: 500 }}>
        Your Mac’s coding agent, on your phone
      </div>
      <div style={{ fontSize: width * 0.024, color: ACCENT, fontWeight: 600, marginTop: width * 0.01 }}>
        rowel.novabox.ai
      </div>
    </AbsoluteFill>
  )
}

/**
 * The captions pin to beats: each `{ beat, offset, text }` starts `offset`
 * seconds after its beat and runs until the next one begins — no per-line
 * duration to keep consistent by hand (the first attempt had those, and put
 * two captions on screen at once).
 * @param {object} props
 * @param {Record<string, number>} props.timeline - the cut's beats.
 * @param {{beat: string, offset: number, text: string}[]} props.lines - the captions.
 * @param {string} props.video - the trimmed footage under `public/`.
 * @param {boolean} [props.wide] - words beside the phone rather than under it.
 * @param {boolean} [props.endplate] - close on the name and address.
 * @param {object} [props.focus] - move in on part of the screen between two
 *   beats: `{ from, fromOffset, to, toOffset, x, y, scale, wideScale, tap }`,
 *   `x`/`y` as fractions of the screen, `tap` as `{ beat, offset, x, y }`.
 */
export function Cut({ timeline, lines, video, wide = false, endplate = true, focus }) {
  const { fps, width, height, durationInFrames } = useVideoConfig()
  // In landscape the phone is taller than the frame on purpose. Fitted whole
  // into 1080 lines it is about 430 pixels wide, and at that size the command
  // the video is asking you to read is unreadable — which loses the shot to
  // keep a device outline. Overscaled and anchored low, the part on screen is
  // the part that matters: the card, and the answer.
  const phoneHeight = wide ? height * 1.34 : height * 0.76
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <AbsoluteFill style={{
        flexDirection: wide ? 'row' : 'column',
        alignItems: wide ? 'flex-end' : 'center',
        justifyContent: 'center',
        gap: wide ? width * 0.05 : height * 0.035,
        padding: wide ? width * 0.04 : width * 0.03,
        overflow: 'hidden',
      }}>
        <Phone
          height={phoneHeight}
          video={video}
          timeline={timeline}
          fps={fps}
          focus={focus === undefined ? undefined : { ...focus, scale: wide ? focus.wideScale : focus.scale }}
        />
        <div style={{
          width: wide ? '38%' : '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: wide ? 'flex-start' : 'center',
          justifyContent: 'center',
          minHeight: wide ? undefined : height * 0.12,
          alignSelf: wide ? 'center' : undefined,
        }}>
          {lines.filter(line => has(timeline, line.beat)).map((line, index, shown) => (
            <Caption
              key={index}
              timeline={timeline}
              line={line}
              next={shown[index + 1]}
              total={durationInFrames}
              fps={fps}
              width={width}
              wide={wide}
            />
          ))}
        </div>
      </AbsoluteFill>
      {endplate && <Endplate fps={fps} width={width} total={durationInFrames} />}
    </AbsoluteFill>
  )
}
