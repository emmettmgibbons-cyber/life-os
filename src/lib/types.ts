export type Holding = { id: string; ticker: string; shares: number; buy_date: string; buy_price: number }
export type IncomeKind = 'sale' | 'other'
export type Income = { id: string; amount: number; date: string; kind: IncomeKind; note: string }
export type SkillStatus = 'locked' | 'in_progress' | 'done'
export type SkillNode = { id: string; parent_id: string | null; name: string; description: string; status: SkillStatus; sort: number }

/** Small display labels the in-app AI is allowed to rename. */
export const LABEL_DEFAULTS = {
  portfolio: 'Portfolio',
  holdings: 'Holdings',
  income: 'Money made',
  skills: 'Sales funnel',
} as const
export type LabelKey = keyof typeof LABEL_DEFAULTS

export type Settings = {
  display_name: string
  ai_budget_usd: number
  labels: Partial<Record<LabelKey, string>>
  /** Dollars. null = no goal set; undefined = the column is not in the database yet. */
  savings_goal?: number | null
  legacy: LegacyData | null
}

/** Everything the earlier browser-only version stored, kept verbatim. */
export type LegacyData = { migrated_at: string; entries: { id?: string }[]; rules: unknown; settings: unknown; build: unknown }
