"""真实浏览器走查。用法: python3 tests/e2e.py <base_url> <截图目录>；需安装 playwright"""
import sys, re, json
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright

BASE, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
WX = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.44 NetType/WIFI'

def session(name, fn, **ctx):
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, **ctx)
        c.set_default_timeout(6000)
        g = c.new_page()
        g.on('pageerror', lambda e: errs.append(f'pageerror {e}'))
        g.on('console', lambda m: errs.append('console ' + m.text) if m.type == 'error' else None)
        try:
            fn(g, lambda n, full=True: g.screenshot(path=f'{OUT}/{n}.png', full_page=full))
        except Exception as e:
            errs.append(f'FAIL {type(e).__name__} {str(e)[:500]} @ {g.url}')
            g.screenshot(path=f'{OUT}/fail-{name}.png')
        b.close()
    return name, errs

def goto(g, path):
    g.goto(BASE + '#' + path); g.wait_for_selector('main'); g.wait_for_timeout(250)

def at(g, prefix):
    g.wait_for_function('p => location.hash.startsWith("#" + p)', arg=prefix)

def login(g, coach=False):
    goto(g, '/login' + ('?type=coach' if coach else ''))
    if coach:
        g.fill('[name=account]', '13800000000'); g.fill('[name=password]', '123456')
    g.check('[name=agree]'); g.click('[data-act=login]')
    g.wait_for_function("!location.hash.startsWith('#/login')"); g.wait_for_timeout(200)

def no_overflow(g, path):
    w = g.evaluate('document.documentElement.scrollWidth')
    assert w <= g.viewport_size['width'], f'{path} 横向溢出 {w}'

def flow_create(g, shot):
    g.goto(BASE); g.wait_for_selector('.team'); shot('home')
    login(g); goto(g, '/coupons'); g.click('[data-act=claim]'); g.wait_for_timeout(200)
    goto(g, '/book/create')
    for act in ['venue', 'project', 'size', 'ages']:
        g.click(f'[data-act={act}]'); g.click('.opts button >> nth=' + ('1' if act == 'size' else '0'))
    g.click('[data-act=slot]'); g.click('.days button >> nth=3'); g.click('.grid .chip:not([disabled]) >> nth=6'); shot('slot', False)
    g.click('[data-act=time]:not([disabled])')
    g.check('[name=stu] >> nth=0'); shot('create'); g.click('[data-act=submit]')
    at(g, '/confirm'); g.wait_for_selector('[data-act=pay]')
    g.click('[data-act=pay]'); assert '同意' in g.inner_text('#toast')
    g.click('[data-act=coupon]'); g.click('.opts button >> nth=1'); g.wait_for_timeout(200)
    assert '¥42' in g.inner_text('.bar')
    g.check('[name=agree]'); shot('confirm'); g.click('[data-act=pay]')
    at(g, '/class/'); g.wait_for_selector('.mem'); shot('detail')
    g.click('[data-act=cancel]'); g.click('.dialog [data-act=ok]'); g.wait_for_timeout(400)
    assert '用户取消' in g.inner_text('main')

def flow_join(g, shot):
    goto(g, '/book/join'); shot('join')
    g.fill('#kw', '篮球'); g.wait_for_timeout(500)
    assert g.evaluate("document.activeElement.id") == 'kw'
    assert all('篮球' in t for t in g.locator('.cls h3').all_inner_texts())
    g.fill('#kw', ''); g.wait_for_timeout(500)
    g.click('[data-act=project]'); g.click('.opts button:has-text("体适能+篮球")'); g.wait_for_timeout(200)
    g.click('.cls a:has-text("加入拼班")')
    at(g, '/login'); g.check('[name=agree]'); g.click('[data-act=login]')
    at(g, '/join/'); g.check('[name=stu] >> nth=0'); g.check('[name=stu] >> nth=1'); shot('joinform')
    g.click('[data-act=ok]'); at(g, '/confirm'); g.check('[name=agree]'); g.click('[data-act=pay]')
    at(g, '/class/'); g.wait_for_selector('.mem'); assert '邀请加入' in g.inner_text('.bar')
    goto(g, '/book/mine'); shot('mine-classes'); goto(g, '/book/history'); shot('history')
    g.click('.seg button:has-text("已结课")'); g.click('a:has-text("评价教练")'); g.wait_for_selector('.rate')
    g.click('.rate button >> nth=4'); g.fill('textarea', '很好 <img src=x onerror=alert(1)>'); shot('review'); g.click('[data-act=ok]'); g.wait_for_timeout(400)
    goto(g, '/coach/1'); assert '<img src=x' in g.inner_text('main'); shot('coach')

