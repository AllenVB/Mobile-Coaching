const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// The 3D muscle model (assets/models/muscles.glb) is bundled as an asset.
config.resolver.assetExts.push('glb')

// @react-three/fiber's native build loads three with require(), which picks three's CommonJS entry. Since three 0.187
// that file calls process.emitWarning, which exists in Node but not in React Native, so every screen with the muscle
// figure (Ana Menü first of all) crashed the app while loading. Every import of three gets the ES module instead, which
// is the same code without that call.
const THREE_MODULE = path.join(__dirname, 'node_modules/three/build/three.module.js')
const defaultResolveRequest = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') return { type: 'sourceFile', filePath: THREE_MODULE }
  return (defaultResolveRequest ?? context.resolveRequest)(context, moduleName, platform)
}

module.exports = config
