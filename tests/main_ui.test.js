(function (globalScope) {
  "use strict";

  test("main.js UI integration: start, pause via Esc/P, resume, and restart wiring", () => {
    const docListeners = {};
    const winListeners = {};
    const elements = {};
    const storageMap = {};

    function makeClassList(initialHidden) {
      const classes = new Set(initialHidden ? ["hidden"] : []);
      return {
        toggle: (name, force) => {
          if (force === undefined) {
            if (classes.has(name)) classes.delete(name);
            else classes.add(name);
          } else if (force) {
            classes.add(name);
          } else {
            classes.delete(name);
          }
        },
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        contains: (name) => classes.has(name),
      };
    }

    function makeEl(id, hiddenByDefault) {
      const listeners = {};
      return {
        id,
        textContent: "",
        innerHTML: "",
        disabled: false,
        type: "button",
        width: 960,
        height: 640,
        classList: makeClassList(hiddenByDefault),
        addEventListener: (ev, cb) => {
          listeners[ev] = listeners[ev] || [];
          listeners[ev].push(cb);
        },
        appendChild: () => {},
        click: () => {
          (listeners.click || []).forEach((cb) => cb({ button: 0 }));
        },
        getContext: () => ({
          fillStyle: "",
          strokeStyle: "",
          lineWidth: 1,
          globalAlpha: 1,
          font: "",
          textAlign: "",
          textBaseline: "",
          createLinearGradient: () => ({ addColorStop: () => {} }),
          fillRect: () => {},
          strokeRect: () => {},
          beginPath: () => {},
          moveTo: () => {},
          lineTo: () => {},
          closePath: () => {},
          stroke: () => {},
          fill: () => {},
          arc: () => {},
          save: () => {},
          restore: () => {},
          translate: () => {},
          rotate: () => {},
          scale: () => {},
          fillText: () => {},
        }),
      };
    }

    elements["game-canvas"] = makeEl("game-canvas", false);
    elements["hud"] = makeEl("hud", true);
    elements["start-screen"] = makeEl("start-screen", false);
    elements["pause-screen"] = makeEl("pause-screen", true);
    elements["gameover-screen"] = makeEl("gameover-screen", true);
    elements["hud-double-shot"] = makeEl("hud-double-shot", true);
    elements["hud-triple-shot"] = makeEl("hud-triple-shot", true);
    elements["hud-shield"] = makeEl("hud-shield", true);
    elements["hud-combo"] = makeEl("hud-combo", true);
    elements["gameover-new-record"] = makeEl("gameover-new-record", true);

    globalScope.window = globalScope;
    globalScope.performance = { now: () => 0 };
    globalScope.requestAnimationFrame = () => 1;
    globalScope.localStorage = {
      getItem: (k) => (k in storageMap ? storageMap[k] : null),
      setItem: (k, v) => {
        storageMap[k] = String(v);
      },
    };
    globalScope.addEventListener = (ev, cb) => {
      winListeners[ev] = winListeners[ev] || [];
      winListeners[ev].push(cb);
    };
    globalScope.document = {
      title: "",
      createElement: (tag) => makeEl(tag, false),
      getElementById: (id) => {
        if (!elements[id]) {
          elements[id] = makeEl(id, false);
        }
        return elements[id];
      },
      addEventListener: (ev, cb) => {
        docListeners[ev] = docListeners[ev] || [];
        docListeners[ev].push(cb);
      },
    };

    load("/Users/mariazhdn/neon-defender/js/renderer.js");
    load("/Users/mariazhdn/neon-defender/js/main.js");

    (docListeners.DOMContentLoaded || []).forEach((cb) => cb());

    assertEqual(globalScope.document.title, "Neon Defender");
    assertEqual(elements["start-title"].textContent, "Neon Defender");
    assertEqual(elements["start-screen"].classList.contains("hidden"), false);
    assertEqual(elements["hud"].classList.contains("hidden"), true);

    // Click "Грати"
    elements["btn-play"].click();
    assertEqual(elements["start-screen"].classList.contains("hidden"), true);
    assertEqual(elements["hud"].classList.contains("hidden"), false);
    assertEqual(elements["pause-screen"].classList.contains("hidden"), true);

    // Press Escape -> Pause
    (winListeners.keydown || []).forEach((cb) =>
      cb({ code: "Escape", repeat: false, preventDefault: () => {} })
    );
    assertEqual(elements["pause-screen"].classList.contains("hidden"), false);

    // Press P -> Resume
    (winListeners.keydown || []).forEach((cb) =>
      cb({ code: "KeyP", repeat: false, preventDefault: () => {} })
    );
    assertEqual(elements["pause-screen"].classList.contains("hidden"), true);

    // Pause via HUD button then Restart from pause menu
    elements["btn-pause"].click();
    assertEqual(elements["pause-screen"].classList.contains("hidden"), false);
    elements["btn-pause-restart"].click();
    assertEqual(elements["pause-screen"].classList.contains("hidden"), true);
    assertEqual(elements["hud-score"].textContent, "0");

    // Toggle sound via HUD button and Pause menu button
    assert(elements["btn-sound"].textContent.includes("Увімк."));
    elements["btn-sound"].click();
    assert(elements["btn-sound"].textContent.includes("Вимк."));
    assert(elements["btn-pause-sound"].textContent.includes("Вимк."));
    elements["btn-pause-sound"].click();
    assert(elements["btn-sound"].textContent.includes("Увімк."));

    // Toggle ship/turret mode via KeyM
    assert(elements["btn-hud-mode"].textContent.includes("Корабель"));
    (winListeners.keydown || []).forEach((cb) =>
      cb({ code: "KeyM", repeat: false, preventDefault: () => {} })
    );
    assert(elements["btn-hud-mode"].textContent.includes("Турель"));
  });
})(globalThis);
