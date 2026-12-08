CREATE TYPE "AnalyticsEventType" AS ENUM ('auth_page_view', 'architecture_page_view', 'guest_login_success');
CREATE TABLE "AnalyticsEvent" (
  "id" TEXT NOT NULL,
  "event" "AnalyticsEventType" NOT NULL,
  "visitorId" TEXT,
  "userId" TEXT,
  "ip" INET,
  "deviceType" TEXT NOT NULL,
  "os" TEXT,
  "osVersion" TEXT,
  "browser" TEXT,
  "browserVersion" TEXT,
  "path" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AnalyticsEvent_event_createdAt_idx" ON "AnalyticsEvent"("event", "createdAt");
CREATE INDEX "AnalyticsEvent_visitorId_createdAt_idx" ON "AnalyticsEvent"("visitorId", "createdAt");
CREATE INDEX "AnalyticsEvent_createdAt_idx" ON "AnalyticsEvent"("createdAt");
