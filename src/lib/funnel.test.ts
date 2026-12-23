import { describe, expect, it } from 'vitest'
import { assemble, carryOver, freeSlug, homeStages, LIMITS, parseSteps, search, SEED, slugify, type Funnel, type Skill } from './funnel'
import type { SkillNode } from './types'

const skill = (id: string, stage_id: string, slug: string, level: number, at: string | null = null): Skill => ({ id, stage_id, slug, name: slug, description: '', level, level_updated_at: at, sort: 0, framework_id: null, lines: [], notes: [] })
const f: Funnel = {
  frameworks: [],
  stages: [
    { id: 'a', slug: 'discovery', name: 'Discovery', purpose: '', position: 3 },
    { id: 'b', slug: 'objections', name: 'Objections', purpose: '', position: 5 },
  ],
  skills: [skill('1', 'b', 'price', 2, '2026-12-02'), skill('2', 'b', 'trust', 0), skill('3', 'a', 'open-questions', 1, '2026-12-01'), skill('4', 'a', 'listening', 1, '2026-11-01'), skill('5', 'a', 'pain', 5)],
}

describe('seed', () => {
  it('has seven stages and 23 skills, each with a sentence and 2 to 3 lines within limits', () => {
    expect(SEED.map((s) => s.slug)).toEqual(['opening', 'rapport', 'discovery', 'pitch', 'objections', 'close', 'follow-up'])
    const skills = SEED.flatMap((s) => s.skills)
    expect(skills).toHaveLength(23)
    for (const s of SEED) expect(new Set(s.skills.map((k) => k.slug)).size).toBe(s.skills.length)
    for (const k of skills) {
      expect(k.slug).toMatch(/^[a-z0-9-]{1,48}$/)
      expect(k.description.length).toBeGreaterThan(10)
      expect(k.description.length).toBeLessThanOrEqual(LIMITS.description)
      expect(k.lines.length).toBeGreaterThanOrEqual(2)
      expect(k.lines.length).toBeLessThanOrEqual(3)
      for (const l of k.lines) expect(l.length).toBeLessThanOrEqual(LIMITS.line)
    }
  })
})

describe('ids and rows', () => {
  it('makes slugs', () => {
    expect(slugify('“Let me think about it”')).toBe('let-me-think-about-it')
    expect(slugify('  ')).toBe('skill')
    expect(freeSlug(f, 'b', 'Price')).toBe('price-2')
    expect(freeSlug(f, 'b', 'Price', '1')).toBe('price')
  })
  it('assembles rows, lines in order and notes newest first', () => {
    const out = assemble(
      [{ id: 'a', slug: 'close', name: 'Close', purpose: 'Ask.', position: '6' }],
      [{ id: 'k', stage_id: 'a', slug: 'x', name: 'X', description: null, level: '2', level_updated_at: null, sort: 0 }],
      [{ id: 'l2', skill_id: 'k', text: 'two', sort: 1 }, { id: 'l1', skill_id: 'k', text: 'one', sort: 0 }],
      [{ id: 'n1', skill_id: 'k', text: 'old', noted_on: '2026-12-01', created_at: '2026-12-01T10:00:00Z' }, { id: 'n2', skill_id: 'k', text: 'new', noted_on: '2026-12-05', created_at: '2026-12-05T10:00:00Z' }],
    )
    expect(out.skills[0]).toMatchObject({ level: 2, description: '' })
    expect(out.skills[0].lines.map((l) => l.text)).toEqual(['one', 'two'])
    expect(out.skills[0].notes.map((n) => n.text)).toEqual(['new', 'old'])
  })
})

describe('finding things', () => {
  const g: Funnel = {
    stages: f.stages,
    frameworks: [{ id: 'fw', name: 'LAER', description: '', steps: ['Listen', 'Acknowledge the price worry'] }],
    skills: [
      { ...skill('p', 'b', 'price', 0), name: 'Price', framework_id: 'fw', lines: [{ id: 'l', text: 'What were you expecting it to be?', sort: 0 }], notes: [{ id: 'n', text: 'Dana said it’s too expensive', noted_on: '2026-12-01', created_at: '' }] },
      { ...skill('q', 'a', 'q', 0), name: 'Open questions', description: 'Ask about price early' },
    ],
  }
  it('puts objections first', () => expect(homeStages(g).map((s) => s.slug)).toEqual(['objections', 'discovery']))
  it('returns nothing for an empty search', () => expect(search(g, '  ')).toEqual([]))
  it('ranks title matches first and covers frameworks', () => {
    expect(search(g, 'PRICE').map((h) => h.id)).toEqual(['p', 'q', 'fw'])
  })
  it('previews the matching note and ignores apostrophes', () => {
    expect(search(g, 'its expensive')).toEqual([{ kind: 'topic', id: 'p', title: 'Price', where: 'Note', text: 'Dana said it’s too expensive' }])
  })
  it('needs every word, but in any part', () => {
    expect(search(g, 'expecting dana').map((h) => h.id)).toEqual(['p'])
    expect(search(g, 'expecting sofa')).toEqual([])
  })
  it('finds topics by their framework', () => expect(search(g, 'laer').map((h) => h.id)).toEqual(['fw', 'p']))
  it('reads steps typed one per line', () => {
    expect(parseSteps('1. Listen\n\n2) Agree\n- Ask why\n  3 options\n')).toEqual(['Listen', 'Agree', 'Ask why', '3 options'])
    expect(parseSteps(Array(30).fill('x').join('\n'))).toHaveLength(LIMITS.steps)
  })
})

describe('carrying over the old skill tree', () => {
  const node = (id: string, parent_id: string | null, name: string, description: string, status: SkillNode['status'] = 'locked', sort = 0): SkillNode => ({ id, parent_id, name, description, status, sort })
  const root = node('r', null, 'In-Person Sales', 'Selling face to face, from first hello to signed deal.', 'in_progress')
  it('drops untouched starter nodes, which are now the stages', () => {
    expect(
      carryOver([
        root,
        node('1', 'r', 'Opening', 'Start a conversation with a stranger and earn the next minute.'),
        node('2', 'r', 'Building rapport', 'Find common ground and make the other person feel heard.'),
        node('3', 'r', 'Handling objections', 'Stay calm, find the real concern, and answer it.'),
        node('4', 'r', 'Closing', 'Ask for the decision clearly and at the right moment.'),
      ]),
    ).toEqual([])
  })
  it('keeps anything edited or added, in the matching stage', () => {
    const out = carryOver([
      root,
      node('1', 'r', 'Opening', 'Start a conversation with a stranger and earn the next minute.', 'done'),
      node('3', 'r', 'Handling objections', 'My own words about objections.'),
      node('4', 'r', 'Closing', 'Ask for the decision clearly and at the right moment.'),
      node('5', '4', 'Follow-ups', 'Check back within two days.', 'in_progress'),
      node('6', '4', 'The handshake', ''),
      node('7', null, 'Public speaking', 'Talks.'),
    ])
    expect(out).toEqual([
      { stage: 'opening', name: 'Opening', description: 'Start a conversation with a stranger and earn the next minute.', level: 4 },
      { stage: 'objections', name: 'Handling objections', description: 'My own words about objections.', level: 0 },
      { stage: 'follow-up', name: 'Follow-ups', description: 'Check back within two days.', level: 1 },
      { stage: 'close', name: 'The handshake', description: '', level: 0 },
      { stage: 'opening', name: 'Public speaking', description: 'Talks.', level: 0 },
    ])
  })
})
