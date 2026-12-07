import { useMemo } from 'react'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import type { Founder, HistoryExhibit } from './data/exhibits'
import { TheFoundersPrasasti } from './TheFoundersPrasasti'
import { SalonItem } from './HistoryArchivesWing'
import { PortalDoor } from './PortalDoor'
import { RoomIntroBoard } from './RoomIntroBoard'
import { assetCache } from './cache'

interface GalleryRoom01Props {
  founders: Founder[]
  histories: HistoryExhibit[]
  selectedFounderId: string | null
  selectedHistoryId: string | null
  hoveredId: string | null
  isMobile?: boolean
  onSelectFounder: (founder: Founder, event?: ThreeEvent<MouseEvent>) => void
  onSelectHistory: (exhibit: HistoryExhibit, event?: ThreeEvent<MouseEvent>) => void
  onHover: (id: string | null) => void
  onExitRoom: () => void
}

const C = {
  navy: '#23364F',
  ivory: '#E9E1D3',
  taupe: '#655447',
  gold: '#B2935D',
  stone: '#D8CDBB',
  floor: '#CFC4B2',
  walnut: '#392D25',
  darkWalnutFloor: '#302219',
  glass: '#d6edf0',
  warmLight: '#fff5e0',
}


/**
 * Historical Timeline Panel di Dinding Kiri (Left Wall)
 * Menampilkan linimasa berdirinya Yayasan Universitas Semarang hingga Universitas Diponegoro (1956–1961).
 */
