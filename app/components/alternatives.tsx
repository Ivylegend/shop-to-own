import { router } from 'expo-router'
import { View } from 'react-native'
import type { Alternative } from '@/api/types'
import { color, space } from '@/constants/theme'
import { usd, usdCompact } from '@/utils/format'
import { Picture, Row, T } from './ui'

/** The "never a dead end" list: nearest companies you can actually buy, checked live. */
export function Alternatives({ items, sector }: { items: Alternative[]; sector: string | null }) {
  if (!items.length) {
    return (
      <T variant="body" style={{ color: color.inkSoft }}>
        No similar company is tradable on Solana right now either. Try searching for another brand you use.
      </T>
    )
  }
  const sameSector = items.some((a) => a.reason === 'same-sector')
  return (
    <View style={{ gap: space[2] }}>
      <T variant="heading" accessibilityRole="header">
        {sameSector ? 'Closest options you can buy' : 'Widely held companies you can buy'}
      </T>
      <T variant="small">
        {sameSector
          ? `Companies in the same line of business${sector ? ` (${sectorLabel(sector)})` : ''} with a tradable Solana version today.`
          : 'Nothing in the same line of business is tradable on Solana today. These are large companies that are.'}
      </T>
      <View style={{ marginTop: space[2] }}>
        {items.map((a) => (
          <Row
            key={a.rwaId}
            onPress={() => router.push({ pathname: '/company/[rwaId]', params: { rwaId: a.rwaId, brand: a.brand } })}
            accessibilityLabel={`${a.company}, ${usd(a.priceUsd)} per share`}
          >
            <Picture uri={a.imageUrl} name={a.company} size={40} rounded />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{a.company}</T>
              <T variant="small">{a.brand !== a.company ? `Makes ${a.brand}` : a.ticker}</T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T variant="money">{usd(a.priceUsd)}</T>
              <T variant="caption">{usdCompact(a.liquidityUsd)} pooled</T>
            </View>
          </Row>
        ))}
      </View>
    </View>
  )
}

export function sectorLabel(sector: string) {
  return (
    {
      'food-beverage': 'food and drink',
      household: 'household and personal care',
      retail: 'retail',
      technology: 'technology',
      apparel: 'clothing and footwear',
      'alcohol-tobacco': 'drinks and tobacco',
      media: 'media and entertainment',
    }[sector] ?? sector
  )
}
