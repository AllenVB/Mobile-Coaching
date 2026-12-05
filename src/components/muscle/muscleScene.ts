import * as THREE from 'three'

import { CONTEXT_NODES, MODEL_REGIONS, MUSCLE_TONE } from '@/lib/muscleMap'
import type { Muscle } from '@/types/training'

/** The tone of the head, bones, tendons and the skin shell over hands and feet. */
const CONTEXT_TONES: Record<string, { color: string; opacity?: number }> = {
  body_context: { color: '#c9a48d' },
  context_bone: { color: '#e6dccb' },
  context_tendon: { color: '#eadfcf' },
  context_skin: { color: '#d7b49c', opacity: 0.35 },
}

/** The region node (`pec_major_upper`, `upper_lats` …) a mesh belongs to: its own name or its parent's. */
export function regionOf(object: THREE.Object3D | null): string | null {
  for (let node = object; node; node = node.parent) {
    if (node.name in MODEL_REGIONS || CONTEXT_NODES.has(node.name) || node.userData.region) {
      return (node.userData.region as string | undefined) ?? node.name
    }
  }
  return null
}

/**
 * A second, independent copy of the prepared model, for another canvas (the home emblem) while the muscle map may
 * hold the loaded one: an object has one parent, and each copy is painted on its own materials.
 */
export function cloneModel<T extends THREE.Object3D>(scene: T): T {
  const copy = prepareModel(scene).clone(true) as T
  copy.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.Material) object.material = object.material.clone()
  })
  return copy
}

/**
 * Once per loaded model: centre it at the origin, scale it to two units tall, and give every mesh its own material —
 * the model's baked vertex colours (ambient occlusion, paler where a muscle turns to tendon) times our colour.
 */
export function prepareModel<T extends THREE.Object3D>(scene: T): T {
  if (scene.userData.prepared) return scene
  const box = new THREE.Box3().setFromObject(scene)
  const size = box.getSize(new THREE.Vector3())
  const centre = box.getCenter(new THREE.Vector3())
  const scale = 2 / (size.y || 1)
  scene.scale.setScalar(scale)
  scene.position.set(-centre.x * scale, -centre.y * scale, -centre.z * scale)

  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const region = regionOf(object)
    object.userData.region = region
    const context = region ? CONTEXT_TONES[region] : undefined
    const material = new THREE.MeshStandardMaterial({
      color: context?.color ?? MUSCLE_TONE,
      // The head's baked colours are half dark and its faces one-sided; it reads better plain and from both sides.
      vertexColors: region !== 'body_context' && Boolean(object.geometry.getAttribute('color')),
      side: region === 'body_context' ? THREE.DoubleSide : THREE.FrontSide,
      roughness: context ? 0.7 : 0.5,
      metalness: 0.02,
      transparent: context?.opacity !== undefined,
      opacity: context?.opacity ?? 1,
      depthWrite: context?.opacity === undefined,
    })
    object.material = material
    object.userData.pickable = region !== null && region in MODEL_REGIONS
  })
  scene.userData.prepared = true
  return scene
}

/** Colours every counted muscle by its load and lifts the picked one with a soft glow. */
/** Gives every muscle its colour (the anatomy tone when the map has none for it) and lights up the selected one. */
export function paintModel(scene: THREE.Object3D, tints: ReadonlyMap<Muscle, string>, selected: Muscle | null): void {
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !object.userData.pickable) return
    const muscle = MODEL_REGIONS[object.userData.region as string]
    const material = object.material as THREE.MeshStandardMaterial
    material.color.set(tints.get(muscle) ?? MUSCLE_TONE)
    material.emissive.set(muscle === selected ? '#ffffff' : '#000000')
    material.emissiveIntensity = muscle === selected ? 0.22 : 0
  })
}
