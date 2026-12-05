/**
 * The model the in-app assistant uses, and what it costs.
 * Source: https://platform.claude.com/docs/en/about-claude/pricing (checked 2026-12-05).
 * Claude Haiku 5.5 is the lowest-cost current model: $0.10 per million input
 * tokens and $0.50 per million output tokens for prompts up to 100,000 tokens.
 * Our prompts are a few thousand tokens at most, so the higher long-prompt rate never applies.
 */
export const MODEL = 'claude-haiku-5-5'
export const PRICE_PER_MTOK = { input: 0.1, output: 0.5 }

export const costUsd = (inputTokens: number, outputTokens: number) => (inputTokens * PRICE_PER_MTOK.input + outputTokens * PRICE_PER_MTOK.output) / 1_000_000
