import Constants from 'expo-constants'
import { Linking, Pressable, View } from 'react-native'
import { Link, Notice, Rule, Screen, T } from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { color, space } from '@/constants/theme'

export default function AboutScreen() {
  return (
    <Screen>
      <T variant="title" accessibilityRole="header">
        About the data
      </T>

      <View style={{ marginTop: space[5], gap: space[3] }}>
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(AppConfig.coingeckoUrl)}>
          <T variant="heading" style={{ color: color.accent, textDecorationLine: 'underline' }}>
            Data provided by CoinGecko
          </T>
        </Pressable>
        <T variant="body" style={{ color: color.inkSoft }}>
          Which companies are tokenized, their Solana versions and issuers, prices, 30-day charts and pool liquidity all
          come live from the CoinGecko API. On-chain pool data is provided by GeckoTerminal.
        </T>
        <T variant="body" style={{ color: color.inkSoft }}>
          Prices refresh about once a minute; lists and company details about every ten minutes. Every screen shows when
          its data was fetched.
        </T>
      </View>

      <Rule spacing={space[6]} />

      <View style={{ gap: space[3] }}>
        <T variant="heading">Products</T>
        <T variant="body" style={{ color: color.inkSoft }}>
          Barcodes are looked up in Open Food Facts, an open database of food products (ODbL licence). It covers food
          and drink best; many household, beauty and electronic products are missing, so you can always search by name
          instead.
        </T>
        <Link url="https://world.openfoodfacts.org">Open Food Facts</Link>
        <T variant="body" style={{ color: color.inkSoft }}>
          Brands are linked to their parent companies by a hand-checked list of about 40 brands. Whether a company is
          tokenized is never taken from that list; it is checked live with CoinGecko each time.
        </T>
      </View>

      <Rule spacing={space[6]} />

      <View style={{ gap: space[3] }}>
        <T variant="heading">Buying</T>
        <T variant="body" style={{ color: color.inkSoft }}>
          Purchases are swaps on Solana mainnet, routed by Jupiter and approved in your own wallet. Before you sign, the
          exact transaction is simulated on Solana so you see whether it would succeed and what it costs.
        </T>
        <Notice>
          <T variant="smallStrong" style={{ color: color.caution }}>
            Who can buy tokenized stocks
          </T>
          <T variant="small">
            Tokenized stocks are not offered to US persons and are restricted in some other countries. Each issuer sets
            its own rules; read their terms before buying. Nothing in this app is financial advice.
          </T>
        </Notice>
      </View>

      <Rule spacing={space[6]} />
      <T variant="caption">
        Shop to Own {Constants.expoConfig?.version ?? ''}. Not affiliated with or endorsed by CoinGecko, Open Food
        Facts, Jupiter, any issuer or any brand shown.
      </T>
    </Screen>
  )
}
