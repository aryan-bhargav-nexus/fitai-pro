import type { SignalSeverity, SignalType } from '@/lib/signals/types'
import type { PriorityLevel } from './config'

export type WorkflowStatus = 'unreviewed' | 'acknowledged' | 'actioned' | 'dismissed'

// A minimal, display-safe view of one active signal — never raw JSON, never
// a database id exposed further than this shape requires.
export interface SignalSummary {
  id: string
  signalType: SignalType
  severity: SignalSeverity
  confidence: number | null
  firstDetectedAt: string
  lastDetectedAt: string
  detectionCount: number
  metadata: Record<string, unknown>
}

export interface MemberSignalGroup {
  memberId: string
  signals: SignalSummary[]
}

export interface RecommendedAction {
  signalType: SignalType
  text: string
}

export interface IntelligenceFeedItem {
  memberId: string
  memberName: string
  priorityScore: number
  priorityLevel: PriorityLevel
  activeSignalCount: number
  primarySignalType: SignalType
  primaryReason: string
  primaryEvidence: string
  secondarySignals: { signalType: SignalType; evidence: string }[]
  recommendedActions: RecommendedAction[]
  workflowStatus: WorkflowStatus
  workflowSignalId: string | null // the signal the current workflow status/actions apply to
  actedBy: string | null
  actedAt: string | null
  note: string | null
  firstDetectedAt: string
  lastChangedAt: string
  escalated: boolean
}

export interface FeedFilters {
  priority?: PriorityLevel
  signalType?: SignalType
  workflowStatus?: WorkflowStatus
  search?: string
  limit?: number
  offset?: number
}

export interface FeedSummary {
  needsAttention: number
  highPriority: number
  unreviewed: number
  positiveProgress: number
}

export interface IntelligenceFeedResult {
  attention: IntelligenceFeedItem[]
  positive: IntelligenceFeedItem[]
  summary: FeedSummary
  total: number
}
