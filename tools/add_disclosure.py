#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""쿠팡 링크·배너가 있는 모든 페이지의 맨 위(<body> 바로 뒤)에 대가성 문구를 넣는다.
2026-12-22 쿠팡 파트너스 최종 승인이 '최상단 문구 없음'으로 반려돼 만듦. 여러 번 돌려도 하나만 들어간다.
사용: python3 tools/add_disclosure.py [저장소 폴더 ...]"""
import os, re, sys
TEXT = "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."
BAR = ('<p class="cp-top" role="note" style="display:flex;align-items:center;justify-content:center;margin:0;padding:12px 16px;'
       'background:#fff3cd;color:#3d2f00;border-bottom:1px solid #f0d98a;font-size:15px;font-weight:700;line-height:1.5;'
       'text-align:center;word-break:keep-all">' + TEXT + '</p>')
LINK = re.compile(r"PartnersCoupang|link\.coupang\.com|coupa\.ng|ads-partners\.coupang")
def add(s):
    s = re.sub(r'\n?<p class="cp-top".*?</p>', "", s, flags=re.S)
    return re.sub(r"(<body[^>]*>)", lambda m: m.group(1) + "\n" + BAR, s, count=1)
def has_js_links(root):
    p = os.path.join(root, "config.js")   # 복지계산기·HookCraft 첫 화면은 config.js 로 상품을 그림
    return os.path.exists(p) and bool(LINK.search(open(p, encoding="utf-8").read()))
if __name__ == "__main__":
    for root in sys.argv[1:] or [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")]:
        n = 0; js = has_js_links(root)
        for d, ds, fs in os.walk(root):
            ds[:] = [x for x in ds if x not in (".git", "tools", "dist")]
            for f in fs:
                if not f.endswith(".html"): continue
                p = os.path.join(d, f); s = open(p, encoding="utf-8").read()
                if LINK.search(s) or (js and os.path.relpath(p, root) == "index.html"):
                    open(p, "w", encoding="utf-8").write(add(s)); n += 1
        print(n, "쪽", os.path.abspath(root))
