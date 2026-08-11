import { PostHog } from 'posthog-node'
import { logError } from '@/lib/error-logger'
import {
  sanitizeProps,
  type PostHogEventName,
  type AnalyticsErrorCategory,
} from '@/lib/events/posthogRegistry'

// The single, mandatory way Vytal server code sends a PostHog event. Never
// throws — analytics must not break the request it is instrumenting. No-ops
// cleanly if POSTHOG_API_KEY is unset (local/dev/CI default).

let client: PostHog | null | undefined

function getClient(): PostHog | null {
  if (client !== undefined) return client
  const key = process.env.POSTHOG_API_KEY
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com'
  if (!key) {
    client = null
    return client
  }
  client = new PostHog(key, { host, flushAt: 1, flushInterval: 0 })
  return client
}

export interface CaptureServerEventInput {
  event: PostHogEventName
  distinctId: string
  properties?: Record<string, unknown>
  groups?: { gym?: string }
}

export async function captureServerEvent(input: CaptureServerEventInput): Promise<void> {
  const ph = getClient()
  if (!ph || !input.distinctId) return

  try {
    ph.capture({
      distinctId: input.distinctId,
      event: input.event,
      properties: sanitizeProps(input.properties),
      groups: input.groups?.gym ? { gym: input.groups.gym } : undefined,
    })
  } catch (e) {
    await logError('analytics:capture', e, { severity: 'warning', context: { event: input.event } })
  }
}

export interface IdentifyServerInput {
  distinctId: string
  properties?: Record<string, unknown>
}

export async function identifyServer(input: IdentifyServerInput): Promise<void> {
  const ph = getClient()
  if (!ph || !input.distinctId) return

  try {
    ph.identify({ distinctId: input.distinctId, properties: sanitizeProps(input.properties) })
  } catch (e) {
    await logError('analytics:identify', e, { severity: 'warning', context: {} })
  }
}

export interface CaptureErrorEventInput {
  category: AnalyticsErrorCategory
  distinctId: string
  source: string
  properties?: Record<string, unknown>
}

export async function captureErrorEvent(input: CaptureErrorEventInput): Promise<void> {
  await captureServerEvent({
    event: 'Error Occurred',
    distinctId: input.distinctId,
    properties: {
      ...input.properties,
      error_category: input.category,
      error_source: input.source,
    },
  })
}

// Serverless functions can freeze/terminate before an async batch flush
// completes — call this at the end of short-lived contexts (webhooks) that
// captured an event, so it's guaranteed to actually send.
export async function flushAnalytics(): Promise<void> {
  const ph = getClient()
  if (!ph) return
  try {
    await ph.flush()
  } catch (e) {
    await logError('analytics:flush', e, { severity: 'warning', context: {} })
  }
}
