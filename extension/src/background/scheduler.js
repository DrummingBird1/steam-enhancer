// Decides when each request may go out. One line per strict service ("lane"), one request at a time, the most
// urgent first; requests of a closed page are dropped; after "too many requests" the lane closes for a while and
// everything waiting is told so at once. No chrome.* here: the service worker passes in storage, and the unit
// tests pass in a clock.

export const PRIORITIES = ['click', 'visible', 'background'];
const STEPS_MIN = [1, 5, 15, 60];          // how long the lane stays closed, longer each time
const FORGET_MS = 2 * 60 * 60_000;         // after this long without a refusal, start from one minute again
const MAX_WAIT_MS = 6 * 60 * 60_000;       // a Retry-After longer than this is not believed

export function createScheduler({ rules, load, save, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const lanes = new Map();
  let ready = null;
  // { lane: { until, strikes, at } }. Kept outside the worker's memory: the browser stops an idle worker after half a
  // minute, and a pause that is forgotten then is no pause.
  let closed = {};
  const restore = () => (ready = ready || Promise.resolve(load()).then((c) => { closed = { ...(c || {}), ...closed }; }).catch(() => {}));

  const rank = (p) => { const i = PRIORITIES.indexOf(p); return i < 0 ? 1 : i; };
  const refusal = (lane) => ({ ok: false, status: 429, rateLimited: true, retryAt: closed[lane].until });
  const isClosed = (lane) => !!closed[lane] && closed[lane].until > now();

  function lane(rule) {
    if (!lanes.has(rule.lane)) lanes.set(rule.lane, { rule, queue: [], running: false, next: 0 });
    return lanes.get(rule.lane);
  }

  // run() → { ok, status, rateLimited, retryAfter (seconds), … }. Jobs with the same `key` share one request.
  function submit({ url, priority = 'visible', group = null, key = null, run }) {
    const rule = rules.find((r) => r.match.test(url));
    const l = lane(rule || { lane: '', gapMs: 0, free: true });
    const twin = key && l.queue.find((j) => j.key === key);
    if (twin) {
      twin.groups.add(group);
      twin.rank = Math.min(twin.rank, rank(priority));
      return twin.promise;
    }
    const job = { key, run, groups: new Set([group]), rank: rank(priority), started: false };
    job.promise = new Promise((resolve) => { job.resolve = resolve; });
    l.queue.push(job);
    if (rule) pump(l); else start(l, job);
    return job.promise;
  }

  async function start(l, job) {
    job.started = true;
    let r;
    try { r = await job.run(); } catch (e) { r = { ok: false, error: String(e) }; }
    l.queue.splice(l.queue.indexOf(job), 1);
    if (r?.rateLimited && l.rule.lane) {
      const old = closed[l.rule.lane];
      const strikes = old && now() - old.at < FORGET_MS ? old.strikes + 1 : 1;
      const asked = Number(r.retryAfter) > 0 ? Math.min(Number(r.retryAfter) * 1000, MAX_WAIT_MS) : 0;
      const wait = Math.max(asked, STEPS_MIN[Math.min(strikes, STEPS_MIN.length) - 1] * 60_000);
      closed[l.rule.lane] = { until: now() + wait, strikes, at: now() };
      try { await save(closed); } catch { /* the pause still holds while the worker lives */ }
      r = { ...r, retryAt: closed[l.rule.lane].until };
    }
    job.resolve(r);
  }

  async function pump(l) {
    if (l.running) return;
    l.running = true;
    await restore();
    while (l.queue.length) {
      if (isClosed(l.rule.lane)) {
        for (const j of l.queue.splice(0)) j.resolve(refusal(l.rule.lane));
        break;
      }
      const wait = l.next - now();
      // Chosen after the wait, so something more urgent that arrived meanwhile goes first.
      if (wait > 0) { await sleep(wait); continue; }
      const job = l.queue.reduce((a, b) => (b.rank < a.rank ? b : a));
      await start(l, job);
      l.next = now() + l.rule.gapMs;
    }
    l.running = false;
  }

  // A page went away: drop what only it was waiting for. A request already sent is left to finish (and be cached).
  function cancel(group) {
    for (const l of lanes.values()) {
      for (const j of [...l.queue]) {
        if (!j.groups.delete(group) || j.groups.size || j.started) continue;
        l.queue.splice(l.queue.indexOf(j), 1);
        j.resolve({ ok: false, cancelled: true });
      }
    }
  }

  return { submit, cancel, pausedUntil: async (name) => { await restore(); return isClosed(name) ? closed[name].until : null; } };
}
