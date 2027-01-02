import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import type * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

import { Text } from '@/components/Text'
import { colors, space } from '@/lib/theme'
import type { Muscle } from '@/types/training'

import { cloneModel, paintModel } from './muscleScene'
import { Canvas, MODEL_SOURCE, useFrame, useLoader } from './r3f'

function SpinningFigure({ tints }: { tints: ReadonlyMap<Muscle, string> }) {
  const gltf = useLoader(GLTFLoader, MODEL_SOURCE as string)
  const scene = useMemo(() => cloneModel(gltf.scene), [gltf.scene])
  const turn = useRef<THREE.Group>(null)

  useEffect(() => paintModel(scene, tints, null), [scene, tints])

  // three.js's frame loop turns the group in place, outside React.
  useFrame((_state, delta) => {
    if (turn.current) turn.current.rotation.y += delta * 0.4
  })

  return (
    <group ref={turn}>
      <primitive object={scene} />
    </group>
  )
}

/** Without GL the emblem is just its label; the button still leads to the map. */
class GlBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * The home screen's emblem: the muscle figure turning slowly by itself, coloured by this week's work, standing on the
 * card of today's workout. Not to be handled here; a tap opens the muscle map, where it can be turned and its muscles
 * picked.
 */
export function MuscleEmblem({ tints, caption, onPress }: {
  tints: ReadonlyMap<Muscle, string>
  caption: string
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Kas haritam. ${caption}`}
      onPress={onPress}
      style={({ pressed }) => [styles.stage, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.figure} pointerEvents="none">
        <GlBoundary>
          <Suspense fallback={<ActivityIndicator style={StyleSheet.absoluteFill} color={colors.primary} />}>
            <Canvas camera={{ position: [0, 0, 3.3], fov: 35 }} style={{ flex: 1 }}>
              {/* The card's own colour, so the picture has no edge on a phone that draws GL without transparency. */}
              <color attach="background" args={[colors.surfaceElevated]} />
              <hemisphereLight args={['#fff4ec', '#2a1a18', 0.9]} />
              <directionalLight position={[2.5, 3, 4]} intensity={1.6} />
              <directionalLight position={[-3, 1.5, -3]} intensity={0.9} color="#ffd9c4" />
              <SpinningFigure tints={tints} />
            </Canvas>
          </Suspense>
        </GlBoundary>
      </View>
      <Text style={styles.caption}>Kas haritam ›</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  stage: { width: 132, alignItems: 'center', gap: space.xs },
  figure: { width: 132, height: 212 },
  caption: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
})
