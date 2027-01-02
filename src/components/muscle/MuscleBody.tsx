import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { ActivityIndicator, PanResponder, Pressable, StyleSheet, View } from 'react-native'
import type * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

import { Text } from '@/components/Text'
import { MODEL_REGIONS } from '@/lib/muscleMap'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { Muscle } from '@/types/training'

import { paintModel, prepareModel, regionOf } from './muscleScene'
import { Canvas, MODEL_SOURCE, useFrame, useLoader } from './r3f'

/** Where the figure is turned and how close it is; the gestures write here and every frame eases towards it. */
interface View3D {
  yaw: number
  pitch: number
  distance: number
  /** Turning slowly by itself until the first touch, so it reads as something to turn. */
  idle: boolean
}

const NEAR = 2.2
const FAR = 4.6
const PITCH_LIMIT = 0.45
/** The model faces the camera as loaded. */
const FRONT = 0

function Figure({ tints, selected, onSelect, view }: {
  tints: ReadonlyMap<Muscle, string>
  selected: Muscle | null
  onSelect: (muscle: Muscle | null) => void
  view: RefObject<View3D>
}) {
  const gltf = useLoader(GLTFLoader, MODEL_SOURCE as string)
  const scene = useMemo(() => prepareModel(gltf.scene), [gltf.scene])
  const turn = useRef<THREE.Group>(null)

  useEffect(() => paintModel(scene, tints, selected), [scene, tints, selected])

  // The frame loop is three.js's own: it writes the scene graph and the shared view object in place, outside React.
  /* oxlint-disable react/immutability */
  useFrame(({ camera }, delta) => {
    const target = view.current
    if (target.idle) target.yaw += delta * 0.35
    const group = turn.current
    if (!group) return
    const ease = Math.min(1, delta * 10)
    group.rotation.y += (target.yaw - group.rotation.y) * ease
    group.rotation.x += (target.pitch - group.rotation.x) * ease
    camera.position.z += (target.distance - camera.position.z) * ease
  })
  /* oxlint-enable react/immutability */

  return (
    <group ref={turn} rotation={[0, FRONT, 0]}>
      <primitive
        object={scene}
        onClick={(event: { object: THREE.Object3D; stopPropagation: () => void }) => {
          const region = regionOf(event.object)
          if (!region || !(region in MODEL_REGIONS)) return
          event.stopPropagation()
          onSelect(MODEL_REGIONS[region])
        }}
      />
    </group>
  )
}

/** When the phone cannot draw 3D (no GL), the list below the figure still tells the story. */
class GlBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/**
 * The 3D muscle figure: drag to turn it (and tilt it a little), pinch to come closer, tap a muscle to pick it. Muscles
 * are coloured as the screen asks (by load or by weekly target); the rest keep the anatomy-book tone.
 */
