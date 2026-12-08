(function (globalScope) {
  "use strict";

  const ns = (globalScope.NeonDefender = globalScope.NeonDefender || {});

  const DEFAULT_CONFIG = Object.freeze({
    GAME_TITLE: "Neon Defender",
    PLAYER_START_HP: 3,
    ENEMY_SPAWN_RATE_MS: 1500,
    WAVE_SCORE_STEP: 500,
    SPAWN_RATE_MIN_MS: 350,
    BONUS_DROP_CHANCE: 0.18,
    DOUBLE_SHOT_DURATION_MS: 5000,
    PLAYER_MAX_HP: 5,
    LEADERBOARD_MAX_ENTRIES: 10,
    SOUND_ENABLED_DEFAULT: true,
    WORLD_SECTOR_LENGTH: 1500,
    OBSTACLE_SPAWN_CHANCE: 0.25,
    WORLD_SCROLL_SPEED: 120,
    DEFAULT_PLAYER_MODE: "ship",
  });

  function parsePositiveInt(rawValue, fallback, minValue) {
    if (rawValue === undefined || rawValue === null || rawValue === "") {
      return fallback;
    }
    const parsed = Number.parseInt(String(rawValue), 10);
    if (!Number.isFinite(parsed) || parsed < minValue) {
      return fallback;
    }
    return parsed;
  }

  function parseClampedFloat(rawValue, fallback, minValue, maxValue) {
    if (rawValue === undefined || rawValue === null || rawValue === "") {
      return fallback;
    }
    const parsed = Number.parseFloat(String(rawValue));
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    return Math.min(maxValue, Math.max(minValue, parsed));
  }

  function parseBoolean(rawValue, fallback) {
    if (typeof rawValue === "boolean") {
      return rawValue;
    }
    if (typeof rawValue !== "string") {
      return fallback;
    }
    const normalized = rawValue.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0") return false;
    return fallback;
  }

  function parsePlayerMode(rawValue, fallback) {
    if (typeof rawValue !== "string") {
      return fallback;
    }
    const normalized = rawValue.trim().toLowerCase();
    if (normalized === "ship" || normalized === "turret") {
      return normalized;
    }
    return fallback;
  }

  function loadConfig(envOverride) {
    const raw =
      envOverride ||
      (typeof globalScope.NEON_DEFENDER_ENV === "object" && globalScope.NEON_DEFENDER_ENV !== null
        ? globalScope.NEON_DEFENDER_ENV
        : {});

    const title =
      typeof raw.GAME_TITLE === "string" && raw.GAME_TITLE.trim().length > 0
        ? raw.GAME_TITLE.trim()
        : DEFAULT_CONFIG.GAME_TITLE;

    const startHp = parsePositiveInt(raw.PLAYER_START_HP, DEFAULT_CONFIG.PLAYER_START_HP, 1);
    const maxHpRaw = parsePositiveInt(raw.PLAYER_MAX_HP, DEFAULT_CONFIG.PLAYER_MAX_HP, 1);
    const maxHp = Math.max(startHp, maxHpRaw);

    const spawnRateMs = parsePositiveInt(
      raw.ENEMY_SPAWN_RATE_MS,
      DEFAULT_CONFIG.ENEMY_SPAWN_RATE_MS,
      100
    );
    const spawnRateMinRaw = parsePositiveInt(
      raw.SPAWN_RATE_MIN_MS,
      DEFAULT_CONFIG.SPAWN_RATE_MIN_MS,
      100
    );
    const spawnRateMinMs = Math.min(spawnRateMs, spawnRateMinRaw);

    return Object.freeze({
      GAME_TITLE: title,
      PLAYER_START_HP: startHp,
      PLAYER_MAX_HP: maxHp,
      ENEMY_SPAWN_RATE_MS: spawnRateMs,
      SPAWN_RATE_MIN_MS: spawnRateMinMs,
      WAVE_SCORE_STEP: parsePositiveInt(raw.WAVE_SCORE_STEP, DEFAULT_CONFIG.WAVE_SCORE_STEP, 50),
      BONUS_DROP_CHANCE: parseClampedFloat(
        raw.BONUS_DROP_CHANCE,
        DEFAULT_CONFIG.BONUS_DROP_CHANCE,
        0,
        1
      ),
      DOUBLE_SHOT_DURATION_MS: parsePositiveInt(
        raw.DOUBLE_SHOT_DURATION_MS,
        DEFAULT_CONFIG.DOUBLE_SHOT_DURATION_MS,
        500
      ),
      LEADERBOARD_MAX_ENTRIES: parsePositiveInt(
        raw.LEADERBOARD_MAX_ENTRIES,
        DEFAULT_CONFIG.LEADERBOARD_MAX_ENTRIES,
        1
      ),
      SOUND_ENABLED_DEFAULT: parseBoolean(
        raw.SOUND_ENABLED_DEFAULT,
        DEFAULT_CONFIG.SOUND_ENABLED_DEFAULT
      ),
      WORLD_SECTOR_LENGTH: parsePositiveInt(
        raw.WORLD_SECTOR_LENGTH,
        DEFAULT_CONFIG.WORLD_SECTOR_LENGTH,
        300
      ),
      OBSTACLE_SPAWN_CHANCE: parseClampedFloat(
        raw.OBSTACLE_SPAWN_CHANCE,
        DEFAULT_CONFIG.OBSTACLE_SPAWN_CHANCE,
        0,
        1
      ),
      WORLD_SCROLL_SPEED: parsePositiveInt(
        raw.WORLD_SCROLL_SPEED,
        DEFAULT_CONFIG.WORLD_SCROLL_SPEED,
        20
      ),
      DEFAULT_PLAYER_MODE: parsePlayerMode(
        raw.DEFAULT_PLAYER_MODE,
        DEFAULT_CONFIG.DEFAULT_PLAYER_MODE
      ),
    });
  }

  ns.DEFAULT_CONFIG = DEFAULT_CONFIG;
  ns.loadConfig = loadConfig;
})(typeof window !== "undefined" ? window : globalThis);
