#!/usr/bin/env bash
# Copies pstack (MIT, Lauren Tan) from the local plugin cache into .claude/
# so cloud sessions, which ignore plugin marketplaces, get its skills too.
# Rerun after pstack updates: .claude/pstack-sync.sh [path-to-pstack-version-dir]
set -euo pipefail

repo=$(git rev-parse --show-toplevel)
cache="$HOME/.claude/plugins/cache/cursor-plugins/pstack"
src=${1:-$(ls -d "$cache"/*/ | sort -V | tail -1)}
src=${src%/}
version=$(basename "$src")
dst="$repo/.claude"
manifest="$dst/pstack/FILES"

# Remove what the previous sync copied, so skills pstack dropped don't linger.
if [[ -f $manifest ]]; then
  while IFS= read -r path; do rm -rf "${dst:?}/$path"; done < "$manifest"
fi

mkdir -p "$dst/skills" "$dst/agents" "$dst/docs" "$dst/pstack"
: > "$manifest"
for skill in "$src"/skills/*/; do
  name=$(basename "$skill")
  if [[ -e $dst/skills/$name ]]; then
    echo "skip skills/$name: the repo already has one" >&2
    continue
  fi
  cp -R "$skill" "$dst/skills/$name"
  echo "skills/$name" >> "$manifest"
done
for agent in "$src"/agents/*.md; do
  cp "$agent" "$dst/agents/"
  echo "agents/$(basename "$agent")" >> "$manifest"
done
cp -R "$src/docs/harness" "$dst/docs/harness"
echo "docs/harness" >> "$manifest"
cp "$src/LICENSE" "$dst/pstack/LICENSE"

# In this repo the agents are project agents, so they carry no pstack: prefix,
# and the slash commands are /<name>, not /pstack:<name>.
adapter="$dst/docs/harness/claude-code.md"
perl -0pi -e '
  s/`pstack:poteto-agent`, `pstack:comment-sicko`/`poteto-agent`, `comment-sicko` (project agents in this repo)/;
  s/spawns `pstack:poteto-agent`/spawns `poteto-agent`/g;
  s{write `/pstack:<name>`}{write `/<name>`};
  s{(\n## Tools)}{\nThis repo vendors pstack: `<pstack>` is the repo'"'"'s `.claude/` folder. See `.claude/pstack/README.md`.\n$1};
' "$adapter"

agent="$dst/agents/poteto-agent.md"
perl -0pi -e '
  s/^model: .*$/model: opus/m;
  s{With no path, before any other work, search .*? If no such file exists, stop and tell your parent\.}{With no path, read `.claude/skills/poteto-mode/SKILL.md` at the repository root. If it is missing, stop and tell your parent.}s;
' "$agent"
grep -q 'model: opus' "$agent"
grep -q '.claude/skills/poteto-mode/SKILL.md' "$agent"
grep -q 'This repo vendors pstack' "$adapter"

cat > "$dst/pstack/README.md" <<EOF
# Vendored pstack $version

pstack is a Cursor plugin by Lauren Tan, MIT-licensed (see LICENSE here).
Cloud Claude Code sessions don't install plugins from marketplaces, so this
repo carries a copy: skills in \`.claude/skills/\`, the \`poteto-agent\` and
\`comment-sicko\` agents in \`.claude/agents/\`, and the Claude Code adapter in
\`.claude/docs/harness/\`. FILES lists every path the sync copied.

Commands are \`/poteto-mode\`, not \`/pstack:poteto-mode\`.

Refresh after pstack updates locally:

    .claude/pstack-sync.sh
EOF

echo "vendored pstack $version: $(grep -c '^skills/' "$manifest") skills"
