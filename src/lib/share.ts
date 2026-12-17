import { getNodeUrl } from './store'
import type { Asset, PaymentLink } from './types'

/**
 * Seller-signed shareable payment links (v2).
 *
 * The seller browser generates an ECDSA P-256 keypair once. The private key
 * stays in IndexedDB as a non-extractable CryptoKey; only the public key is
 * placed in the URL. The link id is bound to that public key and a random
 * nonce (`link_<sha256(pubkey.nonce)[:32]>_<nonce>`), and every payload field
 * that can affect payment (id, name, price, asset, description, active flag
 * and node URL) is signed. Editing `?d=` therefore fails verification, and
 * replacing the key/signature also fails because the derived id no longer
 * matches the id in the path. Unsigned v1 payloads are rejected: sellers
 * must re-share a newly created signed link.
 */
interface PublicKeyJwk { x: string; y: string }
interface UnsignedPayload {
  v: 2
  id: string
  name: string
  price: number
  asset: Asset
  description: string
  createdAt: number
  active: boolean
  node?: string
  pub: PublicKeyJwk
}
interface SharePayload extends UnsignedPayload { sig: string }

const DB_NAME = 'fibertill-seller-key'
const STORE = 'keys'
const KEY_ID = 'signing-key-v1'

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  bytes.forEach((b) => { binary += String.fromCharCode(b) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function base64UrlToBytes(encoded: string): Uint8Array {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const binary = atob(padded)
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}
function toBase64Url(text: string): string {
  return bytesToBase64Url(new TextEncoder().encode(text))
}
function fromBase64Url(encoded: string): string {
  return new TextDecoder().decode(base64UrlToBytes(encoded))
}
function canonical(payload: UnsignedPayload): string {
  // Fixed field order; proxy.mjs reconstructs exactly this object.
  return JSON.stringify({
    v: payload.v, id: payload.id, name: payload.name, price: payload.price,
    asset: payload.asset, description: payload.description,
    createdAt: payload.createdAt, active: payload.active,
    ...(payload.node ? { node: payload.node } : {}),
    pub: { x: payload.pub.x, y: payload.pub.y },
  })
}
async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export async function deriveLinkId(pub: PublicKeyJwk, nonce: string): Promise<string> {
  return `link_${(await sha256Hex(`${pub.x}.${pub.y}.${nonce}`)).slice(0, 32)}_${nonce}`
}
async function idMatchesPublicKey(id: string, pub: PublicKeyJwk): Promise<boolean> {
  const match = /^link_([0-9a-f]{32})_([A-Za-z0-9_-]{16,64})$/.exec(id)
  return !!match && (await deriveLinkId(pub, match[2])) === id
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function idbGet(): Promise<CryptoKeyPair | undefined> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).get(KEY_ID)
    req.onsuccess = () => resolve(req.result as CryptoKeyPair | undefined)
    req.onerror = () => reject(req.error)
  })
}
async function idbPut(pair: CryptoKeyPair): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(pair, KEY_ID)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}
let cachedPair: Promise<CryptoKeyPair> | null = null
function sellerKeyPair(): Promise<CryptoKeyPair> {
  cachedPair ??= (async () => {
    const existing = await idbGet().catch(() => undefined)
    if (existing?.privateKey && existing?.publicKey) return existing
    const pair = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'],
    )
    await idbPut(pair)
    return pair
  })()
  return cachedPair
}
async function sellerPublicJwk(): Promise<PublicKeyJwk> {
  const pair = await sellerKeyPair()
  const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey)
  if (!jwk.x || !jwk.y) throw new Error('Could not export seller public key')
  return { x: jwk.x, y: jwk.y }
}

/** Create an id cryptographically bound to this seller browser's public key. */
export async function createSignedLinkId(): Promise<string> {
  const nonce = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(16)))
  return deriveLinkId(await sellerPublicJwk(), nonce)
}

export async function encodeLink(link: PaymentLink): Promise<string> {
  const pub = await sellerPublicJwk()
  if (!(await idMatchesPublicKey(link.id, pub))) {
    throw new Error('This is a legacy unsigned link. Create a new signed link to share it.')
  }
  const node = getNodeUrl()
  const unsigned: UnsignedPayload = {
    v: 2, id: link.id, name: link.name, price: link.price, asset: link.asset,
    description: link.description, createdAt: link.createdAt, active: link.active,
    ...(node ? { node } : {}), pub,
  }
  const pair = await sellerKeyPair()
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey,
    new TextEncoder().encode(canonical(unsigned)),
  )
  const payload: SharePayload = { ...unsigned, sig: bytesToBase64Url(new Uint8Array(signature)) }
  return toBase64Url(JSON.stringify(payload))
}

export interface DecodedLink { link: PaymentLink; nodeUrl: string | null; signedPayload: string }
export type DecodeResult =
  | { ok: true; value: DecodedLink }
  | { ok: false; reason: 'missing' | 'unsigned' | 'invalid' }

export async function decodeLink(encoded: string | null): Promise<DecodeResult> {
  if (!encoded) return { ok: false, reason: 'missing' }
  try {
    const payload = JSON.parse(fromBase64Url(encoded)) as Partial<SharePayload>
    if (payload.v !== 2) return { ok: false, reason: 'unsigned' }
    if (
      typeof payload.id !== 'string' || typeof payload.name !== 'string' ||
      !payload.name.trim() || payload.name.length > 200 ||
      typeof payload.price !== 'number' || !Number.isFinite(payload.price) || payload.price <= 0 ||
      (payload.asset !== 'CKB' && payload.asset !== 'RUSD') ||
      typeof payload.description !== 'string' || payload.description.length > 1000 ||
      typeof payload.createdAt !== 'number' || typeof payload.active !== 'boolean' ||
      typeof payload.pub?.x !== 'string' || typeof payload.pub?.y !== 'string' ||
      typeof payload.sig !== 'string' ||
      (payload.node !== undefined && (typeof payload.node !== 'string' || !/^https?:\/\//.test(payload.node)))
    ) return { ok: false, reason: 'invalid' }

    const unsigned = payload as UnsignedPayload
    if (!(await idMatchesPublicKey(unsigned.id, unsigned.pub))) return { ok: false, reason: 'invalid' }
    const publicKey = await crypto.subtle.importKey(
      'jwk', { kty: 'EC', crv: 'P-256', x: unsigned.pub.x, y: unsigned.pub.y, ext: true },
      { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'],
    )
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' }, publicKey,
      base64UrlToBytes(payload.sig) as BufferSource,
      new TextEncoder().encode(canonical(unsigned)),
    )
    if (!valid) return { ok: false, reason: 'invalid' }
    return {
      ok: true,
      value: {
        link: {
          id: unsigned.id, name: unsigned.name, price: unsigned.price, asset: unsigned.asset,
          description: unsigned.description, createdAt: unsigned.createdAt, active: unsigned.active,
        },
        nodeUrl: unsigned.node ?? null,
        signedPayload: encoded,
      },
    }
  } catch {
    return { ok: false, reason: 'invalid' }
  }
}

export async function payPath(link: PaymentLink): Promise<string> {
  return `/pay/${link.id}?d=${await encodeLink(link)}`
}
export async function payUrl(link: PaymentLink): Promise<string> {
  return `${window.location.origin}${window.location.pathname}#${await payPath(link)}`
}
