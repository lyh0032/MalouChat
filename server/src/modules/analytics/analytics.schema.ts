import { z } from 'zod'

export const visitorIdSchema = z.string().uuid().optional()
export const pageEventSchema = z.object({
  id: z.string().uuid(),
  event: z.enum(['auth_page_view', 'architecture_page_view']),
  visitorId: visitorIdSchema,
  path: z.enum(['/login', '/register', '/architecture'])
}).strict().refine(x => (x.event === 'architecture_page_view') === (x.path === '/architecture'))

export const querySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  event: z.enum(['auth_page_view','architecture_page_view','guest_login_success']).optional(),
  deviceType: z.enum(['desktop','mobile','tablet','unknown']).optional(),
  search: z.string().trim().max(100).optional()
})
