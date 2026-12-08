import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { createSolanaMainnet, SolanaCluster } from '@wallet-ui/react-native-kit'

/**
 * The API base URL is public (it is not a secret) and is baked into the build from
 * EXPO_PUBLIC_API_URL. Release builds point at the deployed server.
 * A plain http:// host is allowed by plugins/with-cleartext-api-host.js (that host only).
 */
const apiUrl = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787').replace(/\/+$/, '')

export class AppConfig {
  static apiUrl = apiUrl

  /**
   * Shown by the wallet during authorization. Mobile Wallet Adapter needs an absolute https URI.
   * The icon path resolves against the URI.
   */
  static identity: DappIdentity = {
    name: 'Shop to Own',
    uri: process.env.EXPO_PUBLIC_APP_URL ?? 'https://github.com/Ivylegend/shop-to-own',
  }

  /**
   * Mainnet: tokenized stocks and Jupiter routes only exist there. RPC calls go through our own
   * server's read-only proxy so the app never carries an RPC key.
   */
  static cluster: SolanaCluster = createSolanaMainnet({ url: `${apiUrl}/v1/rpc` })

  static demoBarcodesUrl = 'https://github.com/Ivylegend/shop-to-own/blob/main/docs/demo-barcodes.md'
  static coingeckoUrl = 'https://www.coingecko.com/en/api?utm_source=shop-to-own&utm_medium=referral'
}
