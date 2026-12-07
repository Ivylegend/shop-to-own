/**
 * Real barcodes that resolve through Open Food Facts and cover each outcome the app handles.
 * Verified against live data; see docs/demo-barcodes.md for the date and what each shows.
 */
export const DEMO_PRODUCTS: Array<{ barcode: string; name: string; shows: string }> = [
  { barcode: '5449000000996', name: 'Coca-Cola Original', shows: 'Tradable on Solana' },
  { barcode: '0049000028911', name: 'Diet Coke', shows: 'Tradable on Solana' },
  { barcode: '0028400090858', name: "Lay's Classic Potato Chips", shows: 'Tradable, thinner liquidity' },
  { barcode: '5000157024671', name: 'Heinz Beanz', shows: 'On Solana but not traded, with alternatives' },
  { barcode: '7622210449283', name: 'LU Prince biscuits', shows: 'On Solana but not traded, with alternatives' },
  { barcode: '3017620422003', name: 'Nutella', shows: 'Private company, with alternatives' },
  { barcode: '4060800001184', name: 'A product not in the database', shows: 'Not found, search by name instead' },
]
