/** React Three Fiber on the phone (expo-gl); the model as the bundled asset module, which its loader resolves. */
export { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber/native'

// oxlint-disable-next-line typescript/no-require-imports
export const MODEL_SOURCE: number = require('../../../assets/models/muscles.glb')
