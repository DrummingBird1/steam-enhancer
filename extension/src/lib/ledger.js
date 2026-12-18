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
  // Month names and Steam's short forms in English, German, Russian (both cases), Portuguese and Hebrew.
  // A date is read word by word, so "market" or "outlet" are never a month; a Hebrew word may start with ב ("in").
  const WORDS = [
    'jan january januar jän jänner janeiro янв января январь ינו ינואר',
    'feb february februar fev fevereiro фев февр февраля февраль פבר פברואר',
    'mar march mär märz mrz março мар марта март מרץ מרס',
    'apr april abr abril апр апреля апрель אפר אפריל',
    'may mai maio мая май מאי',
    'jun june juni junho июн июня июнь יונ יוני',
    'jul july juli julho июл июля июль יול יולי',
    'aug august ago agosto авг августа август אוג אוגוסט',
    'sep sept september set setembro сен сент сентября сентябрь ספט ספטמבר',
    'oct october okt oktober out outubro окт октября октябрь אוק אוקטובר',
    'nov november novembro ноя нояб ноября ноябрь נוב נובמבר',
    'dec december dez dezember dezembro дек декабря декабрь דצמ דצמבר'
  ];
  const later = (p, now) => p.mon > now.getMonth() || (p.mon === now.getMonth() && p.day > now.getDate());
  const dayOfYear = (p) => p.mon * 31 + p.day;
  const MONTH = new Map();
  WORDS.forEach((w, mon) => { for (const x of w.split(' ')) MONTH.set(x, mon); });
  const monthOf = (word) => (MONTH.has(word) ? MONTH.get(word) : (word.startsWith('ב') && MONTH.has(word.slice(1)) ? MONTH.get(word.slice(1)) : null));

  SE.ledger = {
    CAP: 5000,

    // Only for the text of a date cell: some month words ("may", "set", "out", "mar") are ordinary words elsewhere.
    // A history date → { mon: 0..11, day, year|null }, in any of the five Steam languages we support
    // ("12 Dec", "Dec 12", "12. Dez.", "12 дек", "12 de dez.", "12 בדצמ׳", "3 Dec, 2024"). null without a month name.
    parse(text) {
      const s = String(text || '').toLowerCase();
      let found = null;
      for (const word of s.split(/[^\p{L}]+/u)) {
        const mon = word ? monthOf(word) : null;
        if (mon != null) { found = { mon }; break; }
      }
      if (!found) return null;
      const y = s.match(/(^|\D)(20\d\d)(?!\d)/);
      const d = s.replace(/20\d\d/, '').match(/(^|\D)(0?[1-9]|[12]\d|3[01])(?!\d)/);
      return { mon: found.mon, day: d ? Number(d[2]) : 1, year: y ? Number(y[2]) : null };
    },

    // One date → 'YYYY-MM'. Without a year, the latest such day not after `now`. null when no month name is there.
    month(text, now = new Date()) {
      const p = SE.ledger.parse(text);
      if (!p) return null;
      let year = p.year ?? now.getFullYear();
      if (p.year == null && later(p, now)) year -= 1;
      return `${year}-${pad(p.mon + 1)}`;
    },

    // The dates of one history page, newest first as Steam lists them → 'YYYY-MM' each (null where unreadable).
    // The first is the latest such day not after `now` (two days of time zone allowed); going down, each time the
    // date goes up again by more than a month a year has passed. A smaller jump is rows a little out of order, not
    // a year. A date with its own year resets the count.
    months(texts, now = new Date()) {
      let year = null, prev = null;
      return (texts || []).map((t) => {
        const p = SE.ledger.parse(t);
        if (!p) return null;
        if (p.year != null) year = p.year;
        else if (year == null) {
          year = now.getFullYear();
          if (later(p, new Date(now.getTime() + 2 * 86400000))) year -= 1;
        } else if (prev && dayOfYear(p) - dayOfYear(prev) > 31) year -= 1;
        prev = p;
        return `${year}-${pad(p.mon + 1)}`;
      });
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
