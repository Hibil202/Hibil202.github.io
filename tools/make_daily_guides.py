#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate the three hub-app guide pages (photo/pdf/video) from each app's about shell."""
import os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def read(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return f.read()

def write(p, s):
    full = os.path.join(ROOT, p)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8") as f:
        f.write(s)

def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
             .replace('"', "&quot;"))

def build(app, slug, title, desc, h1, main_html, site_name, tabs_html, extra_ld):
    src = read(os.path.join(app, "about", "index.html"))
    url = "https://hibil202.github.io/%s/%s/" % (app, slug)
    og_img = "https://hibil202.github.io/%s/og.png" % app

    out = src
    out = re.sub(r"<title>[^<]*</title>", "<title>%s</title>" % esc(title), out, count=1)
    out = re.sub(r'<meta name="description" content="[^"]*">',
                 '<meta name="description" content="%s">' % esc(desc), out, count=1)
    out = re.sub(r'<link rel="canonical" href="[^"]*">',
                 '<link rel="canonical" href="%s">' % url, out, count=1)
    out = re.sub(r'<meta property="og:title" content="[^"]*">',
                 '<meta property="og:title" content="%s">' % esc(title), out, count=1)
    out = re.sub(r'<meta property="og:description" content="[^"]*">',
                 '<meta property="og:description" content="%s">' % esc(desc), out, count=1)
    out = re.sub(r'<meta property="og:url" content="[^"]*">',
                 '<meta property="og:url" content="%s">' % url, out, count=1)
    out = out.replace('<meta property="og:type" content="website">',
                      '<meta property="og:type" content="article">', 1)

    ld = (
      '<script type="application/ld+json">'
      '{"@context": "https://schema.org", "@type": "Article", "headline": "%s", '
      '"description": "%s", "url": "%s", "datePublished": "2026-12-13", '
      '"dateModified": "2026-12-13", "inLanguage": "ko", '
      '"author": {"@type": "Organization", "name": "%s"}, '
      '"publisher": {"@type": "Organization", "name": "%s"}, '
      '"mainEntityOfPage": {"@type": "WebPage", "@id": "%s"}}</script>\n'
      '<script type="application/ld+json">'
      '{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": ['
      '{"@type": "ListItem", "position": 1, "name": "%s", "item": "https://hibil202.github.io/%s/"},'
      '{"@type": "ListItem", "position": 2, "name": "%s", "item": "%s"}]}</script>\n'
      % (esc(h1), esc(desc), url, site_name, site_name, url, site_name, app, esc(title), url)
    ) + extra_ld
    out = out.replace("</head>", ld + "</head>", 1)

    body = '%s<h1 class="ph">%s</h1><article class="content narrow">%s</article>\n' % (
        tabs_html, h1, main_html)
    out, n = re.subn(r"<main>.*?</main>", "<main>\n" + body + "</main>", out, count=1, flags=re.S)
    assert n == 1, app
    write(os.path.join(app, slug, "index.html"), out)
    print("wrote", app, slug)


# ---------------------------------------------------------------- photo
PHOTO_TABS = ('<nav class="tabs" aria-label="사진 도구"><a href="../">용량 줄이기</a>'
              '<a href="../to-pdf/">PDF 만들기</a><a href="../heic-to-jpg/">HEIC → JPG</a>'
              '<a href="../resize/">크기 조절</a><a href="../convert/">형식 변환</a>'
              '<a href="../crop/">자르기</a><a href="../id-photo/">증명사진</a>'
              '<a href="../gif-maker/">움짤 만들기</a><a href="../remove-location/">위치정보 삭제</a></nav>')

