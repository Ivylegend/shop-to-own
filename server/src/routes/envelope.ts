export const COINGECKO_ATTRIBUTION = {
  text: 'Data provided by CoinGecko',
  url: 'https://www.coingecko.com/en/api?utm_source=shop-to-own&utm_medium=referral',
}
export const GECKOTERMINAL_ATTRIBUTION = {
  text: 'On-chain data provided by GeckoTerminal',
  url: 'https://www.geckoterminal.com?utm_source=shop-to-own&utm_medium=referral',
}
export const OFF_ATTRIBUTION = {
  text: 'Product data from Open Food Facts (ODbL)',
  url: 'https://world.openfoodfacts.org',
}
export const JUPITER_ATTRIBUTION = { text: 'Swap route by Jupiter', url: 'https://jup.ag' }

export type Attribution = { text: string; url: string }

/** Every response carries where its data came from and when it was fetched. */
export function envelope<T>(data: T, attribution: Attribution[], fetchedAt: number | Date = Date.now()) {
  return {
    data,
    attribution,
    fetchedAt: new Date(fetchedAt).toISOString(),
  }
}
