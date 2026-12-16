import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { newId, saveLink } from '../lib/store'
import { payPath, payUrl } from '../lib/share'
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

  const priceNum = Number(price)
  const valid = name.trim().length > 0 && price !== '' && Number.isFinite(priceNum) && priceNum > 0

  const create = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) {
      setError('Give the product a name and a price above 0.')
      return
    }
    const link: PaymentLink = {
      id: newId('link'),
      name: name.trim(),
      price: priceNum,
      asset,
      description: description.trim(),
      createdAt: Date.now(),
      active: true,
    }
    saveLink(link)
    setCreated(link)
    setError('')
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
          Share this link anywhere — it carries the product and price in the
          URL itself, so it opens in any browser. Buyers pay over Fiber, and
          the order lands on your dashboard.
        </p>
        <div className="card">
          <h3>{created.name}</h3>
          <p className="price">
            {created.price.toLocaleString('en-US')} {created.asset}
          </p>
          {created.description && <p className="muted">{created.description}</p>}
          <div className="qr-box" style={{ margin: '16px auto' }}>
            <QRCodeSVG value={payUrl(created)} size={200} bgColor="#ffffff" fgColor="#0b0f0e" />
          </div>
          <p className="mono small break">{payUrl(created)}</p>
          <div className="cta-row">
            <button className="btn primary" onClick={() => copyLink(payUrl(created))}>
              {copied ? 'Copied ✓' : 'Copy link'}
            </button>
            <button className="btn" onClick={() => navigate(payPath(created))}>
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
        <button className="btn primary big" type="submit" disabled={!valid}>
          Create link →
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
