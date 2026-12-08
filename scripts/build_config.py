"""Parse .env and generate js/env-config.js for browser runtime."""

from __future__ import annotations

import json
import pathlib

ROOT_DIR = pathlib.Path(__file__).resolve().parent.parent


def parse_env_file(env_path: pathlib.Path) -> dict[str, str]:
    """Parse key=value pairs from a .env file, ignoring comments and blank lines."""
    if not env_path.exists():
        return {}

    values: dict[str, str] = {}
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and (
            (val.startswith('"') and val.endswith('"'))
            or (val.startswith("'") and val.endswith("'"))
        ):
            val = val[1:-1]
        if key:
            values[key] = val
    return values


def generate_env_js(root_dir: pathlib.Path = ROOT_DIR) -> str:
    """Return JavaScript snippet assigning window.NEON_DEFENDER_ENV from .env."""
    env_path = root_dir / ".env"
    fallback_path = root_dir / ".env.example"
    env_data = parse_env_file(env_path if env_path.exists() else fallback_path)
    payload = json.dumps(env_data, ensure_ascii=False, indent=2)
    return (
        "// Auto-generated from .env by scripts/build_config.py\n"
        "(function (globalScope) {\n"
        f"  globalScope.NEON_DEFENDER_ENV = {payload};\n"
        '})(typeof window !== "undefined" ? window : globalThis);\n'
    )


def write_env_js(root_dir: pathlib.Path = ROOT_DIR) -> pathlib.Path:
    """Write generated js/env-config.js to disk and return its path."""
    out_path = root_dir / "js" / "env-config.js"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(generate_env_js(root_dir), encoding="utf-8")
    return out_path


if __name__ == "__main__":
    output = write_env_js()
    print(f"Generated {output}")
