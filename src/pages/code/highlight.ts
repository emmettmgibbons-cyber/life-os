import { createHighlighterCore, type HighlighterCore, type ThemeRegistrationRaw } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import type { Lang } from './vfs'

/** Warm keywords (the app accent), mint strings, gray calls, white names. */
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
    { settings: { foreground: SYNTAX.text, background: '#0f0f11' } },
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
function highlighter() {
  hl ??= createHighlighterCore({
    themes: [theme],
    langs: [import('shiki/langs/tsx.mjs'), import('shiki/langs/typescript.mjs'), import('shiki/langs/css.mjs'), import('shiki/langs/json.mjs'), import('shiki/langs/sql.mjs'), import('shiki/langs/html.mjs')],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  })
  return hl
}

export type Tok = { t: string; c?: string; i?: boolean }

/** Colour a whole file. Returns one token list per line. */
export async function tokenize(text: string, lang: Lang): Promise<Tok[][]> {
  const h = await highlighter()
  return h.codeToTokensBase(text, { lang, theme: 'life-os-vesper' }).map((line) =>
    line.map((tk) => ({ t: tk.content, c: tk.color?.toLowerCase() === SYNTAX.text ? undefined : tk.color, i: !!tk.fontStyle && (tk.fontStyle & 1) === 1 })),
  )
}
