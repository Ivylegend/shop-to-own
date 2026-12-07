/**
 * Signs release builds with the keystore described in app/keystore.properties (git-ignored).
 * Without that file, release builds fall back to the debug key so local `assembleRelease` still works,
 * but such an APK must not be published.
 *
 * keystore.properties:
 *   storeFile=/absolute/path/to/shop-to-own.keystore
 *   storePassword=...
 *   keyAlias=shoptoown
 *   keyPassword=...
 */
const { withAppBuildGradle } = require('expo/config-plugins')

const MARKER = '// shop-to-own: release signing'

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents
    if (gradle.includes(MARKER)) return cfg

    gradle = gradle.replace(
      /signingConfigs \{\n/,
      `signingConfigs {
        ${MARKER}
        def keystorePropsFile = rootProject.file('../keystore.properties')
        if (keystorePropsFile.exists()) {
            def keystoreProps = new Properties()
            keystorePropsFile.withInputStream { keystoreProps.load(it) }
            release {
                storeFile file(keystoreProps['storeFile'])
                storePassword keystoreProps['storePassword']
                keyAlias keystoreProps['keyAlias']
                keyPassword keystoreProps['keyPassword']
            }
        }
`,
    )
    gradle = gradle.replace(
      /(release \{\n(?:\s*\/\/.*\n)*\s*)signingConfig signingConfigs\.debug/,
      `$1signingConfig rootProject.file('../keystore.properties').exists() ? signingConfigs.release : signingConfigs.debug`,
    )
    cfg.modResults.contents = gradle
    return cfg
  })
}
