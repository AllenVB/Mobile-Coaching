const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// The 3D muscle model (assets/models/muscles.glb) is bundled as an asset.
config.resolver.assetExts.push('glb')

module.exports = config
