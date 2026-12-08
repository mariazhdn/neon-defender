(function (globalScope) {
  "use strict";

  const ns = (globalScope.NeonDefender = globalScope.NeonDefender || {});
  const HIGH_SCORE_KEY = "neon_defender_high_score_v1";
  const PROFILE_KEY = "neon_defender_profile_v3";
  const LEADERBOARD_KEY = "neon_defender_leaderboard_v2";

  function resolveBrowserStorage() {
    try {
      if (typeof globalScope.localStorage !== "undefined") {
        return globalScope.localStorage;
      }
    } catch (_err) {
      return null;
    }
    return null;
  }

  function sanitizeScore(value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return 0;
    }
    return Math.floor(parsed);
  }

  function sanitizeProfile(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const bestSector =
      Number.isFinite(Number(src.bestSector)) && Number(src.bestSector) >= 1
        ? Math.floor(Number(src.bestSector))
        : 1;
    const rawSkins = Array.isArray(src.unlockedSkins) ? src.unlockedSkins : ["cyan"];
    const unlockedSet = new Set(["cyan"]);
    for (let i = 0; i < rawSkins.length; i += 1) {
      if (typeof rawSkins[i] === "string" && rawSkins[i].trim()) {
        unlockedSet.add(rawSkins[i].trim());
      }
    }
    const unlockedSkins = Array.from(unlockedSet);
    const selectedSkin =
      typeof src.selectedSkin === "string" && unlockedSet.has(src.selectedSkin)
        ? src.selectedSkin
        : "cyan";
    const playerMode =
      src.playerMode === "ship" || src.playerMode === "turret" ? src.playerMode : null;
    const soundEnabled = typeof src.soundEnabled === "boolean" ? src.soundEnabled : null;

    return {
      bestSector,
      unlockedSkins,
      selectedSkin,
      playerMode,
      soundEnabled,
    };
  }

  function sanitizeLeaderboard(raw, maxEntries) {
    if (!Array.isArray(raw)) {
      return [];
    }
    const limit = Math.max(1, maxEntries || 10);
    const cleaned = [];
    for (let i = 0; i < raw.length; i += 1) {
      const item = raw[i];
      if (!item || typeof item !== "object") continue;
      const score = sanitizeScore(item.score);
      if (score <= 0) continue;
      cleaned.push({
        score,
        kills: sanitizeScore(item.kills),
        sector: Math.max(1, sanitizeScore(item.sector) || 1),
        mode: item.mode === "turret" ? "turret" : "ship",
      });
    }
    cleaned.sort((a, b) => b.score - a.score || b.kills - a.kills);
    return cleaned.slice(0, limit);
  }

  function createStorage(customBackend) {
    let memoryHighScore = 0;
    let memoryProfile = sanitizeProfile({});
    let memoryLeaderboard = [];

    function getBackend() {
      if (customBackend !== undefined) {
        return customBackend;
      }
      return resolveBrowserStorage();
    }

    function getHighScore() {
      const backend = getBackend();
      if (!backend) {
        return memoryHighScore;
      }
      try {
        const raw = backend.getItem(HIGH_SCORE_KEY);
        if (raw === null || raw === undefined || raw === "") {
          return memoryHighScore;
        }
        const parsed = sanitizeScore(raw);
        memoryHighScore = Math.max(memoryHighScore, parsed);
        return memoryHighScore;
      } catch (_err) {
        return memoryHighScore;
      }
    }

    function setHighScore(score) {
      const normalized = sanitizeScore(score);
      memoryHighScore = normalized;
      const backend = getBackend();
      if (!backend) {
        return memoryHighScore;
      }
      try {
        backend.setItem(HIGH_SCORE_KEY, String(normalized));
      } catch (_err) {
        // Ignore storage write errors and keep in memory.
      }
      return memoryHighScore;
    }

    function updateHighScore(score) {
      const normalized = sanitizeScore(score);
      const current = getHighScore();
      if (normalized > current) {
        setHighScore(normalized);
        return { highScore: normalized, isNewRecord: true };
      }
      return { highScore: current, isNewRecord: false };
    }

    function getProfile() {
      const backend = getBackend();
      if (!backend) {
        return sanitizeProfile(memoryProfile);
      }
      try {
        const raw = backend.getItem(PROFILE_KEY);
        if (!raw) {
          return sanitizeProfile(memoryProfile);
        }
        memoryProfile = sanitizeProfile(JSON.parse(raw));
        return sanitizeProfile(memoryProfile);
      } catch (_err) {
        return sanitizeProfile(memoryProfile);
      }
    }

    function saveProfile(partial) {
      const merged = sanitizeProfile(Object.assign({}, getProfile(), partial || {}));
      memoryProfile = merged;
      const backend = getBackend();
      if (!backend) {
        return merged;
      }
      try {
        backend.setItem(PROFILE_KEY, JSON.stringify(merged));
      } catch (_err) {
        // Ignore storage write errors and keep in memory.
      }
      return merged;
    }

    function getLeaderboard(maxEntries) {
      const backend = getBackend();
      if (!backend) {
        return sanitizeLeaderboard(memoryLeaderboard, maxEntries);
      }
      try {
        const raw = backend.getItem(LEADERBOARD_KEY);
        if (!raw) {
          return sanitizeLeaderboard(memoryLeaderboard, maxEntries);
        }
        memoryLeaderboard = sanitizeLeaderboard(JSON.parse(raw), maxEntries);
        return memoryLeaderboard.slice();
      } catch (_err) {
        return sanitizeLeaderboard(memoryLeaderboard, maxEntries);
      }
    }

    function recordScoreEntry(entry, maxEntries) {
      const current = getLeaderboard(maxEntries);
      const next = sanitizeLeaderboard(current.concat([entry]), maxEntries);
      memoryLeaderboard = next;
      const backend = getBackend();
      if (!backend) {
        return next.slice();
      }
      try {
        backend.setItem(LEADERBOARD_KEY, JSON.stringify(next));
      } catch (_err) {
        // Ignore storage write errors and keep in memory.
      }
      return next.slice();
    }

    return {
      HIGH_SCORE_KEY,
      PROFILE_KEY,
      LEADERBOARD_KEY,
      getHighScore,
      setHighScore,
      updateHighScore,
      getProfile,
      saveProfile,
      getLeaderboard,
      recordScoreEntry,
    };
  }

  ns.HIGH_SCORE_KEY = HIGH_SCORE_KEY;
  ns.PROFILE_KEY = PROFILE_KEY;
  ns.LEADERBOARD_KEY = LEADERBOARD_KEY;
  ns.createStorage = createStorage;
})(typeof window !== "undefined" ? window : globalThis);
