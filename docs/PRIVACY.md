# Shop to Own privacy policy

Last updated: 14 December 2026

Shop to Own is a mobile app that looks up who makes a product and shows that company's tokenized stock on Solana.
This policy explains what data the app and its server handle.

## What stays on your phone

- **Camera.** The camera reads barcodes. No photos or video are taken or stored, and no images leave the phone.
- **Purchase history.** Purchases you make in the app (transaction signature, token, amount, time) are kept on
  the phone so the app can show them. Disconnecting the wallet or uninstalling the app removes them.
- **Wallet confirmation.** After you sign the one-time ownership message, the phone remembers that this wallet
  was confirmed and whether it holds a Seeker Genesis Token.

## What the server sees

The app talks to one server, run for Shop to Own. To answer a request it receives:

- the barcode you scanned or the name you searched for;
- your public wallet address, when you look at your wallet, request a quote, or buy or sell;
- the signed ownership message, which it checks and then discards.

The server keeps no accounts and no database of users. It holds short-lived data in memory only: one-time
ownership challenges for 5 minutes, and public lookups (prices, `.skr` names, product details) for up to a day,
so it does not ask the same question twice. Server logs record request paths with wallet addresses cut to their
first four characters, and never record request bodies or headers.

## Who else is involved

To answer your requests the server asks these services for public data: CoinGecko and GeckoTerminal (prices,
pools), Open Food Facts (product details), Jupiter (swap routes and transactions) and a Solana RPC provider
(balances, simulations, Seeker Genesis Token and `.skr` lookups). It sends them barcodes, token addresses and,
where needed to build or check a transaction, your public wallet address. It never sends your name, contacts or
location, because the app does not collect them.

## Your wallet and your money

Shop to Own never holds your funds or your keys. Every purchase and sale is approved in your own wallet app, and
transactions are public on the Solana blockchain, as all Solana transactions are.

## Contact

Questions about this policy: open an issue at https://github.com/Ivylegend/shop-to-own/issues.
