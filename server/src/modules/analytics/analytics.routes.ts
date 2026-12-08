import { Router } from 'express'
import { authMiddleware } from '../../middlewares/auth'
import { adminMiddleware } from '../../middlewares/admin'
import { asyncHandler } from '../../utils/async-handler'
import { validate } from '../../middlewares/validate'
import { sendSuccess } from '../../utils/http'
import { pageEventSchema, querySchema } from './analytics.schema'
import { getAnalytics, recordAnalytics } from './analytics.service'
import { getClientIp } from './analytics.utils'

const router = Router()
const buckets = new Map<string, { count: number; expires: number }>()
const MAX_BUCKETS = 10000
router.post('/events', (req,res,next) => {
  const key = getClientIp(req) ?? 'unknown'
  const now = Date.now()
  if (buckets.size >= MAX_BUCKETS) {
    for (const [k,v] of buckets) if (v.expires <= now) buckets.delete(k)
  }
  const old = buckets.get(key)
  if (!old && buckets.size >= MAX_BUCKETS) { res.sendStatus(429); return }
  const bucket = old && old.expires > now ? old : {count:0, expires:now+60000}
  buckets.set(key,bucket)
  if (++bucket.count > 120) { res.sendStatus(429); return }
  next()
}, validate({body:pageEventSchema}), asyncHandler(async (req,res) => {
  await recordAnalytics(req, req.body)
  res.status(204).end()
}))
router.get('/admin', authMiddleware, adminMiddleware, asyncHandler(async (req,res) => {
  sendSuccess(res, await getAnalytics(querySchema.parse(req.query)))
}))
export { router as analyticsRouter }
