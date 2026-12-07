import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { api } from '@/api/client'
import { Credits, ErrorState, Loading, Row, Screen, T } from '@/components/ui'
import { color, font, hairline, radius, space, touch } from '@/constants/theme'
import { openCompany } from '@/utils/navigation'

const SUGGESTIONS = ['Coca-Cola', 'Oreo', 'Heinz', 'Nike', 'Nutella', 'Tide']

export default function SearchScreen() {
  const params = useLocalSearchParams<{ q?: string }>()
  const [text, setText] = useState(params.q ?? '')
  const [query, setQuery] = useState(params.q ?? '')

  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text])

  const q = useQuery({ queryKey: ['search', query], queryFn: () => api.search(query), enabled: query.length >= 2 })
  const results = q.data?.data

  return (
    <Screen>
      <T variant="title" accessibilityRole="header">
        Search by name
      </T>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="A brand or company, like Oreo"
        placeholderTextColor={color.inkFaint}
        autoFocus
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Brand or company name"
        style={{
          marginTop: space[5],
          minHeight: touch + 4,
          borderWidth: hairline,
          borderColor: color.ink,
          borderRadius: radius.control,
          paddingHorizontal: space[4],
          fontFamily: font.sans,
          fontSize: 17,
          color: color.ink,
        }}
      />

      {query.length < 2 ? (
        <View style={{ marginTop: space[6], gap: space[2] }}>
          <T variant="small">Try one of these</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {SUGGESTIONS.map((s) => (
              <T
                key={s}
                accessibilityRole="button"
                onPress={() => setText(s)}
                variant="smallStrong"
                style={{
                  paddingVertical: space[3],
                  paddingHorizontal: space[4],
                  borderWidth: hairline,
                  borderColor: color.hairline,
                  borderRadius: radius.control,
                }}
              >
                {s}
              </T>
            ))}
          </View>
        </View>
      ) : q.isPending ? (
        <Loading label="Searching" />
      ) : q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : results && results.brands.length + results.companies.length === 0 ? (
        <View style={{ marginTop: space[6], gap: space[2] }}>
          <T variant="heading">No brand or company called “{query}”</T>
          <T variant="body" style={{ color: color.inkSoft }}>
            Check the spelling, or search for the company that makes it. We know about 40 everyday brands by name, and
            every company CoinGecko lists as a tokenized stock.
          </T>
        </View>
      ) : results ? (
        <View style={{ marginTop: space[4] }}>
          {results.brands.map((b) => (
            <Row key={b.brand} onPress={() => openCompany(b)} accessibilityLabel={`${b.brand}, made by ${b.company}`}>
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong">{b.brand}</T>
                <T variant="small">{b.brand === b.company ? (b.ticker ?? 'Company') : `Made by ${b.company}`}</T>
              </View>
              {b.ticker ? <T variant="smallStrong">{b.ticker}</T> : null}
            </Row>
          ))}
          {results.companies.length ? (
            <T variant="small" style={{ marginTop: space[5], marginBottom: space[1] }}>
              Other companies with tokenized shares
            </T>
          ) : null}
          {results.companies.map((c) => (
            <Row
              key={c.rwaId}
              onPress={() => router.push({ pathname: '/company/[rwaId]', params: { rwaId: c.rwaId } })}
              accessibilityLabel={c.name}
            >
              <T variant="bodyStrong" style={{ flex: 1 }}>
                {c.name}
              </T>
              <T variant="smallStrong">{c.ticker}</T>
            </Row>
          ))}
          <Credits attribution={q.data?.attribution} />
        </View>
      ) : null}
    </Screen>
  )
}
