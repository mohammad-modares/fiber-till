import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { saveLink } from '../lib/store'
import { createSignedLinkId, payPath, payUrl } from '../lib/share'
import type { Asset, PaymentLink } from '../lib/types'

export function CreateLink() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [asset, setAsset] = useState<Asset>('RUSD')
  const [description, setDescription] = useState('')
  const [created, setCreated] = useState<PaymentLink | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [createdUrl, setCreatedUrl] = useState('')
  const [creating, setCreating] = useState(false)

  const priceNum = Number(price)
  const valid = name.trim().length > 0 && price !== '' && Number.isFinite(priceNum) && priceNum > 0

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) {
      setError('Give the product a name and a price above 0.')
      return
    }
    setCreating(true)
    try {
      const link: PaymentLink = {
        id: await createSignedLinkId(),
        name: name.trim(),
        price: priceNum,
        asset,
        description: description.trim(),
        createdAt: Date.now(),
        active: true,
      }
      const url = await payUrl(link)
      saveLink(link)
      setCreated(link)
      setCreatedUrl(url)
      setError('')
    } catch {
      setError('Could not create a seller signing key in this browser.')
    } finally {
      setCreating(false)
    }
  }

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  if (created) {
    return (
      <div className="narrow">
        <h1>Your payment link is live</h1>
        <p className="muted">
          Share this seller-signed link anywhere — it opens in any browser, and
          editing its product or price invalidates the signature. Buyers pay over Fiber, and
          the order lands on your dashboard.
        </p>
        <div className="card">
          <h3>{created.name}</h3>
          <p className="price">
            {created.price.toLocaleString('en-US')} {created.asset}
          </p>
          {created.description && <p className="muted">{created.description}</p>}
          <div className="qr-box" style={{ margin: '16px auto' }}>
            <QRCodeSVG value={createdUrl} size={200} bgColor="#ffffff" fgColor="#0b0f0e" />
          </div>
          <p className="mono small break">{createdUrl}</p>
          <div className="cta-row">
            <button className="btn primary" onClick={() => copyLink(createdUrl)}>
              {copied ? 'Copied ✓' : 'Copy link'}
            </button>
            <button className="btn" onClick={() => void payPath(created).then(navigate)}>
              Open checkout →
            </button>
            <Link className="btn" to="/dashboard">
              Dashboard
            </Link>
          </div>
        </div>
        <button className="btn ghost" onClick={() => setCreated(null)}>
          Create another link
        </button>
      </div>
    )
  }

  return (
    <div className="narrow">
      <h1>Create a payment link</h1>
      <p className="muted">
        Thirty seconds, no account. The link opens a public checkout page with
        a QR code and a &ldquo;Pay with Fiber&rdquo; flow.
      </p>
      <form className="form" onSubmit={create}>
        <label>
          Product name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Lightroom Preset Pack"
            maxLength={80}
          />
        </label>
        <div className="form-row">
          <label>
            Price
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="5"
              inputMode="decimal"
              type="number"
              min="0"
              step="any"
            />
          </label>
          <label>
            Currency
            <select value={asset} onChange={(e) => setAsset(e.target.value as Asset)}>
              <option value="RUSD">RUSD — stablecoin</option>
              <option value="CKB">CKB</option>
            </select>
          </label>
        </div>
        <label>
          Description <span className="muted">(optional)</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What does the buyer get? How is it delivered?"
            rows={3}
            maxLength={300}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary big" type="submit" disabled={!valid || creating}>
          {creating ? 'Signing link…' : 'Create link →'}
        </button>
        <p className="muted small">
          Price is in whole units (5 = 5 RUSD or 5 CKB). Fiber invoices use 8
          decimals under the hood; the checkout converts automatically. Testnet
          only — no real money.
        </p>
      </form>
    </div>
  )
}
