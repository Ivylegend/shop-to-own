import { useState } from 'react'
import { LayoutChangeEvent, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import type { Quote } from '@/api/types'
import { color, hairline, space } from '@/constants/theme'
import { pct, shareAmount, usd } from '@/utils/format'
import { Line, T } from './ui'

/**
 * The purchase review, set as a shop till receipt: the one place the app's "shop" idea shows.
 * Every number the buyer pays appears here before they sign.
 */
export function Receipt({ quote, simulatedSolSpent }: { quote: Quote; simulatedSolSpent?: number | null }) {
  const c = quote.cost
  const exactSetup = simulatedSolSpent != null ? simulatedSolSpent * quote.solPriceUsd : null
  return (
    <View accessible={false}>
      <TornEdge />
      <View
        style={{
          backgroundColor: color.surface,
          borderBottomLeftRadius: 4,
          borderBottomRightRadius: 4,
          paddingHorizontal: space[5],
          paddingTop: space[4],
          paddingBottom: space[5],
        }}
      >
        <T variant="heading" style={{ textAlign: 'center' }}>
          {quote.company}
        </T>
        <T variant="caption" style={{ textAlign: 'center', marginBottom: space[3] }}>
          {quote.symbol}, issued by {quote.issuerName ?? 'the issuer'}
        </T>
        <Dashed />
        <Line
          label={`You pay in ${quote.pay}`}
          value={
            quote.pay === 'USDC'
              ? usd(quote.payAmount)
              : quote.pay === 'SOL'
                ? `${quote.payAmount.toFixed(4)} SOL`
                : `${quote.payAmount.toFixed(2)} SKR`
          }
        />
        <Line
          label={exactSetup != null ? 'Network fee and any account deposit' : 'Network fee'}
          value={usd(exactSetup ?? c.networkFeeUsd, { precise: true })}
        />
        {exactSetup == null && c.accountSetupNeeded ? (
          <Line
            label="Token account deposit, first purchase only"
            value={`up to ${usd(c.accountSetupUsd, { precise: true })}`}
          />
        ) : null}
        <Dashed />
        <Line label="Total" value={usd(exactSetup != null ? c.spendUsd + exactSetup : c.totalUsd)} strong />
        <View style={{ height: space[3] }} />
        <Line label="You receive about" value={shareAmount(c.receiveTokens)} />
        <Line label="At least, after price moves" value={shareAmount(c.minReceiveTokens)} />
        <Line label="Worth at today's price" value={usd(c.receiveValueUsd)} />
        <Line
          label="Price impact of your order"
          value={pct(c.priceImpactPct)}
          tone={c.priceImpactPct > 1 ? 'caution' : undefined}
        />
        <Line label="Effective price per share" value={usd(c.effectivePriceUsd)} />
        <Dashed />
        <T variant="caption" style={{ textAlign: 'center' }}>
          Route: {quote.route.join(', ') || 'Jupiter'}. Up to {quote.slippagePct}% price movement allowed.
          {exactSetup != null
            ? ' Fees measured by simulating on Solana.'
            : ' Deposit is an estimate and is returned if the account is closed.'}
        </T>
      </View>
    </View>
  )
}

function Dashed() {
  return (
    <View
      style={{
        borderBottomWidth: hairline,
        borderStyle: 'dashed',
        borderColor: color.inkFaint,
        marginVertical: space[2],
      }}
    />
  )
}

/** A torn paper edge along the top of the receipt. */
function TornEdge() {
  const [w, setW] = useState(0)
  const tooth = 10
  const h = 6
  let d = `M0,${h}`
  for (let x = 0; x < w; x += tooth) d += ` L${x + tooth / 2},0 L${Math.min(x + tooth, w)},${h}`
  d += ` L${w},${h + 1} L0,${h + 1} Z`
  return (
    <View style={{ height: h }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      {w ? (
        <Svg width={w} height={h + 1}>
          <Path d={d} fill={color.surface} />
        </Svg>
      ) : null}
    </View>
  )
}
