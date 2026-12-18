// Pure model of the market ledger: your own market history rows (read from Steam's "My market history" tab when you
// open it) summed per item and per month. No DOM, no chrome.* — covered by scripts/unit-test.js.
//
// A row is kept as { id, kind: 'buy'|'sell', cents, name, game, month: 'YYYY-MM', currency }. `cents` is what the
// buyer paid, as the history shows it. What a seller received is not in the row: it is worked out with the wallet's
// fee rules, so fees are an estimate with the wallet's default publisher fee.
(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const pad = (n) => String(n).padStart(2, '0');

  SE.ledger = {
    CAP: 5000,

    // "12 Dec", "Dec 12" or "12 Dec, 2025" → 'YYYY-MM'. Without a year, the latest such day not after `now`
    // (Steam leaves the year out, so history older than a year can land a year late: a stored month is never
    // rewritten, which keeps a row seen in time right). null when no English month name is there (Steam writes
    // dates in your language): the row's month is then unknown.
    month(text, now = new Date()) {
      const s = String(text || '').toLowerCase();
      const m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?/);
      if (!m) return null;
      const mon = MONTHS.indexOf(m[1]);
      const y = s.match(/\b(20\d\d)\b/);
      const d = s.replace(/\b20\d\d\b/, '').match(/\b([12]?\d|3[01])\b/);
      const day = d ? Number(d[1]) : 1;
      let year = y ? Number(y[1]) : now.getFullYear();
      if (!y && (mon > now.getMonth() || (mon === now.getMonth() && day > now.getDate()))) year -= 1;
      return `${year}-${pad(mon + 1)}`;
    },

    // False only when the price text carries a currency sign that clearly is not `iso`'s (e.g. "€" for USD).
    // Bare numbers and signs we don't know pass: they are this wallet's, as far as the page tells.
    sameCurrency(text, iso) {
      const s = String(text || '');
      // Signs that name one currency only. "$" alone is US dollars; R$, CDN$, A$ and the like are other ones.
      const SIGNS = [['EUR', '€'], ['GBP', '£'], ['RUB', 'pуб'], ['ILS', '₪'], ['BRL', 'R$'], ['PLN', 'zł'], ['UAH', '₴'], ['KZT', '₸'], ['KRW', '₩'], ['INR', '₹'], ['VND', '₫']];
      for (const [code, sign] of SIGNS) if (code !== iso && s.includes(sign)) return false;
      if (iso !== 'USD' && /(^|[^A-Za-z])\$/.test(s)) return false;
      return true;
    },

    // "+" is something you bought, "-" something you sold. Anything else (a listing made or cancelled) is not money.
    kind(sign) {
      const s = String(sign || '').trim();
      return s === '+' ? 'buy' : (s === '-' || s === '−') ? 'sell' : null;
    },

    // Fresh rows join the stored ones by id; the newest CAP are kept.
    merge(stored, fresh, cap = SE.ledger.CAP) {
      const byId = new Map((stored || []).map((r) => [r.id, r]));
      for (const r of fresh || []) {
        if (!(r && r.id && r.kind && Number.isFinite(r.cents))) continue;
        const old = byId.get(r.id);
        // A month read earlier stays: a later look can only guess the year worse.
        byId.set(r.id, old ? { ...old, ...r, month: old.month || r.month || null, seen: old.seen || r.seen } : r);
      }
      const all = [...byId.values()].sort((a, b) => (b.month || '').localeCompare(a.month || '') || (b.seen || 0) - (a.seen || 0));
      return all.slice(0, cap);
    },

    // Totals in one currency only. `receives(cents)` → cents the seller got, or null when the rules aren't known:
    // then nothing sold is counted as received, and `feesKnown` says so.
    summarize(rows, currency, receives) {
      const mine = (rows || []).filter((r) => r.currency === currency);
      const blank = (key) => ({ key, bought: 0, boughtCount: 0, sold: 0, soldCount: 0, received: 0, fees: 0 });
      const items = new Map(), months = new Map(), total = blank('total');
      let feesKnown = true;
      for (const r of mine) {
        const k = `${r.game || ''}\u0000${r.name}`;
        if (!items.has(k)) items.set(k, { ...blank(k), name: r.name, game: r.game || '' });
        const mk = r.month || '';
        if (!months.has(mk)) months.set(mk, blank(mk));
        for (const b of [items.get(k), months.get(mk), total]) {
          if (r.kind === 'buy') { b.bought += r.cents; b.boughtCount++; }
          else {
            const got = receives ? receives(r.cents) : null;
            b.sold += r.cents; b.soldCount++;
            if (got == null) feesKnown = false;
            else { b.received += got; b.fees += r.cents - got; }
          }
        }
      }
      const net = (b) => ({ ...b, net: b.received - b.bought });
      return {
        currency,
        feesKnown,
        otherCurrencies: [...new Set((rows || []).map((r) => r.currency).filter((c) => c && c !== currency))],
        items: [...items.values()].map(net).sort((a, b) => Math.abs(b.net) - Math.abs(a.net) || a.name.localeCompare(b.name)),
        // An unknown month ('') goes last.
        months: [...months.values()].map(net).sort((a, b) => (!a.key) - (!b.key) || b.key.localeCompare(a.key)),
        total: net(total)
      };
    },

    toCsv(rows, receives) {
      const esc = (v) => {
        let s = v == null ? '' : String(v);
        if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
        return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const cols = ['month', 'kind', 'game', 'name', 'currency', 'price', 'received', 'fee'];
      const money = (c) => (c == null ? '' : (c / 100).toFixed(2));
      const lines = (rows || []).map((r) => {
        const got = r.kind === 'sell' && receives ? receives(r.cents) : null;
        return [r.month, r.kind, r.game || '', r.name, r.currency, money(r.cents), money(got), money(got == null ? null : r.cents - got)].map(esc).join(',');
      });
      return [cols.join(','), ...lines].join('\n');
    }
  };
})(globalThis);
