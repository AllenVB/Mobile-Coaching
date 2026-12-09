/**
 * The name under the icon, kept apart from `expo.name`. The native project is named after `expo.name`, and EAS Build's
 * own Xcode step and prebuild turn "KoçHub" into different folder names ("KoHub" against "KocHub"), so the iOS build
 * cannot find its files. `expo.name` therefore stays ASCII ("KocHub") and this puts the real name on the home screen.
 */
const { AndroidConfig, withInfoPlist, withStringsXml } = require('expo/config-plugins')

module.exports = function withDisplayName(config, { name }) {
  config = withInfoPlist(config, (mod) => {
    mod.modResults.CFBundleDisplayName = name
    return mod
  })
  return withStringsXml(config, (mod) => {
    mod.modResults = AndroidConfig.Strings.setStringItem(
      [AndroidConfig.Resources.buildResourceItem({ name: 'app_name', value: name })],
      mod.modResults,
    )
    return mod
  })
}