export function MuscleBody({ tints, selected, onSelect, onTurning }: {
  /** Each muscle's colour; a muscle left out keeps the anatomy tone. */
  tints: ReadonlyMap<Muscle, string>
  selected: Muscle | null
  onSelect: (muscle: Muscle | null) => void
  /** True while a finger turns the figure, so the screen can hold its scrolling still. */
  onTurning?: (turning: boolean) => void
}) {
  const turning = useRef(onTurning)
  useEffect(() => {
    turning.current = onTurning
  }, [onTurning])
  const view = useRef<View3D>({ yaw: FRONT, pitch: 0, distance: 3.4, idle: true })
  const start = useRef({ yaw: 0, pitch: 0, distance: 3.4, pinch: 0 })

  // The handlers only read the refs when a finger moves, never while rendering.
  const gestures = useMemo(
    () =>
      // oxlint-disable-next-line react/refs
      PanResponder.create({
        // Small moves stay taps (the canvas picks the muscle); a real drag turns the figure.
        onMoveShouldSetPanResponderCapture: (_event, gesture) => Math.abs(gesture.dx) > 6 || Math.abs(gesture.dy) > 6 || gesture.numberActiveTouches > 1,
        onPanResponderGrant: (event) => {
          const touches = event.nativeEvent.touches ?? []
          view.current.idle = false
          turning.current?.(true)
          start.current = {
            yaw: view.current.yaw,
            pitch: view.current.pitch,
            distance: view.current.distance,
            pinch: touches.length > 1 ? Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY) : 0,
          }
        },
        onPanResponderMove: (event, gesture) => {
          const touches = event.nativeEvent.touches ?? []
          if (touches.length > 1) {
            const spread = Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY)
            if (start.current.pinch === 0) start.current.pinch = spread
            const next = start.current.distance * (start.current.pinch / Math.max(spread, 1))
            view.current.distance = Math.min(FAR, Math.max(NEAR, next))
            return
          }
          view.current.yaw = start.current.yaw + gesture.dx * 0.012
          view.current.pitch = Math.min(PITCH_LIMIT, Math.max(-PITCH_LIMIT, start.current.pitch + gesture.dy * 0.006))
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: () => turning.current?.(false),
        onPanResponderTerminate: () => turning.current?.(false),
      }),
    [],
  )

  const face = (side: 'front' | 'back') => {
    const target = FRONT + (side === 'back' ? Math.PI : 0)
    const turns = Math.round((view.current.yaw - target) / (2 * Math.PI))
    view.current.idle = false
    view.current.pitch = 0
    view.current.yaw = turns * 2 * Math.PI + target
  }

  const zoom = (by: number) => {
    view.current.idle = false
    view.current.distance = Math.min(FAR, Math.max(NEAR, view.current.distance + by))
  }

  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.stage}>
        <View style={StyleSheet.absoluteFill} {...gestures.panHandlers}>
          <GlBoundary fallback={<Text style={styles.fallback}>3D görünüm bu cihazda açılamadı; kasların listesi aşağıda.</Text>}>
            <Suspense fallback={<ActivityIndicator style={StyleSheet.absoluteFill} color={colors.primary} />}>
              <Canvas camera={{ position: [0, 0, 3.4], fov: 35 }} onPointerMissed={() => onSelect(null)} style={{ flex: 1 }}>
                <hemisphereLight args={['#fff4ec', '#2a1a18', 0.9]} />
                <directionalLight position={[2.5, 3, 4]} intensity={1.6} />
                <directionalLight position={[-3, 1.5, -3]} intensity={0.9} color="#ffd9c4" />
                <directionalLight position={[0, -2, 2]} intensity={0.25} />
                <Figure tints={tints} selected={selected} onSelect={onSelect} view={view} />
              </Canvas>
            </Suspense>
          </GlBoundary>
        </View>
        <View style={styles.controls} pointerEvents="box-none">
          <Control label="Ön" onPress={() => face('front')} />
          <Control label="Arka" onPress={() => face('back')} />
          <Control label="+" accessibilityLabel="Yakınlaştır" onPress={() => zoom(-0.5)} />
          <Control label="−" accessibilityLabel="Uzaklaştır" onPress={() => zoom(0.5)} />
        </View>
      </View>
      <Text style={styles.hint}>Sürükle: döndür · İki parmak: yakınlaştır · Dokun: kası seç</Text>
    </View>
  )
}

function Control({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? `${label} görünüm`} hitSlop={6} onPress={onPress} style={styles.control}>
      <Text style={styles.controlText}>{label.length > 1 ? upper(label) : label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  stage: { height: 460, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.outline },
  controls: { position: 'absolute', top: space.sm, right: space.sm, gap: space.xs },
  control: {
    minWidth: 44,
    height: 34,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlText: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
  hint: { textAlign: 'center', color: colors.textMuted, fontSize: 13 },
  fallback: { color: colors.textSecondary, padding: space.lg, textAlign: 'center' },
})
