# Changelog

Усі суттєві зміни у проєкті **Neon Defender** фіксуються в цьому файлі.

## [1.0.0] - 2026-12-08

### Released
- **Фінальний реліз `v1.0.0` (повна інтегрована версія Neon Defender):**
  - Проведено повний аудит проєкту на відсутність синтаксичних помилок, битих посилань DOM/Markdown та зайвих файлів.
  - Оновлено кореневий [README.md](../README.md) з детальним описом гри, керуванням, інструкціями встановлення/запуску, описом змінних `.env` та структурою проєкту.
  - Зафіксовано фінальний реліз у `VERSION`, `package.json`, `index.html`, `docs/CHANGELOG.md` та тегом Git `v1.0.0`.

## [3.1.1] - 2026-12-08

### Fixed
- **BUG-01** (прив'язано до `FEAT-01` / `FEAT-04`): заборонено перемикання режиму `ship`/`turret` через `togglePlayerMode()` у стані `GAMEOVER`, додано регресійний тест у [tests/game.test.js](../tests/game.test.js).

### Changed
- Організовано структуру репозиторію для Git:
  - Перенесено [Documentation.md](Documentation.md) до окремої папки документації `docs/`.
  - Додано [.gitignore](../.gitignore) (ігнорування `.env`, артефактів ОС/Python/Node).
  - Додано реєстр задач функцій і прив'язаних багів [TASKS.md](TASKS.md).
  - Додано історію етапів `0.1.0` та `0.3.0` у `docs/CHANGELOG.md`.

## [3.1.0] - 2026-12-08

### Added
- Повний аудит та доповнення функціоналу **Ітерації 2 (`v2.0` Overdrive)** до єдиної збірки разом з Ітераціями 1 та 3:
  - Реалізовано всі 4 архетипи ворогів (`scout`, `striker` із хвилеподібною траєкторією, `bruiser` із підвищеним `HP`) та **Боса хвилі (`boss`)** зі шкалою здоров'я та ворожими снарядами ([js/entities.js](../js/entities.js), [js/game.js](../js/game.js), [js/renderer.js](../js/renderer.js)).
  - Додано **комбо-множник** (`x1`–`x5`), **потрійний / віяловий залп (`triple_shot`)**, **енергетичний щит (`shield`)** та **EMP-імпульс (`emp`)** із відповідними індикаторами у HUD ([index.html](../index.html), [js/main.js](../js/main.js), [css/style.css](../css/style.css)).
  - Додано синтезований звуковий рушій на Web Audio API ([js/audio.js](../js/audio.js)) та перемикачі звуку в HUD і меню паузи.
  - Додано локальну **таблицю рекордів (`leaderboard`)** у [js/storage.js](../js/storage.js) та на екрані `Game Over`.
  - Додано змінні `.env` `LEADERBOARD_MAX_ENTRIES` та `SOUND_ENABLED_DEFAULT` у [.env](../.env), [.env.example](../.env.example), [js/config.js](../js/config.js) та [README.md](../README.md).
  - Розширено автотести для всіх ігрових механік та всіх 3 ітерацій у [tests/config_storage.test.js](../tests/config_storage.test.js), [tests/game.test.js](../tests/game.test.js), [tests/main_ui.test.js](../tests/main_ui.test.js) і [tests/run_tests.sh](../tests/run_tests.sh).

## [3.0.0] - 2026-12-08

### Added
- Реалізовано **Ітерацію 3 (`v3.0` Ultra — Безперервна генерація світу та розширення середовища)**:
  - Додано модуль безперервної генерації світу [js/world.js](../js/world.js) із динамічними неоновими секторами (`SECTOR_THEMES`), зміною градієнта, сітки та туманностей у [js/renderer.js](../js/renderer.js).
  - Реалізовано інтерактивні перешкоди світу (`asteroid` і `barrier`) у [js/entities.js](../js/entities.js) та [js/game.js](../js/game.js): руйнування пострілами, колізії з гравцем і повне очищення при рестарті.
  - Додано перемикання режимів платформи між мобільним кораблем (`ship`) і стаціонарною/поворотною туреллю (`turret`) із прицілюванням курсором або клавіатурою (`M` або кнопки UI).
  - Додано розблокування та вибір візуальних скінів/трасерів (`PLAYER_SKINS`) за очки й прогрес у секторах зі збереженням профілю у [js/storage.js](../js/storage.js).
  - Додано змінні `.env` Ітерації 3 (`WORLD_SECTOR_LENGTH`, `OBSTACLE_SPAWN_CHANCE`, `WORLD_SCROLL_SPEED`, `DEFAULT_PLAYER_MODE`) у [.env](../.env), [.env.example](../.env.example), [js/config.js](../js/config.js) та [README.md](../README.md).
  - Додано автотести Ітерації 3 у [tests/world_iteration3.test.js](../tests/world_iteration3.test.js) та оновлено [tests/main_ui.test.js](../tests/main_ui.test.js) і [tests/run_tests.sh](../tests/run_tests.sh).

## [0.5.2] - 2026-12-08

### Changed
- Оновлено [Documentation.md](Documentation.md): додано **Ітерацію 3 (`v3.0` Ultra)** — безперервна генерація світу й секторів, перешкоди/інтерактивні елементи середовища, режими корабля та турелі, візуальна кастомізація, повний рестарт світу, змінні `.env` (`WORLD_SECTOR_LENGTH`, `OBSTACLE_SPAWN_CHANCE`, `WORLD_SCROLL_SPEED`, `DEFAULT_PLAYER_MODE`) та пункт у дорожній карті релізу.
- Додано перевірку розділу Ітерації 3 у [tests/run_tests.sh](../tests/run_tests.sh).

## [0.5.1] - 2026-12-08

### Added
- Розширено автотести в [tests/game.test.js](../tests/game.test.js) для всіх ключових ігрових механік та інтеграційний UI-тест [tests/main_ui.test.js](../tests/main_ui.test.js).

## [0.5.0] - 2026-12-08

### Added
- Завершено **Ітерацію 1 (Core & Progression — фінальний рубіж `0.1` → `0.5`)**:
  - Повний життєвий цикл: стартовий екран, пауза (`Esc` / `P`), `Game Over` і чистий рестарт (`resetGameState()`).
  - Збереження `High Score` у `localStorage` із безпечним fallback ([js/storage.js](../js/storage.js)).
  - Конфігурація `.env`, генератор [scripts/build_config.py](../scripts/build_config.py), локальний сервер [server.py](../server.py), автотести та [README.md](../README.md).

## [0.3.0] - 2026-12-08

### Added
- **Етап прогресії та бонусів Ітерації 1 (`v0.3`):**
  - Динамічне ускладнення хвиль кожні `WAVE_SCORE_STEP` очок зі зменшенням інтервалу спавну до `SPAWN_RATE_MIN_MS`.
  - Базові бонуси: відновлення `HP` (`+HP`) та подвійний постріл на `5000 мс` із відображенням таймера в HUD.

## [0.1.0] - 2026-12-08

### Added
- **Базове ядро Ітерації 1 (`v0.1`):**
  - Сцена HTML5 Canvas, корабель гравця, плавний рух (`WASD` / стрілки) у межах екрана, базова стрільба (`Space` / клік миші).
  - Базовий спавн ворогів зверху та з країв екрана, обробка колізій (`снаряд–ворог`, `ворог–гравець` із вікном невразливості) і лічильник очок / `HP`.
