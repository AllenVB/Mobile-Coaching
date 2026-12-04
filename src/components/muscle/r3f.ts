/**
 * React Three Fiber for the web preview: the plain entry, and the model as a URL. The phone build takes r3f.native.ts
 * instead, so the 3D code imports Canvas and the hooks from here and gets the right one on each platform.
 */
import { Asset } from 'expo-asset'

export { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'

// oxlint-disable-next-line typescript/no-require-imports
export const MODEL_SOURCE: string = Asset.fromModule(require('../../../assets/models/muscles.glb')).uri
