"""微信端点测试：用本地假接口代替微信服务器。用法: python3 tests/wechat_test.py [php 路径]"""
import hashlib, http.cookiejar, http.server, json, os, socket, subprocess, sys, tempfile, threading, time, urllib.parse, urllib.request

PHP = sys.argv[1] if len(sys.argv) > 1 else 'php'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
hits = []

class Fake(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        p = urllib.parse.urlparse(self.path); hits.append(p.path)
        r = {'/cgi-bin/token': {'access_token': 'TOKEN', 'expires_in': 7200},
             '/cgi-bin/ticket/getticket': {'errcode': 0, 'ticket': 'TICKET', 'expires_in': 7200},
             '/sns/oauth2/access_token': {'access_token': 'UT', 'openid': 'OPENID'} if 'code=GOOD' in p.query else {'errcode': 40029, 'errmsg': 'invalid code'},
             '/sns/userinfo': {'openid': 'OPENID', 'nickname': '小婉', 'headimgurl': 'http://thirdwx.qlogo.cn/a'}}[p.path]
        self.send_response(200); self.end_headers(); self.wfile.write(json.dumps(r).encode())
    def log_message(self, *a): pass

def port():
    with socket.socket() as s: s.bind(('127.0.0.1', 0)); return s.getsockname()[1]

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a): return None

fake = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Fake)
threading.Thread(target=fake.serve_forever, daemon=True).start()
tmp = tempfile.mkdtemp(); pt = port(); origin = f'http://127.0.0.1:{pt}'
with open(tmp + '/c.php', 'w') as f:
    f.write(f"<?php return ['appid'=>'wxtest','secret'=>'s','origin'=>'{origin}','path'=>'/h5/','cache_dir'=>'{tmp}/cache'];")
env = {**os.environ, 'QD_WECHAT_CONFIG': tmp + '/c.php', 'QD_WECHAT_API': f'http://127.0.0.1:{fake.server_port}'}
srv = subprocess.Popen([PHP, '-S', f'127.0.0.1:{pt}', '-t', ROOT], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(50):
        try: socket.create_connection(('127.0.0.1', pt), 1).close(); break
        except OSError: time.sleep(.1)
    op = urllib.request.build_opener(NoRedirect, urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def get(q):
        try: r = op.open(f'{origin}/h5/wechat/index.php?{urllib.parse.urlencode(q)}', timeout=8)
        except urllib.error.HTTPError as e: r = e
        return r.status, r.headers.get('Location'), r.read().decode()
    js = lambda q: json.loads(get(q)[2])

    url = origin + '/h5/?r=%2Fclass%2F118&from=singlemessage'
    d = js({'a': 'jsconfig', 'url': url + '#/x'})['data']
    want = hashlib.sha1(f"jsapi_ticket=TICKET&noncestr={d['nonceStr']}&timestamp={d['timestamp']}&url={url}".encode()).hexdigest()
    assert d['signature'] == want
    js({'a': 'jsconfig', 'url': url}); assert hits.count('/cgi-bin/token') == 1, '应使用缓存'
    assert js({'a': 'jsconfig', 'url': 'https://evil.com/'})['code'] == 1
    assert js({'a': 'jsconfig', 'url': origin + '.evil.com/'})['code'] == 1
    assert js({'a': 'me'})['code'] == 1

    route = '/login?wx=1&back=%2Fmine'
    loc = get({'a': 'oauth', 'r': route})[1]
    q = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query)
    assert loc.startswith('https://open.weixin.qq.com/') and loc.endswith('#wechat_redirect')
    assert q['redirect_uri'] == [origin + '/h5/wechat/index.php?a=callback']
    get({'a': 'callback', 'code': 'GOOD', 'state': 'forged'}); assert js({'a': 'me'})['code'] == 1, 'state 伪造应拒绝'
    st = lambda r: urllib.parse.parse_qs(urllib.parse.urlparse(get({'a': 'oauth', 'r': r})[1]).query)['state'][0]
    assert get({'a': 'callback', 'code': 'BAD', 'state': st(route)})[1] == f'{origin}/h5/#{route}'
    assert js({'a': 'me'})['code'] == 1
    assert get({'a': 'callback', 'code': 'GOOD', 'state': st('//evil.com')})[1] == f'{origin}/h5/#/'
    me = js({'a': 'me'}); assert me['data'] == {'nickname': '小婉', 'avatar': 'https://thirdwx.qlogo.cn/a'}
    assert get({'a': 'x'})[0] == 404
    print('wechat endpoint: all passed')
finally:
    srv.terminate(); fake.shutdown()
