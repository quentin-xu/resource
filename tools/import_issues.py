"""把 docs/issues/ 按原日期导入 GitHub。

  python3 tools/import_issues.py 用户名/仓库名               只预览，不会创建
  python3 tools/import_issues.py 用户名/仓库名 --run         正式创建
  python3 tools/import_issues.py 用户名/仓库名 --run -n 1    只创建前 1 条，用于试运行

需先安装 GitHub CLI 并执行 gh auth login，账号要有仓库的管理员权限。
使用 GitHub 的 issue 导入接口（预览功能），可保留创建、回复和关闭时间。
编号由 GitHub 顺序分配，必须与文件编号一致，否则停止。中断后重新执行会继续。
所有内容都会以当前登录账号发布，原作者写在正文里。
"""
import json, re, subprocess, sys, time
from pathlib import Path

DIR = Path(__file__).resolve().parent.parent / 'docs' / 'issues'
ACCEPT = 'Accept: application/vnd.github.golden-comet-preview+json'
NOTE = '> 模拟内容，用于演示项目协作过程\n\n'
TIME = r'(\d{4}-\d\d-\d\d) (\d\d:\d\d)'

def iso(text):
    return '{}T{}:00+08:00'.format(*re.search(TIME, text).groups())

def parse(path):
    head, *msgs = path.read_text(encoding='utf-8').split('\n---\n\n**')
    number, title = re.match(r'# #(\d+) (.+)', head).groups()
    msgs = ['**' + m.strip() for m in msgs]
    times = [iso(m.split('\n', 1)[0]) for m in msgs]
    closed = re.search(r'状态：已关闭（(.+)）', head)
    issue = {'title': title, 'body': NOTE + msgs[0], 'created_at': times[0], 'updated_at': times[-1],
             'labels': [re.search(r'标签：(.+)', head)[1]], 'closed': bool(closed)}
    if closed:
        issue['closed_at'] = issue['updated_at'] = iso(closed[1])
    return int(number), {'issue': issue, 'comments': [{'body': m, 'created_at': t} for m, t in zip(msgs[1:], times[1:])]}

def gh(*args, data=None):
    text = json.dumps(data) if data is not None else None
    return subprocess.run(['gh', 'api', *args], input=text, capture_output=True, text=True, check=True).stdout.strip()

def import_one(repo, payload):
    job = json.loads(gh('-X', 'POST', '-H', ACCEPT, f'repos/{repo}/import/issues', '--input', '-', data=payload))
    for _ in range(60):
        if job['status'] == 'imported':
            return int(job['issue_url'].rsplit('/', 1)[-1])
        if job['status'] == 'failed':
            sys.exit(f"导入失败：{job.get('errors')}")
        time.sleep(1)
        job = json.loads(gh('-H', ACCEPT, f"repos/{repo}/import/issues/{job['id']}"))
    sys.exit('等待超时，请到 GitHub 确认该条是否已创建，再重新执行。')

def main():
    args = sys.argv[1:]
    run = '--run' in args
    limit = int(args[args.index('-n') + 1]) if '-n' in args else None
    if not args or not re.fullmatch(r'[\w.-]+/[\w.-]+', args[0]):
        sys.exit(__doc__)
    repo, items = args[0], [parse(p) for p in sorted(DIR.glob('[0-9]*.md'))][:limit]
    if not run:
        for n, p in items:
            print(f"#{n} {p['issue']['created_at'][:10]} [{p['issue']['labels'][0]}] {p['issue']['title']}（{'关闭' if p['issue']['closed'] else '打开'}，{len(p['comments'])} 条回复）")
        print(f'\n共 {len(items)} 条。这是预览，加 --run 才会在 {repo} 创建。')
        return
    raw = gh('--paginate', f'repos/{repo}/issues?state=all&per_page=100', '--jq', '.[] | [.number, .title] | @json')
    done = dict(map(json.loads, raw.splitlines()))
    for n, payload in items:
        if n in done:
            if done[n] != payload['issue']['title']:
                sys.exit(f'#{n} 已被其他内容占用，已停止。')
            continue
        got = import_one(repo, payload)
        if got != n:
            sys.exit(f'编号不一致：应为 #{n}，实际为 #{got}，已停止。')
        print(f'https://github.com/{repo}/issues/{n}', flush=True)

if __name__ == '__main__':
    try:
        main()
    except FileNotFoundError:
        sys.exit('未找到 gh，请先安装 GitHub CLI。')
    except subprocess.CalledProcessError as e:
        sys.exit(f'执行失败：{e.stderr.strip()}')
