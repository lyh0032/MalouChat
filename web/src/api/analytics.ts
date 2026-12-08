import { http } from './http'
import type { ApiResponse } from '../types/api'

export const analyticsEvents = ['auth_page_view','architecture_page_view','guest_login_success'] as const
export type AnalyticsEvent = typeof analyticsEvents[number]
export type AnalyticsRow = {
  id: string; event: AnalyticsEvent; visitorId: string | null; userId: string | null;
  ip: string | null; deviceType: string; os: string | null; osVersion: string | null;
  browser: string | null; browserVersion: string | null; path: string | null;
  metadata: {guestCreated?: boolean} | null; createdAt: string
}
type Count = {event: AnalyticsEvent; count: number}
export type AnalyticsData = {
  counts: Count[]; unique: Count[]; dates: (Count & {day:string})[];
  devices: {name:string; count:number}[]; os: {name:string; count:number}[];
  total: number; rows: AnalyticsRow[]
}
export async function loadAnalytics(params: Record<string, unknown>, signal: AbortSignal) {
  return (await http.get<ApiResponse<AnalyticsData>>('/analytics/admin', {params,signal,suppressToast:true})).data.data
}
