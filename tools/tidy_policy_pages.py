#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""검색·광고 대상이 아닌 페이지 정리(여러 번 돌려도 결과 같음).
- 앱마다 되풀이되는 소개·정책·문의·404: noindex, 광고 코드 제거, 사이트맵 제외
- 일본어 PDF·영상 번역판, 제휴 링크 모음(/pick/): 같은 처리(페이지는 그대로 열림)
사용: python3 tools/tidy_policy_pages.py [저장소 폴더]   되돌리기: git revert"""
import os, re, sys
root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), ".."))
HOST = "https://hibil202.github.io/"
KEEP = {"about/index.html", "privacy/index.html", "terms/index.html", "contact/index.html"} if os.path.exists(os.path.join(root, "ja")) else {"about.html"}
gone = set()
for d, ds, fs in os.walk(root):
    ds[:] = [x for x in ds if x not in (".git", "dist", "tools")]
    for f in fs:
        if not f.endswith(".html"): continue
        p = os.path.join(d, f); rel = os.path.relpath(p, root)
        thin = re.search(r"(^|/)(about|privacy|terms|contact)(/index)?\.html$|(^|/)404\.html$", rel) and rel not in KEEP
        if not (thin or re.match(r"ja/(pdf|video)/|pick/", rel)): continue
        s = o = open(p, encoding="utf-8").read()
        s = re.sub(r'<script async src="https://pagead2[^>]*></script>\n?', "", s)
        if re.search(r'<meta name="robots"[^>]*>', s): s = re.sub(r'<meta name="robots"[^>]*>', '<meta name="robots" content="noindex,follow">', s)
        else: s = s.replace("</title>", '</title>\n<meta name="robots" content="noindex,follow">', 1)
        if rel.startswith("ja/"): s = re.sub(r'<link rel="alternate" hreflang="[^"]*"[^>]*>\n?', "", s)
        m = re.search(r'<link rel="canonical" href="([^"]+)"', s)
        if m: gone.add(m.group(1))
        if s != o: open(p, "w", encoding="utf-8").write(s)
if os.path.exists(os.path.join(root, "ja")):
    for app in ("pdf", "video"):
        for d, _, fs in os.walk(os.path.join(root, app)):
            for f in fs:
                if f.endswith(".html"):
                    p = os.path.join(d, f); s = open(p, encoding="utf-8").read()
                    n = re.sub(r'<link rel="alternate" hreflang="[^"]*"[^>]*>\n?', "", s)
                    if n != s: open(p, "w", encoding="utf-8").write(n)
for d, ds, fs in os.walk(root):
    ds[:] = [x for x in ds if x != ".git"]
    if "sitemap.xml" in fs:
        p = os.path.join(d, "sitemap.xml"); s = open(p, encoding="utf-8").read()
        def cut(m):
            u = re.search(r"<loc>(.*?)</loc>", m.group(0)).group(1)
            other = re.match(re.escape(HOST) + r"(Semteo|random-picker)/(about|privacy|terms|contact)/|" + re.escape(HOST) + r"(welfare-calculator|creator-toolkit)/(privacy|terms|contact)\.html", u)
            return "" if u in gone or other else m.group(0)
        n = re.sub(r"[ \t]*<url>.*?</url>\n?", cut, s, flags=re.S)
        if n != s: open(p, "w", encoding="utf-8").write(n)
print("정리한 페이지", len(gone))
