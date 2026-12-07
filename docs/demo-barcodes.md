# Demo barcodes

Real retail barcodes, checked against live Open Food Facts and CoinGecko data on **7 December 2026**.
Scan them from this page on a second screen, or open **Try a demo product** on the scan screen.
Tokenized availability is live, so a result can change if liquidity on Solana changes.

| Barcode | Product | Recognised as | What the app shows (7 Dec 2026) |
| --- | --- | --- | --- |
| 5449000000996 | Coca-Cola Original | Coca-Cola (KO) | Tradable: KOx (xStocks), about $115k pooled |
| 0049000028911 | Diet Coke | Coca-Cola (KO) | Tradable: KOx |
| 5000112637922 | Coca-Cola (UK can) | Coca-Cola (KO) | Tradable: KOx |
| 0028400090858 | Lay's Classic Potato Chips | PepsiCo (PEP) | Tradable: PEPx, thin liquidity (about $10k), so price impact is visible |
| 0012000161155 | LIFEWTR | PepsiCo (PEP) | Tradable: PEPx |
| 5000157024671 | Heinz Beanz | The Kraft Heinz Company (KHC) | On Solana (KHCx) but no pool liquidity, so not offered; alternatives listed |
| 7622210449283 | LU Prince biscuits | Mondelez International (MDLZ) | On Solana (MDLZx) but not traded; alternatives listed |
| 3017620422003 | Nutella | Ferrero, a private company | Nothing to tokenize; alternatives listed |
| 4060800001184 | (not in Open Food Facts) | Nothing | "We could not find this product" with search by name |

Companies tradable on Solana in the app on that date (from `npm run verify:brands`): Coca-Cola, PepsiCo,
McDonald's, Costco, Amazon, Nike, Apple, Alphabet, Microsoft, Meta, NVIDIA, Tesla. These can also be reached
with **Search by name**.

Barcode images: any online EAN-13 generator renders these digits; the camera reads them from a laptop screen.
