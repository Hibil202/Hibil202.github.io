import json, re, pathlib, esprima, quickjs

ROOT = pathlib.Path('projects/hibil202-github-io')

# --- 1) 構文チェック（全 JS） ---
for p in sorted(ROOT.glob('rireki/js/*.js')) + sorted(ROOT.glob('furusato/js/*.js')):
    src = p.read_text(encoding='utf-8')
    try:
        esprima.parseScript(src)
        print('syntax OK  ', p)
    except Exception as e:
        print('SYNTAX FAIL', p, e)

# --- 2) 計算エンジンを実行して検証 ---
ctx = quickjs.Context()
ctx.eval((ROOT / 'rireki/js/calc.js').read_text(encoding='utf-8'))
ctx.eval((ROOT / 'furusato/js/calc.js').read_text(encoding='utf-8'))

def js(expr):
    return ctx.eval('JSON.stringify(%s)' % expr)

def R(expr):
    return json.loads(js(expr))

fails = []
def eq(label, got, want):
    ok = got == want
    if not ok:
        fails.append((label, got, want))
    print(('  OK  ' if ok else '  NG  ') + label + ' → ' + repr(got) + ('' if ok else ' (expected %r)' % (want,)))

print('\n== 和暦・元号 ==')
for (y, m, d), want in [((2019, 5, 1), '令和元年'), ((2019, 4, 30), '平成31年'),
                        ((1989, 1, 8), '平成元年'), ((1989, 1, 7), '昭和64年'),
                        ((1926, 12, 25), '昭和元年'), ((1868, 1, 25), '明治元年')]:
    eq('eraOf %d-%d-%d' % (y, m, d), R('(function(){var e=Rireki.eraOf(%d,%d,%d);return e?Rireki.eraYearText(e,%d):null})()' % (y, m, d, y)), want)

print('\n== 和暦→西暦（存在しない日付） ==')
eq('昭和64年1月7日', R('Rireki.toSeireki("昭和",64,1,7)'), {'y': 1989, 'm': 1, 'd': 7})
eq('昭和64年1月8日', R('Rireki.toSeireki("昭和",64,1,8)'), None)
eq('昭和64年2月1日', R('Rireki.toSeireki("昭和",64,2,1)'), None)
eq('平成1年1月7日', R('Rireki.toSeireki("平成",1,1,7)'), None)
eq('平成1年1月8日', R('Rireki.toSeireki("平成",1,1,8)'), {'y': 1989, 'm': 1, 'd': 8})
eq('令和8年2月30日', R('Rireki.toSeireki("令和",8,2,30)'), None)
eq('令和8年2月28日', R('Rireki.toSeireki("令和",8,2,28)'), {'y': 2026, 'm': 2, 'd': 28})
eq('令和8年（月のみ）', R('Rireki.toSeireki("令和",8,2)'), {'y': 2026, 'm': 2, 'd': None})
eq('明治45年7月30日', R('Rireki.toSeireki("明治",45,7,30)'), None)
eq('明治45年7月29日', R('Rireki.toSeireki("明治",45,7,29)'), {'y': 1912, 'm': 7, 'd': 29})

print('\n== 早生まれ・学歴 ==')
eq('1990-01-10 早生まれ', R('Rireki.isEarlyBorn({y:1990,m:1,d:10})'), True)
eq('1990-04-01 早生まれ', R('Rireki.isEarlyBorn({y:1990,m:4,d:1})'), True)
eq('1990-04-02 早生まれでない', R('Rireki.isEarlyBorn({y:1990,m:4,d:2})'), False)
t1 = R('(function(){var t=Rireki.schoolTable({y:1990,m:1,d:10});return [t.entry,t.rows[0].inY,t.rows[0].outY,t.rows[1].inY,t.rows[2].inY,t.rows[3].inY,t.rows[3].outY,t.rows[0].inAge,t.rows[3].outAge]})()')
eq('1990-01-10 学歴 [小入学,小入,小卒,中入,高入,大入,大卒,小入時齢,大卒時齢]', t1, [1996, 1996, 2002, 2002, 2005, 2008, 2012, 6, 22])
t2 = R('(function(){var t=Rireki.schoolTable({y:1995,m:7,d:15});return [t.entry,t.rows[3].inY,t.rows[3].outY,t.rows[0].inAge,t.rows[3].outAge]})()')
eq('1995-07-15 学歴 [小入学,大入,大卒,小入時齢,大卒時齢]', t2, [2002, 2014, 2018, 7, 22])
t3 = R('(function(){var t=Rireki.schoolTable({y:1995,m:7,d:15},{ronin:2,leave:1});return [t.rows[3].inY,t.rows[3].outY,t.rows[8].inY,t.rows[9].outY]})()')
eq('浪人2年・留年1年 大入/大卒/修士入/博士卒', t3, [2016, 2021, 2021, 2026])
eq('resumeText 早生まれ和暦', R('Rireki.resumeText({y:1990,m:1,d:10})').split('\n')[:4],
   ['平成8年4月\u3000○○小学校\u3000入学', '平成14年3月\u3000○○小学校\u3000卒業',
    '平成14年4月\u3000○○中学校\u3000入学', '平成17年3月\u3000○○中学校\u3000卒業'])
