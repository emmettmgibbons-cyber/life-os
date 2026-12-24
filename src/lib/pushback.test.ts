import assert from 'node:assert/strict'
import { test } from 'vitest'
import * as P from './pushback'


const all = { agree: true, ask: true, return: true };
const go = (kind: P.KindKey | null, line: string, x: Partial<P.Try> & { i?: number } = {}): P.Try => ({ kind, guess: kind, line, moves: all, at: new Date(2026, 11, 24, 10, x.i ?? 0).toISOString(), ...x });

/** Made-up lines, ten of each kind. The real ones are private and live in the account. */
const KINDS_ALL: (P.KindKey)[] = [...P.ORDER, 'letgo'];
const deck: P.Extra[] = KINDS_ALL.flatMap((kind) => Array.from({ length: 10 }, (_, i) => ({ line: `${kind} line ${i}`, kind, call: i % 3 === 0 ? 'closing' as const : null })));
const of = (kind: P.KindKey) => deck.filter((e) => e.kind === kind).map((e) => e.line);

test('everyday lines land on the right kind', () => {
  const t = { "honestly we're kind of swamped, not interested": 'brushoff', 'our system does that automatically': 'covered', 'have you got any reviews or references': 'doubt',
    'whats this gonna cost me': 'money', 'i gotta run it by my wife': 'stall', 'please take us off your list': 'letgo', 'let me think on it': 'stall', 'is this a scam': 'doubt', 'we’re full': 'letgo', 'my husband does all that stuff': 'covered', 'let me check with my business partner': 'stall' };
  for (const [l, k] of Object.entries(t)) assert.equal(P.kindOf(l), k, l);
});
test('something strange is never forced into a kind', () => {
  assert.equal(P.kindOf('do you even do yoga'), null);
  assert.equal(P.kindOf('purple elephants on tuesday'), null);
  assert.match(P.help('my dog is getting surgery').ask!, /okay/);
});
test('quick check catches the plain mistakes', () => {
  assert.match(P.quickCheck("We've worked with other studios and they love it, want to try?")!, /Is that true/);
  assert.match(P.quickCheck('Totally understand.')!, /no question/);
  assert.match(P.quickCheck('I understand, but can I just send it?')!, /"but"/);
  assert.match(P.quickCheck('Can I ask why?', 'letgo')!, /Thank them/);
  assert.equal(P.quickCheck("Fair, I called out of nowhere. Bad timing, or you don't need it?"), null);
  assert.equal(P.quickCheck(''), null);
});
test('repeating one card does not make a kind known', () => {
  const p = P.progress(Array.from({ length: 10 }, (_, i) => go('money', 'How much is it?', { i })));
  assert.equal(p.money.known, false); assert.equal(p.money.fresh, 1);
});
test('four of five new lines does', () => {
  const l = of('money').slice(0, 5).map((x, i) => go('money', x, { i, guess: i === 1 ? 'stall' : 'money' }));
  assert.equal(P.progress(l).money.known, true);
  assert.equal(P.progress(l.slice(0, 4)).money.known, false);
});
test('missing a move does not count', () => {
  const l = of('stall').slice(0, 5).map((x, i) => go('stall', x, { i, moves: { agree: true, ask: false, return: true } }));
  assert.equal(P.progress(l).stall.known, false);
});
test('spots the mix-up', () => {
  const m = P.mixUp([go('stall', 'a', { guess: 'brushoff' }), go('stall', 'b', { guess: 'brushoff' }), go('money', 'c')])!;
  assert.deepEqual([m.heard, m.thought], ['stall', 'brushoff']);
});
test('next line fits the call, does not repeat, and reaches every kind', () => {
  const a: P.Try[] = []; const kinds = new Set<string | null>();
  for (let i = 0; i < 60; i++) {
    const n = P.nextLine(a, { call: 'cold', extra: deck })!;
    assert.ok(!a.slice(-6).some((x) => x.line === n.line));
    assert.ok(deck.find((e) => e.line === n.line)!.call !== 'closing');
    kinds.add(n.kind); a.push(go(n.kind, n.line, { i: i % 60 }));
  }
  assert.equal(kinds.size, 6);
});
test('real lines from the call log get used', () => {
  const seen = new Set();
  for (let i = 0; i < 400; i++) seen.add(P.nextLine([], { extra: [...deck, { line: 'Pearl handles that', kind: 'covered' }] })!.line);
  assert.ok(seen.has('Pearl handles that'));
});
test('a real no is never treated as something to push on', () => {
  for (const l of ['I already told you no', 'lose my number', 'take me off your list', 'stop calling me', 'leave us alone please'])
    assert.equal(P.kindOf(l), 'letgo', l);
});
test('a real question says to answer it first', () => {
  assert.match(P.help('How much is it?').start!, /price/);
  assert.match(P.help('who is this').start!, /name/);
  assert.ok(P.help('do you guys have an office').start);
});
test('Emmett can correct the guess and the question changes', () => {
  assert.equal(P.help('purple elephants', 'cold', 'stall').kind, 'stall');
  assert.equal(P.help("don't", 'cold', 'letgo').ask, null);
});
test('end marks do not make a new line, and a missing question mark is fine', () => {
  assert.equal(P.same("I'm busy"), P.same("I'm busy."));
  assert.equal(P.quickCheck('oh sick does everyone get the same one or nah'), null);
  assert.equal(P.quickCheck("it's $90 for the month, does that sound okay?"), null);
});
test('after three weeks an old line can count again, so nobody gets stuck', () => {
  const bad = of('money').map((x, i) => go('money', x, { i, guess: 'stall' }));
  const later = of('money').map((x, i) => go('money', x, { at: new Date(2027, 0, 25, 10, i).toISOString() }));
  assert.equal(P.progress([...bad, ...later]).money.known, true);
});
test('a line practiced with the kind showing is heard, not spotted', () => {
  const l = of('money').slice(0, 5).map((x, i) => go('money', x, { i, shown: true }));
  assert.equal(P.progress(l).money.fresh, 0);
  assert.equal(P.progress([...l, go('money', of('money')[0], { i: 30 })]).money.fresh, 0);
});
test('the price comes from the settings, and answers stop when they stop being true', () => {
  const s = "{It's $|There's a set price}, once it's done. Okay?";
  assert.match(P.soundsLike(s, { price: 'ninety dollars' })!, /^It's ninety dollars, once/);
  assert.equal(P.soundsLike(s), "There's a set price, once it's done. Okay?");
  assert.ok(P.soundsLike('Honestly, nobody yet.'));
  assert.equal(P.soundsLike('We’re new, so nobody yet.', { clients: 1 }), null);
});
test('strange ones only come up when given', () => {
  const run = (curveballs: string[]) => Array.from({ length: 200 }, () => P.nextLine([], { extra: deck, curveballs })!).filter((d) => d.curveball).length;
  assert.equal(run([]), 0);
  assert.ok(run(['Is that a parrot?']) > 0);
});
test('with nothing to deal there is no card', () => assert.equal(P.nextLine([]), null));
