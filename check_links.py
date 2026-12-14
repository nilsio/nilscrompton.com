"""Check that every link to the site's own domain in the static export points at a file
that exists in the export. Usage: check_links.py <docs dir> <domain>"""
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

root = Path(sys.argv[1])
domain = sys.argv[2]
pattern = re.compile(r"https?:(?:\\?/){2}(?:www\.)?" + re.escape(domain) + r"(/[^\s\"'<>()\\,]*)?")

missing = {}
for f in root.rglob("*"):
    if f.suffix.lower() not in {".html", ".css", ".js", ".xml", ".json"} or not f.is_file():
        continue
    text = f.read_text(errors="ignore")
    for m in pattern.finditer(text):
        path = unquote(urlsplit(m.group(1) or "/").path).replace("\\/", "/")
        target = root / path.lstrip("/")
        if path.endswith("/") or target.is_dir():
            target = target / "index.html"
        if not target.exists():
            missing.setdefault(path, set()).add(str(f.relative_to(root)))

missing = {p: v for p, v in missing.items() if "&" not in p and "base64" not in p}
skip = ("/wp-json", "/wp-comments-post.php", "/xmlrpc.php", "/wp-admin", "/wp-login.php", "/feed", "/comments/feed", "/?")
real = {p: s for p, s in missing.items() if not p.startswith(skip)}
for p, srcs in sorted(real.items())[:40]:
    print(f"  missing {p}  (in {sorted(srcs)[0]}{' +' + str(len(srcs) - 1) if len(srcs) > 1 else ''})")
print(f"{len(real)} missing link targets" + (f" (plus {len(missing) - len(real)} WordPress-only URLs, expected)" if len(missing) > len(real) else ""))
