export type Asset = 'CKB' | 'RUSD'

export interface PaymentLink {
  id: string
  name: string
  /** Price in whole asset units (e.g. 5 = 5 CKB or 5 RUSD). */
  price: number
  asset: Asset
  description: string
  createdAt: number
  active: boolean
}

export type OrderStatus = 'Open' | 'Paid' | 'Expired'

export interface Order {
  id: string
  linkId: string
  linkName: string
  amount: number
  asset: Asset
  status: OrderStatus
  createdAt: number
  paidAt: number | null
  /** 0x payment hash returned by the Fiber node (real payments only). */
  paymentHash: string | null
  /** Bech32m invoice address (real payments only). */
  invoiceAddress: string | null
  /** True when the payment was simulated in demo mode — never a real payment. */
  demo: boolean
}

export const ASSET_LABEL: Record<Asset, string> = {
  CKB: 'CKB',
  RUSD: 'RUSD (stablecoin)',
}

export function formatPrice(amount: number, asset: Asset): string {
  return `${amount.toLocaleString('en-US', { maximumFractionDigits: 8 })} ${asset}`
}
