import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { COVERS } from './covers'

// One unit is 100 mm, so a page is 130 by 200 mm. Thickness is drawn at 2.4 times life size,
// because a true 15 mm edge is too thin to judge on a phone. The split between stacks is exact.
const W = 1.3
const H = 2
const BOARD = 0.035
const SCALE = 0.024
// COVERS lives in its own file so the shelf does not have to load the 3D code.
const FLAG = '#f2a900'

export type Pose = 'closed' | 'edge' | 'open'
type Props = { title: string; author: string; mm: number; fraction: number; cover: number; stain: string; pose: Pose }

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const edgeTexture = () =>
  canvasTexture(64, 256, (g) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 64, 256)
    let seed = 7
    for (let y = 0; y < 256; y += 2) {
      seed = (seed * 16807) % 2147483647
      g.fillStyle = `rgba(20,36,29,${0.05 + (seed % 100) / 480})`
      g.fillRect(0, y, 64, 1)
    }
  })

const printTexture = () =>
  canvasTexture(256, 394, (g) => {
    g.fillStyle = '#fbfcfa'
    g.fillRect(0, 0, 256, 394)
    g.fillStyle = 'rgba(20,36,29,.42)'
    for (let i = 0; i < 25; i++) {
      const last = i % 7 === 6
      g.fillRect(i % 7 === 0 ? 46 : 34, 40 + i * 12.6, last ? 96 : i % 7 === 0 ? 176 : 188, 3)
    }
  })

function coverTexture(title: string, author: string, color: string) {
  return canvasTexture(520, 800, (g) => {
    g.fillStyle = color
    g.fillRect(0, 0, 520, 800)
    g.fillStyle = '#ffffff'
    g.font = '700 62px "Anek Malayalam Variable", sans-serif'
    const lines: string[] = []
    for (const word of title.split(/\s+/)) {
      const next = lines.length ? `${lines.at(-1)} ${word}` : word
      if (lines.length && g.measureText(next).width <= 430) lines[lines.length - 1] = next
      else lines.push(word)
    }
    lines.slice(0, 6).forEach((l, i) => g.fillText(l, 44, 110 + i * 66, 432))
    g.font = '500 32px "Anek Malayalam Variable", sans-serif'
    g.fillText(author, 44, 750, 432)
  })
}

const YAW: Record<Pose, number> = { closed: -0.62, edge: -1.36, open: -0.12 }
const TILT: Record<Pose, number> = { closed: 0.62, edge: 0.2, open: 0.82 }

