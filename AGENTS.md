# nilscrompton.com

The public website, as a static copy served by GitHub Pages from `docs/`.

**This repository is public.** Keep server names, addresses, paths and login details out of it. How WordPress and publishing
are set up is in the private `pipeline` repo: `~/code/pipeline/docs/notes/website_nilscrompton.md`.

- The real site is a private WordPress install. Its Simply Static export is committed here automatically after each Push.
- Pull before working here: the server commits to `main` too.
- Fallback from the Mac: `./publish.sh` copies the export into `docs/`, checks links and size (Pages limit 1 GB), commits and
  pushes. `./publish.sh --dry-run` checks without pushing.
- Never hand-edit `docs/`: change WordPress and re-export. `docs/CNAME` and `docs/.nojekyll` are kept
  by the script.
- DNS for the domains also carries custom email. Only the website records point at GitHub; never change MX, SPF/TXT or DKIM records.
