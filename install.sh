#!/bin/sh
# Install the Provenia skill into the current project.
#   curl -fsSL https://raw.githubusercontent.com/YoussTech-Gn/Provenia/Master/install.sh | sh
# Add "-s -- --global" after "sh" to install for your whole machine instead.
# It downloads one archive from GitHub, copies the skills/provenia folder, and changes nothing else.
set -eu

REF="${PROVENIA_REF:-Master}"
URL="https://codeload.github.com/YoussTech-Gn/Provenia/tar.gz/$REF"

if [ "${1:-}" = "--global" ]; then BASE="$HOME"; else BASE="."; fi

command -v curl >/dev/null 2>&1 || { echo "Provenia: curl is required. Download the repository from GitHub and copy skills/provenia instead." >&2; exit 1; }
command -v tar >/dev/null 2>&1 || { echo "Provenia: tar is required. Download the repository from GitHub and copy skills/provenia instead." >&2; exit 1; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
echo "Downloading Provenia ($REF)..."
curl -fsSL "$URL" | tar -xz -C "$TMP" --strip-components=2 --wildcards '*/skills/provenia' 2>/dev/null \
  || curl -fsSL "$URL" | tar -xz -C "$TMP" --strip-components=2 '*/skills/provenia'
[ -f "$TMP/provenia/SKILL.md" ] || { echo "Provenia: download failed or the archive has an unexpected layout." >&2; exit 1; }

# .agents/skills is read by Codex, Cursor, Windsurf and Gemini CLI; .claude/skills by Claude Code.
for dir in .agents/skills .claude/skills; do
  mkdir -p "$BASE/$dir"
  rm -rf "$BASE/$dir/provenia"
  cp -R "$TMP/provenia" "$BASE/$dir/provenia"
  echo "Installed: $BASE/$dir/provenia"
done

echo "Done. Ask your assistant to use the Provenia skill for your design task."
