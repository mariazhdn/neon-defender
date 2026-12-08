#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
JSC="/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"

if [ ! -x "$JSC" ]; then
  echo "Error: JavaScriptCore CLI not found at $JSC" >&2
  exit 1
fi

echo "== Checking version consistency across VERSION, package.json, and docs/CHANGELOG.md =="
python3 - "$ROOT_DIR" <<'PY'
import json
import pathlib
import re
import sys

root = pathlib.Path(sys.argv[1])
version_file = (root / "VERSION").read_text(encoding="utf-8").strip()
pkg_version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
changelog = (root / "docs" / "CHANGELOG.md").read_text(encoding="utf-8")
m_cl = re.search(r"^## \[(\d+\.\d+\.\d+)\]", changelog, re.MULTILINE)
assert m_cl, "Versioned heading not found in docs/CHANGELOG.md"
cl_version = m_cl.group(1)

assert version_file == pkg_version == cl_version, (
    f"Version mismatch: VERSION={version_file}, package.json={pkg_version}, CHANGELOG={cl_version}"
)
print(f"Synchronized version: v{version_file}")
PY

echo ""
echo "== Verifying .env -> js/env-config.js sync and Documentation markers =="
python3 - "$ROOT_DIR" <<'PY'
import pathlib
import sys

root = pathlib.Path(sys.argv[1])
sys.path.insert(0, str(root / "scripts"))
from build_config import generate_env_js

expected = generate_env_js(root)
actual = (root / "js" / "env-config.js").read_text(encoding="utf-8")
assert actual == expected, "js/env-config.js is out of sync with .env; run python3 scripts/build_config.py"
print("js/env-config.js matches .env")

doc = (root / "docs" / "Documentation.md").read_text(encoding="utf-8")
for marker in [
    "Ітерація 1 (`v0.1`–`v0.5`)",
    "Ітерація 2 (`v2.0` Max)",
    "Ітерація 3 (`v3.0` Ultra)",
    "3.6. Ітерація 3",
    "LEADERBOARD_MAX_ENTRIES",
    "SOUND_ENABLED_DEFAULT",
    "WORLD_SECTOR_LENGTH",
    "OBSTACLE_SPAWN_CHANCE",
    "WORLD_SCROLL_SPEED",
    "DEFAULT_PLAYER_MODE",
]:
    assert marker in doc, f"Missing expected marker in docs/Documentation.md: {marker}"
assert (root / ".gitignore").exists(), "Missing .gitignore"
assert (root / "docs" / "TASKS.md").exists(), "Missing docs/TASKS.md"
print("docs/Documentation.md, .gitignore, and docs/TASKS.md verified")
PY

echo ""
echo "== Running Neon Defender unit, gameplay, Overdrive, and world tests =="
"$JSC" \
  "$ROOT_DIR/tests/test_harness.js" \
  "$ROOT_DIR/js/env-config.js" \
  "$ROOT_DIR/js/config.js" \
  "$ROOT_DIR/js/audio.js" \
  "$ROOT_DIR/js/storage.js" \
  "$ROOT_DIR/js/entities.js" \
  "$ROOT_DIR/js/world.js" \
  "$ROOT_DIR/js/game.js" \
  "$ROOT_DIR/tests/config_storage.test.js" \
  "$ROOT_DIR/tests/game.test.js" \
  "$ROOT_DIR/tests/world_iteration3.test.js" \
  -e "runAllTests();"

echo ""
echo "== Running main.js UI & state transition integration tests =="
"$JSC" \
  "$ROOT_DIR/tests/test_harness.js" \
  "$ROOT_DIR/js/env-config.js" \
  "$ROOT_DIR/js/config.js" \
  "$ROOT_DIR/js/audio.js" \
  "$ROOT_DIR/js/storage.js" \
  "$ROOT_DIR/js/entities.js" \
  "$ROOT_DIR/js/world.js" \
  "$ROOT_DIR/js/game.js" \
  "$ROOT_DIR/tests/main_ui.test.js" \
  -e "runAllTests();"
