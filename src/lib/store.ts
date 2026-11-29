import type { Order, PaymentLink } from './types'

const LINKS_KEY = 'fibertill:links:v1'
const ORDERS_KEY = 'fibertill:orders:v1'
const NODE_URL_KEY = 'fibertill:node-url:v1'

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function save(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value))
}

export function getLinks(): PaymentLink[] {
  return load<PaymentLink[]>(LINKS_KEY, [])
}

export function getLink(id: string): PaymentLink | undefined {
  return getLinks().find((l) => l.id === id)
}

export function saveLink(link: PaymentLink): void {
  const links = getLinks()
  const i = links.findIndex((l) => l.id === link.id)
  if (i >= 0) links[i] = link
  else links.unshift(link)
  save(LINKS_KEY, links)
}

export function deleteLink(id: string): void {
  save(
    LINKS_KEY,
    getLinks().filter((l) => l.id !== id),
  )
}

export function getOrders(): Order[] {
  return load<Order[]>(ORDERS_KEY, [])
}

export function getOrder(id: string): Order | undefined {
  return getOrders().find((o) => o.id === id)
}

export function getOrdersForLink(linkId: string): Order[] {
  return getOrders().filter((o) => o.linkId === linkId)
}

export function saveOrder(order: Order): void {
  const orders = getOrders()
  const i = orders.findIndex((o) => o.id === order.id)
  if (i >= 0) orders[i] = order
  else orders.unshift(order)
  save(ORDERS_KEY, orders)
}

/** Node URL the checkout should talk to (empty = demo mode). */
export function getNodeUrl(): string {
  return load<string>(NODE_URL_KEY, '') || ''
}

export function setNodeUrl(url: string): void {
  save(NODE_URL_KEY, url.trim())
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 8)}`
}

/** Seed two example links on first run so the demo is explorable. */
export function seedDemoData(): void {
  if (getLinks().length > 0) return
  const now = Date.now()
  const links: PaymentLink[] = [
    {
      id: 'link_demo_preset',
      name: 'Lightroom Preset Pack — "Golden Hour"',
      price: 5,
      asset: 'RUSD',
      description:
        '12 warm-tone presets for Lightroom Mobile & Desktop (.xmp + .dng). Delivered by email after payment.',
      createdAt: now - 1000 * 60 * 60 * 26,
      active: true,
    },
    {
      id: 'link_demo_template',
      name: 'Notion Freelancer OS Template',
      price: 120,
      asset: 'CKB',
      description:
        'A complete Notion system for freelancers: clients, invoices, and project tracking in one workspace.',
      createdAt: now - 1000 * 60 * 60 * 49,
      active: true,
    },
  ]
  save(LINKS_KEY, links)
  const orders: Order[] = [
    {
      id: 'order_demo_1',
      linkId: 'link_demo_preset',
      linkName: links[0].name,
      amount: 5,
      asset: 'RUSD',
      status: 'Paid',
      createdAt: now - 1000 * 60 * 60 * 25,
      paidAt: now - 1000 * 60 * 60 * 25 + 42000,
      paymentHash: null,
      invoiceAddress: null,
      demo: true,
    },
    {
      id: 'order_demo_2',
      linkId: 'link_demo_preset',
      linkName: links[0].name,
      amount: 5,
      asset: 'RUSD',
      status: 'Paid',
      createdAt: now - 1000 * 60 * 60 * 5,
      paidAt: now - 1000 * 60 * 60 * 5 + 38000,
      paymentHash: null,
      invoiceAddress: null,
      demo: true,
    },
    {
      id: 'order_demo_3',
      linkId: 'link_demo_template',
      linkName: links[1].name,
      amount: 120,
      asset: 'CKB',
      status: 'Open',
      createdAt: now - 1000 * 60 * 37,
      paidAt: null,
      paymentHash: null,
      invoiceAddress: null,
      demo: true,
    },
  ]
  save(ORDERS_KEY, orders)
}
