import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { api } from '@/api/client'
import type { CompanyMarket, TokenizedVersion } from '@/api/types'
import { Alternatives } from '@/components/alternatives'
import { Badge, Button, Credits, ErrorState, Loading, Notice, Picture, Row, Rule, Screen, T } from '@/components/ui'
import { color, space } from '@/constants/theme'
import { dateLabel, freshness, pct, usd, usdCompact } from '@/utils/format'

export default function CompanyScreen() {
  const { rwaId, brand } = useLocalSearchParams<{ rwaId: string; brand?: string }>()
  const q = useQuery({ queryKey: ['company', rwaId], queryFn: () => api.company(rwaId), enabled: !!rwaId })

  if (q.isPending) {
    return (
      <Screen scroll={false}>
        <Loading label="Checking tokenized versions on Solana" />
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

  const { market, alternatives, sector } = q.data.data
  const best = market.solana.find((v) => v.tradable)
  const openVersion = (v: TokenizedVersion) =>
    router.push({ pathname: '/asset/[rwaId]/[mint]', params: { rwaId: market.rwaId, mint: v.mint } })

  return (
    <Screen footer={best ? <Button title={`Look at ${best.symbol}`} onPress={() => openVersion(best)} /> : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[4] }}>
        <Picture uri={market.imageUrl} name={market.name} size={56} rounded />
        <View style={{ flex: 1 }}>
          <T variant="title" accessibilityRole="header">
            {market.name}
          </T>
          <T variant="small">
            {market.ticker}
            {brand && brand !== market.name ? `, the company behind ${brand}` : ''}
          </T>
        </View>
      </View>

      <Rule spacing={space[6]} />

      <Verdict market={market} />

      {market.solana.length ? (
        <View style={{ marginTop: space[6] }}>
          <T variant="heading" accessibilityRole="header">
            {market.solana.length === 1 ? 'Version on Solana' : 'Versions on Solana'}
          </T>
          <T variant="small" style={{ marginBottom: space[2] }}>
            Different issuers sell their own token for the same share. Pooled money is how much is available to trade
            against, so more means a fairer price for you.
          </T>
          {market.solana.map((v) => (
            <Row
              key={v.mint}
              onPress={v.tradable ? () => openVersion(v) : undefined}
              accessibilityLabel={`${v.symbol} by ${v.issuerName ?? 'unknown issuer'}, ${usd(v.priceUsd)}, ${v.tradable ? 'tradable' : 'too little trading to buy here'}`}
            >
              <View style={{ flex: 1, opacity: v.tradable ? 1 : 0.6 }}>
                <T variant="bodyStrong">{v.symbol}</T>
                <T variant="small">{v.issuerName ?? 'Issuer not listed'}</T>
              </View>
              <View style={{ alignItems: 'flex-end', opacity: v.tradable ? 1 : 0.6 }}>
                <T variant="money">{usd(v.priceUsd)}</T>
                {v.tradable ? (
                  <Badge label={`${usdCompact(v.liquidityUsd)} pooled`} />
                ) : (
                  <T variant="caption">Too little trading</T>
                )}
              </View>
            </Row>
          ))}
        </View>
      ) : null}

      {market.status !== 'tradable' ? (
        <View style={{ marginTop: space[8] }}>
          <Alternatives items={alternatives} sector={sector} />
        </View>
      ) : null}

      <Credits attribution={q.data.attribution} fetchedAt={q.data.fetchedAt} />
    </Screen>
  )
}

function Verdict({ market }: { market: CompanyMarket }) {
  if (market.status === 'tradable') {
    const best = market.solana.find((v) => v.tradable)!
    return (
      <Notice tone="positive">
        <Badge label="Tradable on Solana" />
        <T variant="heading" style={{ marginTop: space[2] }}>
          You can buy a slice of {market.name} on Solana.
        </T>
        <T variant="figure" style={{ color: color.accent }}>
          {usd(best.priceUsd)}
        </T>
        <T variant="small">
          Price of one {best.symbol} token, which tracks one share.
          {best.change24hPct !== null ? ` ${pct(best.change24hPct, { signed: true })} in 24 hours.` : ''}{' '}
          {freshness(market.dataUpdatedAt)}.
        </T>
      </Notice>
    )
  }
  if (market.status === 'illiquid') {
    return (
      <Notice>
        <Badge label="Too little trading" tone="caution" />
        <T variant="heading" style={{ marginTop: space[2] }}>
          {market.name} has a Solana version, but almost no one is trading it.
        </T>
        <T variant="body" style={{ color: color.inkSoft }}>
          With so little money in its trading pools, even a small purchase would move the price against you, so we do
          not offer it. Data as of {dateLabel(market.dataUpdatedAt)}.
        </T>
      </Notice>
    )
  }
  return (
    <Notice tone="neutral">
      <Badge label="Not on Solana" tone="muted" />
      <T variant="heading" style={{ marginTop: space[2] }}>
        {market.name} is not tokenized on Solana yet.
      </T>
      <T variant="body" style={{ color: color.inkSoft }}>
        {market.otherChainVersions > 0
          ? `There ${market.otherChainVersions === 1 ? 'is a tokenized version' : `are ${market.otherChainVersions} tokenized versions`} on other networks, which this app does not support.`
          : 'CoinGecko does not list a tokenized version of this company on any network.'}{' '}
        Data as of {dateLabel(market.dataUpdatedAt)}.
      </T>
    </Notice>
  )
}
