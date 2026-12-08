(function (globalScope) {
  "use strict";

  const ns = (globalScope.NeonDefender = globalScope.NeonDefender || {});

  const SECTOR_THEMES = Object.freeze([
    {
      id: "cyan-outpost",
      name: "Кібер-форпост",
      bgTop: "#060914",
      bgBottom: "#0a1328",
      gridColor: "rgba(34, 211, 238, 0.08)",
      nebulaColor: "rgba(34, 211, 238, 0.14)",
      accent: "#22d3ee",
    },
    {
      id: "nebula-drift",
      name: "Неонова туманність",
      bgTop: "#0b071a",
      bgBottom: "#170c33",
      gridColor: "rgba(192, 132, 252, 0.09)",
      nebulaColor: "rgba(168, 85, 247, 0.16)",
      accent: "#c084fc",
    },
    {
      id: "asteroid-belt",
      name: "Пояс астероїдів",
      bgTop: "#0e0a07",
      bgBottom: "#1c130b",
      gridColor: "rgba(251, 146, 60, 0.09)",
      nebulaColor: "rgba(249, 115, 22, 0.14)",
      accent: "#fb923c",
    },
    {
      id: "crimson-core",
      name: "Рубінове ядро",
      bgTop: "#13060d",
      bgBottom: "#240a19",
      gridColor: "rgba(251, 113, 133, 0.09)",
      nebulaColor: "rgba(244, 63, 94, 0.15)",
      accent: "#fb7185",
    },
    {
      id: "emerald-rift",
      name: "Смарагдовий розлом",
      bgTop: "#04120e",
      bgBottom: "#08241c",
      gridColor: "rgba(52, 211, 153, 0.09)",
      nebulaColor: "rgba(16, 185, 129, 0.15)",
      accent: "#34d399",
    },
  ]);

  const PLAYER_SKINS = Object.freeze([
    {
      id: "cyan",
      name: "Cyan Pulse",
      hullStroke: "#22d3ee",
      coreColor: "#67e8f9",
      bulletColor: "#38bdf8",
      unlockScore: 0,
      unlockSector: 1,
    },
    {
      id: "emerald",
      name: "Emerald Viper",
      hullStroke: "#34d399",
      coreColor: "#6ee7b7",
      bulletColor: "#10b981",
      unlockScore: 300,
      unlockSector: 2,
    },
    {
      id: "solar",
      name: "Solar Flare",
      hullStroke: "#fb923c",
      coreColor: "#fde047",
      bulletColor: "#f59e0b",
      unlockScore: 800,
      unlockSector: 3,
    },
    {
      id: "violet",
      name: "Ultra Violet",
      hullStroke: "#c084fc",
      coreColor: "#f0abfc",
      bulletColor: "#a855f7",
      unlockScore: 1500,
      unlockSector: 4,
    },
  ]);

  const OBSTACLE_CHECK_INTERVAL_MS = 900;
  const MAX_ACTIVE_OBSTACLES = 6;
  const SECTOR_BANNER_DURATION_MS = 2400;

  function getSkinById(skinId) {
    for (let i = 0; i < PLAYER_SKINS.length; i += 1) {
      if (PLAYER_SKINS[i].id === skinId) {
        return PLAYER_SKINS[i];
      }
    }
    return PLAYER_SKINS[0];
  }

  function computeUnlockedSkins(score, sectorIndex, existingUnlocked) {
    const unlocked = new Set(Array.isArray(existingUnlocked) ? existingUnlocked : ["cyan"]);
    unlocked.add("cyan");
    for (let i = 0; i < PLAYER_SKINS.length; i += 1) {
      const skin = PLAYER_SKINS[i];
      if (score >= skin.unlockScore || sectorIndex >= skin.unlockSector) {
        unlocked.add(skin.id);
      }
    }
    return Array.from(unlocked);
  }

  class WorldGenerator {
    constructor(config) {
      this.config = config;
      this.reset();
    }

    reset() {
      this.distance = 0;
      this.sectorIndex = 1;
      this.sectorProgress = 0;
      this.obstacleCheckTimerMs = 0;
      this.sectorBannerMs = 0;
      this.obstacles = [];
    }

    getCurrentTheme() {
      return SECTOR_THEMES[(this.sectorIndex - 1) % SECTOR_THEMES.length];
    }

    spawnObstacle(width, rng) {
      const isBarrier = rng() >= 0.68;
      if (isBarrier) {
        const boxWidth = 96 + Math.floor(rng() * 44);
        const boxHeight = 16;
        const margin = boxWidth / 2 + 24;
        const x = margin + rng() * Math.max(10, width - margin * 2);
        const vy = this.config.WORLD_SCROLL_SPEED * 0.85;
        this.obstacles.push(
          ns.createObstacle(x, -20, 0, vy, 3, boxWidth / 2, "barrier", 80, boxWidth, boxHeight)
        );
        return;
      }

      const radius = 18 + Math.floor(rng() * 11);
      const margin = radius + 20;
      const x = margin + rng() * Math.max(10, width - margin * 2);
      const vx = (rng() - 0.5) * 45;
      const vy = this.config.WORLD_SCROLL_SPEED * (0.95 + rng() * 0.35);
      const obs = ns.createObstacle(x, -radius - 10, vx, vy, 2, radius, "asteroid", 50);
      obs.rotSpeed = (rng() - 0.5) * 3.2;
      this.obstacles.push(obs);
    }

    update(dtMs, rng, width, height) {
      const dtSec = dtMs / 1000;
      this.distance += this.config.WORLD_SCROLL_SPEED * dtSec;

      const sectorLen = this.config.WORLD_SECTOR_LENGTH;
      const nextSector = 1 + Math.floor(this.distance / sectorLen);
      this.sectorProgress = (this.distance % sectorLen) / sectorLen;

      let sectorChanged = false;
      if (nextSector > this.sectorIndex) {
        this.sectorIndex = nextSector;
        this.sectorBannerMs = SECTOR_BANNER_DURATION_MS;
        sectorChanged = true;
      }

      this.sectorBannerMs = Math.max(0, this.sectorBannerMs - dtMs);

      this.obstacleCheckTimerMs += dtMs;
      if (this.obstacleCheckTimerMs >= OBSTACLE_CHECK_INTERVAL_MS) {
        this.obstacleCheckTimerMs -= OBSTACLE_CHECK_INTERVAL_MS;
        if (
          this.obstacles.length < MAX_ACTIVE_OBSTACLES &&
          rng() < this.config.OBSTACLE_SPAWN_CHANCE
        ) {
          this.spawnObstacle(width, rng);
        }
      }

      for (let i = this.obstacles.length - 1; i >= 0; i -= 1) {
        const obs = this.obstacles[i];
        obs.x += obs.vx * dtSec;
        obs.y += obs.vy * dtSec;
        obs.rotation += obs.rotSpeed * dtSec;
        if (obs.y > height + 80 || obs.x < -120 || obs.x > width + 120) {
          this.obstacles.splice(i, 1);
        }
      }

      return { sectorChanged, sectorIndex: this.sectorIndex };
    }
  }

  ns.SECTOR_THEMES = SECTOR_THEMES;
  ns.PLAYER_SKINS = PLAYER_SKINS;
  ns.OBSTACLE_CHECK_INTERVAL_MS = OBSTACLE_CHECK_INTERVAL_MS;
  ns.getSkinById = getSkinById;
  ns.computeUnlockedSkins = computeUnlockedSkins;
  ns.WorldGenerator = WorldGenerator;
})(typeof window !== "undefined" ? window : globalThis);
