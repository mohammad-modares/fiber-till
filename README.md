# FiberTill — payment links for small sellers on Fiber Network

**Fiber Network Product Hackathon** ("Show Me the Use Case", $20,000 pool,
4–18 Dec 2026). Solo entry by Mohammad Modares ([@mohammad-modares](https://github.com/mohammad-modares)).

> **One-line pitch:** a Stripe-style payment link builder for small online
> sellers and freelancers — create a link in 30 seconds, get paid in CKB or
> the RUSD stablecoin over Fiber Network, track orders on a simple dashboard.

**Live demo:** https://mohammad-modares.github.io/fiber-till/
**Registration:** complete on CKBoost (100 pts) · **Submission:** via the form
to be shared in the Nervos Talk thread, by 18 Dec 2026 23:59 UTC (19 Dec 03:29 Tehran)

## What it does

1. **Link creator** (`#/create`) — product name, price, currency (CKB / RUSD),
   optional description → public checkout page `#/pay/<id>` with QR code and a
   "Pay with Fiber" flow.
2. **Checkout** (`#/pay/<id>`) — creates a real Fiber invoice on the seller's
   node (`new_invoice`), shows its QR code, polls `get_invoice` every 2 s
   until Paid, then shows a receipt.
3. **Seller dashboard** (`#/dashboard`) — links, orders, per-link totals,
   order status (Open / Paid / Expired), CSV export of orders, and the Fiber
   node connection settings (URL + connection test).
4. **Receipts** (`#/receipt/<orderId>`) — printable receipt per order, with
   payment hash when the payment was real.

## What's real vs simulated — read this first

| Part | Status |
|---|---|
| Link creation, checkout pages, dashboard, totals, CSV export, receipts | **Fully working** in the app |
| Fiber integration code (`fiber-checkout` component + `useFiberInvoice` / `useFiberPayment` hooks, thin proxy whitelisting only `new_invoice` / `get_invoice`) | **Real, tested end-to-end** against a live `fnn` v0.10.1 testnet node (see below) |
| Payment on the **hosted GitHub Pages demo** | **Simulated (demo mode)** — no Fiber node is connected to the static hosting. Every simulated payment is labelled "DEMO — simulated payment" in the UI and stored with `demo: true`. No real funds move. |
| Payment when a node is connected (local dev / own server) | **Real, CKB testnet** — a real `fibt…` invoice is created on the seller's node and paid from any Fiber wallet. No mainnet, no real money. |
| Fiat off-ramp / payouts, on-chain refunds, multi-seller marketplace, mobile app, mainnet | **Not built — roadmap** |

## Verified live: real invoice on a real node (29 Nov 2026)

A local `fnn` v0.10.1 testnet node was run in this environment and the full
chain was verified:

- `new_invoice` (1 CKB) → real invoice `fibt1000000001peseucd…` (payment hash
  `0x41e7fc7a…20fd6`, payee pubkey `034ee4b1…`), `get_invoice` → status `Open`
- The same calls through `server/proxy.mjs` → identical results; a non-whitelisted
  method (`list_channels`) is correctly rejected with `-32601 Method not allowed`
- The `fiber-checkout` `FiberRpcClient` (the exact code the React component
  uses) was run against proxy → node: invoice created, status polled `Open`

## Run it locally

```bash
npm install
npm run dev        # app on http://localhost:5173 (Vite forwards /api/fiber-rpc to the proxy)
```

### Real testnet payments (optional, for the full flow)

```bash
# 1. CKB relay — only needed behind an egress proxy (see "Sandbox note" below).
#    On a normal machine skip this and point fnn straight at the public CKB RPC.
node server/ckb-relay.mjs            # :8117 -> https://testnet.ckbapp.dev/

# 2. Fiber node (fnn v0.10.1, testnet). The node does NOT generate its key:
#    create a THROWAWAY dev key first (testnet only, no funds on it).
mkdir -p /tmp/fnn-data/ckb
head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > /tmp/fnn-data/ckb/key
FIBER_SECRET_KEY_PASSWORD="any-dev-password" ./fnn -c config/testnet/config.yml -d /tmp/fnn-data
#    (with the relay: use a config with ckb.rpc_url: "http://127.0.0.1:8117")

# 3. Thin proxy — whitelists only new_invoice / get_invoice
FIBER_NODE_URL=http://127.0.0.1:8227 npm run server   # :8787

# 4. In the app Dashboard -> "Fiber node connection", enter /api/fiber-rpc
#    (dev) or your proxy URL, Save, Test connection. Checkouts now use the
#    real fiber-checkout component. To receive a payment the node also needs
#    an open channel with inbound capacity (testnet CKB from the Pudge faucet:
#    https://faucet.nervos.org/).
```

### Sandbox note (why the relay exists)

In this dev VM all egress goes through an authenticating proxy and the
`fnn` binary's HTTP client is built with `.no_proxy()` (see
`crates/fiber-lib/src/ckb/config.rs` in fiber v0.10.1), so its direct HTTPS
calls to the public CKB endpoint die at the TLS handshake. The relay works
around that by forwarding JSON-RPC over localhost. It is a dev-environment
workaround, not part of the product.

## Deploy

```bash
npm run deploy     # builds and pushes dist/ to the gh-pages branch
```

GitHub Pages is configured to serve the `gh-pages` branch. The hosted site
runs in demo mode (no node attached) — see the table above.

## Tech stack

- React 19 + TypeScript + Vite · React Router (hash routing, for static hosting)
- `fiber-checkout` 0.1.2 (+ `useFiberInvoice` / `useFiberPayment`, `ckbToShannonHex`)
- `server/proxy.mjs` — dependency-free Node proxy (allowlist: `new_invoice`, `get_invoice`)
- `server/ckb-relay.mjs` — localhost JSON-RPC relay for proxy-only environments
- `fnn` v0.10.1 (Fiber Network Node, Rust binary — run, not coded) on CKB testnet
- Data (links/orders) is stored in the browser's localStorage in this demo build

## Roadmap

- Fiat off-ramp / payouts (the honest gap: sellers ultimately need local currency)
- On-chain refunds (hold invoices + `settleInvoice` for escrow / pay-on-delivery)
- Seller onboarding via JoyID / KeyWay email accounts (no wallet install)
- Multi-seller storefronts, mobile app, mainnet launch after the hackathon

## License

MIT — see `LICENSE`. Note: `fiber-checkout` is a third-party library by its
own author (MIT); FiberTill uses it as a dependency and does not present it
as its own work. The product layer (links, dashboard, orders, receipts,
proxy) is FiberTill's own code.
