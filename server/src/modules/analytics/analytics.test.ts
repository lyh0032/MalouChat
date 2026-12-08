import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Request } from 'express'
import { getClientIp, normalizeIp, parseDevice } from './analytics.utils'
import { pageEventSchema, querySchema } from './analytics.schema'

test('UA parsing distinguishes desktop, mobile, tablet and unknown', () => {
  assert.equal(parseDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36 Edg/131.0').browser, 'Edge')
  assert.equal(parseDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)').deviceType, 'desktop')
  assert.equal(parseDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) Version/17.3 Mobile/15E148 Safari/604.1').osVersion, '17.3')
  assert.equal(parseDevice('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile Safari/537.36').deviceType, 'mobile')
  assert.equal(parseDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/17.0 Mobile/15E148 Safari/605.1').deviceType, 'tablet')
  assert.equal(parseDevice('Mozilla/5.0 (Linux; Android 14; Tablet) Chrome/131.0 Safari/537.36').deviceType, 'tablet')
  assert.equal(parseDevice('').deviceType, 'unknown')
})

test('only authenticated proxy data is accepted; invalid IPs are rejected', () => {
  const oldSecret = process.env.ANALYTICS_PROXY_SECRET
  const oldRailway = process.env.RAILWAY_ENVIRONMENT_ID
  delete process.env.RAILWAY_ENVIRONMENT_ID
  process.env.ANALYTICS_PROXY_SECRET = 'test-secret'
  const req = (headers: Record<string,string>) => ({
    get: (key:string) => headers[key], socket: {remoteAddress:'::ffff:127.0.0.1'}
  }) as unknown as Request
  try {
    assert.equal(normalizeIp('2001:db8::1'), '2001:db8::1')
    assert.equal(normalizeIp('1.1.1.1, 2.2.2.2'), null)
    assert.equal(getClientIp(req({'x-forwarded-for':'1.1.1.1','x-real-ip':'1.1.1.1'})), '127.0.0.1')
    assert.equal(getClientIp(req({'x-analytics-client-ip':'1.1.1.1','x-analytics-proxy-secret':'wrong'})), null)
    assert.equal(getClientIp(req({'x-analytics-client-ip':'1.1.1.1','x-analytics-proxy-secret':'test-secret'})), '1.1.1.1')
    assert.equal(getClientIp(req({'x-analytics-client-ip':'not-ip','x-analytics-proxy-secret':'test-secret'})), null)
  } finally {
    if (oldSecret === undefined) delete process.env.ANALYTICS_PROXY_SECRET
    else process.env.ANALYTICS_PROXY_SECRET = oldSecret
    if (oldRailway === undefined) delete process.env.RAILWAY_ENVIRONMENT_ID
    else process.env.RAILWAY_ENVIRONMENT_ID = oldRailway
  }
})

test('public event schema rejects forged guest events, arbitrary paths and injected metadata', () => {
  const id = 'f09c19f4-aabc-4bae-a8b2-6c417334041d'
  assert.equal(pageEventSchema.safeParse({id,event:'auth_page_view',path:'/login'}).success,true)
  assert.equal(pageEventSchema.safeParse({id,event:'architecture_page_view',path:'/architecture'}).success,true)
  assert.equal(pageEventSchema.safeParse({id,event:'architecture_page_view',path:'/login'}).success,false)
  assert.equal(pageEventSchema.safeParse({id,event:'guest_login_success',path:'/login'}).success,false)
  assert.equal(pageEventSchema.safeParse({id,event:'auth_page_view',path:'/login',userId:'forged'}).success,false)
  assert.equal(querySchema.safeParse({days:'91',pageSize:'500'}).success,false)
  assert.equal(querySchema.parse({}).pageSize,20)
})
