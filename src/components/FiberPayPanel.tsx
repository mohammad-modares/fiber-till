import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { FiberCheckout } from 'fiber-checkout'
import { amountToHex, configuredNodeUrl, isDemoMode } from '../lib/fiber'
import { newId, saveOrder } from '../lib/store'
import type { Asset, Order, PaymentLink } from '../lib/types'
import { formatPrice } from '../lib/types'

export type PayResult = {
  order: Order
}

interface FiberPayPanelProps {
  link: PaymentLink
  signedPayload: string | null
  /** Called once the payment reaches Paid (real or simulated). */
  onPaid: (result: PayResult) => void
  /** Called when the invoice expires before payment. */
  onExpired: (order: Order) => void
}

/**
 * The checkout panel for a payment link.
 *
 * REAL MODE (a Fiber node URL is configured): renders the `fiber-checkout`
 * component, which creates a real Fiber invoice (`new_invoice`) on the
 * seller's node, shows its QR code, and polls `get_invoice` until Paid.
 *
 * DEMO MODE (no node configured): shows a clearly labelled simulated
 * invoice and a "Simulate payment" button. Nothing here touches a real
 * network or moves real funds — the order is stored with demo: true.
 */
export function FiberPayPanel({ link, signedPayload, onPaid, onExpired }: FiberPayPanelProps) {
  const demo = isDemoMode()
  const [order] = useState<Order>(() => ({
    id: newId('order'),
    linkId: link.id,
    linkName: link.name,
    amount: link.price,
    asset: link.asset,
    status: 'Open',
    createdAt: Date.now(),
    paidAt: null,
    paymentHash: null,
    invoiceAddress: null,
    demo,
  }))
  const [simulating, setSimulating] = useState(false)
  const [simSeconds, setSimSeconds] = useState(0)
  const timerRef = useRef<number | null>(null)

  // Record the open order as soon as the checkout is shown, so the seller
  // dashboard sees it even before payment completes.
  useEffect(() => {
    saveOrder(order)
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const markPaid = (paymentHash: string | null, invoiceAddress: string | null) => {
    const paid: Order = {
      ...order,
      status: 'Paid',
      paidAt: Date.now(),
      paymentHash,
      invoiceAddress,
    }
    saveOrder(paid)
    onPaid({ order: paid })
  }

  const markExpired = () => {
    const expired: Order = { ...order, status: 'Expired' }
    saveOrder(expired)
    onExpired(expired)
  }

  const simulatePayment = () => {
    setSimulating(true)
    setSimSeconds(0)
    timerRef.current = window.setInterval(() => {
      setSimSeconds((s) => {
        if (s + 1 >= 3) {
          if (timerRef.current) window.clearInterval(timerRef.current)
          markPaid(null, null)
        }
        return s + 1
      })
    }, 1000)
  }

  if (demo) {
    return (
      <div className="pay-panel">
        <div className="demo-banner">
          <strong>DEMO MODE — simulated payment</strong>
          <span>
            No Fiber node is connected to this demo, so this checkout simulates
            a payment in your browser. No real funds move. Connect a Fiber node
            in the Dashboard to take real testnet payments, or watch a real
            5 CKB testnet payment settle in the{' '}
            <a
              href="https://youtu.be/kX6uppH3Qs8"
              target="_blank"
              rel="noreferrer"
            >
              demo video
            </a>
            .
          </span>
        </div>
        <div className="pay-grid">
          <div className="qr-box">
            <QRCodeSVG value={window.location.href} size={220} bgColor="#ffffff" fgColor="#0b0f0e" />
            <p className="muted small">Scan to open this payment link</p>
          </div>
          <div className="pay-details">
            <p className="muted small">Simulated invoice — demo only</p>
            <p className="mono small">
              fibt1demo{order.id.replace(/[^a-z0-9]/gi, '').slice(0, 24)}…
            </p>
            <p className="price-big">{formatPrice(link.price, link.asset)}</p>
            <p className="muted">
              In the live flow a buyer pays this invoice from any Fiber wallet.
              Here, press the button to simulate that payment.
            </p>
            <button
              className="btn primary"
              onClick={simulatePayment}
              disabled={simulating}
            >
              {simulating
                ? `Simulating payment… ${simSeconds}s`
                : 'Simulate payment (demo)'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!signedPayload) {
    return (
      <div className="card">
        <h3>Signed link required</h3>
        <p className="muted">Live invoices are only created from a seller-signed payment link. Ask the seller to re-share the original signed link; no invoice was created.</p>
      </div>
    )
  }

  // The node URL comes from the Dashboard settings (or VITE_FIBER_NODE_URL).
  // It should point at the thin proxy (server/proxy.mjs) in front of the
  // seller's fnn node; a direct localhost node URL also works for local dev.
  const baseNodeUrl = configuredNodeUrl()
  const nodeUrl = `${baseNodeUrl}${baseNodeUrl.includes('?') ? '&' : '?'}ft=${encodeURIComponent(signedPayload)}`
  const directLocalRpc =
    baseNodeUrl.startsWith('http://127.0.0.1') || baseNodeUrl.startsWith('http://localhost')

  return (
    <div className="pay-panel">
      <div className="live-banner">
        <strong>LIVE — real Fiber testnet payment</strong>
        <span>
          Paying a real invoice on the seller&apos;s Fiber node (CKB testnet).
          No mainnet, no real money.
        </span>
      </div>
      <FiberCheckout
        amount={amountToHex(link.price)}
        asset={link.asset as Asset}
        nodeUrl={nodeUrl}
        dangerouslyAllowDirectRpc={directLocalRpc}
        description={`${link.name} — FiberTill order ${order.id}`}
        expirySeconds={3600}
        onSuccess={(hash) => markPaid(hash, null)}
        onExpired={markExpired}
        onError={(err) => console.error('Fiber checkout error:', err.code, err.message)}
      />
      <p className="muted small" style={{ marginTop: 12 }}>
        Invoice is created on the seller&apos;s Fiber node via a proxy that only
        allows <code>new_invoice</code> and <code>get_invoice</code>. Status is
        polled every 2 seconds until Paid or expired.
      </p>
    </div>
  )
}
