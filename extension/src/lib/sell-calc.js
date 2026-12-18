// The price calculator behind the sell desk. Pure, unit-tested. It only does sums: this extension has no code that
// lists an item. There are no default prices: a price nobody entered and Steam didn't quote is null, and null is
// shown as "unknown", never as a number.
(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  const QUOTE_MS = 60_000; // after this a quote is shown as old
  const whole = (v) => Number.isSafeInteger(v) && v >= 1;

  // What a person types as a price → minor units, or null. Deliberately strict: "1.147" or "1,234.50" could be read
  // two ways, so it isn't read at all.
  function parseTyped(text) {
    const m = String(text ?? '').trim().match(/^(\d{1,8})(?:[.,](\d{1,2}))?$/);
    if (!m) return null;
    const minor = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0'));
    return minor > 0 ? minor : null;
  }

  // A market answer (priceoverview + order book summary) → { lowest, median, highestBuy }, each null when missing.
  // An order book in another currency than the wallet's is ignored rather than mixed in.
  function quote(overview, book, walletCurrency) {
    const cents = (s) => { const v = SE.parsePrice(s); return v > 0 ? Math.round(v * 100) : null; };
    const sameCurrency = !!book && book.currency === walletCurrency;
    const o = overview && typeof overview === 'object' ? overview : {};
    return {
      lowest: (sameCurrency && whole(book.lowestSell) ? book.lowestSell : null) ?? cents(o.lowest_price),
      median: cents(o.median_price),
      highestBuy: sameCurrency && whole(book.highestBuy) ? book.highestBuy : null
    };
  }

  // The price each starting point suggests, or null when its source is missing.
  function suggest(strategy, q, rules) {
    if (!q || !rules) return null;
    if (strategy === 'lowest') return q.lowest;
    if (strategy === 'buyer') return q.highestBuy;
    if (strategy === 'under' && whole(q.lowest)) {
      const p = q.lowest - rules.step;
      return rules.sellerReceives(p) ? p : null;
    }
    return null;
  }

  // How far a price is below what the item usually sells for.
  function risk(buyer, median) {
    if (!whole(buyer)) return { level: 'none', belowPct: null };
    if (!whole(median)) return { level: 'unknown', belowPct: null };
    const belowPct = Math.round((1 - buyer / median) * 100);
    return { level: buyer < median * 0.5 ? 'veryLow' : buyer < median * 0.8 ? 'low' : 'none', belowPct };
  }

  // One line of the desk: { buyer, amount, have, median } → what the buyer will really pay and what you receive.
  // `problem` is an id for the message to show, or null.
  function line(row, rules) {
    const none = (problem) => ({ problem, buyer: null, receive: null, total: null, risk: risk(null) });
    if (!rules) return none('walletUnknown');
    if (!whole(row.amount) || row.amount > row.have) return none('badQuantity');
    if (!whole(row.buyer)) return none('noPrice');
    const receive = rules.sellerReceives(row.buyer);
    if (!receive) return none('tooLow');
    const buyer = rules.buyerPays(receive);
    return { problem: null, buyer, receive, total: receive * row.amount, risk: risk(buyer, row.median) };
  }

  // All lines together. `missing` counts the lines with no amount, so a partial total is never shown as the whole.
  function totals(lines) {
    const good = lines.filter((l) => l.total != null);
    return { total: good.reduce((a, l) => a + l.total, 0), priced: good.length, missing: lines.length - good.length };
  }

  SE.sellCalc = { QUOTE_MS, parseTyped, quote, suggest, risk, line, totals };
})(globalThis);
