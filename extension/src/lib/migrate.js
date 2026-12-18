// Brings data written by older versions (1.4.1 and later) to the 2.0.0 shape. Safe to run again and after being cut
// off half way: every step looks at what is there, writes the new place, reads it back, and only then removes the old.
(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  const SCHEMA = 2, SCHEMA_KEY = 'se_schema', BACKUP_KEY = 'se_before_2_0';
  const SYNC_KEY = 'se_settings_v1', LOCAL_KEY = 'se_settings_local_v1';
  // Kept in this browser only: API keys don't belong in a synced account, and custom CSS is too big for it.
  const LOCAL_FIELDS = ['itadApiKey', 'steamWebApiKey', 'customCss'];
  // The keys a 1.x version kept in sync. Their synced copy is left where it is through 2.0.x: a second computer that
  // has not updated yet still reads its keys from there, and takes them along when it updates. Removing it here lost
  // the keys on every computer that updated second. A key you clear removes the copy too (see storage.js).
  const LEGACY_SYNCED = ['itadApiKey', 'steamWebApiKey'];

  // Moves the local-only fields. What local storage has wins. An empty key there is one you deleted: a copy another
  // computer with an older version puts back in sync doesn't bring it back. (Empty custom CSS was always written.)
  function splitSettings(sync, local) {
    const s = { ...(sync || {}) }, l = { ...(local || {}) };
    for (const k of LOCAL_FIELDS) {
      if (!(k in s)) continue;
      if (s[k] && (k === 'customCss' ? !l[k] : !(k in l))) l[k] = s[k];
      if (!LEGACY_SYNCED.includes(k)) delete s[k];
    }
    return { sync: s, local: l };
  }

  function convertTargets(all) {
    const out = {};
    for (const [appid, v] of Object.entries(all || {})) { const t = SE.targets.read(v); if (t) out[appid] = t; }
    return out;
  }

  async function run({ sync, local }) {
    const L = await local.get([SCHEMA_KEY, BACKUP_KEY, LOCAL_KEY, SE.targets.KEY]);
    const S = await sync.get([SYNC_KEY]);
    const targets = L[SE.targets.KEY];
    if (targets && Object.values(targets).some((v) => typeof v !== 'object')) {
      if (!L[BACKUP_KEY]) await local.set({ [BACKUP_KEY]: { at: Date.now(), targets } });
      await local.set({ [SE.targets.KEY]: convertTargets(targets) });
    }
    const old = S[SYNC_KEY];
    if (old && LOCAL_FIELDS.some((k) => k in old)) {
      const next = splitSettings(old, L[LOCAL_KEY]);
      const same = (a, b) => JSON.stringify(a || {}) === JSON.stringify(b || {});
      if (!same(next.local, L[LOCAL_KEY])) await local.set({ [LOCAL_KEY]: next.local });
      const back = (await local.get([LOCAL_KEY]))[LOCAL_KEY] || {};
      if (LOCAL_FIELDS.every((k) => (back[k] || '') === (next.local[k] || '')) && !same(next.sync, old)) await sync.set({ [SYNC_KEY]: next.sync });
    }
    if (L[SCHEMA_KEY] !== SCHEMA) await local.set({ [SCHEMA_KEY]: SCHEMA });
  }

  SE.migrate = { run, splitSettings, convertTargets, LOCAL_FIELDS, LEGACY_SYNCED, SCHEMA, SCHEMA_KEY, BACKUP_KEY };
})(globalThis);