function HistoricalTimelineWall({
  length,
  halfWidth,
  histories,
  selectedHistoryId,
  hoveredId,
  isMobile,
  onSelectHistory,
  onHover,
}: {
  length: number
  halfWidth: number
  histories: HistoryExhibit[]
  selectedHistoryId: string | null
  hoveredId: string | null
  isMobile?: boolean
  onSelectHistory: (exhibit: HistoryExhibit, event?: ThreeEvent<MouseEvent>) => void
  onHover: (id: string | null) => void
}) {
  const wallX = -halfWidth + 0.12

  const lampGeoms = useMemo(() => {
    return {
      headerBox: assetCache.getGeometry('r1-timeline-header-box-v2', () => new THREE.BoxGeometry(length - 2.4, 0.72, 0.06)),
    }
  }, [length])

  const lampMats = useMemo(() => {
    return {
      navy: assetCache.getMaterial('r1-timeline-header-navy', () => new THREE.MeshStandardMaterial({ color: C.navy })),
    }
  }, [])

  return (
    <group>
      {/* Header Linimasa */}
      <group position={[wallX, 4.3, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={lampGeoms.headerBox} material={lampMats.navy} />
        <Text
          position={[0, 0, 0.04]}
          fontSize={0.21}
          maxWidth={length - 3.0}
          textAlign="center"
          color={C.gold}
          anchorX="center"
          anchorY="middle"
        >
          Linimasa Yayasan Universitas Semarang menjadi Universitas Diponegoro (1956–1961)
        </Text>
      </group>

      {/* Bingkai-bingkai Arsip Terkurasi Berjejer Kronologis Kiri ke Kanan */}
      {histories.map((item, idx) => {
        const spacing = (length - 5.2) / Math.max(1, histories.length - 1)
        const itemZ = length / 2 - 2.6 - idx * spacing
        return (
          <group key={item.id}>
            <SalonItem
              config={{
                exhibitId: item.id,
                z: itemZ,
                y: 2.5,
                width: 1.8,
                height: 1.5,
                frameColor: C.gold,
              }}
              exhibit={item}
              position={[wallX + 0.04, 2.5, itemZ]}
              rotationY={Math.PI / 2}
              isSelected={selectedHistoryId === item.id}
              isHovered={hoveredId === item.id}
              isMobile={isMobile}
              onSelect={onSelectHistory}
              onHover={onHover}
            />
          </group>
        )
      })}
    </group>
  )
}

/**
 * Founders Wall di Dinding Kanan (Right Wall)
 * Menampilkan Prasasti Monumental "THE FOUNDERS OF DIPONEGORO UNIVERSITY" (8 Tokoh Pendiri 1956)
 * berlatar Black-Coral dengan 8 kepingan medali emas interaktif.
 */
function FoundersGalleryWall({
  halfWidth,
  founders,
  selectedFounderId,
  hoveredId,
  isMobile,
  onSelectFounder,
  onHover,
}: {
  length: number
  halfWidth: number
  founders: Founder[]
  selectedFounderId: string | null
  hoveredId: string | null
  isMobile?: boolean
  onSelectFounder: (founder: Founder, event?: ThreeEvent<MouseEvent>) => void
  onHover: (id: string | null) => void
}) {
  const wallX = halfWidth - 0.18

  return (
    <TheFoundersPrasasti
      founders={founders}
      position={[wallX, 0, 0]}
      rotationY={-Math.PI / 2}
      selectedFounderId={selectedFounderId}
      hoveredId={hoveredId}
      isMobile={isMobile}
      onSelectFounder={onSelectFounder}
      onHover={onHover}
    />
  )
}

/**
 * GalleryRoom01: Transformasi Lengkap Ruang 01 menjadi
 * "Historical Archive Gallery (Arsip Pendiri & Yayasan)"
 * Berdasarkan referensi foto pameran arsip museum & Master Project Directive:
 * - Dimensi: 14m (lebar) x 18m (panjang) x 5.4m (tinggi)
 * - Komposisi dinding 3 lapis (Ivory, Wainscot Walnut, Lis Emas)
 * - Lantai Travertine / Dark Walnut Parket halus
 * - Sumbu tengah: Barisan Meja Vitrine Kaca (Archival Vitrines) untuk Akta Notaris & Statuta
 * - Dinding Kiri: Linimasa Bersejarah (Timeline & Dokumen)
 * - Dinding Kanan: Potret Pancamitra Pendiri
 * - Dinding Belakang: Mural Monumental & Panel Introduksi Sejarah Pendirian
 */
export function GalleryRoom01({
  founders,
  histories,
  selectedFounderId,
  selectedHistoryId,
  hoveredId,
  isMobile = false,
  onSelectFounder,
  onSelectHistory,
  onHover,
  onExitRoom,
}: GalleryRoom01Props) {
  // Dimensi terkalibrasi proporsional (14m x 18m x 7.2m — plafon lebih tinggi untuk Prasasti The Founders)
  const roomW = 14.0
  const roomL = 18.0
  const roomH = 7.2
  const halfW = roomW / 2
  const zFront = roomL / 2
  const zBack = -roomL / 2

  const mats = useMemo(() => {
    return {
      wallIvory: assetCache.getPBRMaterial('shared-plaster-ivory', 'plaster-white', { color: C.ivory, repeat: [4, 4], roughness: 0.85 }),
      wainscotWalnut: assetCache.getPBRMaterial('shared-wood-dark', 'wood-dark', { color: C.walnut, repeat: [4, 1], roughness: 0.5 }),
      goldTrim: assetCache.getMaterial('r1-gold', () => new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.35, metalness: 0.8 })),
      floorTravertine: assetCache.getPBRMaterial('shared-floor-light', 'marble-light', {
        color: '#f5f0e6',
        repeat: [10, 10],
        roughness: 0.18,
        metalness: 0.08,
        normalScale: 0.35,
      }),
      woodParquet: assetCache.getPBRMaterial('shared-wood-dark', 'wood-dark', { color: C.darkWalnutFloor, repeat: [6, 6], roughness: 0.55 }),
      ceilingBeams: assetCache.getMaterial('r1-beams', () => new THREE.MeshStandardMaterial({ color: '#f0ece1', roughness: 0.9 })),
      downlightBulb: assetCache.getMaterial('r1-bulb', () => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6e4', emissiveIntensity: 1.5 })),
    }
  }, [])

  const ceilGeoms = useMemo(() => {
    return {
      topPanel: assetCache.getGeometry('r1-ceil-top', () => new THREE.BoxGeometry(roomW, 0.2, roomL)),
      beamX: assetCache.getGeometry('r1-ceil-beam-x', () => new THREE.BoxGeometry(0.3, 0.22, roomL)),
      beamZ: assetCache.getGeometry('r1-ceil-beam-z', () => new THREE.BoxGeometry(roomW, 0.22, 0.3)),
      downlight: assetCache.getGeometry('r1-ceil-downlight', () => new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16)),
    }
  }, [roomW, roomL])

  return (
    <group>
      {/* 1. Lantai: Travertine Perimeter dengan Tengah Parket Kayu Walnut Mewah (Foto 4 & Foto Upload) */}
      {/* Lapisan Luar Travertine */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow material={mats.floorTravertine}>
        <planeGeometry args={[roomW, roomL]} />
      </mesh>
      {/* Lapisan Tengah Kayu Parket Arsip */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow material={mats.woodParquet}>
        <planeGeometry args={[roomW - 2.8, roomL - 2.8]} />
      </mesh>

      {/* 2. Dinding Komposisi Tiga Lapis (Lower Wainscot Walnut 1.1m + Upper Warm Ivory) */}
      {/* Dinding Kiri */}
      <group position={[-halfW, 0, 0]}>
        <mesh position={[0, 0.55, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow material={mats.wainscotWalnut}>
          <planeGeometry args={[roomL, 1.1]} />
        </mesh>
        <mesh position={[0, 1.12, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.goldTrim}>
          <boxGeometry args={[roomL, 0.04, 0.05]} />
        </mesh>
        <mesh position={[0, 1.1 + (roomH - 1.1) / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow material={mats.wallIvory}>
          <planeGeometry args={[roomL, roomH - 1.1]} />
        </mesh>
      </group>

      {/* Dinding Kanan */}
      <group position={[halfW, 0, 0]}>
        <mesh position={[0, 0.55, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow material={mats.wainscotWalnut}>
          <planeGeometry args={[roomL, 1.1]} />
        </mesh>
        <mesh position={[0, 1.12, 0]} rotation={[0, -Math.PI / 2, 0]} material={mats.goldTrim}>
          <boxGeometry args={[roomL, 0.04, 0.05]} />
        </mesh>
        <mesh position={[0, 1.1 + (roomH - 1.1) / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow material={mats.wallIvory}>
          <planeGeometry args={[roomL, roomH - 1.1]} />
        </mesh>
      </group>

      {/* Dinding Depan Entrance */}
      <group position={[0, 0, zFront]}>
        <mesh position={[0, 0.55, 0]} rotation={[0, Math.PI, 0]} receiveShadow material={mats.wainscotWalnut}>
          <planeGeometry args={[roomW, 1.1]} />
        </mesh>
        <mesh position={[0, 1.12, 0]} rotation={[0, Math.PI, 0]} material={mats.goldTrim}>
          <boxGeometry args={[roomW, 0.04, 0.05]} />
        </mesh>
        <mesh position={[0, 1.1 + (roomH - 1.1) / 2, 0]} rotation={[0, Math.PI, 0]} receiveShadow material={mats.wallIvory}>
          <planeGeometry args={[roomW, roomH - 1.1]} />
        </mesh>
      </group>

      {/* Dinding Belakang (Rear Feature Wall) */}
      <group position={[0, 0, zBack]}>
        <mesh position={[0, 0.55, 0]} receiveShadow material={mats.wainscotWalnut}>
          <planeGeometry args={[roomW, 1.1]} />
        </mesh>
        <mesh position={[0, 1.12, 0]} material={mats.goldTrim}>
          <boxGeometry args={[roomW, 0.04, 0.05]} />
        </mesh>
        <mesh position={[0, 1.1 + (roomH - 1.1) / 2, 0]} receiveShadow material={mats.wallIvory}>
          <planeGeometry args={[roomW, roomH - 1.1]} />
        </mesh>
        {/* Papan Persegi Panjang Menempel Dinding (Logo Undip + Judul + Subjudul Ringkas) */}
        <RoomIntroBoard
          roomId="yayasan-pendiri"
          position={[0, 3.45, 0.06]}
          width={8.2}
          height={2.45}
          wallTheme="cobalt-ivory"
          isMobile={isMobile}
        />
      </group>

      {/* 3. Plafon Coffered Restrained dengan Recessed Downlights (Sesuai Spesifikasi) */}
      <group position={[0, roomH, 0]}>
        {/* Panel Plafon Atas */}
        <mesh position={[0, 0.1, 0]} geometry={ceilGeoms.topPanel}>
          <meshStandardMaterial color="#f7f3eb" roughness={0.9} />
        </mesh>
        {/* Balok Grid Coffered Sederhana */}
        {[-3.5, 0, 3.5].map((bx, bi) => (
          <mesh key={`grid-x-${bi}`} position={[bx, -0.1, 0]} material={mats.ceilingBeams} geometry={ceilGeoms.beamX} />
        ))}
        {[-6, -2, 2, 6].map((bz, bzi) => (
          <mesh key={`grid-z-${bzi}`} position={[0, -0.1, bz]} material={mats.ceilingBeams} geometry={ceilGeoms.beamZ} />
        ))}

        {/* Titik Lampu Recessed LED Downlights (Soft Warm Museum Lighting) */}
        {[-3.5, 3.5].flatMap((lx) =>
          [-5, -1, 3].map((lz, li) => (
            <mesh key={`down-${lx}-${li}`} position={[lx, -0.02, lz]} material={mats.downlightBulb} geometry={ceilGeoms.downlight} />
          )),
        )}
      </group>

      {/* 4. Dinding Kiri: Historical Timeline */}
      <HistoricalTimelineWall
        length={roomL}
        halfWidth={halfW}
        histories={histories}
        selectedHistoryId={selectedHistoryId}
        hoveredId={hoveredId}
        isMobile={isMobile}
        onSelectHistory={onSelectHistory}
        onHover={onHover}
      />

      {/* 6. Dinding Kanan: Founders & Documentation Gallery */}
      <FoundersGalleryWall
        length={roomL}
        halfWidth={halfW}
        founders={founders}
        selectedFounderId={selectedFounderId}
        hoveredId={hoveredId}
        isMobile={isMobile}
        onSelectFounder={onSelectFounder}
        onHover={onHover}
      />

      {/* 7. Pintu Keluar Kembali ke Aula Utama Base Zone */}
      <PortalDoor
        id="exit-to-base-zone"
        doorNumber="KELUAR"
        title="Kembali ke Aula Utama"
        subtitle="Base Zone 1"
        position={[0, 0, zFront - 0.04]}
        rotationY={Math.PI}
        isHovered={hoveredId === 'exit-to-base-zone'}
        onSelect={onExitRoom}
        onHover={onHover}
        variant="exit"
      />

      {/* 8. Pencahayaan Ambient Ruangan Museum (terpisah dari lampu sorot bingkai) */}
      <ambientLight color="#fff8ef" intensity={2.25} />
    </group>
  )
}
