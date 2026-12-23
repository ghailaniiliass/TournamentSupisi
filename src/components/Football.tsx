import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'

/* A real football: the truncated icosahedron projected on a sphere and drawn on canvas. */
type V = [number, number, number]
const PHI = (1 + Math.sqrt(5)) / 2
const unit = ([x, y, z]: V): V => {
  const l = Math.hypot(x, y, z)
  return [x / l, y / l, z / l]
}
const mix = (a: V, b: V, t: number): V => unit([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

const corners: V[] = [-1, 1].flatMap((a) =>
  [-PHI, PHI].flatMap((b) => [unit([0, a, b]), unit([a, b, 0]), unit([b, 0, a])]),
)
const near = Math.max(...corners.slice(1).map((c) => dot(corners[0], c))) - 1e-6
const arc = (a: V, b: V, n = 7) => Array.from({ length: n }, (_, i) => mix(a, b, i / (n - 1)))

const pentagons = corners.map((c) => {
  const ref = unit(cross(c, Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]))
  const ref2 = cross(c, ref)
  const pts = corners
    .filter((o) => o !== c && dot(o, c) > near)
    .sort((p, q) => Math.atan2(dot(p, ref2), dot(p, ref)) - Math.atan2(dot(q, ref2), dot(q, ref)))
    .map((o) => mix(c, o, 0.345))
  return pts.flatMap((p, i) => arc(p, pts[(i + 1) % 5]).slice(0, -1))
})
const seams = corners.flatMap((a, i) =>
  corners.slice(i + 1).filter((b) => dot(a, b) > near).map((b) => arc(mix(a, b, 0.345), mix(a, b, 0.655))),
)

export function Football({ size, speed = 0.45, className }: { size: number; speed?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const still = useReducedMotion()
  const rate = useRef(speed)
  rate.current = speed

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')!
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    el.width = el.height = size * dpr
    const R = (size * dpr) / 2 - 1
    let angle = 0.6
    let last = performance.now()
    let frame = 0

    const draw = () => {
      const [ca, sa, cb, sb] = [Math.cos(angle), Math.sin(angle), Math.cos(0.45), Math.sin(0.45)]
      const turn = ([x, y, z]: V): V => {
        const x1 = x * ca + z * sa
        const z1 = -x * sa + z * ca
        return [x1 * cb - y * sb, x1 * sb + y * cb, z1]
      }
      ctx.setTransform(1, 0, 0, 1, R + 1, R + 1)
      ctx.clearRect(-R - 2, -R - 2, 2 * R + 4, 2 * R + 4)
      ctx.save()
      ctx.beginPath()
      ctx.arc(0, 0, R, 0, 7)
      ctx.clip()
      ctx.fillStyle = '#f3f6f8'
      ctx.fillRect(-R, -R, 2 * R, 2 * R)
      ctx.lineCap = ctx.lineJoin = 'round'
      ctx.strokeStyle = '#69748a'
      ctx.lineWidth = R * 0.022
      for (const s of seams) {
        const p = s.map(turn)
        if (p.every((v) => v[2] < 0)) continue
        ctx.beginPath()
        p.forEach((v, i) => (v[2] < 0 ? undefined : i && p[i - 1][2] >= 0 ? ctx.lineTo(v[0] * R, v[1] * R) : ctx.moveTo(v[0] * R, v[1] * R)))
        ctx.stroke()
      }
      ctx.fillStyle = ctx.strokeStyle = '#10151f'
      for (const f of pentagons) {
        const p = f.map(turn)
        if (p.every((v) => v[2] < 0)) continue
        ctx.beginPath()
        for (const [x, y, z] of p) {
          const k = z < 0 ? 1 / Math.hypot(x, y) : 1 // hidden points slide to the rim
          ctx.lineTo(x * k * R, y * k * R)
        }
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
      const light = ctx.createRadialGradient(R * 0.35, -R * 0.42, R * 0.05, R * 0.1, -R * 0.1, R * 1.15)
      light.addColorStop(0, 'rgba(255,255,255,.35)')
      light.addColorStop(0.35, 'rgba(255,255,255,0)')
      light.addColorStop(0.75, 'rgba(8,11,18,.42)')
      light.addColorStop(1, 'rgba(8,11,18,.88)')
      ctx.fillStyle = light
      ctx.fillRect(-R, -R, 2 * R, 2 * R)
      const grass = ctx.createRadialGradient(0, R * 1.15, 0, 0, R * 1.15, R * 0.75)
      grass.addColorStop(0, 'rgba(182,255,0,.3)')
      grass.addColorStop(1, 'rgba(182,255,0,0)')
      ctx.fillStyle = grass
      ctx.fillRect(-R, -R, 2 * R, 2 * R)
      ctx.restore()
    }
    const loop = (now: number) => {
      angle += Math.min((now - last) / 1000, 0.05) * rate.current
      last = now
      draw()
      frame = requestAnimationFrame(loop)
    }
    if (still) draw()
    else frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [size, still])

  return <canvas ref={canvas} aria-hidden className={className} style={{ width: size, height: size }} />
}
