import { HALL } from './layout'
import { museumPalette } from '../graphics'

interface GalleryLightingProps {
  castShadows?: boolean
  isMobile?: boolean
}

/**
 * Pencahayaan 3000-3500K (Warm White Netral, Tidak Terlalu Kuning)
 * Menjaga Warm Ivory (#E9E1D3) tetap cerah elegan, tidak terlihat krem kusam.
 */
export function GalleryLighting({ isMobile = false }: GalleryLightingProps) {
  return (
    <group>
      {/* Ambient & Hemisphere 3200-3400K Warm White - Cukup kuat untuk base illumination */}
      <ambientLight color="#fff8ee" intensity={1.25} />
      <hemisphereLight args={['#fffaf2', museumPalette.floor, 0.9]} />
      <directionalLight position={[4, 16, 6]} color="#fff9ee" intensity={0.8} />

      {/* Teroptimasi: 2 PointLight plafon strategis menggantikan 7 point light berlebih */}
      {!isMobile && (
        <>
          <pointLight position={[0, HALL.height - 1.2, 4.0]} color="#fff6e8" intensity={14.0} distance={28} decay={1.8} />
          <pointLight position={[0, HALL.height - 1.2, -12.0]} color="#fff6e8" intensity={14.0} distance={28} decay={1.8} />
        </>
      )}
    </group>
  )
}
