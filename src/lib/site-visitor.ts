/**
 * Who the VISITOR is, told to the Core in a way it can believe (api#1294).
 *
 * The Core's public blog routes are called by this server, not by the browser,
 * so every visitor of every editorial site arrived from this process's single
 * address and they all shared one newsletter ceiling and one read ceiling. The
 * Core will not believe an `X-Forwarded-For` (anyone can write one), so this
 * server SIGNS what it declares:
 *
 *   X-Site-Visitor-IP / -Timestamp / -Signature
 *   signature = hex(HMAC-SHA256(SITE_VISITOR_SIGNING_SECRET,
 *                   "v1\n<METHOD>\n<path>\n<unix seconds>\n<ip>"))
 *
 * mirrored in `1platform-api/app/core/site_visitor.py`. Without the secret (or
 * with one under 32 characters) nothing is declared and the Core counts as it
 * always did.
 *
 * The ADDRESS is never what the browser wrote. The chain that reaches this
 * process is
 *
 *   browser → Cloudflare → front door nginx → this container's nginx → Node
 *
 * and every hop of ours appends the address that connected to it, so the
 * header Node sees is `[forged…,] <visitor as Cloudflare saw it>, <edge>,
 * <front door>`. The walk below is the Core's (`client_address.resolve_client_ip`)
 * minus the peer check: Node listens on 127.0.0.1 inside the container
 * (`deploy/docker/entrypoint.sh`), so its only peer is our own nginx, and
 * Astro's `clientAddress` cannot stand in for it — with `allowedDomains` set it
 * becomes the FIRST, forgeable entry. Right to left: skip our hops (loopback,
 * private, and `SITE_TRUSTED_PROXY_CIDRS` — the front door), skip EXACTLY ONE
 * Cloudflare edge, take the next entry. Anything that does not parse ⇒ no
 * visitor, i.e. the Core's old behaviour, never a guess.
 */

import { AsyncLocalStorage } from 'node:async_hooks'
import { createHmac } from 'node:crypto'
import { BlockList, isIP } from 'node:net'

/** Mirrors `1platform-api/app/core/data/private_proxy_hops.txt`. */
const PRIVATE_HOPS = ['127.0.0.0/8', '::1/128', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', 'fd00::/8']

/**
 * Cloudflare's published edges, trusted as ONE intermediate hop. Mirrors
 * `1platform-api/app/core/data/cloudflare_ips.txt` (fetched 2026-09-29). A range
 * missing here only makes a visitor behind it count as the edge (a coarser
 * bucket), never as a forged value.
 */
const CLOUDFLARE_RANGES = [
  '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18',
  '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17',
  '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
  '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32',
  '2a06:98c0::/29', '2c0f:f248::/32',
]

export const MIN_SECRET_LENGTH = 32

function blockList(cidrs: readonly string[]): BlockList {
  const list = new BlockList()
  for (const cidr of cidrs) {
    const [network, bits] = cidr.split('/')
    const family = isIP(network)
    const prefix = Number(bits)
    if (!family || !Number.isInteger(prefix)) continue
    list.addSubnet(network, prefix, family === 6 ? 'ipv6' : 'ipv4')
  }
  return list
}

/** `SITE_TRUSTED_PROXY_CIDRS`: comma-separated or a JSON list. Too broad ⇒ dropped. */
export function configuredTrustedCidrs(raw: string | undefined): string[] {
  if (!raw || !raw.trim()) return []
  let values: unknown
  try {
    values = raw.trim().startsWith('[') ? JSON.parse(raw) : raw.split(',')
  } catch {
    return []
  }
  if (!Array.isArray(values)) return []
  return values
    .map((v) => String(v).trim())
    .filter((cidr) => {
      const [network, bits] = cidr.split('/')
      const family = isIP(network)
      const prefix = Number(bits)
      // The Core's floor: broader than /16 (v4) or /32 (v6) is "believe most of the internet".
      return !!family && Number.isInteger(prefix) && prefix >= (family === 6 ? 32 : 16) && prefix <= (family === 6 ? 128 : 32)
    })
}

/** An address without port or brackets, IPv4-mapped IPv6 unwrapped, or null. */
export function parseAddress(value: string | undefined): string | null {
  if (!value) return null
  let v = value.trim()
  if (v.startsWith('[') && v.includes(']')) v = v.slice(1, v.indexOf(']'))
  else if (v.split(':').length === 2) v = v.split(':')[0]
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(v)
  if (mapped) v = mapped[1]
  return isIP(v) ? v : null
}

function inList(list: BlockList, address: string): boolean {
  return list.check(address, isIP(address) === 6 ? 'ipv6' : 'ipv4')
}

/** Pure core of the walk (see the module comment). */
export function resolveVisitor(forwardedFor: string | null | undefined, trustedCidrs: readonly string[]): string | null {
  const ours = blockList([...PRIVATE_HOPS, ...trustedCidrs])
  const edges = blockList(CLOUDFLARE_RANGES)
  const entries = (forwardedFor ?? '').split(',')
  let i = entries.length - 1
  while (i >= 0) {
    const hop = parseAddress(entries[i])
    if (hop === null) return null
    if (!inList(ours, hop)) break
    i -= 1
  }
  if (i < 0) return null
  const hop = parseAddress(entries[i])
  if (hop === null) return null
  if (inList(edges, hop)) {
    if (i === 0) return hop
    return parseAddress(entries[i - 1]) ?? hop
  }
  return hop
}

export function visitorFromHeaders(headers: Headers): string | null {
  const env = typeof process !== 'undefined' ? process.env : undefined
  return resolveVisitor(headers.get('x-forwarded-for'), configuredTrustedCidrs(env?.SITE_TRUSTED_PROXY_CIDRS))
}

const current = new AsyncLocalStorage<string | null>()

/** Runs `fn` with `visitor` as the visitor of everything it asks the Core for. */
export function withVisitor<T>(visitor: string | null, fn: () => T): T {
  return current.run(visitor, fn)
}

export function currentVisitor(): string | null {
  return current.getStore() ?? null
}

function signingSecret(): string | null {
  const raw = (typeof process !== 'undefined' ? process.env?.SITE_VISITOR_SIGNING_SECRET : undefined)?.trim()
  return raw && raw.length >= MIN_SECRET_LENGTH ? raw : null
}

export function signVisitor(secret: string, method: string, path: string, timestamp: string, ip: string): string {
  return createHmac('sha256', secret).update(`v1\n${method.toUpperCase()}\n${path}\n${timestamp}\n${ip}`).digest('hex')
}

/**
 * The headers that declare this request's visitor to the Core for a call to
 * `url`, or `{}` — no secret, no visitor (a background refresh, a health probe).
 */
export function visitorHeaders(method: string, url: string, now = Date.now()): Record<string, string> {
  const secret = signingSecret()
  const ip = currentVisitor()
  if (!secret || !ip) return {}
  const timestamp = String(Math.floor(now / 1000))
  const path = new URL(url).pathname
  return {
    'x-site-visitor-ip': ip,
    'x-site-visitor-timestamp': timestamp,
    'x-site-visitor-signature': signVisitor(secret, method, path, timestamp, ip),
  }
}
