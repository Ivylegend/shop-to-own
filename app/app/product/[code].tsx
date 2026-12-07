import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { api } from '@/api/client'
import type { BrandRef } from '@/api/types'
import { Button, Credits, ErrorState, Link, Loading, Picture, Row, Rule, Screen, T } from '@/components/ui'
import { color, space } from '@/constants/theme'
import { openCompany } from '@/utils/navigation'

export default function ProductScreen() {
  const { code } = useLocalSearchParams<{ code: string }>()
  const q = useQuery({ queryKey: ['scan', code], queryFn: () => api.scan(code), enabled: !!code })

  if (q.isPending) {
    return (
      <Screen scroll={false}>
        <Loading label="Looking up this product" />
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

  const { product, match, candidates } = q.data.data

  if (!product) {
    return (
      <Screen
        footer={
          <>
            <Button title="Search by name" onPress={() => router.replace('/search')} />
            <Button title="Scan something else" kind="secondary" onPress={() => router.back()} />
          </>
        }
      >
        <T variant="title" accessibilityRole="header">
          We could not find this product
        </T>
        <T variant="body" style={{ color: color.inkSoft, marginTop: space[3] }}>
          Barcode {code} is not in Open Food Facts yet. Their database is strongest for food and drink, so household
          items, cosmetics and electronics are often missing. Search for the brand by name instead.
        </T>
        <Credits attribution={q.data.attribution} />
      </Screen>
    )
  }

  const title = product.name ?? 'Unnamed product'
  const ambiguous = !match && candidates.length > 1

  return (
    <Screen
      footer={
        match ? (
          <>
            <Button
              title={match.rwaId ? `See ${match.company} shares` : 'See what you can own instead'}
              onPress={() => openCompany(match)}
            />
            <Button
              title="Not right? Search by name"
              kind="quiet"
              onPress={() => router.push({ pathname: '/search', params: { q: match.brand } })}
            />
          </>
        ) : !ambiguous ? (
          <Button
            title="Search by name"
            onPress={() => router.push({ pathname: '/search', params: { q: product.brands[0] ?? '' } })}
          />
        ) : null
      }
    >
      <View style={{ flexDirection: 'row', gap: space[4], alignItems: 'flex-start' }}>
        <Picture uri={product.imageUrl} name={title} size={112} />
        <View style={{ flex: 1, gap: space[1] }}>
          <T variant="bodyStrong">{title}</T>
          {product.quantity ? <T variant="small">{product.quantity}</T> : null}
          {product.brands.length ? <T variant="small">Label says: {product.brands.join(', ')}</T> : null}
          <T variant="caption">Barcode {product.barcode}</T>
        </View>
      </View>

      <Rule spacing={space[6]} />

      {match ? (
        <View style={{ gap: space[3] }} accessibilityLiveRegion="polite">
          <T variant="title" accessibilityRole="header">
            {match.brand === match.company
              ? match.company
              : aliasNamesBrand(match)
                ? `${match.brand}, made by ${match.company}`
                : `Made by ${match.company}`}
          </T>
          <T variant="body" style={{ color: color.inkSoft }}>
            {match.ticker ? `Listed as ${match.ticker}. ` : ''}
            {`Recognised from "${match.matchedText}" on the label.`} If that looks wrong, search by name and pick the
            right company.
          </T>
        </View>
      ) : ambiguous ? (
        <View style={{ gap: space[3] }}>
          <T variant="title" accessibilityRole="header">
            Which company makes it?
          </T>
          <T variant="body" style={{ color: color.inkSoft }}>
            The label names more than one brand we know. Pick the one this product belongs to.
          </T>
          <View>
            {candidates.map((c) => (
              <CandidateRow key={c.company} c={c} />
            ))}
          </View>
        </View>
      ) : (
        <View style={{ gap: space[3] }}>
          <T variant="title" accessibilityRole="header">
            We could not tell who makes this
          </T>
          <T variant="body" style={{ color: color.inkSoft }}>
            The brand on the label is not one we can match to a company with confidence, and a wrong guess would be
            worse than none. Search for the brand or its parent company by name.
          </T>
        </View>
      )}

      <Credits attribution={q.data.attribution} fetchedAt={q.data.fetchedAt} />
      <View style={{ marginTop: space[2] }}>
        <Link onPress={() => router.replace('/')}>Scan something else</Link>
      </View>
    </Screen>
  )
}

function CandidateRow({ c }: { c: BrandRef }) {
  return (
    <Row onPress={() => openCompany(c)} accessibilityLabel={`${c.brand}, made by ${c.company}`}>
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong">{c.brand}</T>
        <T variant="small">{c.company}</T>
      </View>
      {c.ticker ? <T variant="smallStrong">{c.ticker}</T> : null}
    </Row>
  )
}

/** Aliases are grouped by brand family; only name the brand when the label actually carried that brand. */
function aliasNamesBrand(m: { brand: string; matchedAlias: string }) {
  const n = (v: string) =>
    v
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  return ` ${n(m.matchedAlias)} `.includes(` ${n(m.brand)} `)
}
