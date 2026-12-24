import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMoneyGift, creditCoinGift, migrateShelfCoins, winnipegDate,
  COIN_GIFT_PER_LETTER_CAP, COIN_GIFT_PER_DAY_CAP,
} from '../brain/coinGifts.mjs';
import { processMail } from '../brain/mail.mjs';
import { newWorld } from '../brain/state.mjs';

const DAY = new Date('2026-12-24T18:00:00Z'); // noon in Winnipeg
const NEXT_DAY = new Date('2026-12-25T18:00:00Z');

const mailIssue = (number, body, title = 'For Noodle: a gift') => ({
  number, title, body, user: { login: 'visitor' },
});
const mailFetch = (issues) => async () => ({ ok: true, status: 200, json: async () => issues });
const mailState = () => {
  const state = newWorld();
  state.coins = 0;
  state.now = { location: 'home', activity: 'tidying', mood: 'calm', thought: '', say: '', source: 'instinct' };
  return state;
};

test('money amounts parse from digits, words, dollars and Canadian change', () => {
  assert.equal(parseMoneyGift('50 coins').offered, 50);
  assert.equal(parseMoneyGift('fifty coins').offered, 50);
  assert.equal(parseMoneyGift('twenty-five gold coins').offered, 25);
  assert.equal(parseMoneyGift('one hundred and fifty dollars').offered, 150);
  assert.equal(parseMoneyGift('$20').offered, 20);
  assert.equal(parseMoneyGift('a million dollars').offered, 1_000_000);
  assert.equal(parseMoneyGift('1,000,000 coins').offered, 1_000_000);
  assert.equal(parseMoneyGift('3 toonies').offered, 6);
  assert.equal(parseMoneyGift('five loonies').offered, 5);
  assert.equal(parseMoneyGift('8 quarters').offered, 2);
  assert.equal(parseMoneyGift('some cash', 'here is 30 for the shops').offered, 30);
});

test('no amount stated falls back to a sensible default', () => {
  assert.equal(parseMoneyGift('some coins').offered, 5);
  assert.equal(parseMoneyGift('a coin purse').offered, 10);
  assert.equal(parseMoneyGift('a piggy bank').offered, 10);
});

test('non-money gifts are not money, chocolate coins are a treat', () => {
  assert.equal(parseMoneyGift('a small teddy bear'), null);
  assert.equal(parseMoneyGift('a brass key', 'for the tiny door'), null);
  assert.equal(parseMoneyGift('chocolate coins'), null);
  assert.equal(parseMoneyGift(''), null);
});

test('per-letter cap: nobody can gift him millions', () => {
  const state = { coins: 0 };
  const r = creditCoinGift(state, 1_000_000, DAY);
  assert.equal(r.credited, COIN_GIFT_PER_LETTER_CAP);
  assert.equal(r.excess, 1_000_000 - COIN_GIFT_PER_LETTER_CAP);
  assert.equal(state.coins, COIN_GIFT_PER_LETTER_CAP);
});

test('daily cap across letters, resetting on the Winnipeg date', () => {
  const state = { coins: 0 };
  assert.equal(creditCoinGift(state, 50, DAY).credited, 50);
  assert.equal(creditCoinGift(state, 50, DAY).credited, 50);
  const third = creditCoinGift(state, 50, DAY);
  assert.equal(third.credited, 0);
  assert.equal(third.excess, 50);
  assert.equal(state.coins, COIN_GIFT_PER_DAY_CAP);
  assert.equal(state.coinGifts.date, winnipegDate(DAY));
  // a partial remainder credits only what fits under the daily cap
  const partial = { coins: 0, coinGifts: { date: winnipegDate(DAY), creditedToday: 80 } };
  assert.equal(creditCoinGift(partial, 50, DAY).credited, 20);
  // next Winnipeg day the jar can fill again
  assert.equal(creditCoinGift(state, 50, NEXT_DAY).credited, 50);
  assert.equal(state.coinGifts.creditedToday, 50);
});

