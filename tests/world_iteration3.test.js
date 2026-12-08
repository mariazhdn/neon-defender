(function (globalScope) {
  "use strict";

  const ns = globalScope.NeonDefender;

  function makeMemoryStorage(initialScore) {
    const map = {};
    if (initialScore !== undefined) {
      map[ns.HIGH_SCORE_KEY] = String(initialScore);
    }
    return ns.createStorage({
      getItem: (k) => (k in map ? map[k] : null),
      setItem: (k, v) => {
        map[k] = String(v);
      },
    });
  }

  function makeGame(overrides) {
    const opts = overrides || {};
    const config = ns.loadConfig(
      Object.assign(
        {
          GAME_TITLE: "Neon Defender",
          PLAYER_START_HP: "3",
          ENEMY_SPAWN_RATE_MS: "5000",
          WAVE_SCORE_STEP: "500",
          SPAWN_RATE_MIN_MS: "350",
          BONUS_DROP_CHANCE: "0",
          DOUBLE_SHOT_DURATION_MS: "5000",
          PLAYER_MAX_HP: "5",
          WORLD_SECTOR_LENGTH: "300",
          OBSTACLE_SPAWN_CHANCE: "0.25",
          WORLD_SCROLL_SPEED: "150",
          DEFAULT_PLAYER_MODE: "ship",
        },
        opts.env || {}
      )
    );
    return new ns.NeonDefenderGame({
      width: 960,
      height: 640,
      config,
      storage: opts.storage || makeMemoryStorage(),
      rng: opts.rng || (() => 0.5),
    });
  }

  test("iteration 3 config parses world generation and player mode variables", () => {
    const cfg = ns.loadConfig({
      WORLD_SECTOR_LENGTH: "2000",
      OBSTACLE_SPAWN_CHANCE: "0.4",
      WORLD_SCROLL_SPEED: "180",
      DEFAULT_PLAYER_MODE: "turret",
    });
    assertEqual(cfg.WORLD_SECTOR_LENGTH, 2000);
    assertEqual(cfg.OBSTACLE_SPAWN_CHANCE, 0.4);
    assertEqual(cfg.WORLD_SCROLL_SPEED, 180);
    assertEqual(cfg.DEFAULT_PLAYER_MODE, "turret");

    const fallback = ns.loadConfig({ DEFAULT_PLAYER_MODE: "invalid-mode" });
    assertEqual(fallback.DEFAULT_PLAYER_MODE, "ship");
  });

  test("continuous world generation advances distance, switches sectors, and updates theme", () => {
    const game = makeGame({ env: { WORLD_SECTOR_LENGTH: "300", WORLD_SCROLL_SPEED: "150" } });
    game.startGame();
    assertEqual(game.world.sectorIndex, 1);
    assertEqual(game.world.getCurrentTheme().id, "cyan-outpost");

    // 2 seconds at 150 units/s = 300 units -> Sector 2
    for (let i = 0; i < 20; i += 1) {
      game.update(100, {});
    }
    assertEqual(game.world.sectorIndex, 2);
    assertEqual(game.world.getCurrentTheme().id, "nebula-drift");
    assert(game.world.sectorBannerMs > 0, "sector banner should trigger on new sector");
    assertEqual(game.bestSector, 2);
  });

  test("obstacles spawn by OBSTACLE_SPAWN_CHANCE, can be destroyed, and damage player on contact", () => {
    // rng returns 0.1 (< 0.5 spawn chance, < 0.68 asteroid)
    const game = makeGame({
      env: { OBSTACLE_SPAWN_CHANCE: "0.5", PLAYER_START_HP: "3" },
      rng: () => 0.1,
    });
    game.startGame();

    // Advance 900ms (9 steps of 100ms) to trigger obstacle check
    for (let i = 0; i < 9; i += 1) {
      game.update(100, {});
    }
    assertEqual(game.world.obstacles.length, 1);
    const asteroid = game.world.obstacles[0];
    assertEqual(asteroid.kind, "asteroid");

    // Shoot asteroid twice (hp = 2) -> destroyed for 50 points
    game.bullets.push(ns.createBullet(asteroid.x, asteroid.y, 0, 0));
    game.update(16, {});
    assertEqual(game.world.obstacles.length, 1);
    game.bullets.push(ns.createBullet(asteroid.x, asteroid.y, 0, 0));
    game.update(16, {});
    assertEqual(game.world.obstacles.length, 0);
    assertEqual(game.score, 50);

    // Energy barrier collision with player reduces HP
    game.world.obstacles.push(
      ns.createObstacle(game.player.x, game.player.y, 0, 0, 3, 50, "barrier", 80, 100, 16)
    );
    game.update(16, {});
    assertEqual(game.player.hp, 2);
    assertEqual(game.world.obstacles.length, 0);
  });

  test("turret mode stays anchored, aims via pointer or keys, and fires angled bullets", () => {
    const game = makeGame({ env: { DEFAULT_PLAYER_MODE: "turret" } });
    game.startGame();
    assertEqual(game.playerMode, "turret");
    const anchorX = game.player.x;
    const anchorY = game.player.y;

    // Aim to the top-right (above & right of anchor) and shoot
    game.update(100, { aimX: anchorX + 200, aimY: anchorY - 200, shoot: true });
    assertEqual(game.player.x, anchorX);
    assertEqual(game.player.y, anchorY);
    assertEqual(game.bullets.length, 1);
    assert(game.bullets[0].vx > 0 && game.bullets[0].vy < 0, "turret bullet should travel toward aim");

    // Switch back to ship mode via togglePlayerMode
    assertEqual(game.togglePlayerMode(), "ship");
    assertEqual(game.player.mode, "ship");
  });

  test("visual skins unlock by score/sector and persist selection in storage", () => {
    const storage = makeMemoryStorage();
    const game = makeGame({
      storage,
      env: { WORLD_SECTOR_LENGTH: "300", WORLD_SCROLL_SPEED: "150" },
    });
    game.startGame();
    assertEqual(game.selectSkin("emerald"), false);

    // Reach Sector 2 -> unlocks emerald skin
    for (let i = 0; i < 20; i += 1) {
      game.update(100, {});
    }
    assert(game.unlockedSkins.includes("emerald"), "emerald skin should unlock on Sector 2");
    assertEqual(game.selectSkin("emerald"), true);
    assertEqual(game.selectedSkin, "emerald");

    // New game instance reads persisted profile
    const reloaded = makeGame({ storage });
    assertEqual(reloaded.selectedSkin, "emerald");
    assert(reloaded.unlockedSkins.includes("emerald"));
  });

  test("full world reset clears sectors, distance, obstacles, and banner on restart", () => {
    const game = makeGame({ env: { WORLD_SECTOR_LENGTH: "300", WORLD_SCROLL_SPEED: "150" } });
    game.startGame();
    for (let i = 0; i < 20; i += 1) {
      game.update(100, {});
    }
    game.world.obstacles.push(ns.createObstacle(200, 200, 0, 100, 2, 20, "asteroid", 50));
    assert(game.world.sectorIndex >= 2);
    assert(game.world.obstacles.length > 0);

    game.restartGame();
    assertEqual(game.world.distance, 0);
    assertEqual(game.world.sectorIndex, 1);
    assertEqual(game.world.sectorProgress, 0);
    assertEqual(game.world.sectorBannerMs, 0);
    assertEqual(game.world.obstacles.length, 0);
  });
})(globalThis);
