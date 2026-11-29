import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FiberPayPanel } from '../components/FiberPayPanel'
import { getLink } from '../lib/store'
import { formatPrice, type PaymentLink } from '../lib/types'

export function Checkout() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [link, setLink] = useState<PaymentLink | null | undefined>(undefined)
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    if (!id) return
    setLink(getLink(id) ?? null)
  }, [id])

  if (link === undefined) return <p className="muted">Loading checkout…</p>

  if (link === null) {
    return (
      <div className="narrow">
        <h1>Link not found</h1>
        <p className="muted">
          This payment link doesn&apos;t exist in this browser. Links are stored
          locally in the seller&apos;s browser in this demo — open the link from
          the device that created it, or ask the seller for a fresh link.
        </p>
        <Link className="btn primary" to="/create">
          Create your own link →
        </Link>
      </div>
    )
  }

  if (!link.active) {
    return (
      <div className="narrow">
        <h1>This link is paused</h1>
        <p className="muted">The seller has deactivated “{link.name}”. It can no longer accept payments.</p>
        <Link className="btn" to="/">
          ← Back to FiberTill
        </Link>
      </div>
    )
  }

  return (
    <div className="narrow wide">
      <Link className="muted small" to="/">
        ← FiberTill
      </Link>
      <div className="checkout-head">
        <h1>{link.name}</h1>
        {link.description && <p className="muted">{link.description}</p>}
        <p className="price-big">{formatPrice(link.price, link.asset)}</p>
        <p className="muted small">
          Pay with Fiber Network · CKB testnet · near-zero fees · settles in
          seconds
        </p>
      </div>

      {expired ? (
        <div className="card">
          <h3>Invoice expired</h3>
          <p className="muted">
            The invoice expired before payment. No funds moved. Generate a fresh
            invoice to try again.
          </p>
          <button className="btn primary" onClick={() => setExpired(false)}>
            New invoice
          </button>
        </div>
      ) : (
        <FiberPayPanel
          key={expired ? 'retry' : 'initial'}
          link={link}
          onPaid={({ order }) => navigate(`/receipt/${order.id}`)}
          onExpired={() => setExpired(true)}
        />
      )}
      <p className="muted small">
        By paying you agree this is a testnet demo: no real money, no refunds
        on-chain (refunds are manual — contact the seller).
      </p>
    </div>
  )
}