test('the Dec 22 shelf coins convert once and never twice', () => {
  const state = mailState();
  state.gifts = [
    { id: 'gift-16', name: '50 coins', kind: 'gift', from: 'a visitor' },
    { id: 'gift-17', name: 'Radio', kind: 'gift', from: 'a visitor' },
  ];
  const first = migrateShelfCoins(state, DAY);
  assert.equal(first.changed, true);
  assert.equal(first.credited, 50);
  assert.equal(first.state.coins, 50);
  assert.deepEqual(first.state.gifts.map((g) => g.name), ['Radio']);
  assert.equal(first.state.ledger.at(-1).kind, 'gift');
  assert.equal(first.state.ledger.at(-1).coins, 50);
  const again = migrateShelfCoins(first.state, NEXT_DAY);
  assert.equal(again.changed, false);
  assert.equal(again.state.coins, 50); // idempotent: no double credit
});

test('a money letter credits the purse, not the shelf, and says so', async () => {
  const issues = [mailIssue(31, 'Name: Maya\nItem: 50 coins\nMessage: For the shops!')];
  const result = await processMail(mailState(), { fetchImpl: mailFetch(issues), now: DAY, env: {} });
  assert.equal(result.state.coins, 50);
  assert.equal(result.state.gifts.length, 0); // no shelf collectible
  assert.equal(result.state.guestbook[0].coinsCredited, 50);
  assert.equal(result.state.guestbook[0].coinsExcess, 0);
  assert.match(result.state.guestbook[0].reply, /jar/);
  assert.match(result.state.journal.at(-1).text, /jar/);
  assert.equal(result.state.ledger.at(-1).kind, 'gift');
});

test('a million-coin letter is capped with the fountain line', async () => {
  const issues = [mailIssue(32, 'Name: Rich\nItem: a million coins\nMessage: Buy the town!')];
  const result = await processMail(mailState(), { fetchImpl: mailFetch(issues), now: DAY, env: {} });
  assert.equal(result.state.coins, COIN_GIFT_PER_LETTER_CAP);
  assert.equal(result.state.guestbook[0].coinsCredited, COIN_GIFT_PER_LETTER_CAP);
  assert.ok(result.state.guestbook[0].coinsExcess > 900_000);
  assert.match(result.state.guestbook[0].reply, /fountain/);
});

test('three money letters in a day stop at the daily cap', async () => {
  const issues = [41, 42, 43].map((n) => mailIssue(n, `Name: V${n}\nItem: 50 coins\nMessage: hi`));
  const result = await processMail(mailState(), { fetchImpl: mailFetch(issues), now: DAY, env: {} });
  assert.equal(result.state.coins, COIN_GIFT_PER_DAY_CAP);
  assert.deepEqual(result.state.guestbook.map((g) => g.coinsCredited), [50, 50, 0]);
});

test('ordinary gifts still land on the shelf untouched', async () => {
  const issues = [mailIssue(51, 'Name: Maya\nItem: a small teddy bear\nMessage: For Noodle.')];
  const result = await processMail(mailState(), { fetchImpl: mailFetch(issues), now: DAY, env: {} });
  assert.equal(result.state.coins, 0);
  assert.equal(result.state.gifts.length, 1);
  assert.equal(result.state.gifts[0].kind, 'teddy');
  assert.equal(result.state.guestbook[0].coinsCredited, undefined);
});

test('mail processing runs the shelf-coins migration too', async () => {
  const state = mailState();
  state.gifts = [{ id: 'gift-16', name: '50 coins', kind: 'gift', from: 'a visitor' }];
  const result = await processMail(state, { fetchImpl: mailFetch([]), now: DAY, env: {} });
  assert.equal(result.state.coins, 50);
  assert.equal(result.state.gifts.length, 0);
});
