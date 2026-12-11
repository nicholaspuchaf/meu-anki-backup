#!/usr/bin/env python3
"""Install a discoverable skill and a project-local Codex MCP configuration."""
import json
import os
from pathlib import Path
import tomllib


def main():
    project = Path(__file__).resolve().parents[1]
    source = project / "skills/meu-anki-flashcards"
    codex_home = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex"))
    target = codex_home / "skills/meu-anki-flashcards"
    config = project / ".codex/config.toml"
    text = config.read_text() if config.exists() else ""
    current = tomllib.loads(text).get("mcp_servers", {}).get("meu-anki")
    definition = {
        "command": "python3",
        "args": [str(source / "scripts/tools.py"), "serve"],
        "startup_timeout_sec": 60,
    }
    if current is not None and current != definition:
        raise SystemExit("A different meu-anki MCP configuration already exists; preserve it and reconcile manually.")
    if (target.exists() or target.is_symlink()) and target.resolve() != source.resolve():
        raise SystemExit(f"An unrelated skill already exists at {target}; nothing changed.")
    if not current:
        addition = '\n[mcp_servers.meu-anki]\n' + "\n".join(
            f"{key} = {json.dumps(value)}" for key, value in definition.items()
        ) + "\n"
        tomllib.loads(text + addition)
    target.parent.mkdir(parents=True, exist_ok=True)
    if not target.is_symlink() and not target.exists():
        target.symlink_to(source, target_is_directory=True)
    if not current:
        config.parent.mkdir(parents=True, exist_ok=True)
        config.write_text(text + addition)
    print(f"Skill: {target}\nMCP: {config}\nReopen the Codex session to load newly registered tools.")


if __name__ == "__main__":
    main()
