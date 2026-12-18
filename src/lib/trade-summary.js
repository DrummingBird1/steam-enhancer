// What a trade offer is worth, and what changed in it. Pure, unit-tested. Facts only: no trust score, and an item
// without a price is counted as "no price", never as zero.
(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  const key = (i) => `${i.appid}:${i.contextid}:${i.assetid}`;
  const label = (i) => i.market_hash_name || i.name || '';

  // items: from the page; priceOf(item) → minor units per unit, or null when unknown.
  function side(items, priceOf) {
    let known = 0, unpriced = 0, untradable = 0, units = 0, uncounted = 0;
    const rows = items.map((i) => {
      const each = priceOf(i);
      const amount = Number.isSafeInteger(i.amount) && i.amount > 0 ? i.amount : null;
      const value = Number.isFinite(each) && each > 0 && amount != null ? each * amount : null;
      if (value == null) unpriced++; else known += value;
      if (i.tradable === false) untradable++;
      if (amount == null) uncounted++; else units += amount;
      return { key: key(i), name: i.name || label(i), amount, each: value == null ? null : each, value };
    });
    return { rows, known, unpriced, untradable, units, uncounted, count: items.length };
  }

  // The difference (what you give minus what you get). A percentage only when every item on both sides has a price.
  function balance(yours, theirs) {
    const complete = yours.unpriced === 0 && theirs.unpriced === 0;
    const diff = yours.known - theirs.known, top = Math.max(yours.known, theirs.known);
    return { complete, diff, pct: complete && top > 0 ? Math.round((Math.abs(diff) / top) * 100) : null };
  }

  // Identifies the exact copies and quantities in the offer, whatever order they are in.
  const signature = (offer) => ['your', 'their']
    .map((s) => offer[s].map((i) => `${key(i)}:${i.amount ?? '?'}`).sort().join(',')).join('|');

  // Two looks at the same offer → what is different, per side. A copy replaced by another copy with the same name is
  // `swapped`: the kind of change that is easy to miss by eye.
  function changes(before, after) {
    const out = [];
    for (const s of ['your', 'their']) {
      const was = new Map(before[s].map((i) => [key(i), i])), is = new Map(after[s].map((i) => [key(i), i]));
      const gone = before[s].filter((i) => !is.has(key(i)));
      for (const i of after[s]) {
        const old = was.get(key(i));
        if (old) {
          // A quantity that was unknown and now isn't is the page still loading, not a change.
          if (old.amount !== i.amount && old.amount != null) out.push({ side: s, kind: 'amount', name: label(i), key: key(i), from: old.amount, to: i.amount });
          continue;
        }
        const twin = gone.findIndex((g) => label(g) && label(g) === label(i) && g.appid === i.appid);
        if (twin >= 0) { gone.splice(twin, 1); out.push({ side: s, kind: 'swapped', name: label(i), key: key(i) }); }
        else out.push({ side: s, kind: 'added', name: label(i), key: key(i) });
      }
      for (const g of gone) out.push({ side: s, kind: 'removed', name: label(g), key: key(g) });
    }
    return out;
  }

  // Plain observations about the offer, as ids.
  function flags(offer, yours, theirs) {
    const out = [];
    if (offer.your.length && !offer.their.length) out.push('giveOnly');
    const names = new Set(offer.your.map(label).filter(Boolean));
    if (offer.their.some((i) => names.has(label(i)))) out.push('sameName');
    const best = Math.max(0, ...yours.rows.map((r) => r.value || 0));
    if (theirs.count >= 5 && best > 0 && theirs.rows.every((r) => r.value != null && r.value * 5 <= best)) out.push('oneForMany');
    return out;
  }

  SE.tradeSummary = { side, balance, signature, changes, flags };
})(globalThis);
