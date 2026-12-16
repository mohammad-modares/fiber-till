import { Link } from 'react-router-dom'
import { payPath } from '../lib/share'
import { getLinks, seedDemoData } from '../lib/store'
import { isDemoMode } from '../lib/fiber'
import { formatPrice } from '../lib/types'
import { useEffect, useState } from 'react'
import type { PaymentLink } from '../lib/types'

export function Home() {
  const [links, setLinks] = useState<PaymentLink[]>([])
  useEffect(() => {
    seedDemoData()
    setLinks(getLinks().filter((l) => l.active))
  }, [])

  return (
    <div>
      <section className="hero">
        <p className="eyebrow">Fiber Network · Nervos CKB · Testnet</p>
        <h1>
          Payment links for small sellers,
          <br />
          settled on <span className="accent">Fiber</span>.
        </h1>
        <p className="lede">
          Create a payment link in 30 seconds. Share it anywhere — chat, social
          bio, or a QR code at a market stall. Buyers pay in CKB or the RUSD
          stablecoin over Fiber Network, with near-zero fees and settlement in
          seconds. No Stripe, no PayPal, no merchant account.
        </p>
        <div className="cta-row">
          <Link className="btn primary big" to="/create">
            Create a payment link →
          </Link>
          <Link className="btn big" to="/dashboard">
            Seller dashboard
          </Link>
        </div>
        {isDemoMode() && (
          <p className="demo-note">
            This hosted demo runs in <strong>demo mode</strong>: payments are
            simulated in your browser and clearly labelled. Connect a Fiber node
            in the dashboard to take real testnet payments.{' '}
            <strong>Judges:</strong> watch a real 5 CKB testnet payment settle
            Open → Paid in the{' '}
            <a
              href="https://youtu.be/kX6uppH3Qs8"
              target="_blank"
              rel="noreferrer"
            >
              78-second demo video
            </a>
            , then see the settled-payment evidence and local run steps in the{' '}
            <a
              href="https://github.com/mohammad-modares/fiber-till#whats-real-vs-simulated--read-this-first"
              target="_blank"
              rel="noreferrer"
            >
              README
            </a>
            .
          </p>
        )}
      </section>

      <section className="steps">
        <div className="step">
          <span className="step-num">1</span>
          <h3>Create a link</h3>
          <p>Product name, price, currency (CKB or RUSD), optional description. No account, no wallet install for the seller in this demo.</p>
        </div>
        <div className="step">
          <span className="step-num">2</span>
          <h3>Share it anywhere</h3>
          <p>Every link gets a public checkout page with a QR code. Post it in a DM, a Telegram channel, an X bio, or print it for a stall.</p>
        </div>
        <div className="step">
          <span className="step-num">3</span>
          <h3>Get paid, see the order</h3>
          <p>The buyer pays a Fiber invoice. The dashboard updates live: order Paid, receipt issued, per-link totals. Export orders as CSV.</p>
        </div>
      </section>

      <section>
        <h2>Try a live payment link</h2>
        <p className="muted">
          These example links are stored locally in your browser — create your
          own to see the full flow.
        </p>
        <div className="link-cards">
          {links.map((link) => (
            <Link key={link.id} className="link-card" to={payPath(link)}>
              <h3>{link.name}</h3>
              <p className="muted">{link.description}</p>
              <p className="price">{formatPrice(link.price, link.asset)}</p>
              <span className="btn small">Open checkout →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="honest">
        <h2>What&apos;s real, what&apos;s simulated</h2>
        <ul>
          <li>
            <strong>Real:</strong> the full product — link creation, public
            checkout pages, order tracking, dashboard totals, CSV export — and
            the Fiber integration code (<code>fiber-checkout</code> + the thin
            proxy that whitelists only <code>new_invoice</code> /{' '}
            <code>get_invoice</code>).
          </li>
          <li>
            <strong>Simulated in this hosted demo:</strong> the payment itself,
            because no Fiber node is connected here. Every simulated payment is
            labelled &ldquo;demo&rdquo; in the UI and in the order record.
          </li>
          <li>
            <strong>Real testnet path:</strong> the{' '}
            <a
              href="https://youtu.be/kX6uppH3Qs8"
              target="_blank"
              rel="noreferrer"
            >
              demo video
            </a>{' '}
            shows a live 5 CKB testnet invoice going Open → Paid with receipt
            and dashboard. To reproduce it, run the app locally, start the thin
            proxy in front of a testnet <code>fnn</code> node, and paste the
            proxy URL in Dashboard → Fiber node connection — checkout then
            creates a real <code>fibt…</code> invoice instead of simulating
            one. Exact commands and payment evidence are in the README.
          </li>
          <li>
            <strong>Not built (roadmap):</strong> fiat off-ramp/payouts,
            on-chain refunds, multi-seller marketplace, mobile app, mainnet.
          </li>
        </ul>
      </section>
    </div>
  )
}
