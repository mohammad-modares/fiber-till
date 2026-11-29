// FiberTill CKB relay — JSON-RPC passthrough for sandbox/dev use.
//
// The fnn Fiber node needs a CKB JSON-RPC endpoint, but its built-in HTTP
// client does not use the sandbox egress proxy, so direct HTTPS calls to
// public CKB endpoints fail in this environment. This tiny relay runs on
// localhost and forwards every JSON-RPC call to the public CKB testnet
// endpoint using Node's fetch (which honours the proxy env vars).
//
// Usage:
//   CKB_UPSTREAM=https://testnet.ckbapp.dev/ node server/ckb-relay.mjs
//   # then point fnn at it: ckb.rpc_url: "http://127.0.0.1:8117"
//   # (edit config/testnet/config.yml or pass --ckb-rpc-url if supported)
//
// On a normal machine (or a VPS) you do NOT need this relay — point fnn
// straight at the public CKB RPC. This file exists only so the node can run
// behind an egress proxy.

import http from 'node:http'

const PORT = Number(process.env.RELAY_PORT ?? 8117)
const UPSTREAM = process.env.CKB_UPSTREAM ?? 'https://testnet.ckbapp.dev/'

const server = http.createServer(async (req, res) => {
  if (req.method !== 'POST') {
    res.writeHead(405, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'POST only' }))
    return
  }
  let raw = ''
  for await (const chunk of req) raw += chunk
  try {
    const upstream = await fetch(UPSTREAM, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: raw,
      signal: AbortSignal.timeout(60_000),
    })
    const text = await upstream.text()
    res.writeHead(upstream.status, { 'Content-Type': 'application/json' })
    res.end(text)
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32000, message: `Upstream unreachable: ${err.message}` },
      }),
    )
  }
})

server.listen(PORT, () => {
  console.log(`CKB relay listening on http://127.0.0.1:${PORT} -> ${UPSTREAM}`)
})
