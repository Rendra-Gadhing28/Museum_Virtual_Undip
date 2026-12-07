import { useMemo } from 'react'
import * as THREE from 'three'
import { assetCache } from './cache'

export interface GalleryPictureLampProps {
  frameWidth: number
  frameHeight: number
  isHighlighted?: boolean
  isMobile?: boolean
  yOffset?: number
  zOffset?: number
}

function getFeatheredConeTexture(): THREE.CanvasTexture {
  return assetCache.getTexture('gpl-feathered-cone-v1', () => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 256
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, 256, 256)

    const grad = ctx.createRadialGradient(128, 12, 6, 128, 80, 122)
    grad.addColorStop(0.0, 'rgba(255, 242, 204, 0.26)')
    grad.addColorStop(0.45, 'rgba(255, 238, 192, 0.1)')
    grad.addColorStop(0.85, 'rgba(255, 232, 178, 0.02)')
    grad.addColorStop(1.0, 'rgba(255, 232, 178, 0.0)')

    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 256)

    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  })
}

/**
 * GalleryPictureLamp — Lampu sorot kuningan klasik (mengadopsi gaya Ruang 3)
 * yang terpasang di atas bingkai dan menyorot lembut ke bawah.
 * Menggunakan tekstur pendar gradien lembut agar tidak menghasilkan bayangan kotak
 * maupun menutupi name tag di bagian bawah bingkai.
 */
export function GalleryPictureLamp({
  frameWidth,
  frameHeight,
  isHighlighted = false,
  isMobile = false,
  yOffset = 0.16,
  zOffset = 0.1,
}: GalleryPictureLampProps) {
  const hoodLen = Math.min(Math.max(frameWidth * 0.56, 0.48), 1.35)
  const sizeKey = hoodLen.toFixed(2)

  const geoms = useMemo(() => {
    return {
      base: assetCache.getGeometry('gpl-sconce-base', () => new THREE.BoxGeometry(0.1, 0.06, 0.02)),
      arm: assetCache.getGeometry('gpl-sconce-arm', () => new THREE.CylinderGeometry(0.008, 0.008, 0.22, 12)),
      body: assetCache.getGeometry(`gpl-sconce-body-${sizeKey}`, () => new THREE.CylinderGeometry(0.036, 0.036, hoodLen, 16)),
      cap: assetCache.getGeometry('gpl-sconce-cap', () => new THREE.CylinderGeometry(0.04, 0.04, 0.02, 16)),
      emitter: assetCache.getGeometry(`gpl-sconce-emitter-${sizeKey}`, () => new THREE.PlaneGeometry(hoodLen * 0.9, 0.036)),
      coneWash: assetCache.getGeometry(`gpl-sconce-wash-v2-${sizeKey}`, () => new THREE.PlaneGeometry(hoodLen * 1.05, 0.14)),
    }
  }, [sizeKey, hoodLen])

  const mats = useMemo(() => {
    return {
      mountBrass: assetCache.getMaterial('gpl-mount-brass', () => new THREE.MeshStandardMaterial({
        color: '#c5a059',
        metalness: 0.9,
        roughness: 0.25,
      })),
      hoodBrass: assetCache.getMaterial('gpl-hood-brass', () => new THREE.MeshStandardMaterial({
        color: '#d4af37',
        metalness: 0.92,
        roughness: 0.2,
      })),
      capBrass: assetCache.getMaterial('gpl-cap-brass', () => new THREE.MeshStandardMaterial({
        color: '#f0d57e',
        metalness: 0.95,
        roughness: 0.15,
      })),
      emitterLedIdle: assetCache.getMaterial('gpl-emitter-led-idle-v3', () => new THREE.MeshStandardMaterial({
        color: '#fffcf2',
        emissive: '#ffdf9e',
        emissiveIntensity: 0.95,
        roughness: 0.25,
      })),
      emitterLedActive: assetCache.getMaterial('gpl-emitter-led-active-v3', () => new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#ffebb8',
        emissiveIntensity: 3.0,
        roughness: 0.12,
      })),
      coneWashIdle: assetCache.getMaterial('gpl-cone-wash-idle-v3', () => new THREE.MeshBasicMaterial({
        map: getFeatheredConeTexture(),
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })),
      coneWashActive: assetCache.getMaterial('gpl-cone-wash-active-v3', () => new THREE.MeshBasicMaterial({
        map: getFeatheredConeTexture(),
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })),
    }
  }, [])

  return (
    <group position={[0, frameHeight / 2 + yOffset, zOffset]}>
      {/* Dudukan dinding kuningan */}
      <mesh position={[0, -0.04, -0.1]} geometry={geoms.base} material={mats.mountBrass} />

      {/* Tangkai penyangga ganda */}
      {[-0.08, 0.08].map((armX, armIdx) => (
        <mesh
          key={armIdx}
          position={[armX, 0.02, -0.04]}
          rotation={[0.45, 0, 0]}
          geometry={geoms.arm}
          material={mats.hoodBrass}
        />
      ))}

      {/* Tudung lampu tubular horizontal kuningan */}
      <mesh
        position={[0, 0.07, 0.05]}
        rotation={[0, 0, Math.PI / 2]}
        geometry={geoms.body}
        material={mats.hoodBrass}
      />

      {/* Tutup ujung kuningan */}
      {[-hoodLen * 0.5, hoodLen * 0.5].map((capX, capIdx) => (
        <mesh
          key={capIdx}
          position={[capX, 0.07, 0.05]}
          rotation={[0, 0, Math.PI / 2]}
          geometry={geoms.cap}
          material={mats.capBrass}
        />
      ))}

      {/* Sumber cahaya LED hangat mengarah ke bawah (lebih terang saat disoroti/active) */}
      <mesh
        position={[0, 0.045, 0.05]}
        rotation={[0.55, 0, 0]}
        geometry={geoms.emitter}
        material={isHighlighted ? mats.emitterLedActive : mats.emitterLedIdle}
      />

      {/* Pendar cahaya lembut di atas bingkai (menguat saat hover/active) */}
      <mesh
        position={[0, -0.035, -0.025]}
        geometry={geoms.coneWash}
        material={isHighlighted ? mats.coneWashActive : mats.coneWashIdle}
      />

      {/* Sorotan lampu lebih terang saat bingkai di-hover / active */}
      {isHighlighted && (
        <pointLight
          position={[0, -0.05, 0.36]}
          color="#ffeaad"
          intensity={isMobile ? 2.2 : 3.2}
          distance={3.8}
          decay={1.8}
        />
      )}
    </group>
  )
}
