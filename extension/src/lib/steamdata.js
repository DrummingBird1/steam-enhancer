// Pure helpers for Steam Web API answers. Shared with the service worker
// (attaches to globalThis); no DOM, no chrome.* — unit-tested.
(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  SE.steamData = {
    // GetOwnedGames answers with every game's name, playtime and icon, tens of
    // KB per friend — far too much to cache for each of up to 100 friends in
    // chrome.storage.local's 10 MB. "Does this friend own X?" needs only the
    // app ids, so that is all that is kept (same shape, fewer fields).
    ownedAppIds(body) {
      const games = body && body.response && Array.isArray(body.response.games) ? body.response.games : [];
      const kept = games.filter((g) => g && g.appid != null).map((g) => ({ appid: g.appid }));
      return { response: { game_count: kept.length, games: kept } };
    },

    // Your own library, reduced: the ids (for the value sum) and playtime in minutes. null when Steam gave no list,
    // which is what a private library looks like.
    library(body) {
      const games = body && body.response && body.response.games;
      if (!Array.isArray(games)) return null;
      const mine = games.filter((g) => g && g.appid != null);
      return {
        appids: mine.map((g) => String(g.appid)),
        minutes: mine.reduce((a, g) => a + (Number(g.playtime_forever) || 0), 0),
        unplayed: mine.filter((g) => !(Number(g.playtime_forever) > 0)).length,
        // For the insights: [appid, name, minutes, last played], no icons or per-platform times.
        games: mine.map((g) => [String(g.appid), String(g.name || '').slice(0, 120), Number(g.playtime_forever) || 0, Number(g.rtime_last_played) || 0])
      };
    }
  };
})(globalThis);
