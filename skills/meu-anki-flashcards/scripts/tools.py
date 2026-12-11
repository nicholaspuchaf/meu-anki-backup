#!/usr/bin/env python3
"""Run the application's read-only tools (CLI or MCP stdio)."""
import argparse
import os
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["list-templates", "validate", "serve"])
    parser.add_argument("file", nargs="?")
    args = parser.parse_args()
    if (args.command == "validate") != (args.file is not None):
        parser.error("validate requires a file; other commands accept no file")
    project = Path(os.environ.get("MEU_ANKI_ROOT", Path(__file__).resolve().parents[3])).resolve()
    manifest = project / "backend/Cargo.toml"
    if not manifest.is_file():
        parser.error("Project not found. Set MEU_ANKI_ROOT to the meu-anki repository.")
    command = ["cargo", "run", "--quiet", "--manifest-path", str(manifest),
               "-p", "meu-anki-core", "--bin", "meu-anki-tools", "--", args.command]
    if args.file:
        command.append(str(Path(args.file).resolve()))
    # Cargo diagnostics go to stderr. Only protocol messages go to stdout in serve mode.
    os.execvp(command[0], command)


if __name__ == "__main__":
    main()
