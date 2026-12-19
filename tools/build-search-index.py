#!/usr/bin/env python3
"""Build search-index.json for the site search box.

Indexes every page listed in sitemap.xml (plus the home page), so pages that are
hidden on purpose (noindex, not in the sitemap) never appear in search.
Run from the repository root:  python3 tools/build-search-index.py
"""
import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://sunilkumarfca.com"
MAX_TEXT = 2500  # characters of body text kept per page

SKIP_TAGS = {"script", "style", "noscript", "header", "nav", "footer", "svg", "form", "template"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title = ""
        self.description = ""
        self.noindex = False
        self.headings = []
        self.text = []
        self._stack = []
        self._skip = 0
        self._in_title = False
        self._heading = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            name = (a.get("name") or "").lower()
            if name == "description":
                self.description = (a.get("content") or "").strip()
            if name == "robots" and "noindex" in (a.get("content") or "").lower():
                self.noindex = True
            return
        if tag in VOID:
            return
        self._stack.append(tag)
        if tag in SKIP_TAGS:
            self._skip += 1
        if tag == "title":
            self._in_title = True
        if tag in ("h1", "h2", "h3") and not self._skip:
            self._heading = []

    def handle_endtag(self, tag):
        if tag in VOID or tag not in self._stack:
            return
        while self._stack:
            t = self._stack.pop()
            if t in SKIP_TAGS:
                self._skip -= 1
            if t == "title":
                self._in_title = False
            if t in ("h1", "h2", "h3") and self._heading is not None:
                h = " ".join("".join(self._heading).split())
                if h:
                    self.headings.append(h)
                self._heading = None
            if t == tag:
                break

    def handle_data(self, data):
        if self._in_title:
            self.title += data
            return
        if self._skip:
            return
        if self._heading is not None:
            self._heading.append(data)
        self.text.append(data)


def sitemap_pages():
    xml = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    paths = ["/"]
    for loc in re.findall(r"<loc>\s*([^<]+?)\s*</loc>", xml):
        if not loc.startswith(SITE):
            continue
        p = loc[len(SITE):] or "/"
        if p not in paths:
            paths.append(p)
    return paths


def main():
    entries = []
    for path in sitemap_pages():
        f = ROOT / ("index.html" if path == "/" else path.lstrip("/"))
        if f.is_dir():
            f = f / "index.html"
        if f.suffix != ".html" or not f.exists():
            continue
        p = PageParser()
        p.feed(f.read_text(encoding="utf-8", errors="replace"))
        if p.noindex:
            continue
        title = " ".join(p.title.split())
        body = " ".join(" ".join(p.text).split())
        entries.append({
            "u": path,
            "t": title,
            "d": p.description,
            "h": " | ".join(dict.fromkeys(p.headings))[:600],
            "x": body[:MAX_TEXT],
        })
    out = ROOT / "search-index.json"
    out.write_text(json.dumps(entries, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Indexed {len(entries)} pages -> {out.name} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
