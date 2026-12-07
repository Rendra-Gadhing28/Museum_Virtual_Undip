import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import type { Zone1PortalDoor, Zone1RoomId } from '../subRooms'
import {
  getCurrentTargetRoomId,
  useWayfindingStore,
} from './useWayfindingStore'

const CHAMPAGNE_PRIMARY = '#F7E7CE'
const CHAMPAGNE_WARM = '#E8CEA2'
const CHAMPAGNE_CONTRAST = '#6A4E2A'

function stairPoint(t: number, yOffset = 0.035): [number, number, number] {
  const s = 0.5 - 0.5 * Math.cos(t * Math.PI)
  const cx = 6.5 + 6.5 * s
  const cz = -6.5 - 7.16 * t
  const stepIdx = Math.round(t * 20)
  const y = ((stepIdx + 1) / 21) * 4.94 + yOffset
  return [cx, y, cz]
}

/**
 * Jalur kontrol lengkung untuk tiap ruangan (berurutan 1 -> 5).
 * Menghindari kolom Ionic (±12.2, 10.2 / -3.0), Peta Miniatur (0, 0.5), dan Podium (0, -8.0).
 */
const ROOM_PATH_CONTROL_POINTS: Record<Zone1RoomId, [number, number, number][]> = {
  'yayasan-pendiri': [
    [0, 0.032, 11.4],
    [-4.2, 0.032, 9.6],
    [-8.8, 0.032, 7.2],
    [-13.0, 0.032, 5.2],
    [-16.3, 0.032, 4.0],
  ],
  'penegerian-soekarno': [
    [-15.3, 0.032, 3.6],
    [-14.6, 0.032, 0.0],
    [-15.2, 0.032, -3.0],
    [-16.3, 0.032, -4.0],
  ],
  'rektorat-pimpinan': [
    [-15.3, 0.032, -4.0],
    [-9.2, 0.032, -4.6],
    [0.0, 0.032, -4.3],
    [8.8, 0.032, -1.2],
    [13.8, 0.032, 2.2],
    [16.3, 0.032, 4.0],
  ],
  'pembangunan-kampus': [
    [15.3, 0.032, 3.6],
    [14.6, 0.032, 0.0],
    [15.2, 0.032, -3.0],
    [16.3, 0.032, -4.0],
  ],
  'muladi-dome': [
    [15.2, 0.032, -4.2],
    [11.2, 0.032, -5.2],
    [6.8, 0.27, -6.5],
    stairPoint(0.18),
    stairPoint(0.38),
    stairPoint(0.58),
    stairPoint(0.78),
    stairPoint(0.98),
    [13.8, 4.975, -15.2],
    [15.3, 4.975, -17.2],
    [16.4, 4.975, -18.0],
  ],
}

/** Membangun geometri pita lantai melengkung mengikuti CatmullRomCurve3 */
function buildFloorRibbonGeometry(
  controlPoints: [number, number, number][],
  width = 0.62,
  segments = 76,
): THREE.BufferGeometry {
  const vectors = controlPoints.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
  const curve = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.4)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const up = new THREE.Vector3(0, 1, 0)
  const halfW = width * 0.5

  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const pt = curve.getPointAt(t)
    const tangent = curve.getTangentAt(t)
    // Proyeksi horizontal untuk normal samping agar pita selalu rata permukaan lantai/tangga
    const side = new THREE.Vector3().crossVectors(up, tangent)
    if (side.lengthSq() < 1e-5) {
      side.set(1, 0, 0)
    } else {
      side.normalize()
    }

    const left = pt.clone().addScaledVector(side, halfW)
    const right = pt.clone().addScaledVector(side, -halfW)

    positions.push(left.x, left.y, left.z)
    positions.push(right.x, right.y, right.z)

    uvs.push(t, 0)
    uvs.push(t, 1)

    if (i < segments) {
      const a = i * 2
      const b = i * 2 + 1
      const c = (i + 1) * 2
      const d = (i + 1) * 2 + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

function sampleWaypointsAlongCurve(
  controlPoints: [number, number, number][],
  count = 7,
): [number, number, number][] {
  const vectors = controlPoints.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
  const curve = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.4)
  const pts: [number, number, number][] = []
  for (let i = 0; i < count; i++) {
    const t = 0.04 + (i / Math.max(1, count - 1)) * 0.88
    const p = curve.getPointAt(t)
    pts.push([p.x, p.y + 0.004, p.z])
  }
  return pts
}

function createChampagneDiscTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 124)
  grad.addColorStop(0.0, 'rgba(255, 246, 229, 0.95)')
  grad.addColorStop(0.36, 'rgba(247, 231, 206, 0.78)')
  grad.addColorStop(0.7, 'rgba(232, 206, 162, 0.34)')
  grad.addColorStop(1.0, 'rgba(232, 206, 162, 0.0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createContrastHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 126)
  grad.addColorStop(0.0, 'rgba(92, 67, 34, 0.42)')
  grad.addColorStop(0.58, 'rgba(92, 67, 34, 0.24)')
  grad.addColorStop(1.0, 'rgba(92, 67, 34, 0.0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createVerticalMistTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')!

  const vGrad = ctx.createLinearGradient(0, 256, 0, 0)
  vGrad.addColorStop(0.0, 'rgba(247, 231, 206, 0.85)')
  vGrad.addColorStop(0.35, 'rgba(247, 231, 206, 0.38)')
  vGrad.addColorStop(0.85, 'rgba(247, 231, 206, 0.06)')
  vGrad.addColorStop(1.0, 'rgba(247, 231, 206, 0.0)')
  ctx.fillStyle = vGrad
  ctx.fillRect(0, 0, 128, 256)

  // Mask horizontal feathering menggunakan destination-in
  ctx.globalCompositeOperation = 'destination-in'
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0)
  hGrad.addColorStop(0.0, 'rgba(0,0,0,0)')
  hGrad.addColorStop(0.28, 'rgba(0,0,0,0.9)')
  hGrad.addColorStop(0.5, 'rgba(0,0,0,1)')
  hGrad.addColorStop(0.72, 'rgba(0,0,0,0.9)')
  hGrad.addColorStop(1.0, 'rgba(0,0,0,0)')
  ctx.fillStyle = hGrad
  ctx.fillRect(0, 0, 128, 256)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createSoftStripTexture(horizontal = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = horizontal ? 256 : 64
  canvas.height = horizontal ? 64 : 256
  const ctx = canvas.getContext('2d')!
  const grad = horizontal
    ? ctx.createLinearGradient(0, 0, 0, 64)
    : ctx.createLinearGradient(0, 0, 64, 0)
  grad.addColorStop(0.0, 'rgba(247, 231, 206, 0.0)')
  grad.addColorStop(0.28, 'rgba(232, 206, 162, 0.55)')
  grad.addColorStop(0.5, 'rgba(255, 245, 224, 0.98)')
  grad.addColorStop(0.72, 'rgba(232, 206, 162, 0.55)')
  grad.addColorStop(1.0, 'rgba(247, 231, 206, 0.0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const RIBBON_VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const RIBBON_FRAGMENT_SHADER = `
uniform float uTime;
uniform float uFade;
uniform float uPulse;
varying vec2 vUv;

void main() {
  // Jarak dari garis tengah pita (-1 .. +1 -> abs 0..1)
  float d = abs(vUv.y - 0.5) * 2.0;

  // Bayangan kontras lembut di tepi agar tetap jelas di atas lantai marmer terang
  float contrastHalo = exp(-d * d * 3.8);
  // Inti jalur cahaya champagne lembut
  float coreGlow = exp(-d * d * 10.5);

  // Gelombang cahaya berurutan yang mengalir tenang menuju pintu ruangan aktif
  float flowPhase = fract(vUv.x * 5.5 - uTime * 0.48);
  float wave = pow(max(0.0, cos((flowPhase - 0.5) * 6.28318)), 3.0);

  // Fade halus di kedua ujung lintasan
  float endFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.92, vUv.x);

  vec3 contrastCol = vec3(0.415, 0.305, 0.165);
  vec3 champagneCol = vec3(0.969, 0.906, 0.808);
  vec3 warmCoreCol = vec3(1.0, 0.96, 0.89);

  float coreStrength = coreGlow * (0.48 + 0.38 * wave + 0.14 * uPulse);
  vec3 color = mix(contrastCol, champagneCol, clamp(coreGlow * 1.35, 0.0, 1.0));
  color = mix(color, warmCoreCol, wave * coreGlow * 0.55);

  float alpha = (contrastHalo * 0.24 + coreStrength * 0.56) * endFade * uFade;
  gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.78));
}
`

/**
 * SpatialWayfinding3D — Panduan Wayfinding Spasial Pasca-Sinematik (Zona 1)
 * - Menggunakan React Three Fiber + Three.js + GSAP + Zustand
 * - Jalur cahaya lantai melengkung + Floor Waypoints + Door Highlight Champagne (#F7E7CE)
 * - Aliran gelombang tenang mengarahkan pengunjung berurutan (Ruang 1 -> 5)
 * - Tidak mengunci pergerakan kamera maupun kontrol pengunjung
 * - Cahaya lembut, tidak menyilaukan, tanpa panah besar / ikon game mencolok
 */
export function SpatialWayfinding3D({
  portals,
}: {
  portals: Zone1PortalDoor[]
}) {
  const tutorialStarted = useWayfindingStore((s) => s.tutorialStarted)
  const visitedRooms = useWayfindingStore((s) => s.visitedRooms)
  const activeRoomId = useWayfindingStore((s) => s.activeRoomId)

  const targetRoomId = useMemo(
    () => (tutorialStarted && !activeRoomId ? getCurrentTargetRoomId(visitedRooms) : null),
    [tutorialStarted, activeRoomId, visitedRooms],
  )

  const targetPortal = useMemo(
    () => (targetRoomId ? portals.find((p) => p.id === targetRoomId) ?? null : null),
    [portals, targetRoomId],
  )

  const animState = useRef({
    fade: 0,
    pulse: 0,
  })

  const backingMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const discMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const ringMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const mistMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const doorFrameMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const doorThresholdBackingRef = useRef<THREE.MeshBasicMaterial>(null)
  const doorThresholdMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const doorVeilMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const doorLightRef = useRef<THREE.PointLight>(null)

  const textures = useMemo(() => {
    return {
      disc: createChampagneDiscTexture(),
      contrastHalo: createContrastHaloTexture(),
      verticalMist: createVerticalMistTexture(),
      stripV: createSoftStripTexture(false),
      stripH: createSoftStripTexture(true),
    }
  }, [])

  const geoms = useMemo(() => {
    return {
      waypointBacking: new THREE.CircleGeometry(0.62, 32),
      waypointDisc: new THREE.CircleGeometry(0.5, 32),
      waypointRingOuter: new THREE.RingGeometry(0.36, 0.42, 36),
      waypointMist: new THREE.PlaneGeometry(0.76, 0.58),
      doorThresholdBacking: new THREE.CircleGeometry(1.45, 36),
      doorThreshold: new THREE.CircleGeometry(1.22, 36),
      doorSideHalo: new THREE.PlaneGeometry(0.32, 4.3),
      doorTopHalo: new THREE.PlaneGeometry(3.68, 0.32),
      doorArchHalo: new THREE.PlaneGeometry(4.05, 0.24),
      doorVeil: new THREE.PlaneGeometry(2.74, 3.92),
    }
  }, [])

  const ribbonShaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: RIBBON_VERTEX_SHADER,
        fragmentShader: RIBBON_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uFade: { value: 0 },
          uPulse: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  )

  const { ribbonGeom, waypoints } = useMemo(() => {
    if (!targetPortal) {
      return { ribbonGeom: null as THREE.BufferGeometry | null, waypoints: [] as [number, number, number][] }
    }
    const ctrl = ROOM_PATH_CONTROL_POINTS[targetPortal.id]
    const count = targetPortal.id === 'muladi-dome' ? 9 : targetPortal.id === 'rektorat-pimpinan' ? 7 : 6
    return {
      ribbonGeom: buildFloorRibbonGeometry(ctrl, 0.64, 76),
      waypoints: sampleWaypointsAlongCurve(ctrl, count),
    }
  }, [targetPortal])

  useEffect(() => {
    return () => {
      ribbonGeom?.dispose()
    }
  }, [ribbonGeom])

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose())
      Object.values(geoms).forEach((g) => g.dispose())
      ribbonShaderMat.dispose()
    }
  }, [textures, geoms, ribbonShaderMat])

  // Animasi fade transition & breathing pulse menggunakan GSAP
  useEffect(() => {
    gsap.killTweensOf(animState.current)

    if (!targetPortal) {
      animState.current.fade = 0
      animState.current.pulse = 0
      return
    }

    animState.current.fade = 0
    animState.current.pulse = 0

    const fadeTween = gsap.to(animState.current, {
      fade: 1,
      duration: 1.2,
      ease: 'power2.out',
    })

    const pulseTween = gsap.to(animState.current, {
      pulse: 1,
      duration: 2.4,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    })

    return () => {
      fadeTween.kill()
      pulseTween.kill()
    }
  }, [targetPortal])

  useFrame(({ clock }) => {
    if (!targetPortal) return
    const { fade, pulse } = animState.current
    const elapsed = clock.elapsedTime

    ribbonShaderMat.uniforms.uTime.value = elapsed
    ribbonShaderMat.uniforms.uFade.value = fade
    ribbonShaderMat.uniforms.uPulse.value = pulse

    waypoints.forEach((_, idx) => {
      const wave = 0.5 + 0.5 * Math.sin(elapsed * 2.5 - idx * 0.8)

      const backing = backingMatRefs.current[idx]
      if (backing) {
        backing.opacity = fade * (0.2 + 0.12 * wave)
      }

      const disc = discMatRefs.current[idx]
      if (disc) {
        disc.opacity = fade * (0.36 + 0.24 * wave + 0.08 * pulse)
      }

      const ring = ringMatRefs.current[idx]
      if (ring) {
        ring.opacity = fade * (0.45 + 0.3 * wave + 0.1 * pulse)
      }

      const mistA = mistMatRefs.current[idx * 2]
      const mistB = mistMatRefs.current[idx * 2 + 1]
      const mistOp = fade * (0.14 + 0.12 * wave)
      if (mistA) mistA.opacity = mistOp
      if (mistB) mistB.opacity = mistOp
    })

    doorFrameMatRefs.current.forEach((mat) => {
      if (!mat) return
      mat.opacity = fade * (0.5 + 0.26 * pulse)
    })

    if (doorThresholdBackingRef.current) {
      doorThresholdBackingRef.current.opacity = fade * (0.24 + 0.1 * pulse)
    }

    if (doorThresholdMatRef.current) {
      doorThresholdMatRef.current.opacity = fade * (0.48 + 0.22 * pulse)
    }

    if (doorVeilMatRef.current) {
      doorVeilMatRef.current.opacity = fade * (0.16 + 0.1 * pulse)
    }

    if (doorLightRef.current) {
      doorLightRef.current.intensity = fade * (1.15 + 0.55 * pulse)
    }
  })

  if (!targetPortal) return null

  return (
    <group name="zone1-spatial-wayfinding">
      {/* 1. Jalur Pita Cahaya Champagne Mengalir Menuju Pintu Aktif */}
      {ribbonGeom && (
        <mesh geometry={ribbonGeom} material={ribbonShaderMat} renderOrder={2} />
      )}

      {/* 2. Floor Waypoints Berurutan + Uplight Mist Halus */}
      {waypoints.map((pos, idx) => (
        <group key={`wf-wp-${targetPortal.id}-${idx}`} position={pos}>
          {/* Halo kontras lembut di bawah agar warna champagne terbaca di atas marmer putih */}
          <mesh position={[0, -0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={geoms.waypointBacking} renderOrder={2}>
            <meshBasicMaterial
              ref={(el) => {
                backingMatRefs.current[idx] = el
              }}
              map={textures.contrastHalo}
              color={CHAMPAGNE_CONTRAST}
              transparent
              opacity={0}
              depthWrite={false}
            />
          </mesh>

          {/* Pendar radial champagne */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} geometry={geoms.waypointDisc} renderOrder={3}>
            <meshBasicMaterial
              ref={(el) => {
                discMatRefs.current[idx] = el
              }}
              map={textures.disc}
              color={CHAMPAGNE_PRIMARY}
              transparent
              opacity={0}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>

          {/* Cincin minimalis */}
          <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={geoms.waypointRingOuter} renderOrder={4}>
            <meshBasicMaterial
              ref={(el) => {
                ringMatRefs.current[idx] = el
              }}
              color={CHAMPAGNE_WARM}
              transparent
              opacity={0}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>

          {/* Uplight mist lembut (terlihat dari kamera mata meski dari ujung aula) */}
          <mesh position={[0, 0.29, 0]} geometry={geoms.waypointMist} renderOrder={4}>
            <meshBasicMaterial
              ref={(el) => {
                mistMatRefs.current[idx * 2] = el
              }}
              map={textures.verticalMist}
              color={CHAMPAGNE_PRIMARY}
              transparent
              opacity={0}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0.29, 0]} rotation={[0, Math.PI / 2, 0]} geometry={geoms.waypointMist} renderOrder={4}>
            <meshBasicMaterial
              ref={(el) => {
                mistMatRefs.current[idx * 2 + 1] = el
              }}
              map={textures.verticalMist}
              color={CHAMPAGNE_PRIMARY}
              transparent
              opacity={0}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* 3. Door Highlight: Pendar Champagne Lembut di Kusen & Ambang Pintu */}
      <group position={targetPortal.position} rotation={[0, targetPortal.rotationY, 0]}>
        {/* Halo kontras ambang pintu */}
        <mesh
          position={[0, 0.032, 1.12]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1.38, 0.78, 1]}
          geometry={geoms.doorThresholdBacking}
          renderOrder={2}
        >
          <meshBasicMaterial
            ref={doorThresholdBackingRef}
            map={textures.contrastHalo}
            color={CHAMPAGNE_CONTRAST}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>

        {/* Karpet cahaya champagne tepat di depan pintu */}
        <mesh
          position={[0, 0.036, 1.12]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1.38, 0.78, 1]}
          geometry={geoms.doorThreshold}
          renderOrder={3}
        >
          <meshBasicMaterial
            ref={doorThresholdMatRef}
            map={textures.disc}
            color={CHAMPAGNE_PRIMARY}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        {/* Tirai pendar vertikal tipis di muka daun pintu */}
        <mesh position={[0, 2.02, 0.18]} geometry={geoms.doorVeil} renderOrder={4}>
          <meshBasicMaterial
            ref={doorVeilMatRef}
            map={textures.verticalMist}
            color={CHAMPAGNE_PRIMARY}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        {/* Halo kusen kiri, kanan, palang kusen atas, dan tajuk papan nama */}
        <mesh position={[-1.68, 2.1, 0.21]} geometry={geoms.doorSideHalo} renderOrder={5}>
          <meshBasicMaterial
            ref={(el) => {
              doorFrameMatRefs.current[0] = el
            }}
            map={textures.stripV}
            color={CHAMPAGNE_PRIMARY}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[1.68, 2.1, 0.21]} geometry={geoms.doorSideHalo} renderOrder={5}>
          <meshBasicMaterial
            ref={(el) => {
              doorFrameMatRefs.current[1] = el
            }}
            map={textures.stripV}
            color={CHAMPAGNE_PRIMARY}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 4.18, 0.21]} geometry={geoms.doorTopHalo} renderOrder={5}>
          <meshBasicMaterial
            ref={(el) => {
              doorFrameMatRefs.current[2] = el
            }}
            map={textures.stripH}
            color={CHAMPAGNE_PRIMARY}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 5.36, 0.21]} geometry={geoms.doorArchHalo} renderOrder={5}>
          <meshBasicMaterial
            ref={(el) => {
              doorFrameMatRefs.current[3] = el
            }}
            map={textures.stripH}
            color={CHAMPAGNE_PRIMARY}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        {/* Cahaya lokal champagne lembut menerangi kusen pintu */}
        <pointLight
          ref={doorLightRef}
          position={[0, 2.8, 1.5]}
          color={CHAMPAGNE_PRIMARY}
          intensity={0}
          distance={7.0}
          decay={1.8}
        />
      </group>
    </group>
  )
}
