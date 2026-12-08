(function (globalScope) {
  "use strict";

  const ns = globalScope.NeonDefender;

  test("loadConfig returns defaults when env is empty", () => {
    const cfg = ns.loadConfig({});
    assertEqual(cfg.GAME_TITLE, "Neon Defender");
    assertEqual(cfg.PLAYER_START_HP, 3);
    assertEqual(cfg.ENEMY_SPAWN_RATE_MS, 1500);
    assertEqual(cfg.WAVE_SCORE_STEP, 500);
    assertEqual(cfg.SPAWN_RATE_MIN_MS, 350);
    assertEqual(cfg.DOUBLE_SHOT_DURATION_MS, 5000);
    assertEqual(cfg.PLAYER_MAX_HP, 5);
    assertEqual(cfg.LEADERBOARD_MAX_ENTRIES, 10);
    assertEqual(cfg.SOUND_ENABLED_DEFAULT, true);
  });

  test("loadConfig parses custom values and enforces invariants", () => {
    const cfg = ns.loadConfig({
      GAME_TITLE: "  Custom Neon  ",
      PLAYER_START_HP: "6",
      PLAYER_MAX_HP: "4",
      ENEMY_SPAWN_RATE_MS: "500",
      SPAWN_RATE_MIN_MS: "800",
      BONUS_DROP_CHANCE: "1.5",
      LEADERBOARD_MAX_ENTRIES: "5",
      SOUND_ENABLED_DEFAULT: "false",
    });
    assertEqual(cfg.GAME_TITLE, "Custom Neon");
    assertEqual(cfg.PLAYER_START_HP, 6);
    assertEqual(cfg.PLAYER_MAX_HP, 6);
    assertEqual(cfg.ENEMY_SPAWN_RATE_MS, 500);
    assertEqual(cfg.SPAWN_RATE_MIN_MS, 500);
    assertEqual(cfg.BONUS_DROP_CHANCE, 1);
    assertEqual(cfg.LEADERBOARD_MAX_ENTRIES, 5);
    assertEqual(cfg.SOUND_ENABLED_DEFAULT, false);
  });

  test("storage persists high score, leaderboard, profile, and handles corrupted/throwing backends", () => {
    const map = {};
    const mockBackend = {
      getItem: (k) => (k in map ? map[k] : null),
      setItem: (k, v) => {
        map[k] = String(v);
      },
    };
    const storage = ns.createStorage(mockBackend);
    assertEqual(storage.getHighScore(), 0);
    const r1 = storage.updateHighScore(450);
    assertEqual(r1.highScore, 450);
    assertEqual(r1.isNewRecord, true);
    const r2 = storage.updateHighScore(300);
    assertEqual(r2.highScore, 450);
    assertEqual(r2.isNewRecord, false);

    storage.recordScoreEntry({ score: 200, kills: 2, sector: 1, mode: "ship" }, 2);
    storage.recordScoreEntry({ score: 800, kills: 7, sector: 2, mode: "turret" }, 2);
    storage.recordScoreEntry({ score: 500, kills: 5, sector: 2, mode: "ship" }, 2);
    const lb = storage.getLeaderboard(2);
    assertEqual(lb.length, 2);
    assertEqual(lb[0].score, 800);
    assertEqual(lb[1].score, 500);

    storage.saveProfile({ bestSector: 3, selectedSkin: "cyan", soundEnabled: false });
    const prof = storage.getProfile();
    assertEqual(prof.bestSector, 3);
    assertEqual(prof.soundEnabled, false);

    map[ns.HIGH_SCORE_KEY] = "corrupted-nan";
    map[ns.LEADERBOARD_KEY] = "{not-valid-json";
    const storageCorrupt = ns.createStorage(mockBackend);
    assertEqual(storageCorrupt.getHighScore(), 0);
    assertEqual(storageCorrupt.getLeaderboard(5).length, 0);

    const throwingBackend = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    const fallbackStorage = ns.createStorage(throwingBackend);
    assertEqual(fallbackStorage.updateHighScore(900).highScore, 900);
    assertEqual(fallbackStorage.getHighScore(), 900);
    assertEqual(fallbackStorage.recordScoreEntry({ score: 900, kills: 8, sector: 2 }, 5).length, 1);
  });

  test("sound engine plays safely with mock AudioContext and respects mute toggle", () => {
    let oscCount = 0;
    function MockAudioContext() {
      this.currentTime = 0;
      this.state = "running";
      this.destination = {};
      this.createOscillator = () => {
        oscCount += 1;
        return {
          type: "sine",
          frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
          connect: () => {},
          start: () => {},
          stop: () => {},
        };
      };
      this.createGain = () => ({
        gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        connect: () => {},
      });
    }

    const sound = ns.createSoundEngine({ enabled: true, AudioContextClass: MockAudioContext });
    assertEqual(sound.isEnabled(), true);
    assertEqual(sound.playShoot(), true);
    assertEqual(oscCount, 1);

    assertEqual(sound.toggle(), false);
    assertEqual(sound.playExplosion(), false);
    assertEqual(oscCount, 1);

    const headlessSound = ns.createSoundEngine({ enabled: true });
    assertEqual(headlessSound.playShoot(), false);
  });
})(globalThis);
