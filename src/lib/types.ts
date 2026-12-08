export type Holding = { id: string; ticker: string; shares: number; buy_date: string; buy_price: number }
export type IncomeKind = 'sale' | 'other'
export type Income = { id: string; amount: number; date: string; kind: IncomeKind; note: string }

/** Small display labels, overridable per account. */
export const LABEL_DEFAULTS = {
  portfolio: 'Portfolio',
  holdings: 'Holdings',
  income: 'Money made',
} as const
export type LabelKey = keyof typeof LABEL_DEFAULTS

export type Settings = {
  display_name: string
  labels: Partial<Record<LabelKey, string>>
  /** Dollars. null = no goal set; undefined = the column is not in the database yet. */
  savings_goal?: number | null
  legacy: LegacyData | null
}

/** Everything the earlier browser-only version stored, kept verbatim. */
export type LegacyData = { migrated_at: string; entries: { id?: string }[]; rules: unknown; settings: unknown; build: unknown }
