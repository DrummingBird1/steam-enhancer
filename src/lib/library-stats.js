// Pure helpers for the library insights: backlog, most played, what to play next and export. Games come from your
// own Steam Web API key: { appid, name, minutes, last } with `last` in Unix seconds (0 = never). No DOM, no chrome.*.
(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  SE.libraryStats = {
    // Steam's [appid, name, minutes, last] rows (as the service worker keeps them) → objects.
    fromRows(rows) {
      return (rows || []).filter((r) => Array.isArray(r) && r[0] != null)
        .map(([appid, name, minutes, last]) => ({ appid: String(appid), name: String(name || `App ${appid}`), minutes: Number(minutes) || 0, last: Number(last) || 0 }));
    },

    backlog(games, now = new Date()) {
      const yearStart = new Date(now.getFullYear(), 0, 1).getTime() / 1000;
      const g = games || [];
      return {
        total: g.length,
        never: g.filter((x) => x.minutes <= 0).length,
        underHour: g.filter((x) => x.minutes > 0 && x.minutes < 60).length,
        thisYear: g.filter((x) => x.last >= yearStart).length,
        minutes: g.reduce((a, x) => a + x.minutes, 0)
      };
    },

    filter(games, which, now = new Date()) {
      const yearStart = new Date(now.getFullYear(), 0, 1).getTime() / 1000;
      const test = {
        never: (x) => x.minutes <= 0,
        underHour: (x) => x.minutes > 0 && x.minutes < 60,
        thisYear: (x) => x.last >= yearStart
      }[which] || (() => true);
      return (games || []).filter(test);
    },

    top(games, n = 10) {
      return [...(games || [])].filter((x) => x.minutes > 0).sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name)).slice(0, n);
    },

    // Started and left, or never started: games with under an hour, the ones you touched most recently first.
    playNext(games, n = 10) {
      return [...(games || [])].filter((x) => x.minutes < 60)
        .sort((a, b) => (b.minutes > 0) - (a.minutes > 0) || b.last - a.last || a.name.localeCompare(b.name)).slice(0, n);
    },

    toCsv(games) {
      const esc = (v) => {
        let s = v == null ? '' : String(v);
        if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
        return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lines = (games || []).map((x) => [x.appid, x.name, (x.minutes / 60).toFixed(1), x.last ? new Date(x.last * 1000).toISOString().slice(0, 10) : ''].map(esc).join(','));
      return ['appid,name,hours,last_played', ...lines].join('\n');
    }
  };
})(globalThis);
