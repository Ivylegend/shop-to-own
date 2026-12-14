import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { toUint8Array } from 'js-base64'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { api, ApiError } from '@/api/client'
import type { ReceiveAsset, SellQuote, SellSwap } from '@/api/types'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { OutcomeHeader, useSignatureStatus } from '@/components/tx-outcome'
import { Button, Card, Credits, ErrorState, Line, Link, Loading, Notice, Rule, Screen, T } from '@/components/ui'
import { color, hairline, radius, space, touch, type } from '@/constants/theme'
import { pct, shareAmount, shortAddress, usd } from '@/utils/format'
import { walletErrorMessage } from '@/utils/wallet-errors'

const PORTIONS = [
  { percent: 25, label: 'A quarter' },
  { percent: 50, label: 'Half' },
  { percent: 100, label: 'All' },
]
const RECEIVE: ReceiveAsset[] = ['USDC', 'SOL']
/** Jupiter transactions carry a recent blockhash; rebuild one older than this before handing it to the wallet. */
const FRESH_FOR_MS = 20_000

type Stage = { name: 'choose' } | { name: 'review'; sale: SellSwap; at: number } | { name: 'sent'; signature: string; sale: SellSwap }

function received(q: SellQuote, amount = q.receiveAmount) {
  return q.receive === 'USDC' ? `${amount.toFixed(2)} USDC` : `${amount.toFixed(4)} SOL`
}

export default function SellScreen() {
  const { mint } = useLocalSearchParams<{ mint: string }>()
  const wallet = useSeekerWallet()
  const owner = wallet.account?.address
  const [percent, setPercent] = useState(100)
  const [receive, setReceive] = useState<ReceiveAsset>('USDC')
  const [stage, setStage] = useState<Stage>({ name: 'choose' })
  const params = { mint, owner: owner ?? '', percent, receive }

  const quote = useQuery({
    queryKey: ['sell-quote', mint, owner, percent, receive],
    queryFn: () => api.sellQuote(params),
    enabled: !!owner && stage.name === 'choose',
    refetchInterval: stage.name === 'choose' ? 20_000 : false,
  })

  const review = useMutation({
    mutationFn: () => api.sellSwap(params),
    onSuccess: (res) => setStage({ name: 'review', sale: res.data, at: Date.now() }),
  })

  const sign = useMutation({
    mutationFn: async ({ sale: shown, at }: { sale: SellSwap; at: number }) => {
      let sale = shown
      if (Date.now() - at > FRESH_FOR_MS) {
        const fresh = (await api.sellSwap(params)).data
        if (!fresh.simulation.ok) throw new Error(fresh.simulation.error ?? 'The sale would not go through right now.')
        sale = fresh
      }
      const signature = await wallet.signAndSendSerialized(toUint8Array(sale.transaction))
      return { signature, sale }
    },
    onSuccess: ({ signature, sale }) => setStage({ name: 'sent', signature, sale }),
  })

  if (!owner) {
    return (
      <Screen>
        <ErrorState title="Connect your wallet" message="Selling needs the wallet that holds the shares." />
        <Button title="Go to wallet" onPress={() => router.replace('/wallet')} />
      </Screen>
    )
  }

  if (stage.name === 'sent') return <Sold signature={stage.signature} sale={stage.sale} />

  if (stage.name === 'review') {
    const { sale } = stage
    const sim = sale.simulation
    return (
      <Screen
        footer={
          sim.ok ? (
            <>
              <Button
                title="Sign and sell"
                loading={sign.isPending}
                onPress={() => sign.mutate({ sale, at: stage.at })}
                accessibilityHint="Opens your wallet to approve this sale"
              />
              {sign.isError ? (
                <T variant="small" style={{ color: color.down }}>
                  {sign.error instanceof Error && !('code' in sign.error) ? sign.error.message : walletErrorMessage(sign.error)}
                </T>
              ) : null}
            </>
          ) : (
            <Button title="Change amount" kind="secondary" onPress={() => setStage({ name: 'choose' })} />
          )
        }
      >
        <T variant="title" accessibilityRole="header">
          Review your sale
        </T>
        <Card style={{ marginTop: space[5] }}>
          <T variant="heading" style={{ textAlign: 'center' }}>
            {sale.company}
          </T>
          <T variant="caption" style={{ textAlign: 'center', marginBottom: space[3] }}>
            {sale.symbol}
            {sale.issuerName ? `, issued by ${sale.issuerName}` : ''}
          </T>
          <SaleLines q={sale} />
        </Card>
        <View style={{ marginTop: space[5] }} accessibilityLiveRegion="polite">
          {sim.ok ? (
            <Notice tone="positive">
              <T variant="smallStrong" style={{ color: color.accent }}>
                Checked on Solana before you sign
              </T>
              <T variant="small">
                We ran this exact transaction as a simulation on Solana mainnet and it would succeed. Your wallet will ask
                you to approve it. Prices can move in the seconds before it lands.
              </T>
            </Notice>
          ) : (
            <Notice>
              <T variant="smallStrong" style={{ color: color.caution }}>
                Simulated only: this sale would not go through
              </T>
              <T variant="small">{sim.error}</T>
              <T variant="small">Nothing was sent and nothing was signed.</T>
            </Notice>
          )}
        </View>
        <Credits
          attribution={[
            { text: 'Data provided by CoinGecko', url: 'https://www.coingecko.com/en/api?utm_source=shop-to-own&utm_medium=referral' },
            { text: 'Swap route by Jupiter', url: 'https://jup.ag' },
          ]}
        />
      </Screen>
    )
  }

  const q = quote.data?.data
  return (
    <Screen
      footer={
        <>
          <Button
            title="Review sale"
            disabled={!q}
            loading={review.isPending}
            onPress={() => review.mutate()}
            accessibilityHint="Builds the transaction and checks it on Solana. Nothing is signed yet."
          />
          {review.isError ? (
            <T variant="small" style={{ color: color.down }}>
              {review.error instanceof ApiError ? review.error.message : 'Could not prepare the sale.'}
            </T>
          ) : null}
        </>
      }
    >
      <T variant="title" accessibilityRole="header">
        {q ? `Sell your ${q.company}` : 'Sell'}
      </T>
      <T variant="small" style={{ marginTop: space[2] }}>
        {q ? `You hold ${shareAmount(q.holdingTokens)} of ${q.symbol}. Choose how much to sell.` : 'Choose how much to sell.'}
      </T>

      <View style={{ flexDirection: 'row', gap: space[2], marginTop: space[5] }} accessibilityRole="radiogroup">
        {PORTIONS.map((p) => (
          <Choice key={p.percent} label={p.label} selected={percent === p.percent} onPress={() => setPercent(p.percent)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], marginTop: space[5] }}>
        <T variant="small">Receive</T>
        <View style={{ flexDirection: 'row', gap: space[2] }} accessibilityRole="radiogroup">
          {RECEIVE.map((r) => (
            <Choice key={r} label={r} selected={receive === r} onPress={() => setReceive(r)} compact />
          ))}
        </View>
      </View>

      <Rule spacing={space[6]} />

      {quote.isPending ? (
        <Loading label="Getting a live price" />
      ) : quote.isError ? (
        <ErrorState title="No price right now" message={quote.error.message} onRetry={() => quote.refetch()} />
      ) : q ? (
        <View>
          <T variant="figure">{received(q)}</T>
          <T variant="small" style={{ marginBottom: space[3] }}>
            for {shareAmount(q.sellTokens)} of {q.symbol}
          </T>
          <SaleLines q={q} />
          <T variant="caption" style={{ marginTop: space[1] }}>
            Live quote from Jupiter, refreshed every 20 seconds.
          </T>
        </View>
      ) : null}

      <T variant="caption" style={{ marginTop: space[4] }}>
        Selling from wallet {shortAddress(owner)}
      </T>
      <Credits attribution={quote.data?.attribution} fetchedAt={quote.data?.fetchedAt} />
    </Screen>
  )
}

function SaleLines({ q }: { q: SellQuote }) {
  return (
    <View>
      <Line label="You sell" value={`${shareAmount(q.sellTokens)} of ${q.symbol}`} />
      {q.sellValueUsd !== null ? <Line label="Worth at today's price" value={usd(q.sellValueUsd)} /> : null}
      <Line label="You receive about" value={received(q)} strong />
      <Line label="At least, after price moves" value={received(q, q.minReceiveAmount)} />
      <Line label="Price impact of your order" value={pct(q.priceImpactPct)} tone={q.priceImpactPct > 1 ? 'caution' : undefined} />
      <Line label="Network fee" value={usd(q.networkFeeUsd, { precise: true })} />
    </View>
  )
}

function Choice({
  label,
  selected,
  onPress,
  compact,
}: {
  label: string
  selected: boolean
  onPress: () => void
  compact?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: compact ? undefined : 1,
        minHeight: touch,
        paddingHorizontal: space[4],
        borderRadius: radius.control,
        borderWidth: selected ? 1.5 : hairline,
        borderColor: selected ? color.accent : color.hairline,
        backgroundColor: selected ? color.accent : pressed ? color.accentWash : color.surface,
        alignItems: 'center',
        justifyContent: 'center',
      })}
    >
      <T style={[type.money, { color: selected ? color.onAccent : color.ink }]}>{label}</T>
    </Pressable>
  )
}

