// FiberTill thin proxy — Fiber node RPC gateway.
//
// The browser must never talk to a Fiber node directly: the node exposes its
// full JSON-RPC API (including admin methods) and serves no CORS headers.
// This proxy forwards ONLY the two methods a checkout needs:
//
//   new_invoice  — create a Fiber invoice for a payment link
//   get_invoice  — poll the invoice status until Paid / Expired
//
// Everything else is rejected with -32601 (Method not allowed).
//
// Usage:
//   FIBER_NODE_URL=http://127.0.0.1:8227 npm run server   # local fnn node
//   # then open the app with `npm run dev` (Vite forwards /api/fiber-rpc here)
//
// On a server, run this behind HTTPS and point the app's node URL setting at
// https://your-host/api/fiber-rpc.

import http from 'node:http'
import { verifySignedInvoice } from './signed-link.mjs'

const PORT = Number(process.env.PORT ?? 8787)
const NODE_URL = process.env.FIBER_NODE_URL ?? 'http://127.0.0.1:8227'
const ALLOWED = new Set(['new_invoice', 'get_invoice'])

function json(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  })
  res.end(payload)
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    })
    res.end()
    return
  }

  if (req.method === 'GET' && req.url === '/health') {
    json(res, 200, { ok: true, node: NODE_URL, allowed: [...ALLOWED] })
    return
  }

  const requestUrl = new URL(req.url, 'http://localhost')
  if (req.method !== 'POST' || requestUrl.pathname !== '/api/fiber-rpc') {
    json(res, 404, { error: 'Not found. POST /api/fiber-rpc only.' })
    return
  }

  let raw = ''
  for await (const chunk of req) raw += chunk

  let body
  try {
    body = JSON.parse(raw)
  } catch {
    json(res, 400, { error: 'Invalid JSON' })
    return
  }

  const { id, method, params } = body ?? {}
  if (!ALLOWED.has(method)) {
    json(res, 200, {
      jsonrpc: '2.0',
      id: id ?? null,
      error: { code: -32601, message: `Method not allowed: ${method}` },
    })
    return
  }

  if (method === 'new_invoice') {
    const rejection = await verifySignedInvoice(requestUrl.searchParams.get('ft'), params)
    if (rejection) {
      json(res, 200, { jsonrpc: '2.0', id: id ?? null, error: { code: -32602, message: rejection } })
      return
    }
  }

  try {
    const upstream = await fetch(NODE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      signal: AbortSignal.timeout(30_000),
    })
    const data = await upstream.json()
    json(res, 200, data)
  } catch (err) {
    json(res, 502, {
      jsonrpc: '2.0',
      id: id ?? null,
      error: {
        code: -32000,
        message: `Cannot reach Fiber node at ${NODE_URL}: ${err.message}`,
      },
    })
  }
})

server.listen(PORT, () => {
  console.log(`FiberTill proxy listening on http://127.0.0.1:${PORT}`)
  console.log(`Forwarding new_invoice / get_invoice to ${NODE_URL}`)
})
