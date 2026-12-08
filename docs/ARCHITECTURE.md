# Architecture

```
 Android app (Expo, /app)                     API server (Fastify, /server)                Upstreams
 ─────────────────────────                    ─────────────────────────────                ─────────
 Camera barcode ──► GET /v1/scan/barcode ───► Open Food Facts lookup ───────────────────► world.openfoodfacts.org
                                              brand → company match (data/brands.json)
 Company screen ──► GET /v1/company/:rwaId ─► /rwas/{id}?tokens=true ───────────────────► CoinGecko Pro API
                                              /onchain/simple/.../token_price (liquidity)
 Asset screen ────► GET /v1/asset/:rwa/:mint► /coins/{id}/market_chart, token pools ────► CoinGecko / GeckoTerminal
 Buy screen ──────► GET /v1/quote ──────────► Jupiter quote ────────────────────────────► lite-api.jup.ag
                ──► POST /v1/swap ──────────► Jupiter swap tx + simulateTransaction ────► Solana mainnet RPC
                ◄── base64 transaction
 Seeker Connect / MWA: wallet signs and sends the transaction ───────────────────────────► Solana mainnet
 Wallet screen ───► POST /v1/auth/challenge, wallet signs message, POST /v1/auth/verify (Ed25519 check)
                ──► GET /v1/holdings/:owner ─► getTokenAccountsByOwner (both token programs) + prices
 Kit RPC client ──► POST /v1/rpc (read-only allowlist) ────────────────────────────────► Solana mainnet RPC
```

## Why a server

- **No keys in the APK.** The CoinGecko key and any private RPC URL live only in the server's environment
  (Dokploy). The app knows one public URL, `EXPO_PUBLIC_API_URL`. The current
  deployment uses Dokploy's generated `sslip.io` domain over plain HTTP; the app allows cleartext to that host only.
  An HTTPS domain is the better setup (see DEPLOY-DOKPLOY.md).
- **Narrow surface.** The server exposes only the routes the app needs, validates every input with Zod, and
  refuses to quote or build swaps for any mint that is not a Solana version of the requested company
  according to live CoinGecko data. The RPC proxy forwards read-only methods only; sending happens in the wallet.
- **Rate and cost control.** In-memory TTL cache (prices 60 s, charts 5 min, lists and metadata 10 min,
  products 24 h), in-flight de-duplication, and a token bucket that keeps CoinGecko calls at 300/min, below the
  Analyst plan's 500/min. Inbound requests are limited to 120/min per IP. A background job warms the
  alternatives for every sector at start-up and every 9 minutes, so the slowest screen answers from cache.
- **Honest responses.** Every response carries `attribution` (data source and link) and `fetchedAt`.

## Recognition

1. The camera reads EAN-8, EAN-13, UPC-A and UPC-E. The app checks the GS1 check digit, so misreads are dropped.
2. Open Food Facts returns the product name, image and the brand strings printed on the label.
3. `matchBrands` normalises those strings and compares them with about 40 hand-curated brands and their aliases.
   Short or common-word aliases only match exactly; others must match whole words. If two different companies
   tie, nothing is auto-selected and the user picks. Wrong matches are worse than no match.
4. `brands.json` only maps brand to company and CoinGecko RWA id. Whether a company is tokenized, on which
   chain, and how liquid it is always comes live from CoinGecko.

## Tradability

A Solana version is offered for purchase only if CoinGecko reports at least $5,000 of pooled liquidity and a
price. Otherwise the company screen says it exists but is not traded, and the server proposes alternatives:
tradable companies in the same sector first, then widely held names, each checked live.

## Buying

1. `GET /v1/quote` turns a dollar amount into a Jupiter quote and a cost breakdown: tokens received, minimum
   after 1% slippage, price impact, effective price, network fee and the token-account deposit for a first purchase.
2. `POST /v1/swap` re-quotes server-side (it never trusts a client-supplied quote), asks Jupiter for the swap
   transaction for the user's wallet, and simulates it on mainnet with `simulateTransaction`. When the
   simulation succeeds, the SOL actually spent on fees and deposits is measured from the simulated account state.
3. The app shows the receipt and the simulation result. Only a successful simulation enables **Sign and buy**,
   which passes the transaction bytes to the wallet through Seeker Connect (Mobile Wallet Adapter). The wallet
   signs and submits. The app then polls `getSignatureStatuses` and shows Confirmed or Failed.

## Wallet ownership

Connect uses Seeker Connect (built on Mobile Wallet Adapter). To prove control of the wallet without moving
funds, the server issues a one-time message with a random nonce, the wallet signs it with `signMessages`, and the
server verifies the Ed25519 signature against the address. Each challenge can be used once and expires after
5 minutes.
