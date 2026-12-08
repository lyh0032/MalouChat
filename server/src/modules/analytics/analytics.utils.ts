import { isIP } from 'node:net'
import { timingSafeEqual } from 'node:crypto'
import type { Request } from 'express'

export function normalizeIp(value?: string | null) {
  const ip = value?.trim().replace(/^::ffff:/i, '')
  return ip && isIP(ip) ? ip : null
}

export function getClientIp(req: Request): string | null {
  // Never trust a browser-supplied forwarding chain. The web proxy overwrites
  // these custom headers; the shared secret authenticates that proxy.
  const secret = process.env.ANALYTICS_PROXY_SECRET
  const supplied = req.get('x-analytics-proxy-secret')
  if (secret && supplied && Buffer.byteLength(secret) === Buffer.byteLength(supplied) &&
      timingSafeEqual(Buffer.from(secret), Buffer.from(supplied))) {
    return normalizeIp(req.get('x-analytics-client-ip'))
  }
  // Railway's public HTTP ingress overwrites X-Real-IP. Behind the web
  // proxy it reports the proxy, so do not mislabel it as a visitor.
  if (req.get('x-analytics-client-ip') !== undefined) return null
  if (process.env.RAILWAY_ENVIRONMENT_ID) return normalizeIp(req.get('x-real-ip'))
  return normalizeIp(req.socket.remoteAddress)
}

// Bounded, deliberately coarse UA parsing; unknown values stay unknown.
export function parseDevice(raw: string) {
  const ua = raw.slice(0, 1024)
  const ios = /(?:iPhone|iPad|iPod).*?OS ([\d_]+)/i.exec(ua)
  const android = /Android\s*([\d.]+)?/i.exec(ua)
  const windows = /Windows NT ([\d.]+)/i.exec(ua)
  const mac = /Mac OS X[ /]([\d_.]+)/i.exec(ua)
  const tablet = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) || /Macintosh.*Mobile/i.test(ua)
  const mobile = /Mobile|iPhone|iPod|Windows Phone/i.test(ua)
  const os = ios || /Macintosh.*Mobile/i.test(ua) ? 'iOS' : android ? 'Android' : windows ? 'Windows' : mac ? 'macOS' : /CrOS/i.test(ua) ? 'ChromeOS' : /Linux/i.test(ua) ? 'Linux' : null
  const osVersion = (os === 'iOS' ? ios?.[1] : os === 'Android' ? android?.[1] : os === 'Windows' ? windows?.[1] : os === 'macOS' ? mac?.[1] : undefined)?.replace(/_/g, '.') ?? null
  const patterns: [string, RegExp][] = [
    ['Edge', /(?:Edg|EdgiOS|EdgA|Edge)\/([\d.]+)/i], ['Opera', /(?:OPR|Opera)\/([\d.]+)/i],
    ['Samsung Internet', /SamsungBrowser\/([\d.]+)/i], ['WeChat', /MicroMessenger\/([\d.]+)/i],
    ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/i], ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/i],
    ['Safari', /Version\/([\d.]+).*Safari/i]
  ]
  const match = patterns.map(([name, re]) => ({name, version: re.exec(ua)?.[1]})).find(x => x.version)
  return { deviceType: tablet ? 'tablet' : mobile ? 'mobile' : os ? 'desktop' : 'unknown',
    os, osVersion, browser: match?.name ?? null, browserVersion: match?.version ?? null }
}
