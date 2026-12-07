import { router } from 'expo-router'
import { View } from 'react-native'
import { Row, Screen, T } from '@/components/ui'
import { color, space } from '@/constants/theme'
import { DEMO_PRODUCTS } from '@/constants/demo-products'

/** For judges and anyone without these products at hand: open a real barcode as if it was scanned. */
export default function DemoScreen() {
  return (
    <Screen>
      <T variant="title" accessibilityRole="header">
        Try a demo product
      </T>
      <T variant="body" style={{ color: color.inkSoft, marginTop: space[3] }}>
        Real barcodes from products in shops, looked up live exactly as if you scanned them. Each one shows a different
        outcome.
      </T>
      <View style={{ marginTop: space[5] }}>
        {DEMO_PRODUCTS.map((p) => (
          <Row
            key={p.barcode}
            onPress={() => router.push({ pathname: '/product/[code]', params: { code: p.barcode } })}
            accessibilityLabel={`${p.name}. ${p.shows}`}
          >
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{p.name}</T>
              <T variant="small">{p.shows}</T>
            </View>
            <T variant="caption" style={{ fontVariant: ['tabular-nums'] }}>
              {p.barcode}
            </T>
          </Row>
        ))}
      </View>
    </Screen>
  )
}
