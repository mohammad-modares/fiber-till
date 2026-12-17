import { createHash, webcrypto } from 'node:crypto'

const RUSD_SCRIPT = {
  code_hash: '0x1142755a044bf2ee358cba9f2da187ce928c91cd4dc8692ded0337efa677d21a',
  hash_type: 'type',
  args: '0x878fcc6f1f08d48e87bb1c3b3d5083f23f8a39c5d5c764f253b55b998526439b',
}
function canonical(p) {
  return JSON.stringify({
    v: p.v, id: p.id, name: p.name, price: p.price, asset: p.asset,
    description: p.description, createdAt: p.createdAt, active: p.active,
    ...(p.node ? { node: p.node } : {}), pub: { x: p.pub.x, y: p.pub.y },
  })
}
function priceToHex(price) {
  const [whole, frac = ''] = price.toFixed(8).split('.')
  return `0x${(BigInt(whole) * 100000000n + BigInt(frac.padEnd(8, '0'))).toString(16)}`
}
/** A new_invoice is forwarded only for the exact seller-signed amount/asset. */
export async function verifySignedInvoice(encoded, params) {
  if (!encoded) return 'Missing seller-signed payment link'
  let p
  try { p = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) } catch { return 'Invalid signed payment link' }
  if (p.v !== 2 || !p.active || typeof p.price !== 'number' || !(p.price > 0) ||
      !['CKB', 'RUSD'].includes(p.asset) || typeof p.sig !== 'string' ||
      typeof p.pub?.x !== 'string' || typeof p.pub?.y !== 'string') return 'Invalid signed payment link'
  const match = /^link_([0-9a-f]{32})_([A-Za-z0-9_-]{16,64})$/.exec(p.id ?? '')
  const derived = match && `link_${createHash('sha256').update(`${p.pub.x}.${p.pub.y}.${match[2]}`).digest('hex').slice(0, 32)}_${match[2]}`
  if (derived !== p.id) return 'Payment link id does not match seller key'
  try {
    const key = await webcrypto.subtle.importKey('jwk',
      { kty: 'EC', crv: 'P-256', x: p.pub.x, y: p.pub.y, ext: true },
      { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    const ok = await webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key,
      Buffer.from(p.sig, 'base64url'), new TextEncoder().encode(canonical(p)))
    if (!ok) return 'Seller signature verification failed'
  } catch { return 'Seller signature verification failed' }
  const invoice = Array.isArray(params) ? params[0] : null
  if (!invoice || String(invoice.amount).toLowerCase() !== priceToHex(p.price)) {
    return 'Invoice amount does not match seller-signed price'
  }
  const script = invoice.udt_type_script
  if (p.asset === 'CKB' && script) return 'Invoice asset does not match seller-signed asset'
  if (p.asset === 'RUSD' && JSON.stringify(script) !== JSON.stringify(RUSD_SCRIPT)) {
    return 'Invoice asset does not match seller-signed asset'
  }
  return null
}

