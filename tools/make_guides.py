#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""쓸모 첫 화면 소속 페이지(/guide/, /about/, /privacy/, /terms/, /contact/)를 만든다.
고칠 때는 이 파일을 고치고 `python3 tools/make_guides.py` 를 다시 실행한다.
표의 숫자는 car/js/calc.js 와 Semteo/src/js/calc.js 로 계산한 값이다."""
import html, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST = "https://hibil202.github.io"
DAY = "2026-12-22"
DAYK = "2026년 12월 22일"
ADS = ('<meta name="google-adsense-account" content="ca-pub-6357760379773666">\n'
       '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6357760379773666" crossorigin="anonymous"></script>\n')
e = lambda s: html.escape(s, quote=True)

def page(path, title, desc, h1, body, article=False, ads=False):
    url = HOST + path
    crumbs = [("쓸모", "/")] + ([("생활 가이드", "/guide/")] if article else []) + [(h1, path)]
    ld = [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": HOST + p} for i, (n, p) in enumerate(crumbs)]}]
    if article:
        ld.append({"@context": "https://schema.org", "@type": "Article", "headline": h1, "description": desc,
                   "url": url, "datePublished": DAY, "dateModified": DAY, "inLanguage": "ko",
                   "author": {"@type": "Organization", "name": "쓸모", "url": HOST + "/about/"},
                   "publisher": {"@type": "Organization", "name": "쓸모", "url": HOST + "/about/"}})
    nav = " › ".join(['<a href="%s">%s</a>' % (p, e(n)) for n, p in crumbs[:-1]] + ["<span>%s</span>" % e(h1)])
    meta = '<p class="meta">쓸모 · 마지막 확인 %s · <a href="/about/#rule">작성 원칙</a></p>' % DAYK if article else ""
    out = '''<!DOCTYPE html>
<html lang="ko">
<head>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-KHGJPR4GH3"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-KHGJPR4GH3');
window.__GA4_STATIC = true;
</script>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="object-src 'none'; base-uri 'self'; upgrade-insecure-requests">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>%(title)s | 쓸모</title>
<meta name="description" content="%(desc)s">
<link rel="canonical" href="%(url)s">
<meta name="theme-color" content="#f5f7fb">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta property="og:type" content="%(og)s">
<meta property="og:site_name" content="쓸모">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s">
<meta property="og:url" content="%(url)s">
<meta property="og:image" content="https://hibil202.github.io/og.png">
<meta property="og:locale" content="ko_KR">
<link rel="stylesheet" href="/site.css?v=1">
%(ld)s
%(ads)s</head>
<body>
<header class="top"><div class="wrap"><a class="brand" href="/"><img src="/favicon.svg" alt="" width="32" height="32">쓸모</a>
<nav aria-label="주요 메뉴"><a href="/#apps">도구</a><a href="/guide/">가이드</a><a href="/about/">소개</a></nav></div></header>
<main class="doc">
<p class="crumb">%(nav)s</p>
<h1>%(h1)s</h1>
%(meta)s
%(body)s
</main>
<footer><p><a href="/about/">소개</a><a href="/guide/">생활 가이드</a><a href="/privacy/">개인정보처리방침</a><a href="/terms/">이용약관</a><a href="/contact/">문의</a></p>
<p>© 쓸모 · 계산 결과와 글은 참고용입니다. 정확한 금액은 해당 기관에서 확인해 주세요.</p></footer>
</body>
</html>
''' % dict(title=e(title), desc=e(desc), url=url, og="article" if article else "website",
           ld="\n".join('<script type="application/ld+json">%s</script>' % json.dumps(x, ensure_ascii=False) for x in ld),
           ads=ADS if ads else "", nav=nav, h1=e(h1), meta=meta, body=body.strip())
    d = os.path.join(ROOT, path.strip("/")); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(out)
    print("만듦", path)

def table(head, rows, cap):
    n = lambda v: format(v, ",") if isinstance(v, int) else v
    return ('<div class="tw'+(' txt' if head[0]=='날짜' else '')+'"><table><caption>%s</caption><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>' % (
        cap, "".join('<th scope="col">%s</th>' % h for h in head),
        "".join("<tr><th scope=\"row\">%s</th>%s</tr>" % (n(r[0]), "".join("<td>%s</td>" % n(c) for c in r[1:])) for r in rows)))

GUIDES = []
def guide(slug, title, desc, h1, body):
    GUIDES.append((slug, h1, desc)); page("/guide/%s/" % slug, title, desc, h1, body, True, True)

# ------------------------------------------------------------------ 자동차세
guide("car-tax-2027", "2027 자동차세 얼마? 배기량·연식별 표와 연납 할인액",
 "경차부터 3,500cc급까지 연식별 1년 자동차세를 표로 계산하고, 1월 연납으로 실제 줄어드는 금액과 전기차가 다른 점을 정리했습니다.",
 "2027년 자동차세, 배기량·연식별로 얼마일까",
 '''<p class="lead">1,999cc 승용차라면 새 차는 1년에 약 52만 원, 12년째 된 차는 약 26만 원입니다. 같은 차라도 연식에 따라 세금이 절반까지 줄어듭니다. 아래 표에서 내 차와 가까운 칸을 먼저 찾아보세요.</p>
<h2>배기량·연식별 1년 세금</h2>'''
 + table(["배기량", "2027년 등록", "2025년", "2023년", "2020년", "2016년 이전"],
   [["998cc",103790,98590,88210,72640,51890],["1,598cc",290830,276280,247200,203580,145410],["1,999cc",519740,493750,441770,363810,259870],
    ["2,497cc",649220,616750,551830,454450,324610],["3,470cc",902200,857090,766870,631540,451100],["전기·수소차",130000,130000,130000,130000,130000]],
   "비영업용 승용차, 지방교육세 30% 포함, 단위 원. 1년 내내 보유한 경우")
 + '''<p>세금은 배기량에 cc당 세액을 곱해 구합니다. 1,000cc 이하는 80원, 1,600cc 이하는 140원, 그보다 크면 200원입니다. 여기에 지방교육세 30%가 붙습니다. 1,598cc와 1,999cc는 배기량 차이가 25%인데 세금은 79% 차이가 납니다. 1,600cc를 넘는 순간 전체 배기량에 200원이 적용되기 때문입니다.</p>
<h2>연식 할인은 3년째부터</h2>
<p>등록 3년째부터 해마다 5%씩 줄어 12년째에 50%가 되고, 그 뒤로는 더 줄지 않습니다. 실제 고지서는 상반기와 하반기의 차령을 따로 따집니다. 그래서 하반기에 등록한 차는 표보다 조금 더 나올 수 있습니다.</p>
<div class="note"><b>전기차에는 연식 할인이 없습니다.</b> 지방세법 제127조는 연식 할인을 배기량으로 과세하는 승용차에만 적용합니다. 전기차는 새 차든 10년 된 차든 연 10만 원에 교육세를 더한 13만 원입니다.</div>
<h2>1월에 미리 내면 실제로 줄어드는 돈</h2>
<p>연납 공제율은 5%지만 1년 세금의 5%가 깎이지는 않습니다. 납부 기한 다음 날부터 연말까지 남은 날에만 적용되기 때문입니다. 1월에 내면 334일분이라 실제로는 약 4.57%입니다.</p>'''
 + table(["배기량 (2023년 등록)", "1년 세금", "1월 연납 할인", "내는 돈"],
   [["998cc",88210,4030,84180],["1,598cc",247200,11310,235890],["1,999cc",441770,20210,421560],["2,497cc",551830,25240,526590]], "공제율 5%로 계산, 단위 원")
 + table(["신청하는 달", "공제되는 날", "할인", "실제 할인율"],
   [["1월","334일",23770,"4.57%"],["3월","275일",19570,"3.77%"],["6월","184일",13100,"2.52%"],["9월","92일",6550,"1.26%"]], "1,999cc 새 차(1년 세금 519,740원) 기준, 단위 원")
 + '''<h2>연납이 이득인지 판단하는 법</h2>
<p>42만 원을 1월에 미리 내고 2만 원을 아끼는 셈입니다. 원래도 절반은 6월, 절반은 12월에 냅니다. 그래서 돈이 묶이는 기간은 평균 8개월쯤이고, 연 이자로 바꾸면 대략 7%입니다. 여윳돈이 예금에 있다면 연납이 유리합니다. 반대로 카드론처럼 이자가 더 높은 빚이 있다면 빚을 먼저 갚는 편이 낫습니다.</p>
<ul><li>연납한 뒤 차를 팔거나 폐차하면 남은 기간의 세금은 돌려받습니다.</li>
<li>신청은 위택스에서, 서울은 이택스에서 합니다. 시·군·구청 세무과에 전화해도 됩니다.</li>
<li>1월 연납 기간은 보통 1월 16일부터 말일까지입니다. 2027년 1월 31일은 일요일이라 다음 날인 2월 1일까지로 예상됩니다.</li></ul>
<div class="note">이 글을 확인한 날에는 2027년 연납 공고가 아직 나오지 않았습니다. 공제율과 날짜는 1월에 위택스 공지로 다시 확인하세요.</div>
<h2>내 차로 직접 계산하기</h2>
<ul class="links"><li><a href="/car/car-tax/">자동차세 계산기</a> 배기량과 등록 연도를 넣어 계산</li><li><a href="/car/car-tax-prepay/">연납 할인 계산기</a> 공제율을 바꿔 가며 달마다 비교</li><li><a href="/welfare-calculator/guides/car-tax.html">장애인 자동차 세금 면제</a> 면제 대상인지 먼저 확인</li></ul>
<h2>확인한 자료</h2>
<ul><li><a href="https://www.law.go.kr/법령/지방세법/제127조" rel="noopener">지방세법 제127조·제128조</a> (국가법령정보센터)</li><li><a href="https://www.wetax.go.kr" rel="noopener">위택스</a></li></ul>''')

# ------------------------------------------------------------------ 최저임금
guide("minimum-wage-2027", "2027 최저임금 10,700원 — 근무시간별 월급표와 주휴수당",
 "2027년 최저임금 10,700원을 주 14시간부터 40시간까지 월급으로 바꾼 표입니다. 14시간과 15시간의 차이, 실업급여 하한액까지 계산했습니다.",
 "2027년 최저임금 10,700원, 내 근무시간이면 월급이 얼마일까",
 '''<p class="lead">2027년 최저임금은 시간당 10,700원입니다. 2026년보다 380원(3.7%) 올랐습니다. 주 40시간이면 월 2,236,300원이고, 주 20시간이면 1,112,800원입니다. 모두 세금과 보험료를 떼기 전 금액입니다.</p>
<h2>주당 근무시간별 월급</h2>'''
 + table(["1주 근무", "주휴시간", "월 환산시간", "2027년 월급", "2026년 월급", "차이"],
   [["14시간","없음","61시간",652700,629520,23180],["15시간","3시간","78시간",834600,804960,29640],["20시간","4시간","104시간",1112800,1073280,39520],
    ["25시간","5시간","130시간",1391000,1341600,49400],["30시간","6시간","156시간",1669200,1609920,59280],["35시간","7시간","183시간",1958100,1888560,69540],["40시간","8시간","209시간",2236300,2156880,79420]],
   "주휴수당 포함, 세전, 단위 원. 월 환산시간은 1시간 단위로 반올림")
 + '''<h2>14시간과 15시간은 한 시간 차이가 아닙니다</h2>
<p>표에서 가장 눈여겨볼 곳은 첫 두 줄입니다. 일주일에 한 시간을 더 일했을 뿐인데 월급은 181,900원 차이가 납니다. 주 15시간부터 <b>주휴수당</b>이 생기기 때문입니다. 약속한 근무일을 모두 나오면 하루치를 더 받습니다.</p>
<p>주휴시간은 1주 근무시간을 40으로 나눈 뒤 8을 곱해 구합니다. 주 20시간이면 4시간, 금액으로는 42,800원입니다. 주 40시간을 넘게 일해도 주휴시간은 8시간이 최대입니다.</p>
<h2>시급 10,700원이라고 적힌 공고를 볼 때</h2>
<ul><li>주 15시간 이상인데 월급이 '시급 × 일한 시간'뿐이라면 주휴수당이 빠졌는지 물어보세요.</li>
<li>'주휴수당 포함 시급'이라면, 주휴를 뺀 시급이 10,700원 이상이어야 합니다. 주 15~40시간 근무라면 포함 시급이 최소 12,840원이 되어야 합니다(10,700원 × 1.2).</li>
<li>209시간에는 이미 주휴시간이 들어 있습니다. 월급에 주휴수당을 또 더하면 두 번 세는 것입니다.</li></ul>
<h2>실업급여 하한액도 따라 오릅니다</h2>
<p>구직급여 하루 하한액은 최저임금의 80%에 하루 근무시간을 곱해 정합니다. 하루 8시간을 일했다면 10,700 × 0.8 × 8 = <b>68,480원</b>입니다. 2026년 상한액인 68,100원보다 높습니다. 상한액을 올리는 개정이 추진되고 있지만, 이 글을 확인한 날까지 확정 금액은 찾지 못했습니다.</p>
<p>적용 기준은 신청일이 아니라 <b>이직일</b>입니다. 2026년 12월 31일에 그만두면 2026년 금액이, 2027년에 그만두면 2027년 금액이 적용됩니다.</p>
<h2>직접 계산하기</h2>
<ul class="links"><li><a href="/Semteo/weekly-holiday-pay/">주휴수당 계산기</a> 시급과 근무시간으로 주휴수당 확인</li><li><a href="/Semteo/hourly-wage/">시급·월급 변환</a> 월급을 시급으로 바꿔 최저임금과 비교</li><li><a href="/Semteo/unemployment-benefit/">실업급여 계산기</a> 하루 금액과 받는 기간</li></ul>
<h2>확인한 자료</h2>
<ul><li><a href="https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=19744" rel="noopener">고용노동부 2027년 적용 최저임금 고시 보도자료</a></li><li>근로기준법 제55조(휴일), 고용보험법 제46조(구직급여일액)</li></ul>''')

# ------------------------------------------------------------------ 대출
guide("loan-repayment", "1억 대출 상환방식 비교 — 원리금균등·원금균등·만기일시 이자표",
 "1억 원을 연 4.5%로 20년 빌릴 때 상환방식별 월 납입금과 총이자, 금리와 기간이 바뀔 때의 차이를 표로 계산했습니다.",
 "1억 원을 빌리면 이자는 얼마나 낼까: 상환방식·금리·기간 비교",
 '''<p class="lead">1억 원을 연 4.5%로 20년 빌리면, 갚는 방식에 따라 총이자가 4,519만 원에서 9,000만 원까지 벌어집니다. 금리를 0.5%p 낮추는 것보다 갚는 방식이나 기간을 바꾸는 쪽이 더 크게 작용할 때도 많습니다.</p>
<h2>상환방식 세 가지</h2>'''
 + table(["방식", "첫 달", "10년째 달", "마지막 달", "총이자"],
   [["원리금균등",632649,632649,632649,51835850],["원금균등",791667,605729,418229,45187500],["만기일시",375000,375000,100375000,90000000]], "1억 원, 연 4.5%, 20년(240개월), 단위 원")
 + '''<ul><li><b>원리금균등</b>은 매달 같은 금액을 냅니다. 생활비 계획을 세우기 쉽습니다.</li>
<li><b>원금균등</b>은 총이자가 665만 원 적습니다. 대신 첫 달에 16만 원을 더 내야 합니다. 처음 8년 반(102회차)까지는 매달 내는 돈이 원리금균등보다 많습니다.</li>
<li><b>만기일시</b>는 달마다 이자만 냅니다. 매달 부담은 가장 작지만 총이자가 가장 많고, 마지막에 1억 원을 한꺼번에 마련해야 합니다.</li></ul>
<h2>초반에는 거의 이자를 갚습니다</h2>'''
 + table(["회차", "이자", "원금", "남은 대출"],
   [["1회",375000,257649,99742351],["60회 (5년)",311330,321319,82699990],["120회 (10년)",230423,402226,61043911],["180회 (15년)",129144,503505,33934921]], "원리금균등, 월 632,649원의 내용, 단위 원")
 + '''<p>10년 동안 꼬박 7,592만 원을 내도 대출은 6,104만 원이 남습니다. 절반의 시간이 지났지만 원금은 39%만 줄었습니다. 중간에 갚을 돈이 생긴다면 <b>일찍 갚을수록</b> 효과가 큰 이유입니다. 다만 중도상환수수료가 남아 있는지 먼저 확인하세요.</p>
<h2>금리가 바뀌면</h2>'''
 + table(["연 금리", "매달", "총이자"],
   [["3.5%",579960,39190332],["4.0%",605980,45435279],["4.5%",632649,51835850],["5.0%",659956,58389377],["5.5%",687887,65092954],["6.0%",716431,71943454]], "1억 원, 20년, 원리금균등, 단위 원")
 + '''<p>금리가 0.5%p 오를 때마다 매달 2만 6천~2만 9천 원, 20년 총이자는 600만~700만 원쯤 늘어납니다. 변동금리라면 지금 금리보다 1~2%p 높은 줄을 보고도 감당할 수 있는지 확인해 보세요.</p>
<h2>기간을 늘리면</h2>'''
 + table(["기간", "매달", "총이자"],
   [["10년",1036384,24366091],["15년",764993,37698792],["20년",632649,51835850],["30년",506685,82406712]], "1억 원, 연 4.5%, 원리금균등, 단위 원")
 + '''<p>20년을 30년으로 늘리면 매달 12만 6천 원이 줄지만, 이자는 3,057만 원을 더 냅니다. 월 부담 때문에 길게 빌리더라도 여유가 생길 때 원금을 더 갚으면 이 차이를 줄일 수 있습니다.</p>
<h2>계약 전에 물어볼 네 가지</h2>
<ol><li>고정금리 기간은 몇 년이고, 그 뒤에는 무엇을 기준으로 바뀌는지</li><li>중도상환수수료율과 없어지는 날짜</li><li>우대금리 조건을 못 지키면 금리가 얼마가 되는지</li><li>거치기간이 있다면 끝난 뒤 매달 얼마를 내는지</li></ol>
<h2>내 조건으로 계산하기</h2>
<ul class="links"><li><a href="/Semteo/loan-interest/">대출 이자 계산기</a> 금액·금리·기간을 넣고 회차별 표 보기</li><li><a href="/car/car-installment/">자동차 할부 계산기</a> 선수금을 뺀 할부 이자</li></ul>
<div class="note">이 글은 계산 방법을 설명하는 자료이며 특정 상품을 권하지 않습니다. 실제 이자는 날짜 수, 우대금리, 수수료에 따라 달라집니다. 상품별 금리는 금융감독원 <a href="https://finlife.fss.or.kr" rel="noopener">금융상품한눈에</a>에서 비교할 수 있습니다.</div>''')

# ------------------------------------------------------------------ 1월 일정
guide("january-money-calendar", "2027년 1월 돈 챙기는 일정 — 최저임금·연말정산·자동차세 연납",
 "2027년 1월에 시작되는 최저임금 인상, 연말정산 간소화, 자동차세 연납을 날짜순으로 묶고 미리 준비할 것을 정리했습니다.",
 "2027년 1월, 날짜별로 챙길 돈 일정",
 '''<p class="lead">1월에는 월급, 세금, 환급이 한꺼번에 움직입니다. 날짜를 놓치면 다시 하기 번거로운 것만 순서대로 모았습니다.</p>'''
 + table(["날짜", "할 일", "누구에게"],
   [["12월 31일까지","연말정산에 들어갈 지출·납입 마무리","직장인"],["1월 1일","최저임금 10,700원 적용","시급·월급 근로자, 사업주"],["1월 15일(금) 예정","연말정산 간소화 서비스 개통","직장인"],["1월 16일~2월 1일 예상","자동차세 연납 신청·납부","차량 소유자"],["2~3월 급여","연말정산 환급 또는 추가 납부","직장인"]], "2026년 12월 22일에 확인한 내용. '예정·예상'은 바뀔 수 있음")
 + '''<h2>12월 31일까지: 아직 바꿀 수 있는 것</h2>
<p>2026년분 연말정산은 12월 31일까지 쓰고 낸 돈으로 계산합니다. 연금저축과 IRP는 합쳐서 연 900만 원까지 세액공제 대상입니다. 이 가운데 연금저축만으로는 600만 원까지 인정됩니다. 총급여 5,500만 원 이하는 15%, 넘으면 12%가 공제되고 지방소득세를 더하면 16.5%와 13.2%입니다.</p>
<p>주의할 점이 있습니다. 이미 결정세액이 0원이라면 더 넣어도 돌려받을 세금이 없습니다. 또 연금계좌를 중간에 해지하면 공제받은 만큼 세금을 다시 낼 수 있습니다. 먼저 <a href="/Semteo/year-end-tax/">연말정산 계산기</a>에서 결정세액이 남아 있는지 확인하세요.</p>
<h2>1월 1일: 월급 확인</h2>
<p>주 40시간이면 월급이 세전 2,236,300원 이상이어야 합니다. 근무시간이 다르다면 <a href="/guide/minimum-wage-2027/">근무시간별 월급표</a>에서 찾아보세요.</p>
<h2>1월 15일: 간소화 자료는 '확인용'</h2>
<p>간소화 서비스는 병원·카드사 등이 낸 자료를 모아 보여 줍니다. 자료가 있다고 모두 공제 대상은 아닙니다. 연 소득금액이 100만 원을 넘는 부모님을 부양가족으로 올리는 것이 대표적인 실수입니다. 반대로 빠지기 쉬운 자료도 있습니다.</p>
<ul><li>안경·콘택트렌즈 구입비</li><li>월세 이체 내역과 임대차계약서</li><li>일부 기부금 영수증</li><li>중·고등학생 교복 구입비</li></ul>
<p>안 보이는 자료는 영수증을 따로 받아 회사에 내면 됩니다. 회사에 낼 파일이 여러 개라면 <a href="/pdf/merge/">PDF 합치기</a>로 하나로 묶을 수 있습니다. 파일은 서버로 올라가지 않습니다.</p>
<h2>1월 16일부터: 자동차세 연납</h2>
<p>2023년에 등록한 1,999cc 차라면 1월에 내서 약 2만 원을 아낍니다. 배기량별 금액과 연납이 유리한 경우는 <a href="/guide/car-tax-2027/">2027년 자동차세 글</a>에 계산해 두었습니다. 장애인 명의 차량은 연납 전에 <a href="/welfare-calculator/guides/car-tax.html">면제 대상인지</a>부터 확인하세요.</p>
<h2>놓쳤다면</h2>
<ul><li><b>연말정산 공제를 빠뜨렸다면</b> 5월 종합소득세 신고 때 넣거나, 그 뒤 5년 안에 경정청구로 돌려받을 수 있습니다.</li><li><b>1월 연납을 놓쳤다면</b> 3월, 6월, 9월에도 신청할 수 있습니다. 할인은 갈수록 줄어듭니다.</li></ul>
<h2>확인한 자료</h2>
<ul><li><a href="https://www.dt.co.kr/article/12100919" rel="noopener">국세청 2026년 귀속 연말정산 안내 보도</a> (디지털타임스)</li><li><a href="https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=19744" rel="noopener">고용노동부 최저임금 고시 보도자료</a></li><li><a href="https://www.law.go.kr/법령/지방세법/제128조" rel="noopener">지방세법 제128조</a></li></ul>''')

# ------------------------------------------------------------------ 가이드 모음
EXTRA = [
 ("장애인 감면·복지", [("/welfare-calculator/guides/electricity.html","전기요금 복지할인"),("/welfare-calculator/guides/gas.html","도시가스 요금 경감"),("/welfare-calculator/guides/telecom.html","통신비 감면"),("/welfare-calculator/guides/car-tax.html","자동차 세금 면제"),("/welfare-calculator/guides/health-insurance.html","건강보험료 경감·TV 수신료 면제"),("/welfare-calculator/guides/assistive-devices.html","보조공학기기 지원"),("/welfare-calculator/guides/transport.html","통행료·지하철·주차 감면"),("/welfare-calculator/guides/application.html","신청 창구 총정리")]),
 ("영상 만들기", [("/creator-toolkit/guides/thumbnail-safe-zones.html","유튜브 썸네일 세이프존"),("/creator-toolkit/guides/youtube-monetization-requirements.html","유튜브 수익 창출 조건"),("/creator-toolkit/guides/shorts-caption-timing.html","쇼츠 자막 길이와 타이밍"),("/creator-toolkit/guides/video-formats-length.html","롱폼·쇼츠 영상 규격")]),
 ("사진·문서·영상 파일", [("/photo/kakao-photo-size/","카톡 사진 용량 줄이기"),("/pdf/scan-to-pdf/","휴대폰 스캔 PDF 제출"),("/video/youtube-upload-compress/","유튜브 업로드용 영상 압축")]),
]
page("/guide/", "생활 가이드 — 세금·월급·대출·복지 감면", "자동차세, 최저임금, 대출 이자, 장애인 감면처럼 돈과 관련된 제도를 표와 계산으로 정리한 가이드 모음입니다.", "생활 가이드",
 '<p class="lead">계산기 숫자만으로는 알기 어려운 이유와 판단 기준을 정리했습니다. 표는 이 사이트의 계산기로 직접 계산했고, 글마다 확인한 날짜를 적었습니다.</p><h2>돈과 세금</h2><ul class="cards">'
 + "".join('<li><a href="/guide/%s/"><b>%s</b><span>%s</span></a></li>' % (s, e(h), e(d)) for s, h, d in GUIDES) + "</ul>"
 + "".join('<h2>%s</h2><ul class="links">%s</ul>' % (t, "".join('<li><a href="%s">%s</a></li>' % x for x in xs)) for t, xs in EXTRA), ads=True)

# ------------------------------------------------------------------ 소개·정책
page("/about/", "쓸모 소개 — 운영자와 작성 원칙", "쓸모를 누가 운영하는지, 계산기와 글을 어떤 자료로 만들고 어떻게 고치는지 안내합니다.", "쓸모 소개",
'''<p class="lead">쓸모는 개인이 만들고 운영하는 무료 생활 도구 사이트입니다. 계산기, 파일 변환 도구, 생활 가이드를 직접 만들어 올립니다.</p>
<h2>만든 까닭</h2><p>세금이나 감면 제도는 기관마다 안내가 흩어져 있고, 간단한 파일 변환도 가입이나 업로드를 요구하는 곳이 많습니다. 가입하지 않고, 파일을 남에게 맡기지 않고, 바로 답을 얻는 곳이 필요해서 만들었습니다.</p>
<h2>운영하는 도구</h2><ul class="links"><li><a href="/Semteo/">셈터</a> 대출·퇴직금·실업급여·연말정산 등 생활 계산기</li><li><a href="/car/">차셈</a> 자동차세·취득세·할부·유지비</li><li><a href="/welfare-calculator/">복지계산기</a> 장애인 가구 요금·세금 감면</li><li><a href="/photo/">줄여줘</a> · <a href="/pdf/">PDF공방</a> · <a href="/video/">영상공방</a> 기기 안에서 처리하는 파일 도구</li><li><a href="/copy/">복붙</a> 특수문자와 인사 문구</li><li><a href="/random-picker/">골라줘</a> 룰렛·사다리타기·구슬 레이스</li><li><a href="/creator-toolkit/">HookCraft</a> 유튜브 썸네일·대본 점검</li></ul>
<h2 id="rule">작성 원칙</h2><ul><li>금액과 조건은 법령과 정부·공공기관 자료를 먼저 확인합니다.</li><li>아직 확정되지 않은 내용은 '예정'이나 '확인 필요'라고 적습니다.</li><li>계산이 필요한 표는 이 사이트의 계산기와 같은 식으로 계산합니다.</li><li>글마다 마지막으로 확인한 날짜를 적습니다.</li><li>글을 쓰고 다듬을 때 AI 도구의 도움을 받습니다. 금액과 근거는 원문 자료와 대조합니다.</li></ul>
<h2>고친 기록</h2><ul><li><b>2026년 12월 22일</b> 전기차 자동차세에 연식 할인이 잘못 적용되던 것을 바로잡았습니다(차셈, 복지계산기). 전기차는 연식과 관계없이 13만 원입니다.</li><li><b>2026년 12월 22일</b> 생활 가이드 4편을 새로 올렸습니다.</li></ul>
<h2>광고와 제휴</h2><p>운영비는 광고와 제휴 링크로 마련합니다. 일부 페이지에는 쿠팡 파트너스와 아마존 어소시에이트 링크가 있고, 구매가 일어나면 수수료를 받습니다. 계산 결과와 글의 내용에는 영향을 주지 않습니다.</p>
<h2>한계</h2><p>정부나 공공기관의 공식 사이트가 아니며 세무·법률·금융 상담을 제공하지 않습니다. 틀린 곳을 발견하면 <a href="/contact/">문의</a>로 알려 주세요.</p>''')

page("/privacy/", "개인정보처리방침", "쓸모에서 다루는 정보, 쿠키, 광고와 방문 통계에 대해 안내합니다.", "개인정보처리방침",
'''<p>쓸모(hibil202.github.io)와 그 아래 모든 도구에 적용됩니다.</p>
<h2>입력한 값과 파일</h2><p>회원가입이 없습니다. 계산기에 넣은 값과 사진·PDF·영상 파일은 이용자의 기기 안에서 처리하며 운영자의 서버로 보내지 않습니다. 인터넷 속도 측정처럼 통신이 필요한 기능은 측정용 데이터를 주고받습니다. 일부 설정은 다시 쓰기 편하도록 브라우저에 저장될 수 있고, 브라우저의 사이트 데이터 삭제로 지울 수 있습니다.</p>
<h2>방문 통계</h2><p>Google 애널리틱스로 방문한 페이지, 기기 종류, 대략적인 지역 등을 집계합니다. 이 과정에서 쿠키가 쓰입니다. <a href="https://tools.google.com/dlpage/gaoptout" rel="noopener">애널리틱스 차단 도구</a>로 거부할 수 있습니다.</p>
<h2>광고 쿠키</h2><ul><li>Google을 포함한 제3자 공급업체는 쿠키를 사용하여 이용자가 이 사이트나 다른 사이트를 방문한 기록을 바탕으로 광고를 게재합니다.</li><li>Google은 광고 쿠키를 사용해 이 사이트와 다른 사이트 방문 정보를 토대로 맞춤 광고를 보여 줄 수 있습니다.</li><li><a href="https://adssettings.google.com" rel="noopener">Google 광고 설정</a>에서 맞춤 광고를 끌 수 있습니다. 다른 업체의 광고 쿠키는 <a href="https://www.aboutads.info/choices/" rel="noopener">aboutads.info</a>에서 거부할 수 있습니다.</li><li>자세한 내용은 <a href="https://policies.google.com/technologies/partner-sites?hl=ko" rel="noopener">Google이 파트너 사이트의 정보를 사용하는 방법</a>에 있습니다.</li></ul>
<h2>제휴 링크</h2><p>쿠팡 파트너스와 아마존 어소시에이트 링크나 배너가 있는 페이지에서는 해당 업체가 구매 경로 확인을 위해 쿠키를 쓸 수 있습니다.</p>
<h2>서버 기록</h2><p>사이트는 GitHub Pages에서 제공되며, GitHub이 보안을 위해 접속 IP 주소를 기록할 수 있습니다.</p>
<h2>문의 메일</h2><p>메일로 문의하면 주소와 내용을 답변에만 쓰고, 처리한 뒤 지워 달라고 하면 삭제합니다.</p>
<h2>연락처</h2><p>운영자 메일: <a href="mailto:skyapps.help@gmail.com">skyapps.help@gmail.com</a></p><p>시행일: 2026년 12월 22일</p>''')

page("/terms/", "이용약관", "쓸모의 무료 도구와 글을 이용할 때의 조건을 안내합니다.", "이용약관",
'''<p>쓸모의 모든 도구와 글은 무료이며 가입 없이 쓸 수 있습니다.</p>
<h2>결과의 성격</h2><p>계산 결과와 글은 참고용입니다. 실제 세금, 급여, 대출, 감면 금액은 담당 기관이나 회사가 정한 금액을 따릅니다. 중요한 결정 전에는 해당 기관에 확인하세요.</p>
<h2>파일 도구</h2><p>본인에게 권리가 있는 파일만 쓰세요. 변환이나 압축 전에 원본을 따로 보관하세요. 기기 성능과 파일 상태에 따라 처리가 실패할 수 있습니다.</p>
<h2>콘텐츠 이용</h2><p>글과 표는 출처를 밝히고 일부를 인용할 수 있습니다. 전체를 복사해 다시 올리는 것은 허용하지 않습니다.</p>
<h2>변경과 책임</h2><p>도구는 고치거나 멈출 수 있습니다. 운영자는 법이 허용하는 범위에서 무료 도구 이용으로 생긴 손해를 책임지지 않습니다. 고의나 중대한 과실이 있을 때는 예외입니다.</p><p>시행일: 2026년 12월 22일</p>''')

page("/contact/", "문의", "쓸모의 계산 오류, 제도 변경, 제휴 문의를 보내는 방법입니다.", "문의",
'''<p class="lead">메일로 보내 주세요: <a href="mailto:skyapps.help@gmail.com">skyapps.help@gmail.com</a></p>
<h2>계산이 틀린 것 같다면</h2><p>아래 세 가지를 함께 적어 주시면 빨리 확인할 수 있습니다.</p><ol><li>사용한 페이지 주소</li><li>넣은 값과 나온 결과</li><li>비교한 고지서나 공식 안내의 금액</li></ol><p>주민등록번호나 계좌번호 같은 개인정보는 가리고 보내 주세요.</p>
<h2>파일 도구가 안 된다면</h2><p>기기 이름, 브라우저, 파일 종류와 크기를 알려 주세요. 파일 자체는 보내지 않아도 됩니다.</p>
<h2>답변</h2><p>보통 2~5일 안에 답합니다. 세금 신고나 대출 상품에 대한 개인 상담은 해 드리지 않습니다.</p>''')