PHOTO_BODY = """
<p class="lead">카카오톡은 사진을 보낼 때 화질을 줄여서 보냅니다. 그래서 "원본으로 보냈다"고 생각했는데 상대 화면에서는 흐릿한 경우가 많아요. 카톡의 압축 방식과, 미리 용량을 맞춰 두는 계산법을 정리했습니다.</p>
<h2>카톡은 언제 사진을 줄이나요</h2>
<p>카카오톡은 사진을 보낼 때 대화방에 맞춰 다시 압축합니다. 보낼 때의 화질은 채팅방 설정에서 '원본'을 고를 수 있지만, 상대가 받아서 저장하거나 다시 보낼 때 한 번 더 줄어들 수 있습니다. 급하게 여러 장을 보낼 때 화질이 무너지는 이유입니다.</p>
<ul>
<li>증명사진·서류처럼 규격이 중요한 사진은 <strong>미리 원하는 픽셀과 KB로 맞춰</strong> 보내는 편이 안전합니다.</li>
<li>사진 여러 장을 한 번에 보낼 때는 압축이 더 세게 들어갑니다. 중요한 사진은 따로 보내세요.</li>
<li>아이폰 사진(HEIC)은 상대 기기나 PC에서 안 열릴 수 있습니다. 보내기 전에 JPG로 바꾸면 실패가 줄어요.</li>
</ul>
<h2>목표 용량 계산법</h2>
<p>용량은 대체로 <strong>픽셀 수 × 압축률</strong>로 정해집니다. 크기를 절반으로 줄이면 픽셀 수는 4분의 1이 되므로, 가장 효과가 큰 손잡이는 품질이 아니라 크기입니다. 3000px 사진을 1080px로 줄이면 픽셀은 약 8분의 1이 됩니다.</p>
<table>
<thead><tr><th>쓰는 곳</th><th>권장 픽셀</th><th>목표 용량</th></tr></thead>
<tbody>
<tr><td>프로필·썸네일</td><td>400 × 400</td><td>50~100KB</td></tr>
<tr><td>블로그·카페 본문</td><td>가로 1,000~1,200px</td><td>200~400KB</td></tr>
<tr><td>인스타그램 정사각</td><td>1,080 × 1,080</td><td>300KB 안팎</td></tr>
<tr><td>증명사진(3.5×4.5cm, 300dpi)</td><td>413 × 531</td><td>제출처 기준(보통 100~500KB)</td></tr>
<tr><td>관공서 첨부</td><td>긴 쪽 1,000~1,500px</td><td>1MB·2MB·5MB 중 안내된 값</td></tr>
</tbody>
</table>
<h2>줄이는 순서</h2>
<ol>
<li><strong>크기부터</strong> 줄입니다. 긴 쪽 길이를 1,080px 정도로 맞추면 대부분 해결됩니다.</li>
<li>그래도 넘치면 <strong>품질</strong>을 80% → 70%로 내립니다.</li>
<li>형식은 JPG가 가장 가볍습니다. 투명 배경이 필요할 때만 PNG를 쓰세요.</li>
</ol>
<div class="note">제출용 사진에는 촬영 위치와 기기 정보가 함께 들어 있습니다. 집 주소가 찍힌 사진을 올리기 전에 위치정보를 지우면 좋아요.</div>
<h2>이 도구로 바로 하기</h2>
<ul>
<li><a href="../">사진 용량 줄이기</a> — 원하는 KB를 넣으면 그 용량에 맞춰 압축합니다. 여러 장도 한 번에 됩니다.</li>
<li><a href="../resize/">사진 크기 조절</a> — 픽셀·비율로 크기만 바꿀 때</li>
<li><a href="../heic-to-jpg/">HEIC → JPG 변환</a> — 아이폰 사진을 어디서나 열리게</li>
<li><a href="../remove-location/">위치정보 지우기</a> — 제출 전 촬영 장소 삭제</li>
</ul>
<p>사진은 서버로 올라가지 않고 기기 안에서만 처리됩니다.</p>
"""

build(
    "photo", "kakao-photo-size",
    "카톡 사진 용량 줄이기 — 화질 유지하며 보내는 법 | 줄여줘",
    "카카오톡이 사진을 압축하는 방식과 목표 KB 계산법, 인스타·증명사진·관공서 첨부별 권장 픽셀과 줄이는 순서를 정리했습니다.",
    "카톡 사진 용량 줄이기",
    PHOTO_BODY,
    "줄여줘", PHOTO_TABS, ""
)

# ---------------------------------------------------------------- pdf
PDF_TABS = ('<nav class="tabs" aria-label="PDF 도구"><a href="../merge/">합치기</a>'
            '<a href="../split/">나누기</a><a href="../organize/">페이지 정리</a>'
            '<a href="../jpg-to-pdf/">사진→PDF</a><a href="../pdf-to-jpg/">PDF→사진</a>'
            '<a href="../hwp/">한글 변환</a><a href="../pdf-to-text/">PDF→글자</a>'
            '<a href="../compress/">용량 줄이기</a><a href="../page-numbers/">쪽 번호</a></nav>')

