# nilscrompton.com

The public website, as a static copy served by GitHub Pages from `docs/`.

- The real site is WordPress on the NAS (`/volume1/web/nilscrompton`, WerkStatt theme), edited in its
  dashboard. It should only be reachable privately (LAN / Tailscale).
- Simply Static (WordPress plugin) exports it to `/volume1/web/nilscrompton-static/` on the NAS
  (Local Directory deployment; uploads, plugin, vendor and includes crawlers are off so only
  files the pages actually use are exported).
- `./publish.sh` copies that export into `docs/`, checks links and size (Pages limit 1 GB), commits and
  pushes. `./publish.sh --dry-run` checks without pushing.
- Never hand-edit `docs/`: change WordPress and re-export. `docs/CNAME` and `docs/.nojekyll` are kept
  by the script.
- DNS for nilscrompton.com and minifilm.co is at Squarespace, which also carries iCloud+ custom email.
  Only the website records point at GitHub; never change MX, SPF/TXT or DKIM records.
