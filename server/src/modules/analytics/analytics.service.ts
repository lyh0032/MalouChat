import type { Request } from 'express'
import { Prisma, type AnalyticsEventType } from '@prisma/client'
import { prisma } from '../../lib/prisma'
import { getClientIp, normalizeIp, parseDevice } from './analytics.utils'
import type { z } from 'zod'
import type { querySchema } from './analytics.schema'

type EventInput = {
  id?: string
  event: AnalyticsEventType
  visitorId?: string
  userId?: string
  path?: string
  metadata?: Prisma.InputJsonValue
}

export async function recordAnalytics(req: Request, input: EventInput) {
  try {
    const data = { ...input, createdAt: new Date(), ...parseDevice(req.get('user-agent') ?? ''), ip: getClientIp(req) }
    await prisma.analyticsEvent.create({ data })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return
    console.warn('[analytics] event write failed')
  }
}

// Rolling retention; no raw UA or credentials are stored.
export function startAnalyticsCleanup() {
  const clean = () => void prisma.analyticsEvent.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - 90 * 86400000) } }
  }).catch(() => console.warn('[analytics] cleanup failed'))
  clean()
  setInterval(clean, 86400000).unref()
}

export async function getAnalytics(query: z.infer<typeof querySchema>) {
  // Calendar days in China time, including today.
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
  const start = new Date(Date.parse(today + 'T00:00:00+08:00') - (query.days - 1) * 86400000)
  const base = { createdAt: { gte: start } }
  const where: Prisma.AnalyticsEventWhereInput = { ...base,
    ...(query.event ? { event: query.event } : {}),
    ...(query.deviceType ? { deviceType: query.deviceType } : {}),
    ...(query.search ? { OR: [
      { visitorId: { contains: query.search } },
      { userId: { contains: query.search } },
      { os: { contains: query.search, mode: 'insensitive' } },
      { browser: { contains: query.search, mode: 'insensitive' } },
      ...(normalizeIp(query.search) ? [{ ip: normalizeIp(query.search) }] : [])
    ] } : {})
  }
  const [counts, unique, dates, devices, os, total, rows] = await Promise.all([
    prisma.analyticsEvent.groupBy({ by: ['event'], where: base, _count: { _all: true } }),
    prisma.$queryRaw<{event: AnalyticsEventType; count: number}[]>`
      SELECT event, COUNT(DISTINCT CASE WHEN event = 'guest_login_success' THEN "userId" ELSE "visitorId" END)::int AS count
      FROM "AnalyticsEvent" WHERE "createdAt" >= ${start} GROUP BY event`,
    prisma.$queryRaw<{day:string; event:AnalyticsEventType; count:number}[]>`
      SELECT to_char("createdAt" + interval '8 hours', 'YYYY-MM-DD') AS day, event, COUNT(*)::int AS count
      FROM "AnalyticsEvent" WHERE "createdAt" >= ${start} GROUP BY 1, 2 ORDER BY 1`,
    prisma.analyticsEvent.groupBy({ by: ['deviceType'], where: base, _count: { _all: true } }),
    prisma.analyticsEvent.groupBy({ by: ['os'], where: base, _count: { _all: true } }),
    prisma.analyticsEvent.count({ where }),
    prisma.analyticsEvent.findMany({ where, orderBy: [{createdAt:'desc'}, {id:'desc'}], skip:(query.page-1)*query.pageSize, take:query.pageSize })
  ])
  return { counts: counts.map(x=>({event:x.event,count:x._count._all})), unique, dates,
    devices: devices.map(x=>({name:x.deviceType,count:x._count._all})),
    os: os.map(x=>({name:x.os ?? 'unknown',count:x._count._all})), total, rows }
}
