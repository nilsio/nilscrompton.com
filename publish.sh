#!/bin/zsh
# Publish nilscrompton.com by hand from the Mac. Normally not needed: pressing Push in WordPress makes
# miniserver publish by itself (see AGENTS.md). Use this if that is not working.
#   1. In WordPress (on miniserver): Simply Static -> Push. It writes the static site to
#      /volume1/web/nilscrompton-static/ on miniserver.
#   2. Run this script on the Mac: it copies that export into docs/, checks every link
#      to nilscrompton.com resolves to a file, then commits and pushes. GitHub Pages
#      serves docs/ within a minute or two.
# Pass --dry-run to copy and check without committing or pushing.
set -euo pipefail
cd "${0:A:h}"

EXPORT="/volume1/web/nilscrompton-static"

# miniserver publishes too, so start from what is on GitHub. docs/ is only ever a copy of the export.
git restore --staged --worktree docs && git clean -qfd docs
git pull -q --ff-only

# Synology refuses rsync-over-SSH without its rsync service, so stream a tar and sync locally.
echo "Copying export from the NAS..."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
ssh mini "tar -C $EXPORT --exclude=@eaDir -cf - ." | tar -C "$tmp" -xf -
rsync -a --delete --exclude CNAME --exclude .nojekyll "$tmp/" docs/

[[ -f docs/index.html ]] || { echo "No docs/index.html: has Simply Static finished a push?"; exit 1; }

echo "Checking links..."
links=$(python3 -I "${0:A:h}/check_links.py" docs nilscrompton.com)
echo "$links"
grep -q '^0 missing link targets' <<<"$links" || { echo "Broken links: nothing pushed."; exit 1; }

size=$(du -sm docs | cut -f1)
echo "Site size: ${size} MB (GitHub Pages limit is 1024 MB)"
(( size < 1000 )) || { echo "Too big for GitHub Pages."; exit 1; }

[[ "${1:-}" == "--dry-run" ]] && { git status --short | tail -5; echo "Dry run: nothing pushed."; exit 0; }

git add -A
if git diff --cached --quiet; then
  echo "No changes to publish."
  exit 0
fi
git commit -q -m "Publish $(date '+%Y-%m-%d %H:%M')"
git push -q
echo "Published. Live in a minute or two."
