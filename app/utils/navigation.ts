import { router } from 'expo-router'
import type { BrandRef } from '@/api/types'

/** Companies with a CoinGecko RWA id go to the live company screen; the rest explain why not. */
export function openCompany(ref: Pick<BrandRef, 'brand' | 'company' | 'rwaId' | 'sector'>) {
  if (ref.rwaId) {
    router.push({ pathname: '/company/[rwaId]', params: { rwaId: ref.rwaId, brand: ref.brand } })
  } else {
    router.push({ pathname: '/unlisted', params: { company: ref.company, brand: ref.brand, sector: ref.sector } })
  }
}