ALL = ['/', '/course/2', '/about', '/book/join', '/book/create', '/book/mine', '/book/history', '/class/118', '/join/118', '/student/new', '/student/1', '/coaches', '/coach/2', '/coach-apply', '/mall', '/goods/1', '/redeems', '/points', '/coupons', '/activities/recent', '/activities/mine', '/activity/2', '/mine', '/profile', '/students', '/card', '/orders', '/feedback', '/contract/service', '/contract/privacy', '/poster']
def flow_pages(width):
    def f(g, shot):
        g.set_viewport_size({'width': width, 'height': 700}); login(g)
        for p in ALL:
            goto(g, p); no_overflow(g, p)
            assert '重试' not in g.inner_text('main') and len(g.inner_text('main')) > 2, p
            if width == 390: shot('p' + p.replace('/', '-'))
    return f

def flow_mall(g, shot):
    login(g); goto(g, '/goods/1'); g.click('.chip >> nth=0'); g.click('.chip >> nth=3'); g.click('[data-act=ok]')
    at(g, '/redeem'); g.click('[data-act=ok]'); g.click('.dialog [data-act=ok]'); at(g, '/redeems'); g.wait_for_selector('.media')
    goto(g, '/activity/2'); g.click('[data-act=on]'); g.wait_for_selector('[data-act=off]')
    goto(g, '/student/new'); g.fill('[name=nick]', '皮球'); g.check('[value=男]'); g.fill('[name=birthday]', '2020-01-01'); g.fill('[name=realName]', '测试'); g.check('[value=护照]'); g.fill('[name=certNo]', 'E12345678')
    g.click('[data-act=ok]'); g.wait_for_timeout(400); goto(g, '/students'); assert '皮球' in g.inner_text('main')

def flow_coach(g, shot):
    login(g, True); at(g, '/work'); shot('work')
    goto(g, '/work/jobs'); shot('jobs'); g.click('[data-act=yes]'); g.wait_for_timeout(300)
    goto(g, '/work/time'); g.click('[data-act=weekend]'); g.wait_for_timeout(200); shot('worktime')
    for p in ['/work/classes', '/work/students', '/work/profile', '/work/bio', '/contract/coach']: goto(g, p); no_overflow(g, p)
    goto(g, '/work/class/101'); g.fill('[name=plan]', '热身 10 分钟'); g.click('[data-act=save]'); g.wait_for_timeout(200); g.reload(); g.wait_for_selector('[name=plan]')
    assert g.input_value('[name=plan]') == '热身 10 分钟'; shot('workclass')

def flow_wechat(g, shot):
    g.goto(BASE + '?r=' + '%2Fclass%2F118'); g.wait_for_selector('.mem')
    assert '拼班 118' in g.title() and not g.is_visible('.nav')
    g.click('[data-act=share] >> nth=0'); assert '右上角' in g.inner_text('#layer'); shot('wechat', False)
    g.goto(BASE + '?r=' + '%2F%2Fevil.com'); g.wait_for_selector('.team')

def flow_expired(g, shot):
    # 篡改/损坏的本地数据应自动重建
    g.goto(BASE); g.evaluate("localStorage.setItem('qd_h5_v1','{bad')"); g.reload(); g.wait_for_selector('.team')
    goto(g, '/nope'); g.wait_for_selector('.team'); goto(g, '/class/99999'); assert '不存在' in g.inner_text('main')

JOBS = [('create', flow_create, {}), ('join', flow_join, {}), ('pages390', flow_pages(390), {}), ('pages320', flow_pages(320), {}), ('mall', flow_mall, {}), ('coach', flow_coach, {}), ('wechat', flow_wechat, {'user_agent': WX}), ('robust', flow_expired, {})]
if __name__ == '__main__':
    with ThreadPoolExecutor(4) as ex:
        res = list(ex.map(lambda j: session(j[0], j[1], **j[2]), JOBS))
    for n, e in res: print('OK  ' if not e else 'FAIL', n, *e, sep='\n     ' if e else ' ')
    sys.exit(any(e for _, e in res))
