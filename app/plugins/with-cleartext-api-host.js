// Allows plain HTTP to the API host only, when EXPO_PUBLIC_API_URL is an http:// URL that is not localhost.
// Every other host stays HTTPS-only. With an https:// API URL (or localhost in development) this plugin does nothing.
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '10.0.2.2'])

function cleartextHost() {
  const raw = process.env.EXPO_PUBLIC_API_URL
  if (!raw) return null
  let url
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' || LOCAL_HOSTS.has(url.hostname)) return null
  return url.hostname
}

module.exports = function withCleartextApiHost(config) {
  const host = cleartextHost()
  if (!host) return config

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/xml')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(
        path.join(dir, 'network_security_config.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">${host}</domain>
  </domain-config>
</network-security-config>
`,
      )
      return cfg
    },
  ])

  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0]
    if (app) {
      app.$['android:networkSecurityConfig'] = '@xml/network_security_config'
      delete app.$['android:usesCleartextTraffic']
    }
    return cfg
  })
}
