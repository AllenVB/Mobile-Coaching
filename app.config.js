/**
 * app.json holds the app's settings; this only adds what must not be in the repository. The Firebase file for Android
 * notifications comes from an EAS file environment variable (GOOGLE_SERVICES_JSON) on the build server, or from a local
 * google-services.json, which .gitignore keeps out of git. Without either the app still builds, but Android phones get
 * no notifications (the app then keeps the switch off, as the server's /push/config says).
 */
const fs = require('fs')
const path = require('path')

module.exports = ({ config }) => {
  const local = path.join(__dirname, 'google-services.json')
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(local) ? './google-services.json' : undefined)
  return {
    ...config,
    android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
  }
}
