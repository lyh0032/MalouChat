import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { apiBaseUrl } from '../api/http'

const STORAGE_KEY = 'malou-analytics-visitor'
let fallbackId: string | undefined

function createId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('')
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
}

export function getAnalyticsVisitorId(): string | undefined {
  try {
    fallbackId ??= createId()
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stored)) return stored
    localStorage.setItem(STORAGE_KEY, fallbackId)
  } catch { /* Storage/crypto can be unavailable. */ }
  return fallbackId
}

export function usePageAnalytics(event: 'auth_page_view' | 'architecture_page_view') {
  const { pathname, key } = useLocation()
  const last = useRef('')
  useEffect(() => {
    const navigation = key + ':' + pathname
    if (last.current === navigation) return
    last.current = navigation
    try {
      void fetch(apiBaseUrl + '/analytics/events', {
        method: 'POST', headers: {'Content-Type':'application/json'}, keepalive: true,
        body: JSON.stringify({id: createId(), event, path: pathname, visitorId: getAnalyticsVisitorId()})
      }).catch(() => {})
    } catch { /* Analytics must not affect navigation. */ }
  }, [event, pathname, key])
}
