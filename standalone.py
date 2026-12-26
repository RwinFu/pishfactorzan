"""Bundle the static app into an optional offline HTML file. Requires esbuild on PATH."""
import base64
import hashlib
import subprocess
import sys
from pathlib import Path

web = Path(__file__).parent / "web"
assets = web / "assets"
html = (web / "index.html").read_text()
fonts = (assets / "font.css").read_text()
css = (web / "style.css").read_text()
icons = (assets / "icons.svg").read_text()
licenses = "\n".join(p.read_text() for p in sorted(assets.glob("*LICENSE.txt")))


def encode(data):
    return base64.b64encode(data).decode("ascii")


for font in assets.glob("*.woff2"):
    fonts = fonts.replace("./" + font.name, "data:font/woff2;base64," + encode(font.read_bytes()))

for font in assets.glob("*.ttf"):
    fonts = fonts.replace("./" + font.name, "data:font/ttf;base64," + encode(font.read_bytes()))

script = subprocess.check_output(
    ["esbuild", "app.mjs", "--bundle", "--minify", "--charset=utf8"], cwd=web
).decode()
logo = "data:image/svg+xml;base64," + encode((assets / "mark.svg").read_bytes())
script = script.replace("assets/mark.svg", logo).replace("assets/icons.svg#", "#symbol-")
icons = icons.replace("<svg ", '<svg hidden style="display:none" ').replace('id="', 'id="symbol-')
for name, mime in [("prm.png", "png"), ("bearing.svg", "svg+xml")]:
    # Only replace the display URLs. Backups keep portable asset identifiers.
    script = script.replace("embedded/" + name, "data:image/" + mime + ";base64," + encode((assets / name).read_bytes()))
digest = encode(hashlib.sha256(script.encode()).digest())
html = html.replace("assets/mark.svg", logo)
html = html.replace("default-src 'self';", f"default-src 'none'; script-src 'sha256-{digest}'; font-src data:;")
html = html.replace('<link rel="stylesheet" href="assets/font.css" />', f"<style>{fonts}</style>")
html = html.replace('<link rel="stylesheet" href="style.css" />', f"<style>{css}</style>")
html = html.replace('<script type="module" src="app.mjs"></script>', "")
html = html.replace("</body>", f"{icons}<script>{script}</script>\n<!--\n{licenses}\n-->\n</body>")
Path(sys.argv[1]).write_text(html, encoding="utf-8")
