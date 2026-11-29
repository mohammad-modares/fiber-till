import { ckbToShannonHex } from 'fiber-checkout'
import { getNodeUrl } from './store'
import type { Asset } from './types'

/**
 * Fiber connection config.
 *
 * - A Fiber node URL can be set in the Dashboard ("Fiber node" settings) or
 *   via the VITE_FIBER_NODE_URL build-time env var. When set, checkout uses
 *   the real `fiber-checkout` component against that node (through the thin
 *   proxy in server/proxy.mjs when running locally).
 * - When no node is configured (the hosted GitHub Pages demo), the app runs
 *   in DEMO MODE: payments are simulated in the browser and every simulated
 *   element is labelled as such. Demo mode never claims to be a real payment.
 */

export function configuredNodeUrl(): string {
  const stored = getNodeUrl()
  if (stored) return stored
  return import.meta.env.VITE_FIBER_NODE_URL ?? ''
}

export function isDemoMode(): boolean {
  return configuredNodeUrl() === ''
}

/** Price in whole units -> hex shannons (CKB and RUSD both use 8 decimals). */
export function amountToHex(amount: number): `0x${string}` {
  return ckbToShannonHex(amount) as `0x${string}`
}

export interface NodeTestResult {
  ok: boolean
  message: string
}

/**
 * Probe a Fiber node (or proxy) with a `get_invoice` call for a dummy hash.
 * Any JSON-RPC response — result or error — proves the endpoint answers.
 * A network failure means the node is unreachable.
 */
export async function testNodeConnection(nodeUrl: string): Promise<NodeTestResult> {
  const dummyHash = `0x${'00'.repeat(32)}`
  try {
    const res = await fetch(nodeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'get_invoice',
        params: [dummyHash],
      }),
    })
    const data = (await res.json()) as {
      result?: unknown
      error?: { message?: string }
    }
    if (data.error) {
      // "Invoice not found" etc. still means the node answered.
      return { ok: true, message: `Node answered (RPC error is expected for a dummy invoice): ${data.error.message ?? 'unknown error'}` }
    }
    return { ok: true, message: 'Node answered with a JSON-RPC result.' }
  } catch (err) {
    return {
      ok: false,
      message: `Could not reach ${nodeUrl}: ${err instanceof Error ? err.message : 'network error'}`,
    }
  }
}

/** Local node default used by the dev proxy (server/proxy.mjs). */
export const LOCAL_PROXY_URL = '/api/fiber-rpc'
export const LOCAL_NODE_URL = 'http://127.0.0.1:8227'

export type { Asset }
