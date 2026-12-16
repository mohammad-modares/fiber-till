import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FiberPayPanel } from '../components/FiberPayPanel'
import { getLink, saveLink, setNodeUrl } from '../lib/store'
import { decodeLink } from '../lib/share'
import { formatPrice, type PaymentLink } from '../lib/types'

export function Checkout() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [link, setLink] = useState<PaymentLink | null | undefined>(undefined)
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    if (!id) return
    // Shareable links carry the full payload in ?d= so a fresh browser
    // renders the checkout without the seller's localStorage.
    const decoded = decodeLink(searchParams.get('d'))
    if (decoded && decoded.link.id === id) {
      saveLink(decoded.link)
      if (decoded.nodeUrl) setNodeUrl(decoded.nodeUrl)
      setLink(decoded.link)
      return
    }
    // Backward compat: pre-shareable links resolve from local storage.
    setLink(getLink(id) ?? null)
  }, [id, searchParams])

  if (link === undefined) return <p className="muted">Loading checkout…</p>

  if (link === null) {
    return (
      <div className="narrow">
        <h1>Link not found</h1>
        <p className="muted">
          This payment link doesn&apos;t exist in this browser. Older links
          only lived in the seller&apos;s browser — ask the seller to re-share
          the link (new links carry their details in the URL and open
          anywhere), or create your own.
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