PDF_BODY = """
<p class="lead">관공서·학교·회사에 서류를 낼 때 "5MB 이하" 같은 제한에 걸려 본 적이 있을 겁니다. 휴대폰으로 찍은 사진을 PDF로 만들면 한 장에 3~5MB가 되기 때문에, 열 장짜리 서류는 금방 30MB가 넘습니다. 해상도와 색상만 조정해도 제한 안에 들어옵니다.</p>
<h2>1. 사진으로 찍어 PDF로 만드는 순서</h2>
<ol>
<li>서류를 평평한 곳에 놓고, 그림자가 지지 않게 위에서 찍습니다. 조명은 옆에서 비추면 글자가 또렷합니다.</li>
<li>삐뚤어진 사진은 잘라서 반듯하게 맞춥니다.</li>
<li>여러 장을 <a href="../jpg-to-pdf/">사진→PDF</a>로 한 파일로 묶습니다. 순서는 파일을 고른 순서대로 들어갑니다.</li>
<li>용량이 넘으면 <a href="../compress/">용량 줄이기</a>로 한 번 더 압축합니다.</li>
</ol>
<h2>2. 해상도는 어디까지 필요할까</h2>
<p>A4 한 장을 300dpi로 스캔하면 2,480 × 3,508px입니다. 인쇄 품질 기준이고, 화면으로 보거나 제출만 하는 서류에는 과합니다. 200dpi(1,654 × 2,339px)면 글자를 읽는 데 충분하고 용량은 절반 가까이 줄어듭니다.</p>
<table>
<thead><tr><th>용도</th><th>긴 쪽 픽셀</th><th>한 장당 대략</th></tr></thead>
<tbody>
<tr><td>제출·보관용(글자 위주)</td><td>1,600~2,000px</td><td>200~600KB</td></tr>
<tr><td>인쇄용</td><td>3,500px(300dpi)</td><td>2~5MB</td></tr>
<tr><td>미리보기·메일</td><td>1,000px</td><td>100~200KB</td></tr>
</tbody>
</table>
<h2>3. 색상을 회색조로 바꾸면 절반이 줄어듭니다</h2>
<p>도장이나 서명 색이 중요하지 않은 문서라면 회색조(그레이스케일)가 가장 효과적입니다. 컬러 사진 한 장이 1MB라면 회색조로 바꿨을 때 400~500KB 수준이 됩니다. 반대로 신분증·도장이 찍힌 서류는 컬러를 유지해야 하니, 그때는 해상도를 먼저 낮추세요.</p>
<h2>4. 제한 용량에 맞추는 계산</h2>
<p>10쪽을 10MB로 내야 한다면 한 쪽당 1MB가 기준입니다. 5쪽에 5MB라면 같습니다. <strong>전체 제한 ÷ 쪽 수</strong>로 한 장 목표를 먼저 정하고, 그 목표에 맞춰 해상도와 품질을 조정하면 몇 번씩 다시 시도하지 않아도 됩니다.</p>
<div class="note">기관마다 제한이 다릅니다. 같은 정부 서비스라도 5MB인 곳과 10MB인 곳이 있으니, 제출 화면의 안내 문구를 먼저 확인하세요.</div>
<h2>5. 제출 전에 확인할 것</h2>
<ul>
<li>쪽 순서와 빠진 장이 없는지 — <a href="../organize/">페이지 정리</a>로 순서를 바꾸고 빠진 쪽을 확인할 수 있습니다.</li>
<li>쪽 번호가 필요하면 <a href="../page-numbers/">쪽 번호</a>로 한 번에 넣습니다.</li>
<li>스캔본은 원본 대조를 요구할 수 있습니다. 중요한 서류는 원본을 함께 보관하세요.</li>
<li>한글 파일을 제출해야 한다면 <a href="../hwp/">한글 변환</a>으로 PDF·워드로 바꿀 수 있습니다.</li>
</ul>
<p>파일은 서버로 올라가지 않고 브라우저 안에서만 처리됩니다.</p>
"""

build(
    "pdf", "scan-to-pdf",
    "휴대폰 스캔 PDF 제출 — 5MB·10MB 제한 맞추기 | PDF공방",
    "휴대폰으로 서류를 찍어 PDF로 만들고 5MB·10MB 제한에 맞추는 방법. A4 해상도 기준, 회색조로 줄이기, 쪽당 목표 용량 계산을 정리했습니다.",
    "휴대폰 스캔 PDF, 용량 제한 맞추기",
    PDF_BODY,
    "PDF공방", PDF_TABS, ""
)

# ---------------------------------------------------------------- video
VIDEO_TABS = ('<nav class="tabs" aria-label="영상 도구"><a href="../compress/">용량 줄이기</a>'
              '<a href="../mp4/">MP4 변환</a><a href="../gif/">GIF·움짤</a>'
              '<a href="../extract-audio/">소리 추출</a><a href="../audio/">음원 변환</a>'
              '<a href="../ringtone/">벨소리</a></nav>')

