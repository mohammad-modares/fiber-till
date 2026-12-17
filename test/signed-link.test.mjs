import assert from 'node:assert/strict'
import { createHash, webcrypto } from 'node:crypto'
import test from 'node:test'
import { verifySignedInvoice } from '../server/signed-link.mjs'

const b64 = (x) => Buffer.from(x).toString('base64url')
async function signed(price = 5) {
  const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const pub = await webcrypto.subtle.exportKey('jwk', pair.publicKey)
  const nonce = b64(webcrypto.getRandomValues(new Uint8Array(16)))
  const id = `link_${createHash('sha256').update(`${pub.x}.${pub.y}.${nonce}`).digest('hex').slice(0, 32)}_${nonce}`
  const p = { v: 2, id, name: 'Ankara tote bag', price, asset: 'RUSD', description: '', createdAt: 1, active: true, pub: { x: pub.x, y: pub.y } }
  const sig = await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(JSON.stringify(p)))
  return { ...p, sig: b64(new Uint8Array(sig)) }
}
const invoice = (amount) => [{ amount, udt_type_script: {
  code_hash: '0x1142755a044bf2ee358cba9f2da187ce928c91cd4dc8692ded0337efa677d21a',
  hash_type: 'type', args: '0x878fcc6f1f08d48e87bb1c3b3d5083f23f8a39c5d5c764f253b55b998526439b',
} }]

test('accepts exact signed amount', async () => {
  const p = await signed()
  assert.equal(await verifySignedInvoice(b64(JSON.stringify(p)), invoice('0x1dcd6500')), null)
})
test('rejects edited 0.01 price', async () => {
  const p = await signed(); p.price = 0.01
  assert.match(await verifySignedInvoice(b64(JSON.stringify(p)), invoice('0xf4240')), /signature/)
})
test('rejects invoice amount mismatch', async () => {
  const p = await signed()
  assert.match(await verifySignedInvoice(b64(JSON.stringify(p)), invoice('0xf4240')), /amount/)
})
test('rejects unsigned v1 and missing payload', async () => {
  assert.match(await verifySignedInvoice(b64(JSON.stringify({ v: 1, price: 0.01 })), invoice('0xf4240')), /Invalid/)
  assert.match(await verifySignedInvoice(null, invoice('0xf4240')), /Missing/)
})
