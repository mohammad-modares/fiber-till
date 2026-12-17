import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import {
  deleteLink,
  getLinks,
  getNodeUrl,
  getOrders,
  saveLink,
  seedDemoData,
  setNodeUrl,
} from '../lib/store'
import { isDemoMode, testNodeConnection } from '../lib/fiber'
import { payUrl } from '../lib/share'
import { formatPrice, type Order, type PaymentLink } from '../lib/types'

function ordersToCsv(orders: Order[]): string {
  const header = 'order_id,created_at,link_name,amount,asset,status,paid_at,payment_hash,demo'
  const rows = orders.map((o) =>
    [
      o.id,
      new Date(o.createdAt).toISOString(),
      `"${o.linkName.replace(/"/g, '""')}"`,
      o.amount,
      o.asset,
      o.status,
      o.paidAt ? new Date(o.paidAt).toISOString() : '',
      o.paymentHash ?? '',
      o.demo ? 'yes' : 'no',
    ].join(','),
  )
  return [header, ...rows].join('\n')
}

export function Dashboard() {
  const [links, setLinks] = useState<PaymentLink[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [nodeInput, setNodeInput] = useState('')
  const [nodeMsg, setNodeMsg] = useState('')
  const [testing, setTesting] = useState(false)
  const [copiedId, setCopiedId] = useState('')
  const [showQrId, setShowQrId] = useState('')
  const [shareUrls, setShareUrls] = useState<Record<string, string>>({})

  const refresh = () => {
    setLinks(getLinks())
    setOrders(getOrders())
  }

  useEffect(() => {
    seedDemoData()
    refresh()
    setNodeInput(getNodeUrl())
  }, [])

  useEffect(() => {
    let cancelled = false
    void Promise.all(links.map(async (link) => {
      try { return [link.id, await payUrl(link)] as const } catch { return [link.id, ''] as const }
    })).then((entries) => { if (!cancelled) setShareUrls(Object.fromEntries(entries)) })
    return () => { cancelled = true }
  }, [links])

  const stats = useMemo(() => {
    const paid = orders.filter((o) => o.status === 'Paid')
    const revenue: Record<string, number> = {}
    for (const o of paid) revenue[o.asset] = (revenue[o.asset] ?? 0) + o.amount
    return {
      links: links.length,
      orders: orders.length,
      paid: paid.length,
      revenue,
    }
  }, [links, orders])

  const perLink = useMemo(() => {
    const map = new Map<string, { orders: number; paid: number; revenue: number }>()
    for (const o of orders) {
      const cur = map.get(o.linkId) ?? { orders: 0, paid: 0, revenue: 0 }
      cur.orders += 1
      if (o.status === 'Paid') {
        cur.paid += 1
        cur.revenue += o.amount
      }
      map.set(o.linkId, cur)
    }
    return map
  }, [orders])

  const copy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId(''), 2000)
    } catch {
      /* clipboard unavailable */
    }
  }

  const exportCsv = () => {
    const blob = new Blob([ordersToCsv(orders)], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fibertill-orders-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const saveNode = () => {
    setNodeUrl(nodeInput)
    setNodeMsg(
      nodeInput.trim()
        ? 'Node URL saved. Checkouts will now use the real fiber-checkout component against this node.'
        : 'Node URL cleared. Checkouts run in demo mode (simulated payments).',
    )
  }

  const testNode = async () => {
    const url = nodeInput.trim()
    if (!url) {
      setNodeMsg('Enter a node or proxy URL first.')
      return
    }
    setTesting(true)
    setNodeMsg('Probing node…')
    const res = await testNodeConnection(url)
    setNodeMsg(res.ok ? `✓ ${res.message}` : `✗ ${res.message}`)
    setTesting(false)
  }

  const resetDemo = () => {
    if (!window.confirm('Clear all links and orders stored in this browser and re-seed the two example links?')) return
    localStorage.removeItem('fibertill:links:v1')
    localStorage.removeItem('fibertill:orders:v1')
    seedDemoData()
    refresh()
  }

  return (
    <div>
      <div className="dash-head">
        <div>
          <h1>Seller dashboard</h1>
          <p className="muted">
            Your links, orders, and totals. Data is stored locally in this
            browser in the demo.
          </p>
        </div>
        <Link className="btn primary" to="/create">
          + New payment link
        </Link>
      </div>

      <div className="stats">
        <div className="stat">
          <span className="stat-num">{stats.links}</span>
          <span className="muted">links</span>
        </div>
        <div className="stat">
          <span className="stat-num">{stats.orders}</span>
          <span className="muted">orders</span>
        </div>
        <div className="stat">
          <span className="stat-num">{stats.paid}</span>
          <span className="muted">paid</span>
        </div>
        <div className="stat">
          <span className="stat-num">
            {Object.entries(stats.revenue).length === 0
              ? '—'
              : Object.entries(stats.revenue)
                  .map(([asset, total]) => `${total.toLocaleString()} ${asset}`)
                  .join(' + ')}
          </span>
          <span className="muted">revenue (paid)</span>
        </div>
      </div>

      <section>
        <h2>Payment links</h2>
        {links.length === 0 ? (
          <p className="muted">
            No links yet. <Link to="/create">Create your first payment link →</Link>
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Price</th>
                <th>Orders</th>
                <th>Paid total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {links.map((link) => {
                const s = perLink.get(link.id) ?? { orders: 0, paid: 0, revenue: 0 }
                return (
                  <tr key={link.id}>
                    <td>
                      <Link to={`/pay/${link.id}`}>{link.name}</Link>
                      {showQrId === link.id && (
                        <div className="qr-box small-qr">
                          <QRCodeSVG value={shareUrls[link.id] ?? window.location.href} size={140} bgColor="#ffffff" fgColor="#0b0f0e" />
                        </div>
                      )}
                    </td>
                    <td>{formatPrice(link.price, link.asset)}</td>
                    <td>
                      {s.orders} ({s.paid} paid)
                    </td>
                    <td>
                      {s.revenue > 0 ? `${s.revenue.toLocaleString()} ${link.asset}` : '—'}
                    </td>
                    <td>{link.active ? 'Active' : 'Paused'}</td>
                    <td className="actions">
                      <button className="btn tiny" disabled={!shareUrls[link.id]} title={shareUrls[link.id] ? '' : 'Legacy unsigned link — create a new signed link to share'} onClick={() => void copy(link.id, shareUrls[link.id])}>
                        {copiedId === link.id ? 'Copied ✓' : 'Copy link'}
                      </button>
                      <button
                        className="btn tiny"
                        onClick={() => setShowQrId(showQrId === link.id ? '' : link.id)}
                      >
                        QR
                      </button>
                      <button
                        className="btn tiny"
                        onClick={() => {
                          saveLink({ ...link, active: !link.active })
                          refresh()
                        }}
                      >
                        {link.active ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        className="btn tiny danger"
                        onClick={() => {
                          if (window.confirm(`Delete “${link.name}”? Orders stay in history.`)) {
                            deleteLink(link.id)
                            refresh()
                          }
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <div className="section-head">
          <h2>Orders</h2>
          <button className="btn" onClick={exportCsv} disabled={orders.length === 0}>
            Export CSV ↓
          </button>
        </div>
        {orders.length === 0 ? (
          <p className="muted">No orders yet — share a link and the first payment will appear here.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Product</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Payment hash</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>{new Date(o.createdAt).toLocaleString()}</td>
                  <td>{o.linkName}</td>
                  <td>{formatPrice(o.amount, o.asset)}</td>
                  <td>
                    <span className={`status ${o.status.toLowerCase()}`}>{o.status}</span>
                    {o.demo && <span className="demo-tag">demo</span>}
                  </td>
                  <td className="mono small">
                    {o.paymentHash ? `${o.paymentHash.slice(0, 10)}…` : '—'}
                  </td>
                  <td>
                    <Link to={`/receipt/${o.id}`}>View →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <h2>Fiber node connection</h2>
        {isDemoMode() ? (
          <p className="demo-badge">
            DEMO MODE — no Fiber node connected. Checkouts simulate payments.
          </p>
        ) : (
          <p className="live-badge">
            LIVE — checkouts use the real fiber-checkout component against the
            node below.
          </p>
        )}
        <p className="muted">
          Point FiberTill at your Fiber node to take real testnet payments. For
          local development, run the included proxy (<code>npm run server</code>)
          and enter <code>/api/fiber-rpc</code> in dev, or the full proxy URL
          when the proxy runs on a server. The proxy only forwards{' '}
          <code>new_invoice</code> and <code>get_invoice</code> — the node URL
          never has to be exposed to buyers&apos; browsers directly.
        </p>
        <div className="form-row">
          <input
            value={nodeInput}
            onChange={(e) => setNodeInput(e.target.value)}
            placeholder="/api/fiber-rpc  or  https://your-server.example/api/fiber-rpc"
            aria-label="Fiber node or proxy URL"
          />
          <button className="btn primary" onClick={saveNode}>
            Save
          </button>
          <button className="btn" onClick={testNode} disabled={testing}>
            {testing ? 'Testing…' : 'Test connection'}
          </button>
        </div>
        {nodeMsg && <p className="muted small">{nodeMsg}</p>}
        <p className="muted small">
          To run a node: download <code>fnn</code> (Fiber Network Node, v0.10.1)
          from github.com/nervosnetwork/fiber, point it at CKB testnet, open a
          channel with testnet CKB/RUSD, then start the proxy with{' '}
          <code>FIBER_NODE_URL=http://127.0.0.1:8227 npm run server</code>. See
          the repo README for the full steps.
        </p>
      </section>

      <button className="btn ghost" onClick={resetDemo}>
        Reset demo data
      </button>
    </div>
  )
}
