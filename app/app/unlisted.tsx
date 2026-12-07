import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { api } from '@/api/client'
import { Alternatives } from '@/components/alternatives'
import { Credits, ErrorState, Loading, Rule, Screen, T } from '@/components/ui'
import { color, space } from '@/constants/theme'

/** For brands whose parent company has no tokenized listing at all (private or not on CoinGecko). */
export default function UnlistedScreen() {
  const { company, brand, sector } = useLocalSearchParams<{ company: string; brand?: string; sector?: string }>()
  const isPrivate = company?.includes('(private)')
  const name = company?.replace(' (private)', '') ?? 'This company'
  const q = useQuery({ queryKey: ['alternatives', sector], queryFn: () => api.alternatives(sector) })

  return (
    <Screen>
      <T variant="title" accessibilityRole="header">
        {brand && brand !== name ? `${brand} is made by ${name}` : name}
      </T>
      <Rule spacing={space[6]} />
      <T variant="heading">
        {isPrivate ? `${name} is a private company.` : `${name} has no tokenized shares we can find.`}
      </T>
      <T variant="body" style={{ color: color.inkSoft, marginTop: space[2] }}>
        {isPrivate
          ? 'Its shares are not traded on any stock market, so there is nothing to tokenize.'
          : 'CoinGecko does not list a tokenized version of its shares on any network as of today.'}
      </T>
      <View style={{ marginTop: space[8] }}>
        {q.isPending ? (
          <Loading label="Finding the closest options" />
        ) : q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
        ) : (
          <>
            <Alternatives items={q.data.data.alternatives} sector={sector ?? null} />
            <Credits attribution={q.data.attribution} fetchedAt={q.data.fetchedAt} />
          </>
        )}
      </View>
    </Screen>
  )
}