eq('resumeText 西暦', R('Rireki.resumeText({y:1995,m:7,d:15},{style:"seireki"})').split('\n')[6],
   '2014年4月\u3000○○大学 ○○学部○○学科\u3000入学')
eq('year boundary 1989年4月の和暦', R('Rireki.ymLabel(1989,4,"wareki")'), '平成元年4月')
eq('boundary month 1989年1月の併記', R('Rireki.eraMonth(1989,1)'), '昭和64年／平成元年')

print('\n== ふるさと納税 ==')
s = R('Furusato.simulate({income:5000000,family:"single"})')
eq('年収500万・独身 上限', s['limit'], 61000)
eq('年収500万・独身 自己負担相当の差', s['totalCut'] + s['netCost'], s['limit'] if abs(s['totalCut'] + s['netCost'] - s['limit']) < 3000 else None)
eq('年収500万・独身 安全額', s['safe'], 54000)
eq('年収500万・独身 返礼品', s['gift'], 18000)
for inc, fam, want in [(3000000, 'single', 28000), (7000000, 'single', 108000), (10000000, 'single', 177000),
                       (5000000, 'spouse', 50000), (1000000, 'single', 2000), (20000000, 'single', None)]:
    r = R('Furusato.simulate({income:%d,family:"%s"})' % (inc, fam))
    if want is not None:
        eq('年収%d万・%s' % (inc // 10000, fam), r['limit'], want)
    else:
        print('  info 年収%d万・%s → %s（NaN なし: %s）' % (inc // 10000, fam, r['limit'], all(isinstance(v, (int, float)) for v in r.values())))

print('\n== NaN・極端な入力の確認 ==')
cases = [
    '{income:0,family:"single"}',
    '{income:-100,family:"single"}',
    '{income:5000000,family:"spouse",depGeneral:4,depSpecific:4,depElderly:4,depParent:4}',
    '{income:5000000,family:"single",ideco:1200000,medical:3000000,other:500000,housing:400000}',
    '{income:5000000,family:"single",social:0}',
    '{income:5000000,family:"single",social:"1500000"}',
    '{income:50000000,family:"single",housing:5000000}',
]
for c in cases:
    r = R('Furusato.simulate(%s)' % c)
    bad = [k for k, v in r.items() if not isinstance(v, (int, float)) or (isinstance(v, float) and v != v)]
    print(('  OK  ' if not bad else '  NG  ') + c + ' → limit=' + str(r['limit']) + (' NaN/型異常:' + str(bad) if bad else ''))
    if bad:
        fails.append((c, bad, 'no NaN'))

print('\n== 早見表と計算エンジンの一致 ==')
html = (ROOT / 'furusato/hayamihyou/index.html').read_text(encoding='utf-8')
rows = re.findall(r'<tr><td class="n"><b>([\d,]+)万円</b></td>(.*?)</tr>', html)
mismatch = 0
keys = ['single', 'couple', 'hs', 'hsuni', 'parent']
for inc_s, cells in rows:
    inc = int(inc_s.replace(',', '')) * 10000
    vals = [int(v.replace(',', '').replace('円', '')) for v in re.findall(r'<td class="n">([\d,]+円)</td>', cells)]
    calc = R('(function(){var r=Furusato.hayami(%d,%d,250000)[0];return [r.vals.single,r.vals.couple,r.vals.hs,r.vals.hsuni,r.vals.parent]})()' % (inc, inc))
    if vals != calc:
        mismatch += 1
        print('  NG  %s万円 表=%s 計算=%s' % (inc_s, vals, calc))
print('  早見表 %d 行 / 不一致 %d 行' % (len(rows), mismatch))
if mismatch:
    fails.append(('hayami table', mismatch, 0))

print('\n==== 失敗 %d 件 ====' % len(fails))
for f in fails:
    print(f)
