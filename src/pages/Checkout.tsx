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
  const [signedPayload, setSignedPayload] = useState<string | null>(null)
  const [invalidLink, setInvalidLink] = useState(false)
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    void (async () => {
      const encoded = searchParams.get('d')
      if (encoded) {
        const decoded = await decodeLink(encoded)
        if (cancelled) return
        if (!decoded.ok || decoded.value.link.id !== id) {
          setInvalidLink(true)
          setLink(null)
          return
        }
        saveLink(decoded.value.link)
        if (decoded.value.nodeUrl) setNodeUrl(decoded.value.nodeUrl)
        setSignedPayload(decoded.value.signedPayload)
        setLink(decoded.value.link)
        return
      }
      // Local/demo links only. A fresh buyer must use a seller-signed link.
      setLink(getLink(id) ?? null)
    })()
    return () => { cancelled = true }
  }, [id, searchParams])

  if (link === undefined) return <p className="muted">Loading checkout…</p>

  if (link === null) {
    return (
      <div className="narrow">
        <h1>{invalidLink ? 'Invalid or tampered payment link' : 'Link not found'}</h1>
        <p className="muted">
          {invalidLink
            ? 'The seller signature check failed, so no invoice was created. Ask the seller to send the original signed link again.'
            : "This payment link doesn't exist in this browser. Ask the seller to re-share a signed link, or create your own."}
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
          signedPayload={signedPayload}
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
