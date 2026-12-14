# CrossPay

**cross-chain payments made easy on Solana.**

CrossPay lets people pay a recipient on Base or Arbitrum from a Solana wallet, or create a link to request SOL or USDC on Solana. Payers choose a supported route without having to manage a bridge themselves. CoinGecko prices and currency rates help them understand the amount before paying.

## The problem

Paying across chains can mean finding a bridge, checking which assets work, and figuring out how much to send. Getting paid can be just as awkward when the sender uses a different network. CrossPay puts the payment request and route choice in one flow the user .

**Who it's for:** Solana users who want to receive SOL or USDC from payers on Solana, Base, or Arbitrum. It may be useful for freelancers, small businesses, and people who don't want to handle bridging themselves. The receiver shares a Solana address; the payer chooses an available route, most crypto users loves keeping their finances in stables like USDC crosspay helps them achieve that.

## How it works

### Pay

Connect a Solana wallet, enter the recipient's address, choose a destination network and asset, and review the quote. CrossPay supports direct SOL transfers to Solana addresses and supported routes from Solana to Base or Arbitrum. Approve the payment in your Solana wallet after checking the details.

### Get paid

Connect a Solana wallet or enter a Solana address to create a payment link for SOL or USDC. Set a fixed amount or let the payer choose, add an optional description, and share the link or QR code. The payer can use an available Solana, Base, or Arbitrum route; the receiver gets the asset requested on Solana.

Fixed requests can be entered in USD, EUR, GBP, or NGN. The selected currency stays visible on the payment link, alongside its estimated USD value for quoting.

## Screenshots

These three screenshots show the Pay form, Get paid form, and payer's checkout.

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
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="public/screenshots/checkout.png" alt="Payer reviewing a CrossPay request and payment route" width="70%" />
      <p><strong>Review and pay:</strong> check the amount and route before approving in a wallet.</p>
    </td>
  </tr>
</table>

## Supported routes

| Flow | Route | What happens |
| --- | --- | --- |
| Pay | Solana to Solana | Send SOL directly to a Solana address. |
| Pay | Solana to Base or Arbitrum | Request a supported cross-chain quote and pay from the connected Solana wallet. |
| Get paid | Solana to Solana | Pay a request on Solana; the receiver gets the selected SOL or USDC asset. |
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

Add your own API credentials where required. The Solana RPC URL is optional; without it, the app uses Solana mainnet's public RPC endpoint. The feedback form URL is optional and can override the default CrossPay feedback form. Keep `.env.local` private and never commit API keys.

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
- `/api/relay-quote` — Relay quote for a supported Solana-to-EVM route



## Demo and submission

- Live app:
- Public repository:
- Demo video (up to three minutes):

## Hackathon build notes

CrossPay started with Pay at first. The feature added for this hackathon is Get paid: a Solana wallet can create a shareable request for SOL or USDC, set a fixed or open amount, and let the payer choose an available route. It was built during the hackathon period.

## Expectations

- Complete and verify Solana-to-Solana USDC payments from payment links.
- Add payment activity so users can review requests and track delivery.
- Explore support for more networks and assets as routes are tested.

## Known issues

- Solana-to-Solana payments for requests set to receive USDC are not working yet.

## Disclaimer

CrossPay is a payment app. Quotes and currency conversions are estimates and can change. Check the network, asset, recipient, and amount in your wallet before approving a transaction. This project is for demonstration and is not financial advice.

For manual deposits, use a refund address you control; avoid exchange deposit addresses. Payment descriptions are for display and are not signed on-chain.
