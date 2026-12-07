import AsyncStorage from '@react-native-async-storage/async-storage'
import { SeekerConnectButton } from '@solana-mobile/seeker-connect-react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { fromUint8Array } from 'js-base64'
import { View } from 'react-native'
import { api } from '@/api/client'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Button, Credits, ErrorState, Line, Link, Loading, Notice, Row, Rule, Screen, T } from '@/components/ui'
import { color, space } from '@/constants/theme'
import { shareAmount, shortAddress, usd } from '@/utils/format'
import { listPurchases } from '@/utils/purchases'
import { walletErrorMessage } from '@/utils/wallet-errors'

const verifiedKey = (address: string) => `shop-to-own:verified:${address}`

export default function WalletScreen() {
  const wallet = useSeekerWallet()
  const qc = useQueryClient()
  const address = wallet.account?.address

  const verified = useQuery({
    queryKey: ['verified', address],
    queryFn: async () => (address ? await AsyncStorage.getItem(verifiedKey(address)).catch(() => null) : null),
    enabled: !!address,
  })

  const connect = useMutation({ mutationFn: () => wallet.connect() })

  /** Server-issued challenge, signed in the wallet, checked on the server. */
  const prove = useMutation({
    mutationFn: async () => {
      const owner = address!
      const { data: challenge } = await api.challenge(owner)
      const signed = await wallet.signMessages(new TextEncoder().encode(challenge.message))
      const { data } = await api.verify({ owner, nonce: challenge.nonce, signature: fromUint8Array(signed) })
      if (!data.verified) throw new Error(data.reason ?? 'The signature could not be verified.')
      await AsyncStorage.setItem(verifiedKey(owner), data.verifiedAt ?? new Date().toISOString())
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['verified', address] }),
  })

  const disconnect = useMutation({
    mutationFn: async () => {
      if (address) await AsyncStorage.removeItem(verifiedKey(address)).catch(() => {})
      await wallet.disconnect()
    },
  })

  const holdings = useQuery({
    queryKey: ['holdings', address],
    queryFn: () => api.holdings(address!),
    enabled: !!address,
  })
  const purchases = useQuery({ queryKey: ['purchases', address], queryFn: listPurchases, enabled: !!address })

  if (!address) {
    return (
      <Screen>
        <T variant="title" accessibilityRole="header">
          Your wallet
        </T>
        <T variant="body" style={{ color: color.inkSoft, marginTop: space[3] }}>
          Connect a Solana wallet app to buy and keep tokenized shares. Shop to Own never holds your money or your keys:
          every purchase is approved in your wallet.
        </T>
        <View style={{ marginTop: space[8], gap: space[3] }}>
          <SeekerConnectButton
            enabled={!connect.isPending}
            onPress={() => connect.mutate()}
            style={{ height: 56 }}
            testID="connect-with-seeker"
          />
          {connect.isError ? (
            <T variant="small" style={{ color: color.down }}>
              {walletErrorMessage(connect.error)}
            </T>
          ) : null}
        </View>
        <T variant="caption" style={{ marginTop: space[4] }}>
          Uses Mobile Wallet Adapter. On a Seeker this opens the built-in wallet; on other phones, any installed Solana
          wallet.
        </T>
      </Screen>
    )
  }

  const mine = new Set((purchases.data ?? []).filter((p) => p.owner === address).map((p) => p.mint))
  const h = holdings.data?.data

  return (
    <Screen>
      <T variant="title" accessibilityRole="header">
        Your wallet
      </T>
      <View style={{ marginTop: space[4] }}>
        <Line label="Address" value={shortAddress(address, 6)} />
        <Line
          label="Ownership"
          value={verified.data ? 'Confirmed by signature' : 'Not confirmed yet'}
          tone={verified.data ? 'up' : undefined}
        />
      </View>

      {!verified.data ? (
        <View style={{ marginTop: space[4] }}>
          <Notice tone="neutral">
            <T variant="smallStrong">Confirm this wallet is yours</T>
            <T variant="small">
              Your wallet will ask you to sign a short message. It is free and does not move any funds.
            </T>
            <View style={{ marginTop: space[2] }}>
              <Button title="Sign to confirm" loading={prove.isPending} onPress={() => prove.mutate()} />
            </View>
            {prove.isError ? (
              <T variant="small" style={{ color: color.down }}>
                {prove.error instanceof Error && !('code' in prove.error)
                  ? prove.error.message
                  : walletErrorMessage(prove.error)}
              </T>
            ) : null}
          </Notice>
        </View>
      ) : null}

      <Rule spacing={space[6]} />

      <T variant="heading" accessibilityRole="header">
        Tokenized shares
      </T>
      {holdings.isPending ? (
        <Loading label="Reading balances from Solana" />
      ) : holdings.isError ? (
        <ErrorState message={holdings.error.message} onRetry={() => holdings.refetch()} />
      ) : h ? (
        <View style={{ marginTop: space[2] }}>
          {h.positions.length === 0 ? (
            <View style={{ gap: space[3], paddingVertical: space[4] }}>
              <T variant="body" style={{ color: color.inkSoft }}>
                No tokenized shares in this wallet yet. Scan something you bought to find one.
              </T>
              <Button title="Scan a product" kind="secondary" onPress={() => router.replace('/')} />
            </View>
          ) : (
            h.positions.map((p) => (
              <Row
                key={p.mint}
                onPress={() =>
                  router.push({ pathname: '/asset/[rwaId]/[mint]', params: { rwaId: p.rwaId, mint: p.mint } })
                }
                accessibilityLabel={`${p.name}, ${shareAmount(p.amount)}, worth ${usd(p.valueUsd)}`}
              >
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{p.symbol}</T>
                  <T variant="small">
                    {shareAmount(p.amount)}
                    {mine.has(p.mint) ? ', bought here' : ''}
                  </T>
                </View>
                <T variant="money">{usd(p.valueUsd)}</T>
              </Row>
            ))
          )}
          <View style={{ marginTop: space[4] }}>
            <Line label="USDC" value={usd(h.usdc)} />
            <Line label="SOL" value={`${h.sol.toFixed(4)} SOL`} />
          </View>
          <Credits attribution={holdings.data?.attribution} fetchedAt={holdings.data?.fetchedAt} />
        </View>
      ) : null}

      <View style={{ marginTop: space[8], gap: space[2] }}>
        <Button
          title="Disconnect"
          kind="secondary"
          loading={disconnect.isPending}
          onPress={() => disconnect.mutate()}
        />
        <Link url={`https://solscan.io/account/${address}`}>View this wallet on Solscan</Link>
      </View>
    </Screen>
  )
}
