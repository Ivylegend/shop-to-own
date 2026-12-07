import { useMutation, useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { toUint8Array } from 'js-base64'
import { Check } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { api, ApiError } from '@/api/client'
import type { PayAsset, SwapResult } from '@/api/types'
import { Receipt } from '@/components/receipt'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Button, Credits, ErrorState, Line, Link, Loading, Notice, Rule, Screen, T } from '@/components/ui'
import { color, hairline, radius, space, touch, type } from '@/constants/theme'
import { pct, shareAmount, shortAddress, usd } from '@/utils/format'
import { savePurchase, updatePurchaseStatus } from '@/utils/purchases'
import { walletErrorMessage } from '@/utils/wallet-errors'

const PRESETS = [5, 10, 25, 50]

type Stage =
  { name: 'choose' } | { name: 'review'; swap: SwapResult } | { name: 'sent'; signature: string; swap: SwapResult }

export default function BuyScreen() {
  const { rwaId, mint } = useLocalSearchParams<{ rwaId: string; mint: string }>()
  const wallet = useSeekerWallet()
  const owner = wallet.account?.address
  const [amount, setAmount] = useState(10)
  const [pay, setPay] = useState<PayAsset>('USDC')
  const [acknowledged, setAcknowledged] = useState(false)
  const [stage, setStage] = useState<Stage>({ name: 'choose' })

  const quote = useQuery({
    queryKey: ['quote', rwaId, mint, amount, pay, owner],
    queryFn: () => api.quote({ rwaId, mint, amountUsd: amount, pay, owner }),
    refetchInterval: stage.name === 'choose' ? 20_000 : false,
    enabled: stage.name === 'choose',
  })
  const asset = useQuery({ queryKey: ['asset', rwaId, mint], queryFn: () => api.asset(rwaId, mint) })

  const review = useMutation({
    mutationFn: () => api.swap({ rwaId, mint, amountUsd: amount, pay, owner: owner! }),
    onSuccess: (res) => setStage({ name: 'review', swap: res.data }),
  })

  const connect = useMutation({ mutationFn: () => wallet.connect() })

  const sign = useMutation({
    mutationFn: async (swap: SwapResult) => {
      const signature = await wallet.signAndSendSerialized(toUint8Array(swap.transaction))
      await savePurchase({
        signature,
        owner: owner!,
        mint,
        rwaId,
        symbol: swap.symbol,
        company: swap.company,
        spendUsd: swap.cost.spendUsd,
        createdAt: new Date().toISOString(),
        status: 'submitted',
      })
      return { signature, swap }
    },
    onSuccess: ({ signature, swap }) => setStage({ name: 'sent', signature, swap }),
  })

  if (stage.name === 'sent') return <Sent signature={stage.signature} swap={stage.swap} />

  if (stage.name === 'review') {
    const { swap } = stage
    const sim = swap.simulation
    return (
      <Screen
        footer={
          sim.ok ? (
            <>
              <Button
                title="Sign and buy"
                loading={sign.isPending}
                onPress={() => sign.mutate(swap)}
                accessibilityHint="Opens your wallet to approve this purchase"
              />
              {sign.isError ? (
                <T variant="small" style={{ color: color.down }}>
                  {walletErrorMessage(sign.error)}
                </T>
              ) : null}
            </>
          ) : (
            <Button title="Change amount" kind="secondary" onPress={() => setStage({ name: 'choose' })} />
          )
        }
      >
        <T variant="title" accessibilityRole="header">
          Review your purchase
        </T>
        <View style={{ marginTop: space[5] }}>
          <Receipt quote={swap} simulatedSolSpent={pay === 'USDC' ? sim.solSpent : null} />
        </View>
        <View style={{ marginTop: space[5] }} accessibilityLiveRegion="polite">
          {sim.ok ? (
            <Notice tone="neutral">
              <T variant="smallStrong">Checked on Solana before you sign</T>
              <T variant="small">
                We ran this exact transaction as a simulation on Solana mainnet and it would succeed. Your wallet will
                ask you to approve it. Prices can move in the seconds before it lands.
              </T>
            </Notice>
          ) : (
            <Notice>
              <T variant="smallStrong" style={{ color: color.caution }}>
                Simulated only: this purchase would not go through
              </T>
              <T variant="small">{sim.error}</T>
              <T variant="small">
                {swap.wallet.payBalance !== null
                  ? `This wallet holds ${pay === 'USDC' ? usd(swap.wallet.payBalance) + ' in USDC' : swap.wallet.payBalance.toFixed(4) + ' SOL'}. `
                  : ''}
                Nothing was sent and nothing was signed. Add funds to the wallet, or try a smaller amount.
              </T>
            </Notice>
          )}
        </View>
        <Credits
          attribution={[
            {
              text: 'Data provided by CoinGecko',
              url: 'https://www.coingecko.com/en/api?utm_source=shop-to-own&utm_medium=referral',
            },
            { text: 'Swap route by Jupiter', url: 'https://jup.ag' },
          ]}
        />
      </Screen>
    )
  }

  const q = quote.data?.data
  const ownership = asset.data?.data.ownership
  const canReview = !!owner && !!q && acknowledged

  return (
    <Screen
      footer={
        owner ? (
          <>
            <Button
              title="Review purchase"
              disabled={!canReview}
              loading={review.isPending}
              onPress={() => review.mutate()}
              accessibilityHint="Builds the transaction and checks it on Solana. Nothing is signed yet."
            />
            {review.isError ? (
              <T variant="small" style={{ color: color.down }}>
                {review.error instanceof ApiError ? review.error.message : 'Could not prepare the purchase.'}
              </T>
            ) : null}
          </>
        ) : (
          <>
            <Button title="Connect a wallet to buy" loading={connect.isPending} onPress={() => connect.mutate()} />
            {connect.isError ? (
              <T variant="small" style={{ color: color.down }}>
                {walletErrorMessage(connect.error)}
              </T>
            ) : null}
          </>
        )
      }
    >
      <T variant="title" accessibilityRole="header">
        {q ? `Buy a slice of ${q.company}` : 'Buy a slice'}
      </T>
      <T variant="small" style={{ marginTop: space[2] }}>
        Pick a small amount. You can buy part of a share.
      </T>

      <View style={{ flexDirection: 'row', gap: space[2], marginTop: space[5] }} accessibilityRole="radiogroup">
        {PRESETS.map((p) => (
          <Choice key={p} label={`$${p}`} selected={amount === p} onPress={() => setAmount(p)} />
        ))}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], marginTop: space[5] }}>
        <T variant="small">Pay with</T>
        <View style={{ flexDirection: 'row', gap: space[2] }} accessibilityRole="radiogroup">
          {(['USDC', 'SOL'] as const).map((p) => (
            <Choice key={p} label={p} selected={pay === p} onPress={() => setPay(p)} compact />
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
          <T variant="figure">{shareAmount(q.cost.receiveTokens)}</T>
          <T variant="small" style={{ marginBottom: space[3] }}>
            of {q.symbol} for {usd(amount)}, at about {usd(q.cost.effectivePriceUsd)} per share
          </T>
          <Line
            label="Price impact of your order"
            value={pct(q.cost.priceImpactPct)}
            tone={q.cost.priceImpactPct > 1 ? 'caution' : undefined}
          />
          <Line label="Network fee" value={usd(q.cost.networkFeeUsd, { precise: true })} />
          {q.cost.accountSetupNeeded ? (
            <Line
              label="Token account deposit, first purchase only"
              value={`up to ${usd(q.cost.accountSetupUsd, { precise: true })}`}
            />
          ) : null}
          <Line label="Estimated total" value={usd(q.cost.totalUsd)} strong />
          <T variant="caption" style={{ marginTop: space[1] }}>
            Live quote from Jupiter, refreshed every 20 seconds.
          </T>
        </View>
      ) : null}

      <View style={{ marginTop: space[6] }}>
        <Notice>
          <T variant="smallStrong" style={{ color: color.caution }}>
            Check you are allowed to buy this
          </T>
          <T variant="small">
            {ownership?.restriction ??
              'Tokenized stocks are often restricted in some countries, including for US persons. Check the issuer’s terms.'}
          </T>
          {ownership?.termsUrl ? <Link url={ownership.termsUrl}>Read {ownership.name}&apos;s terms</Link> : null}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acknowledged }}
            onPress={() => setAcknowledged((a) => !a)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: touch, marginTop: space[1] }}
          >
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: radius.image,
                borderWidth: 1.5,
                borderColor: color.ink,
                backgroundColor: acknowledged ? color.ink : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {acknowledged ? <Check size={16} color={color.paper} strokeWidth={2} /> : null}
            </View>
            <T variant="small" style={{ flex: 1, color: color.ink }}>
              I am allowed to buy this where I live, and I understand this is not financial advice.
            </T>
          </Pressable>
        </Notice>
      </View>

      {owner ? (
        <T variant="caption" style={{ marginTop: space[4] }}>
          Buying with wallet {shortAddress(owner)}
        </T>
      ) : null}
      <Credits attribution={quote.data?.attribution} fetchedAt={quote.data?.fetchedAt} />
    </Screen>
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
        borderWidth: hairline,
        borderColor: selected ? color.ink : color.hairline,
        backgroundColor: selected ? color.ink : pressed ? color.paperDeep : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      })}
    >
      <T style={[type.money, { color: selected ? color.paper : color.ink }]}>{label}</T>
    </Pressable>
  )
}

