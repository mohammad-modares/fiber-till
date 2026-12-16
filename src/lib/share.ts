import { getNodeUrl } from './store'
import type { Asset, PaymentLink } from './types'

/**
 * Shareable payment links.
 *
 * The full link payload (product, price, asset, description — and the
 * seller's Fiber node URL when one is configured) is encoded into the URL
 * itself as base64url JSON in the `?d=` parameter of the hash route:
 *
 *   https://…/fiber-till/#/pay/link_abc?d=eyJ2IjoxLC…
 *
 * A buyer opening that URL in a fresh browser renders the checkout with no
 * localStorage from the seller. Old links without `?d=` still work in the
 * browser that created them (localStorage fallback in Checkout).
 */
interface SharePayload {
  v: 1
  id: string
  name: string
  price: number
  asset: Asset
  description: string
  createdAt: number
  active: boolean
  /** Seller Fiber node/proxy URL, only when configured (real mode). */
  node?: string
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  bytes.forEach((b) => {
    binary += String.fromCharCode(b)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(encoded: string): string {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function encodeLink(link: PaymentLink): string {
  const node = getNodeUrl()
  const payload: SharePayload = {
    v: 1,
    id: link.id,
    name: link.name,
    price: link.price,
    asset: link.asset,
    description: link.description,
    createdAt: link.createdAt,
    active: link.active,
    ...(node ? { node } : {}),
  }
  return toBase64Url(JSON.stringify(payload))
}

export interface DecodedLink {
  link: PaymentLink
  nodeUrl: string | null
}

export function decodeLink(encoded: string | null): DecodedLink | null {
  if (!encoded) return null
  try {
    const payload = JSON.parse(fromBase64Url(encoded)) as Partial<SharePayload>
    if (
      payload.v !== 1 ||
      typeof payload.id !== 'string' ||
      !payload.id ||
      typeof payload.name !== 'string' ||
      !payload.name.trim() ||
      payload.name.length > 200 ||
      typeof payload.price !== 'number' ||
      !Number.isFinite(payload.price) ||
      payload.price <= 0 ||
      (payload.asset !== 'CKB' && payload.asset !== 'RUSD')
    ) {
      return null
    }
    return {
      link: {
        id: payload.id,
        name: payload.name,
        price: payload.price,
        asset: payload.asset,
        description:
          typeof payload.description === 'string'
            ? payload.description.slice(0, 1000)
            : '',
        createdAt:
          typeof payload.createdAt === 'number' ? payload.createdAt : Date.now(),
        active: payload.active !== false,
      },
      nodeUrl:
        typeof payload.node === 'string' && /^https?:\/\//.test(payload.node)
          ? payload.node
          : null,
    }
  } catch {
    return null
  }
}

/** In-app route for a link, payload included. */
export function payPath(link: PaymentLink): string {
  return `/pay/${link.id}?d=${encodeLink(link)}`
}

/** Absolute shareable URL for a link (copy/paste, QR codes). */
export function payUrl(link: PaymentLink): string {
  return `${window.location.origin}${window.location.pathname}#${payPath(link)}`
}
