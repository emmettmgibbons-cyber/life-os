import { createHighlighterCore, type GrammarState, type HighlighterCore, type ThemedToken, type ThemeRegistrationRaw } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import type { Lang } from './vfs'

/** Vesper-style: warm keywords, mint strings, gray calls, white names. No blue. */
export const SYNTAX = {
  keyword: '#ffc799',
  string: '#99ffe4',
  fn: '#a0a0a0',
  variable: '#ffffff',
  comment: '#505050',
  error: '#ff6464',
  rare: '#ddbfff',
  text: '#ededed',
}

const theme: ThemeRegistrationRaw = {
  name: 'life-os-vesper',
  type: 'dark',
  settings: [
    { settings: { foreground: SYNTAX.text, background: '#101010' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: SYNTAX.comment, fontStyle: 'italic' } },
    { scope: ['string', 'string.template', 'punctuation.definition.string', 'string.quoted', 'string.regexp'], settings: { foreground: SYNTAX.string } },
    {
      scope: [
        'keyword',
        'storage',
        'storage.type',
        'storage.modifier',
        'constant',
        'constant.numeric',
        'constant.language',
        'variable.language',
        'entity.name.type',
        'entity.name.class',
        'support.type',
        'support.class',
        'support.class.component',
        'entity.other.inherited-class',
        'keyword.control',
        'keyword.other.unit',
        'constant.other.color',
        'entity.name.tag.css',
        'entity.other.attribute-name.class.css',
        'support.constant',
      ],
      settings: { foreground: SYNTAX.keyword },
    },
    {
      scope: ['entity.name.function', 'support.function', 'meta.function-call', 'keyword.operator', 'punctuation', 'meta.brace', 'entity.name.tag', 'punctuation.definition.tag'],
      settings: { foreground: SYNTAX.fn },
    },
    {
      scope: ['variable', 'variable.other', 'variable.parameter', 'meta.definition.variable', 'support.variable', 'variable.other.property', 'variable.other.object', 'meta.object-literal.key', 'support.type.property-name.json'],
      settings: { foreground: SYNTAX.variable },
    },
    { scope: ['support.type.property-name.css', 'support.type.vendored.property-name.css'], settings: { foreground: SYNTAX.fn } },
    { scope: ['entity.other.attribute-name', 'meta.decorator', 'keyword.other.important'], settings: { foreground: SYNTAX.rare } },
    { scope: ['invalid', 'invalid.illegal'], settings: { foreground: SYNTAX.error } },
  ],
}

let hl: Promise<HighlighterCore> | null = null
export function highlighter() {
  hl ??= createHighlighterCore({
    themes: [theme],
    langs: [import('shiki/langs/tsx.mjs'), import('shiki/langs/typescript.mjs'), import('shiki/langs/css.mjs'), import('shiki/langs/json.mjs')],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  })
  return hl
}

export type Tok = { t: string; c?: string; i?: boolean }

const THEME = 'life-os-vesper'
const conv = (line: ThemedToken[]): Tok[] =>
  line.map((tk) => ({ t: tk.content, c: tk.color?.toLowerCase() === SYNTAX.text ? undefined : tk.color, i: !!tk.fontStyle && (tk.fontStyle & 1) === 1 }))
const plain = (l: string): Tok[] => [{ t: l }]

/**
 * Line-by-line tokenizer that keeps the grammar state at the start of every line,
 * so an edit only re-tokenizes from the changed line. A full pass runs in slices
 * when typing pauses, to settle multi-line constructs (comments, template strings).
 */
export class Tokenizer {
  private lines: string[] = []
  private toks: Tok[][] = []
  private starts: (GrammarState | undefined)[] = []
  private job = 0
  private lang: string
  constructor(
    private h: HighlighterCore,
    lang: Lang,
  ) {
    this.lang = lang === 'javascript' || lang === 'jsx' ? 'tsx' : lang
  }

  private run(from: number, to: number) {
    let st = this.starts[from]
    const end = Math.min(to, this.lines.length)
    for (let i = from; i < end; i++) {
      this.starts[i] = st
      try {
        const r = this.h.codeToTokensBase(this.lines[i], { lang: this.lang, theme: THEME, grammarState: st })
        this.toks[i] = conv(r[0] ?? [])
        st = this.h.getLastGrammarState(r) ?? st
      } catch {
        this.toks[i] = plain(this.lines[i])
      }
    }
    if (end < this.lines.length) this.starts[end] = st
    return end
  }

  /** Apply new text; returns tokens with only the edited region re-tokenized. */
  edit(lines: string[], window = 40): Tok[][] {
    const old = this.lines
    let a = 0
    while (a < old.length && a < lines.length && old[a] === lines[a]) a++
    let b = 0
    while (b < old.length - a && b < lines.length - a && old[old.length - 1 - b] === lines[lines.length - 1 - b]) b++
    const mid = lines.length - a - b
    this.toks = [...this.toks.slice(0, a), ...Array.from({ length: mid }, (_, k) => plain(lines[a + k])), ...this.toks.slice(old.length - b)]
    this.starts = [...this.starts.slice(0, a + 1), ...new Array(mid), ...this.starts.slice(old.length - b + 1)]
    this.lines = lines
    if (a < lines.length) this.run(a, a + mid + window)
    return this.toks.slice()
  }

  /** Re-tokenize everything in slices; calls back once with the settled result. */
  settle(done: (t: Tok[][]) => void, slice = 120) {
    const id = ++this.job
    let i = 0
    this.starts[0] = undefined
    const step = () => {
      if (id !== this.job) return
      i = this.run(i, i + slice)
      if (i < this.lines.length) setTimeout(step, 0)
      else done(this.toks.slice())
    }
    step()
  }
  cancel() {
    this.job++
  }
}
