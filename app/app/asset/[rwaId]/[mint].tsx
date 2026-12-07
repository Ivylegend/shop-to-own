import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { api } from '@/api/client'
import type { AssetResult } from '@/api/types'
import { LineChart } from '@/components/line-chart'
import { Button, Credits, ErrorState, Line, Link, Loading, Picture, Rule, Screen, T } from '@/components/ui'
import { color, space } from '@/constants/theme'
import { changeOverSeries, pct, shortAddress, usd, usdCompact } from '@/utils/format'

export default function AssetScreen() {
  const { rwaId, mint } = useLocalSearchParams<{ rwaId: string; mint: string }>()
  const q = useQuery({
    queryKey: ['asset', rwaId, mint],
    queryFn: () => api.asset(rwaId, mint),
    enabled: !!rwaId && !!mint,
  })

  if (q.isPending) {
    return (
      <Screen scroll={false}>
        <Loading label="Loading price history and pools" />
      </Screen>
    )
  }
  if (q.isError) {
    return (
      <Screen scroll={false}>
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      </Screen>
    )
  }

  const a = q.data.data
  const change30d = changeOverSeries(a.chart.points)
  const tone = change30d === null ? undefined : change30d >= 0 ? color.up : color.down

  return (
    <Screen
      footer={
        a.version.tradable ? (
          <Button
            title="Buy a slice"
            onPress={() =>
              router.push({ pathname: '/buy/[rwaId]/[mint]', params: { rwaId: a.company.rwaId, mint: a.version.mint } })
            }
          />
        ) : (
          <T variant="small">This version has too little trading to buy here.</T>
        )
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <Picture uri={a.token.imageUrl ?? a.company.imageUrl} name={a.version.symbol} size={40} rounded />
        <View style={{ flex: 1 }}>
          <T variant="bodyStrong">{a.version.name}</T>
          <T variant="small">Issued by {a.version.issuerName ?? 'an issuer CoinGecko does not name'}</T>
        </View>
      </View>

      <View style={{ marginTop: space[6], gap: space[1] }}>
        <T
          variant="display"
          style={{ fontVariant: ['tabular-nums'] }}
          accessibilityLabel={`Price ${usd(a.version.priceUsd)}`}
        >
          {usd(a.version.priceUsd)}
        </T>
        <T variant="small" style={tone ? { color: tone } : undefined}>
          {change30d === null ? 'No 30-day change available' : `${pct(change30d, { signed: true })} over 30 days`}
        </T>
      </View>

      <View style={{ marginTop: space[5] }}>
        <LineChart
          points={a.chart.points}
          label={`30 day price chart, ${change30d === null ? 'change unknown' : pct(change30d, { signed: true })}`}
        />
        <T variant="caption" style={{ marginTop: space[2] }}>
          {a.chart.source === 'token'
            ? `30 days of ${a.version.symbol} prices`
            : `30 days of the average tokenized ${a.company.ticker} price`}
        </T>
      </View>

      <Rule spacing={space[6]} />

      <T variant="heading" accessibilityRole="header">
        How easy it is to trade
      </T>
      <View style={{ marginTop: space[2] }}>
        <Line label="Money pooled for trading" value={usdCompact(a.version.liquidityUsd)} />
        {a.tokenizedAverageUsd !== null ? (
          <Line label="Average across all tokenized versions" value={usd(a.tokenizedAverageUsd)} />
        ) : null}
        {a.tokenizedAverageUsd && a.version.priceUsd ? (
          <Line
            label="This version compared with that average"
            value={pct(((a.version.priceUsd - a.tokenizedAverageUsd) / a.tokenizedAverageUsd) * 100, { signed: true })}
          />
        ) : null}
        {a.pools.slice(0, 3).map((p) => (
          <Line key={p.address} label={`Pool on ${dexLabel(p.dex)}`} value={usdCompact(p.liquidityUsd)} />
        ))}
      </View>
      <T variant="caption" style={{ marginTop: space[2] }}>
        CoinGecko does not publish the real-world share price here, so the comparison is against other tokenized
        versions, not the stock market.
      </T>

      <Rule spacing={space[6]} />

      <Ownership a={a} />

      <View style={{ marginTop: space[4] }}>
        <T variant="caption">Token address {shortAddress(a.version.mint, 6)}</T>
      </View>

      <Credits attribution={q.data.attribution} fetchedAt={q.data.fetchedAt} />
    </Screen>
  )
}

function Ownership({ a }: { a: AssetResult }) {
  const o = a.ownership
  return (
    <View style={{ gap: space[3] }}>
      <T variant="heading" accessibilityRole="header">
        What you would actually own
      </T>
      <T variant="body">{o.summary}</T>
      <View style={{ gap: space[2] }}>
        {o.commonPoints.map((point) => (
          <View key={point} style={{ flexDirection: 'row', gap: space[3] }}>
            <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color.inkSoft, marginTop: 10 }} />
            <T variant="body" style={{ flex: 1, color: color.inkSoft }}>
              {point}
            </T>
          </View>
        ))}
      </View>
      {o.termsUrl ? <Link url={o.termsUrl}>Read {o.name}&apos;s terms</Link> : null}
    </View>
  )
}

function dexLabel(id: string) {
  return (
    {
      orca: 'Orca',
      'raydium-clmm': 'Raydium',
      raydium: 'Raydium',
      pumpswap: 'PumpSwap',
      meteora: 'Meteora',
      'meteora-dlmm': 'Meteora',
      'meteora-damm-v2': 'Meteora',
    }[id] ?? id
  )
}