function Sent({ signature, swap }: { signature: string; swap: SwapResult }) {
  const [status, setStatus] = useState<'submitted' | 'confirmed' | 'failed'>('submitted')

  useEffect(() => {
    let stop = false
    let tries = 0
    const tick = async () => {
      if (stop) return
      tries++
      try {
        const s = await api.signatureStatus(signature)
        if (s?.err) {
          setStatus('failed')
          await updatePurchaseStatus(signature, 'failed')
          return
        }
        if (s?.confirmationStatus === 'confirmed' || s?.confirmationStatus === 'finalized') {
          setStatus('confirmed')
          await updatePurchaseStatus(signature, 'confirmed')
          return
        }
      } catch {
        // Keep polling; the network can be slow.
      }
      if (tries < 30) setTimeout(tick, 2000)
    }
    tick()
    return () => {
      stop = true
    }
  }, [signature])

  const title =
    status === 'confirmed' ? 'You own a slice' : status === 'failed' ? 'The purchase failed' : 'Purchase sent'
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
      <View style={{ marginTop: space[10], gap: space[3] }} accessibilityLiveRegion="polite">
        <T variant="display">{title}</T>
        <T variant="body" style={{ color: color.inkSoft }}>
          {status === 'confirmed'
            ? `About ${shareAmount(swap.cost.receiveTokens)} of ${swap.company} (${swap.symbol}) is now in your wallet.`
            : status === 'failed'
              ? 'The network rejected the transaction, usually because the price moved too far. No tokens were bought; only the network fee was spent.'
              : 'Your wallet sent the transaction. Waiting for Solana to confirm it, which usually takes a few seconds.'}
        </T>
        {status === 'submitted' ? <Loading label="Waiting for confirmation" /> : null}
      </View>
      <Rule spacing={space[6]} />
      <Line label="Transaction" value={shortAddress(signature, 6)} />
      <Link url={`https://solscan.io/tx/${signature}`}>View on Solscan</Link>
    </Screen>
  )
}
