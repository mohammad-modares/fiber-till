import { Link, useParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { getOrder } from '../lib/store'
import { formatPrice, type Order } from '../lib/types'

function shortHash(hash: string | null): string {
  if (!hash) return '—'
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`
}

export function Receipt() {
  const { orderId } = useParams<{ orderId: string }>()
  const [order, setOrder] = useState<Order | null | undefined>(undefined)

  useEffect(() => {
    if (!orderId) return
    setOrder(getOrder(orderId) ?? null)
  }, [orderId])

  if (order === undefined) return <p className="muted">Loading receipt…</p>

  if (order === null) {
    return (
      <div className="narrow">
        <h1>Receipt not found</h1>
        <p className="muted">No order with this ID is stored in this browser.</p>
        <Link className="btn" to="/dashboard">
          ← Dashboard
        </Link>
      </div>
    )
  }

  return (
    <div className="narrow">
      <div className="receipt">
        <p className="eyebrow">FiberTill · Receipt</p>
        <h1>{order.status === 'Paid' ? 'Payment confirmed ✓' : `Order ${order.status}`}</h1>
        {order.demo && (
          <p className="demo-badge">DEMO — simulated payment, no real funds moved</p>
        )}
        <dl className="receipt-rows">
          <div>
            <dt>Product</dt>
            <dd>{order.linkName}</dd>
          </div>
          <div>
            <dt>Amount</dt>
            <dd>{formatPrice(order.amount, order.asset)}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{order.status}{order.demo ? ' (demo)' : ''}</dd>
          </div>
          <div>
            <dt>Order ID</dt>
            <dd className="mono small">{order.id}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{new Date(order.createdAt).toLocaleString()}</dd>
          </div>
          <div>
            <dt>Paid at</dt>
            <dd>{order.paidAt ? new Date(order.paidAt).toLocaleString() : '—'}</dd>
          </div>
          <div>
            <dt>Payment hash</dt>
            <dd className="mono small">{shortHash(order.paymentHash)}</dd>
          </div>
          <div>
            <dt>Network</dt>
            <dd>CKB testnet · Fiber Network</dd>
          </div>
        </dl>
        <p className="muted small">
          {order.demo
            ? 'This receipt records a simulated demo payment. It is not proof of a real on-chain payment.'
            : 'Paid via a Fiber invoice. Verify the payment hash against the seller’s Fiber node.'}
        </p>
        <div className="cta-row">
          <button className="btn" onClick={() => window.print()}>
            Print / save PDF
          </button>
          <Link className="btn primary" to="/dashboard">
            Seller dashboard →
          </Link>
        </div>
      </div>
    </div>
  )
}
