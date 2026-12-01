import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { ZoneTransitionLoader, type ZoneDisplayInfo } from './shared/ZoneTransitionLoader'
import { useZoneTransition } from './shared/useZoneTransition'
import { CharacterSelectScreen } from './shared/CharacterSelectScreen'
import { AccessibilityTTSBar } from './shared/AccessibilityTTSBar'
import type { AvatarGender } from './shared/RobloxAvatar'
import {
  SESSION_IDLE_TIMEOUT_MS,
  clearPreloaderSession,
  hasValidPreloaderSession,
  touchPreloaderSession,
} from './shared/sessionTimeout'
import './Zone1/gallery.css'

// Dynamic code-splitting for each 3D zone (Zona 1, Zona 2, Zona 3)
const Zone1 = lazy(() => import('./Zone1/Zone1').then((m) => ({ default: m.Zone1 })))
const Zone2 = lazy(() => import('./Zone2/Zone2').then((m) => ({ default: m.Zone2 })))
const Zone3 = lazy(() => import('./Zone3/Zone3').then((m) => ({ default: m.Zone3 })))

export const ZONES_DATA: ZoneDisplayInfo[] = [
  { id: 'zone1', title: 'Zona 1', subtitle: 'Sejarah & Rektorat', icon: '🏛️' },
  { id: 'zone2', title: 'Zona 2', subtitle: 'Riset & Transformasi', icon: '🔬' },
  { id: 'zone3', title: 'Zona 3', subtitle: 'Inovasi & Masa Depan', icon: '✨' },
]

/**
 * Museum Virtual Undip — Master Multi-Zone Orchestrator
 * Menggunakan sistem transisi loading antar-zona yang mulus & elegan.
 */
export function MasterMuseum() {
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarGender | null>(null)
  const [isIntroActive, setIsIntroActive] = useState(false)
  const lastTouchWriteRef = useRef(0)

  // Jika tidak ada aktivitas selama 30 menit, reset sesi dan kembalikan ke layar awal
  useEffect(() => {
    if (selectedAvatar === null) return

    let idleTimer = window.setTimeout(() => {
      clearPreloaderSession()
      setSelectedAvatar(null)
    }, SESSION_IDLE_TIMEOUT_MS)

    const resetIdleTimer = () => {
      window.clearTimeout(idleTimer)
      const now = Date.now()
      if (now - lastTouchWriteRef.current > 10_000) {
        lastTouchWriteRef.current = now
        touchPreloaderSession()
      }
      idleTimer = window.setTimeout(() => {
        clearPreloaderSession()
        setSelectedAvatar(null)
      }, SESSION_IDLE_TIMEOUT_MS)
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !hasValidPreloaderSession()) {
        clearPreloaderSession()
        setSelectedAvatar(null)
      }
    }

    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'touchstart', 'wheel']
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }))
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.clearTimeout(idleTimer)
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer))
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [selectedAvatar])

  const {
    currentZone,
    targetZone,
    phase,
    isTransitioning,
    transitionToZone,
  } = useZoneTransition({
    initialZone: 'zone1',
    zones: ZONES_DATA,
    coverDurationMs: 380,
    switchBufferMs: 320,
    revealDurationMs: 450,
  })

  if (selectedAvatar === null) {
    return (
      <>
        <CharacterSelectScreen onSelect={setSelectedAvatar} />
        <AccessibilityTTSBar />
      </>
    )
  }

  return (
    <div className="gr-master-museum-root">
      {/* Kontrol Aksesibilitas Suara (TTS) Global untuk Disabilitas */}
      <AccessibilityTTSBar />
      {/* Loading Overlay Transisi Antar-Zona Elegan */}
      <ZoneTransitionLoader phase={phase} targetZone={targetZone} />

      {/* Bilah Sisi Navigasi 3 Zona (Tersembunyi saat sinematik intro) */}
      {!isIntroActive && (
        <aside
          className="gr-zone-sidebar-clean"
          style={{
            position: 'fixed',
            top: '20px',
            left: '20px',
            zIndex: 90,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            background: 'rgba(10, 14, 23, 0.85)',
            backdropFilter: 'blur(12px)',
            padding: '12px',
            borderRadius: '12px',
            border: '1px solid rgba(212, 175, 55, 0.3)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
          }}
        >
          <div
            style={{
              color: '#d4af37',
              fontSize: '0.85rem',
              fontWeight: 'bold',
              letterSpacing: '1px',
              textTransform: 'uppercase',
              marginBottom: '4px',
              paddingLeft: '4px',
            }}
          >
            Zona Museum
          </div>
          {ZONES_DATA.map((z) => {
            const isActive = currentZone === z.id
            return (
              <button
                key={z.id}
                type="button"
                disabled={isTransitioning}
                onClick={() => transitionToZone(z.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '8px 14px',
                  background: isActive
                    ? 'rgba(212, 175, 55, 0.25)'
                    : 'rgba(255, 255, 255, 0.05)',
                  border: isActive ? '1px solid #d4af37' : '1px solid transparent',
                  borderRadius: '8px',
                  color: isActive ? '#fff' : '#c9d1d9',
                  cursor: isTransitioning ? 'not-allowed' : 'pointer',
                  fontSize: '0.9rem',
                  fontWeight: isActive ? 600 : 400,
                  transition: 'all 0.2s ease',
                  textAlign: 'left',
                  opacity: isTransitioning && !isActive ? 0.6 : 1,
                }}
              >
                <span>{z.icon}</span>
                <div>
                  <div style={{ fontSize: '0.85rem', lineHeight: 1.2 }}>{z.title}</div>
                  <div style={{ fontSize: '0.75rem', opacity: 0.75 }}>{z.subtitle}</div>
                </div>
              </button>
            )
          })}
        </aside>
      )}

      {/* Render Viewport: Memuat bundel zona yang aktif */}
      <main className="gr-zone-viewport">
        <Suspense fallback={<ZoneTransitionLoader phase="active" targetZone={targetZone} />}>
          {currentZone === 'zone1' && (
            <Zone1
              onSwitchZone={transitionToZone}
              onIntroStateChange={setIsIntroActive}
              selectedAvatar={selectedAvatar}
            />
          )}
          {currentZone === 'zone2' && <Zone2 onSwitchZone={transitionToZone} />}
          {currentZone === 'zone3' && (
            <Zone3 onSwitchZone={transitionToZone} selectedAvatar={selectedAvatar} />
          )}
        </Suspense>
      </main>
    </div>
  )
}
