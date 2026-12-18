# Copies the hand-drawn mask SVGs from assets/ into styles.css :root as --m-<name> data URLs.
# Browsers refuse CSS masks loaded from files when index.html is opened from disk, so they live in the CSS.
# Run from the site folder after editing a mask:  python3 tools/embed-masks.py
import base64, re
MASKS = ["edge", "frame", "rule", "pill", "pill-line", "pill-sm", "pill-sm-line"]
css = open("styles.css").read()
css = re.sub(r'--m-[a-z-]+:url\("data:[^"]*"\);', "", css)
vars_ = "".join(f'--m-{n}:url("data:image/svg+xml;base64,{base64.b64encode(open(f"assets/{n}.svg", "rb").read()).decode()}");' for n in MASKS)
open("styles.css", "w").write(css.replace(":root{", ":root{" + vars_, 1))
print("embedded", ", ".join(MASKS))