function Model({ title, author, mm, fraction, cover, stain, pose, drag }: Props & { drag: React.RefObject<{ yaw: number }> }) {
  const { invalidate, camera, size } = useThree()
  const root = useRef<THREE.Group>(null)
  const readHalf = useRef<THREE.Group>(null)
  const readBlock = useRef<THREE.Group>(null)
  const restBlock = useRef<THREE.Group>(null)
  const topCover = useRef<THREE.Group>(null)
  const spine = useRef<THREE.Group>(null)
  const flags = useRef<(THREE.Mesh | null)[]>([])
  const tail = useRef<THREE.Mesh>(null)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const now = useRef({ open: 0, yaw: YAW.closed, tilt: TILT.closed, f: still ? fraction : 0 })

  const edge = useMemo(edgeTexture, [])
  const print = useMemo(printTexture, [])
  const [fonts, setFonts] = useState(false)
  useEffect(() => void document.fonts.load('700 62px "Anek Malayalam Variable"', title || 'a').finally(() => setFonts(true)), [title])
  const face = useMemo(() => coverTexture(title, author, COVERS[cover % COVERS.length]!), [title, author, cover, fonts])
  useEffect(() => () => face.dispose(), [face])
  useEffect(() => () => (edge.dispose(), print.dispose()), [edge, print])

  const T = Math.max(mm * SCALE, 0.09)
  useEffect(() => invalidate(), [mm, fraction, cover, stain, pose, face, size, invalidate])

  useFrame((_, dt) => {
    const n = now.current
    const k = still ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 5.5)
    const goal = { open: pose === 'open' ? 1 : 0, yaw: YAW[pose] + (drag.current?.yaw ?? 0), tilt: TILT[pose], f: fraction }
    let moving = false
    for (const p of ['open', 'yaw', 'tilt', 'f'] as const) {
      n[p] += (goal[p] - n[p]) * k
      if (Math.abs(goal[p] - n[p]) > 0.0006) moving = true
      else n[p] = goal[p]
    }
    const tR = Math.max(T * n.f, 0.0008)
    const tU = Math.max(T * (1 - n.f), 0.0008)
    root.current!.rotation.y = n.yaw
    root.current!.children[0]!.position.set((-W / 2) * (1 - n.open), -T / 2 * (1 - n.open), 0)

    restBlock.current!.scale.y = tU
    restBlock.current!.position.y = tU / 2
    readBlock.current!.scale.y = tR
    readBlock.current!.position.y = tR / 2
    topCover.current!.position.y = tR + BOARD / 2
    // The read half turns over the spine, then settles so both stacks rest on the table.
    readHalf.current!.position.y = tU + (tR - tU) * n.open
    readHalf.current!.rotation.z = Math.PI * n.open

    const s = spine.current!
    s.scale.y = (T + BOARD * 2) * (1 - n.open) + 0.06 * n.open
    s.rotation.z = (Math.PI / 2) * n.open
    s.position.set((-BOARD / 2) * (1 - n.open), (T / 2) * (1 - n.open) - (BOARD / 2) * n.open, 0)

    flags.current.forEach((m, i) => {
      if (!m) return
      const depth = ((i + 1) / 4) * T
      const inRead = depth <= tR + 1e-4
      const parent = inRead ? readHalf.current! : restBlock.current!.parent!
      if (m.parent !== parent) parent.add(m)
      m.position.y = inRead ? tR - depth : tU - (depth - tR)
      ;(m.material as THREE.MeshStandardMaterial).color.set(inRead ? FLAG : '#b9c6be')
    })
    tail.current!.position.y = tU + 0.004

    const wide = size.width / size.height
    const reach = (pose === 'open' ? 4.9 : 3.5) / Math.min(1, wide / 1.2)
    const dist = camera.userData.dist === undefined ? reach : camera.userData.dist + (reach - camera.userData.dist) * k
    camera.userData.dist = dist
    camera.position.set(0, Math.sin(n.tilt) * dist, Math.cos(n.tilt) * dist)
    camera.lookAt(0, 0, 0)
    if (moving || Math.abs(dist - reach) > 0.002) invalidate()
  })

  const color = COVERS[cover % COVERS.length]!
  // Box faces in order: fore-edge, spine side, top, bottom, tail, head.
  const pages = (tint: string) => [0, 1, 2, 3, 4, 5].map((i) =>
    i === 2 || i === 3
      ? <meshStandardMaterial key={i} attach={`material-${i}`} map={print} roughness={0.95} />
      : <meshStandardMaterial key={i} attach={`material-${i}`} map={edge} color={tint} roughness={0.9} />)

  return (
    <group ref={root}>
      <group>
        <group>
          <mesh position={[W / 2 + 0.02, -BOARD / 2, 0]}>
            <boxGeometry args={[W + 0.04, BOARD, H + 0.08]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
          <group ref={restBlock}>
            <mesh position={[W / 2, 0, 0]}>
              <boxGeometry args={[W, 1, H]} />
              {pages('#f4f6f1')}
            </mesh>
          </group>
          <mesh ref={tail} position={[W * 0.52, 0, H / 2 + 0.12]}>
            <boxGeometry args={[0.07, 0.006, 0.34]} />
            <meshStandardMaterial color={stain} roughness={0.6} />
          </mesh>
        </group>
        <group ref={readHalf}>
          <group ref={readBlock}>
            <mesh position={[W / 2, 0, 0]}>
              <boxGeometry args={[W, 1, H]} />
              {pages(stain)}
            </mesh>
          </group>
          <group ref={topCover}>
            <mesh position={[W / 2 + 0.02, 0, 0]}>
              <boxGeometry args={[W + 0.04, BOARD, H + 0.08]} />
              {[0, 1, 3, 4, 5].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color={color} roughness={0.7} />)}
              <meshStandardMaterial attach="material-2" map={face} roughness={0.7} />
            </mesh>
          </group>
          {[0, 1, 2].map((i) => (
            <mesh key={i} ref={(m) => void (flags.current[i] = m)} position={[W + 0.045, 0, -0.55 + i * 0.4]}>
              <boxGeometry args={[0.16, 0.01, 0.16]} />
              <meshStandardMaterial roughness={0.6} />
            </mesh>
          ))}
        </group>
        <group ref={spine}>
          <mesh>
            <boxGeometry args={[BOARD, 1, H + 0.08]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export default function Book3D(props: Props) {
  const drag = useRef({ yaw: 0 })
  const from = useRef<{ x: number; yaw: number } | null>(null)
  const kick = useRef<() => void>(() => {})
  useEffect(() => {
    drag.current.yaw = 0
    kick.current()
  }, [props.pose])
  const percent = Math.round(props.fraction * 100)
  return (
    <div
      className="book3d"
      role="img"
      aria-label={`${props.title}, a 3D book with ${percent}% of its thickness read`}
      onPointerDown={(e) => {
        from.current = { x: e.clientX, yaw: drag.current.yaw }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!from.current) return
        drag.current.yaw = from.current.yaw + (e.clientX - from.current.x) * 0.009
        kick.current()
      }}
      onPointerUp={() => (from.current = null)}
      onPointerCancel={() => (from.current = null)}
    >
      <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 36, near: 0.1, far: 30 }} gl={{ antialias: true, alpha: true }} onCreated={(s) => (kick.current = s.invalidate)}>
        <ambientLight intensity={1.5} />
        <directionalLight position={[2.5, 5, 4]} intensity={2.1} />
        <directionalLight position={[-4, 2, -2]} intensity={0.5} />
        <Model {...props} drag={drag} />
      </Canvas>
    </div>
  )
}
