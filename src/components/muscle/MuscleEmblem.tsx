import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import type * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

import { Text } from '@/components/Text'
import { colors, radius, space } from '@/lib/theme'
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

/** Without GL the emblem is just its caption; the button still leads to the map. */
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
 * The home screen's emblem: the muscle figure turning slowly by itself, coloured by this week's work. Not to be
 * handled here; a tap opens the muscle map, where it can be turned and its muscles picked.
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
      style={({ pressed }) => [styles.stage, pressed && { opacity: 0.9 }]}
    >
      <View style={styles.figure} pointerEvents="none">
        <GlBoundary>
          <Suspense fallback={<ActivityIndicator style={StyleSheet.absoluteFill} color={colors.primary} />}>
            <Canvas camera={{ position: [0, 0, 3.6], fov: 35 }} style={{ flex: 1 }}>
              <hemisphereLight args={['#fff4ec', '#2a1a18', 0.9]} />
              <directionalLight position={[2.5, 3, 4]} intensity={1.6} />
              <directionalLight position={[-3, 1.5, -3]} intensity={0.9} color="#ffd9c4" />
              <SpinningFigure tints={tints} />
            </Canvas>
          </Suspense>
        </GlBoundary>
      </View>
      <View style={styles.caption} pointerEvents="none">
        <Text style={styles.captionTitle}>Kas haritam</Text>
        <Text style={styles.captionText}>{caption}</Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  stage: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#120d0c', borderWidth: 1, borderColor: colors.border },
  figure: { height: 210 },
  caption: { paddingHorizontal: space.md, paddingVertical: space.sm, gap: 2, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  captionTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  captionText: { color: colors.textSecondary, fontSize: 12 },
})