VIDEO_BODY = """
<p class="lead">업로드가 느리거나 "처리 중"에서 오래 멈춘다면 파일이 너무 무거운 경우가 많습니다. 유튜브는 권장 비트레이트를 공개하고 있으니, 그 숫자로 내 영상의 목표 용량을 먼저 계산할 수 있습니다.</p>
<h2>1. 유튜브가 권장하는 업로드 설정</h2>
<p>컨테이너 MP4, 영상 H.264, 오디오 AAC-LC가 기본입니다. 프레임레이트는 <strong>촬영한 그대로</strong> 두는 것이 권장 사항입니다.</p>
<table>
<thead><tr><th>해상도</th><th>24·25·30fps</th><th>48·50·60fps</th></tr></thead>
<tbody>
<tr><td>2160p (4K)</td><td>35~45 Mbps</td><td>53~68 Mbps</td></tr>
<tr><td>1440p (2K)</td><td>16 Mbps</td><td>24 Mbps</td></tr>
<tr><td>1080p</td><td>8 Mbps</td><td>12 Mbps</td></tr>
<tr><td>720p</td><td>5 Mbps</td><td>7.5 Mbps</td></tr>
<tr><td>480p</td><td>2.5 Mbps</td><td>4 Mbps</td></tr>
</tbody>
</table>
<p>이 표는 <strong>참고 기준</strong>입니다. 유튜브는 "비트레이트 제한은 필요 없다"고 안내하므로, 화질을 지키고 싶다면 표의 값 근처에서 맞추면 됩니다.</p>
<h2>2. 목표 용량 계산</h2>
<p>용량(MB) = 비트레이트(Mbps) × 60 × 길이(분) ÷ 8. 10분 영상을 1080p 30fps(8Mbps)로 내보내면 8 × 60 × 10 ÷ 8 = <strong>600MB</strong>입니다. 같은 영상을 4K 45Mbps로 내보내면 3,375MB, 즉 3.4GB가 됩니다.</p>
<table>
<thead><tr><th>길이</th><th>1080p 8Mbps</th><th>4K 45Mbps</th></tr></thead>
<tbody>
<tr><td>1분</td><td>60MB</td><td>338MB</td></tr>
<tr><td>10분</td><td>600MB</td><td>3,375MB</td></tr>
<tr><td>30분</td><td>1.8GB</td><td>10GB</td></tr>
</tbody>
</table>
<h2>3. 업로드용과 전송용은 다릅니다</h2>
<p>유튜브는 업로드된 파일을 다시 인코딩합니다. 그래서 <strong>업로드용은 너무 세게 압축하면 손실이 두 번</strong> 생깁니다. 업로드용은 권장 비트레이트 근처로 두고, 카톡·메일로 보낼 사본만 따로 줄이는 편이 좋습니다.</p>
<ul>
<li>업로드용: 해상도 유지, 비트레이트는 표의 값 근처</li>
<li>카톡 전송용: 긴 쪽 1,280px, 카톡 동영상 한도에 맞춰 압축</li>
<li>메일 첨부: 25MB 안팎이 안전, 길면 링크 공유가 낫습니다</li>
</ul>
<h2>4. 줄이는 순서</h2>
<ol>
<li><strong>해상도</strong>를 한 단계 내립니다(4K → 1080p). 체감 화질 손실이 가장 적고 용량은 크게 줍니다.</li>
<li>그다음 <strong>비트레이트</strong>를 표 아래쪽으로 맞춥니다.</li>
<li>마지막으로 <strong>프레임레이트</strong>를 낮춥니다. 움직임이 많은 영상은 끊겨 보일 수 있어 마지막 순서입니다.</li>
</ol>
<h2>5. 바로 하기</h2>
<ul>
<li><a href="../compress/">동영상 용량 줄이기</a> — 목표 용량(예: 카톡 300MB)을 넣으면 그 크기에 맞춰 압축합니다.</li>
<li><a href="../mp4/">MP4 변환</a> — MOV·WEBM·MKV를 어디서나 열리는 형식으로</li>
<li><a href="../extract-audio/">소리만 뽑기</a> — 영상에서 MP3·M4A로 음원 추출</li>
</ul>
<p>영상은 서버로 올라가지 않고 기기 안에서만 처리됩니다.</p>
"""

build(
    "video", "youtube-upload-compress",
    "유튜브 업로드용 영상 압축 — 권장 비트레이트로 용량 계산 | 영상공방",
    "유튜브 권장 업로드 비트레이트(1080p 8Mbps, 4K 35~45Mbps)로 영상 용량을 계산하고, 업로드용과 카톡 전송용을 나눠 압축하는 방법을 정리했습니다.",
    "유튜브 업로드용 영상 압축",
    VIDEO_BODY,
    "영상공방", VIDEO_TABS, ""
)