function Sold({ signature, sale }: { signature: string; sale: SellSwap }) {
  const qc = useQueryClient()
  const status = useSignatureStatus(signature, () => {
    void qc.invalidateQueries({ queryKey: ['holdings'] })
  })
  return (
    <Screen
      back={false}
      footer={
        <>
          <Button title="See my wallet" onPress={() => router.replace('/wallet')} />
          <Button title="Scan another product" kind="secondary" onPress={() => router.replace('/')} />
        </>
      }
    >
      <OutcomeHeader
        status={status}
        title={status === 'confirmed' ? 'Sold' : status === 'failed' ? 'The sale failed' : 'Sale sent'}
        body={
          status === 'confirmed'
            ? `You sold ${shareAmount(sale.sellTokens)} of ${sale.company} (${sale.symbol}) for about ${received(sale)}.`
            : status === 'failed'
              ? 'The network rejected the transaction, usually because the price moved too far. Your shares were not sold; only the network fee was spent.'
              : 'Your wallet sent the transaction. Waiting for Solana to confirm it, which usually takes a few seconds.'
        }
      />
      {status === 'submitted' ? <Loading label="Waiting for confirmation" /> : null}
      <Rule spacing={space[6]} />
      <Line label="Transaction" value={shortAddress(signature, 6)} />
      <Link url={`https://solscan.io/tx/${signature}`}>View on Solscan</Link>
    </Screen>
  )
}
