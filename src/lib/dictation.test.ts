import { describe, expect, it } from 'vitest'
import { compose, dedupe, type Style } from './dictation'

const NOTE: Style = { lines: true, sentences: true }
const TITLE: Style = { lines: false, sentences: false }
const say = (text: string | string[], o: Partial<Style> & { before?: string; after?: string; title?: boolean } = {}) => {
  const { before = '', after = '', title, ...style } = o
  return compose([text].flat().map((t) => ({ text: t })), before, after, { ...(title ? TITLE : NOTE), ...style })
}

describe('spoken marks', () => {
  it('writes punctuation', () => {
    expect(say('he said no comma then he hung up period i called back')).toBe('He said no, then he hung up. I called back')
    expect(say('would you have open spots question mark')).toBe('Would you have open spots?')
    expect(say('three rules colon slow down')).toBe('Three rules: slow down')
  })
  it('leaves real words alone', () => {
    expect(say('there is a trial period and then they pay')).toBe('There is a trial period and then they pay')
    expect(say('it was a quiet period for us')).toBe('It was a quiet period for us')
    expect(say('she went quiet period')).toBe('She went quiet.')
    expect(say('call the gatekeeper period')).toBe('Call the gatekeeper.')
    expect(say('a period of silence helps')).toBe('A period of silence helps')
    expect(say('they launched a new line of classes')).toBe('They launched a new line of classes')
    expect(say('it costs 3.50 at 10:30')).toBe('It costs 3.50 at 10:30')
  })
  it('starts lines and lists', () => {
    expect(say('open slow new line then stop')).toBe('Open slow\nThen stop')
    expect(say('today new paragraph tomorrow')).toBe('Today\n\nTomorrow')
    expect(say('rules bullet point slow down bullet point stop talking')).toBe('Rules\n- Slow down\n- Stop talking')
    expect(say(['open slow', 'new line', 'then stop'])).toBe('Open slow\nThen stop')
  })
  it('works when the browser adds its own marks', () => {
    expect(say('Open slow. New line. Then stop.')).toBe('Open slow\nThen stop.')
  })
  it('quotes', () => expect(say('he said open quote not now close quote and left')).toBe('He said “not now” and left'))
})

describe('scratch that', () => {
  it('takes back this stretch', () => expect(say('he was rude scratch that he was busy')).toBe('He was busy'))
  it('takes back the stretch before', () => expect(say(['call at nine', 'he was rude', 'scratch that'])).toBe('Call at nine'))
  it('can empty everything', () => expect(say(['hello', 'scratch that', 'scratch that'])).toBe(''))
})

describe('sentences', () => {
  const two = (a: string, b: string, pause = true) => compose([{ text: a }, { text: b, pause }], '', '', NOTE)
  it('ends one at a long pause', () => expect(two('he went quiet after the price', 'i kept talking')).toBe('He went quiet after the price. I kept talking'))
  it('not at a short one', () => expect(two('he went quiet', 'after the price', false)).toBe('He went quiet after the price'))
  it('not when it carries on', () => expect(two('he went quiet for a bit', 'because of the price')).toBe('He went quiet for a bit because of the price'))
  it('knows a question', () => {
    expect(two('would you have open spots', 'then stop talking')).toBe('Would you have open spots? Then stop talking')
    expect(two('when they say price', 'i slow right down')).toBe('When they say price. I slow right down')
  })
  it('closes the last one when done', () => {
    expect(say('i slowed right down', { done: true })).toBe('I slowed right down.')
    expect(say('not interested', { done: true })).toBe('Not interested')
    expect(say('price is too high', { done: true, title: true })).toBe('Price is too high')
  })
})

describe('fitting in', () => {
  it('joins what is already there', () => {
    expect(say('the price', { before: 'He asked about' })).toBe(' the price')
    expect(say('The price', { before: 'He asked about' })).toBe(' the price')
    expect(say('then he left', { before: 'He asked.' })).toBe(' Then he left')
    expect(say('really', { before: 'He was ', after: 'rude' })).toBe('really ')
    expect(say('comma then left', { before: 'He asked' })).toBe(', then left')
  })
  it('keeps one-line fields on one line', () => expect(say('not new line interested', { title: true })).toBe('Not interested'))
  it('spells sales words', () => expect(say('the gate keeper sent me to voice mail so i put it in the crm i’m b to b')).toBe('The gatekeeper sent me to voicemail so I put it in the CRM I’m B2B'))
})

it('drops repeats from Android', () => {
  expect(dedupe(['he', 'he said', 'he said no'], true)).toEqual(['he said no'])
  expect(dedupe(['he said no', 'then left'], true)).toEqual(['he said no', 'then left'])
})

it('drops a phrase said twice by the browser, not by you', () => {
  expect(dedupe(['Call him back', 'call him back.', 'then price'], false)).toEqual(['call him back.', 'then price'])
  expect(dedupe(['no', 'no', 'no way'], false)).toEqual(['no', 'no', 'no way'])
})

describe('things people say on sales calls', () => {
  it.each([
    ['he has a 30 day notice period before he can switch', 'He has a 30 day notice period before he can switch'],
    ['the payback period is six months', 'The payback period is six months'],
    ['during the renewal period they get nervous', 'During the renewal period they get nervous'],
    ['they have an open quote with a competitor', 'They have an open quote with a competitor'],
    ['i need to close quotes faster', 'I need to close quotes faster'],
    ['speak to the new line manager on Monday', 'Speak to the new line manager on Monday'],
    ['they launched a new line last year', 'They launched a new line last year'],
    ['there is a question mark over the budget', 'There is a question mark over the budget'],
    ['we can scratch that off the list and move on', 'We can scratch that off the list and move on'],
    ['meeting at 10:00 a.m. with Dana', 'Meeting at 10:00 a.m. with Dana'],
  ])('%s', (a, b) => expect(say(a)).toBe(b))
  it('takes back a little, not everything', () => {
    expect(say('talked to Dana about pricing period she wants a discount period call her Tuesday scratch that call her Wednesday')).toBe('Talked to Dana about pricing. She wants a discount. Call her Wednesday')
    expect(say('talked to Dana about pricing she wants a discount and will decide in March call her Tuesday scratch that Wednesday')).toMatch(/^Talked to Dana about pricing she wants a discount and will/)
  })
  it('waits when you stop to think', () => expect(compose([{ text: 'call him back on' }, { text: 'Tuesday at noon', pause: true }], '', '', NOTE)).toBe('Call him back on Tuesday at noon'))
  it('has no capitals after a short breath', () => expect(say(['he went quiet', 'After the price', 'And then Dana called'])).toBe('He went quiet after the price and then Dana called'))
})
