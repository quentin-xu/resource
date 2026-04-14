<?php
/**
 * 微信公众号服务端：JSSDK 签名与网页授权
 *   ?a=jsconfig&url=   JSSDK 配置
 *   ?a=oauth&r=/path   发起授权
 *   ?a=callback        授权回调
 *   ?a=me              当前会话的微信昵称、头像
 */
declare(strict_types=1);

const API = 'https://api.weixin.qq.com';

function reply(int $code, string $msg, $data = null): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['code' => $code, 'msg' => $msg, 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function http_json(string $url): array
{
    // QD_WECHAT_API 仅供自动化测试替换微信接口地址
    $base = getenv('QD_WECHAT_API');
    if ($base) $url = str_replace(API, $base, $url);
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 4]);
    $body = curl_exec($ch);
    $data = is_string($body) ? json_decode($body, true) : null;
    if (!is_array($data)) throw new RuntimeException('微信接口无响应');
    if (!empty($data['errcode'])) {
        error_log('[wechat] ' . $data['errcode'] . ' ' . ($data['errmsg'] ?? ''));
        throw new RuntimeException('微信接口错误 ' . $data['errcode']);
    }
    return $data;
}

/** 带文件锁的缓存：并发时只有一个请求去刷新，避免互相使 token 失效 */
function cached(array $cfg, string $name, callable $fetch): string
{
    $dir = $cfg['cache_dir'];
    if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) throw new RuntimeException('缓存目录不可写');
    $f = fopen($dir . '/' . $name . '_' . md5($cfg['appid']) . '.json', 'c+');
    if (!$f) throw new RuntimeException('缓存目录不可写');
    try {
        flock($f, LOCK_EX);
        $old = json_decode((string) stream_get_contents($f), true);
        if (is_array($old) && $old['expire'] > time()) return $old['value'];
        [$value, $ttl] = $fetch();
        ftruncate($f, 0);
        rewind($f);
        fwrite($f, json_encode(['value' => $value, 'expire' => time() + $ttl - 300]));
        return $value;
    } finally {
        fclose($f);
    }
}

function ticket(array $cfg): string
{
    return cached($cfg, 'ticket', function () use ($cfg) {
        $token = cached($cfg, 'token', function () use ($cfg) {
            $r = http_json(API . '/cgi-bin/token?' . http_build_query(['grant_type' => 'client_credential', 'appid' => $cfg['appid'], 'secret' => $cfg['secret']]));
            return [$r['access_token'], (int) $r['expires_in']];
        });
        $r = http_json(API . '/cgi-bin/ticket/getticket?' . http_build_query(['type' => 'jsapi', 'access_token' => $token]));
        return [$r['ticket'], (int) $r['expires_in']];
    });
}

/** 只接受站内路由，防止开放跳转 */
function safe_route(string $r): string
{
    return preg_match('#^/[^/\\\\\s][^\s]*$#', $r) ? $r : '/';
}

function start_session(array $cfg): void
{
    session_name('QDH5');
    session_set_cookie_params(['path' => $cfg['path'], 'httponly' => true, 'samesite' => 'Lax', 'secure' => strpos($cfg['origin'], 'https://') === 0]);
    session_start();
}

$file = getenv('QD_WECHAT_CONFIG') ?: __DIR__ . '/config.php';
if (!is_file($file)) reply(1, '未配置公众号');
$cfg = require $file;
if (empty($cfg['appid']) || empty($cfg['secret'])) reply(1, '未配置公众号');
$home = $cfg['origin'] . $cfg['path'];

try {
    switch ($_GET['a'] ?? '') {
        case 'jsconfig':
            $url = explode('#', (string) ($_GET['url'] ?? ''))[0];
            if (strpos($url, $cfg['origin'] . '/') !== 0) reply(1, 'url 不在允许范围内');
            $nonce = bin2hex(random_bytes(8));
            $time = time();
            $sign = sha1('jsapi_ticket=' . ticket($cfg) . "&noncestr=$nonce&timestamp=$time&url=$url");
            reply(0, 'ok', ['appId' => $cfg['appid'], 'timestamp' => $time, 'nonceStr' => $nonce, 'signature' => $sign]);

        case 'oauth':
            start_session($cfg);
            $_SESSION['state'] = bin2hex(random_bytes(16));
            $_SESSION['route'] = safe_route((string) ($_GET['r'] ?? '/'));
            header('Location: https://open.weixin.qq.com/connect/oauth2/authorize?' . http_build_query([
                'appid' => $cfg['appid'], 'redirect_uri' => $home . 'wechat/index.php?a=callback',
                'response_type' => 'code', 'scope' => 'snsapi_userinfo', 'state' => $_SESSION['state'],
            ]) . '#wechat_redirect');
            exit;

        case 'callback':
            start_session($cfg);
            $state = $_SESSION['state'] ?? '';
            unset($_SESSION['state']);
            $route = $_SESSION['route'] ?? '/';
            // state 不匹配或用户拒绝：回到页面，由前端提示
            if ($state && hash_equals($state, (string) ($_GET['state'] ?? '')) && !empty($_GET['code'])) {
                $t = http_json(API . '/sns/oauth2/access_token?' . http_build_query(['appid' => $cfg['appid'], 'secret' => $cfg['secret'], 'code' => (string) $_GET['code'], 'grant_type' => 'authorization_code']));
                $u = http_json(API . '/sns/userinfo?' . http_build_query(['access_token' => $t['access_token'], 'openid' => $t['openid'], 'lang' => 'zh_CN']));
                session_regenerate_id(true);
                // openid 只留在服务端会话，供后续用户绑定使用
                $_SESSION['wx'] = ['openid' => $u['openid'], 'unionid' => $u['unionid'] ?? '', 'nickname' => $u['nickname'] ?? '', 'avatar' => preg_replace('#^http:#', 'https:', $u['headimgurl'] ?? '')];
            }
            header('Location: ' . $home . '#' . $route);
            exit;

        case 'me':
            start_session($cfg);
            if (empty($_SESSION['wx'])) reply(1, '未授权');
            reply(0, 'ok', ['nickname' => $_SESSION['wx']['nickname'], 'avatar' => $_SESSION['wx']['avatar']]);

        default:
            http_response_code(404);
            reply(1, '接口不存在');
    }
} catch (Throwable $e) {
    error_log('[wechat] ' . $e->getMessage());
    if (($_GET['a'] ?? '') === 'callback') {
        header('Location: ' . $home . '#' . ($_SESSION['route'] ?? '/'));
        exit;
    }
    reply(1, $e instanceof RuntimeException ? $e->getMessage() : '服务异常');
}
