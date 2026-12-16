# CrossPay

**Your home for cross-chain payments on Solana.**

CrossPay lets people pay a recipient on Base or Arbitrum from a Solana wallet, or create a link to request SOL or USDC on Solana. Payers choose an available route without having to manage a bridge themselves. CoinGecko prices and currency rates help them understand the amount before paying.

## The problem

Paying across chains can mean finding a bridge, checking which assets work, and figuring out how much to send. Getting paid can be just as awkward when the sender uses a different network. CrossPay puts the payment request and route choice in one flow.

**Who it's for:** New and existing Solana users who want to receive SOL or USDC from payers on Solana, Base, or Arbitrum. This includes freelancers, small businesses, and people who prefer to hold stablecoins. The receiver shares a Solana address; the payer chooses an available route.

## Try it (about 2 minutes)

The live app: [crosspay-tau.vercel.app](https://crosspay-tau.vercel.app/).

**Pay:**

Connect a Solana wallet, enter the recipient's address, choose a destination network and asset, and review the quote. CrossPay supports direct SOL transfers to Solana addresses and supported routes from Solana to Base or Arbitrum. Approve the payment in your Solana wallet after checking the details.

**Get paid:**

Connect a Solana wallet or enter a Solana address to create a payment link for SOL or USDC. Set a fixed amount or let the payer choose, add an optional description, and share the link or QR code. The payer can use an available Solana, Base, or Arbitrum route; the receiver gets the asset requested on Solana.

Fixed requests can be entered in USD, EUR, GBP, or NGN. The selected currency stays visible on the payment link, alongside its estimated USD value for quoting.

## Screenshots

These screenshots show the Pay form, Get paid form, and payer checkout.

<table>
  <tr>
    <td width="50%">
      <img src="public/screenshots/pay.png" alt="CrossPay Pay form with destination network and asset selection" />
      <p><strong>Pay:</strong> choose a recipient, destination network, and asset before getting a quote.</p>
    </td>
    <td width="50%">
      <img src="public/screenshots/get-paid.png" alt="CrossPay Get paid form with a local currency request" />
      <p><strong>Get paid:</strong> set the receiving asset, amount, currency, and optional description.</p>
    </td>
     <tr>
    <td colspan="2" align="center">
      <img src="public/screenshots/checkout.png" alt="Payer reviewing a CrossPay payment request before approving it" width="70%" />
      <p><strong>Checkout:</strong> review the payment details and route before approving in a wallet.</p>
    </td>
  </tr>
</table>

## Supported routes

| Flow | Route | What happens |
| --- | --- | --- |
| Pay | Solana to Solana | Send SOL directly to a Solana address. |
| Pay | Solana to Base or Arbitrum | Request a supported cross-chain quote and pay from the connected Solana wallet. |
| Get paid | Solana to Solana | SOL requests use a direct transfer; USDC requests use a Relay quote and settle in USDC. |
| Get paid | Base or Arbitrum to Solana | Pay a request through a supported route; funds settle to the receiver's Solana wallet. |

Available assets and routes depend on the quote returned by the app. Confirm the network, asset, address, and amount before approving a transaction.



## How CoinGecko API is used

CoinGecko provides SOL and ETH prices for payment estimates and route-cost comparisons. It also provides the price data used to estimate USD, EUR, GBP, and NGN conversions.

| Endpoint | Used for |
|---|---|
| `/onchain/simple/networks/solana/token_price/{SOL mint}` | The SOL price that turns a USD request into an exact SOL amount, values a Solana payment, and prices the wallet balance. |
| `/simple/price?ids=ethereum` | The ETH price used to value a payment sent in ETH, so it can be compared with the request. |
| `/simple/price?ids=solana&vs_currencies=usd,{currency}` | The exchange rate behind the local-currency view. |

The app attributes CoinGecko where its data is shown.

## How Solana is used

- **Wallet connection and signing** with the Solana wallet adapter. Payers sign their own transactions, and CrossPay never holds keys.
- **Direct SOL payments** built with `SystemProgram.transfer`, signed by the payer's wallet and confirmed on-chain.
- **The receiver is a Solana address.** Payments from Base and Arbitrum are delivered as the requested SOL or USDC.
- **Balances read over RPC** (SOL and USDC) for the wallet panel.
- Runs on **Solana mainnet**. Transactions link to Solscan.


## Technology

- Next.js App Router, React, and TypeScript
- Tailwind CSS
- Solana Wallet Adapter and Solana Web3.js
- Relay for supported cross-chain quotes, deposits, and payment status
- CoinGecko API for crypto prices and fiat conversion estimates
- QRCode React for payment-link QR codes
- Vercel deployment

## Run locally

Requirements: Node.js and npm.

```bash
npm install
```

Create `.env.local` using `.env.example` as a guide:

```env
COINGECKO_API_KEY=
RELAY_API_KEY=
NEXT_PUBLIC_SOLANA_RPC_URL=
NEXT_PUBLIC_FEEDBACK_FORM_URL=
```

Add your CoinGecko Pro or Analyst API key and Relay API key. The Solana RPC URL is optional; without it, the app uses Solana mainnet's public RPC endpoint. The feedback form URL is optional and can override the default CrossPay feedback form. Keep `.env.local` private and never commit API keys.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Available scripts:

```bash
npm run dev
npm run build
npm run start
npm run lint
```

## API routes

- `/api/price` — CoinGecko crypto prices and fiat conversion rates
- `/api/sol-quote` — same-chain Solana payment quote
- `/api/quote` — Solana-to-Base/Arbitrum quote
- `/api/receive-quote` — Base/Arbitrum payment route to a Solana receiver
- `/api/status` — Relay intent status
- `/api/deposit-status` — Relay deposit status


## Demo and submission

- Live app: https://crosspay-tau.vercel.app/
- Public repository: https://github.com/meriex/crosspay
- Demo video: https://x.com/emerie_dev/status/2132985974946734488?a=kXwUp13JVmBWUiaaZuc&s=20

## Built during the hackathon

CrossPay was built for the CoinGecko × Superteam Long Tail hackathon. The repository was created on 7 December 2026, and both Pay and Get paid were developed during the hackathon.

## Planned features

- Add payment activity so users can review requests and track delivery.
- Explore support for more networks and assets as routes are tested.

## Disclaimer

CrossPay is a payment app. Quotes and currency conversions are estimates and can change. Check the network, asset, recipient, and amount in your wallet before approving a transaction. This project is for demonstration and is not financial advice.

For manual deposits, use a refund address you control; avoid exchange deposit addresses. Payment descriptions are for display and are not signed on-chain.
