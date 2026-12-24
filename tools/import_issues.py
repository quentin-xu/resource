"""把 docs/issues/ 导入 GitHub。

  python3 tools/import_issues.py 用户名/仓库名          只预览，不会创建
  python3 tools/import_issues.py 用户名/仓库名 --run    正式创建

需先安装 GitHub CLI 并执行 gh auth login。目标仓库应没有任何 issue 和 PR，否则编号对不上。
所有内容都会以当前登录账号发布，原作者和日期写在正文里。
"""
import re, subprocess, sys
from pathlib import Path

DIR = Path(__file__).resolve().parent.parent / 'docs' / 'issues'
NOTE = '> 模拟内容，用于演示项目协作过程\n\n'

def parse(path):
    head, *msgs = path.read_text(encoding='utf-8').split('\n---\n\n**')
    number, title = re.match(r'# #(\d+) (.+)', head).groups()
    return {
        'number': int(number), 'title': title,
        'label': re.search(r'标签：(.+)', head)[1],
        'closed': '状态：已关闭' in head,
        'messages': ['**' + m.strip() for m in msgs],
    }

def gh(*args, text=None):
    return subprocess.run(['gh', *args], input=text, capture_output=True, text=True, check=True).stdout.strip()

def main():
    args = [a for a in sys.argv[1:] if a != '--run']
    if len(args) != 1 or not re.fullmatch(r'[\w.-]+/[\w.-]+', args[0]):
        sys.exit(__doc__)
    repo, items = args[0], [parse(p) for p in sorted(DIR.glob('[0-9]*.md'))]
    if '--run' not in sys.argv:
        for i in items:
            print(f"#{i['number']} [{i['label']}] {i['title']}（{'关闭' if i['closed'] else '打开'}，{len(i['messages']) - 1} 条回复）")
        print(f'\n共 {len(items)} 条。这是预览，加 --run 才会在 {repo} 创建。')
        return
    # GitHub 的 issue 与 PR 共用编号，任何已有记录都会让 #编号 错位
    if gh('api', f'repos/{repo}/issues?state=all&per_page=1', '--jq', 'length') != '0':
        sys.exit(f'{repo} 已有 issue 或 PR，为避免编号错位和重复创建，已停止。')
    for label in sorted({i['label'] for i in items}):
        gh('label', 'create', label, '--repo', repo, '--force')
    for i in items:
        url = gh('issue', 'create', '--repo', repo, '--title', i['title'], '--label', i['label'], '--body-file', '-', text=NOTE + i['messages'][0])
        if url.rsplit('/', 1)[-1] != str(i['number']):
            sys.exit(f"编号不一致：应为 #{i['number']}，实际为 {url}，已停止。")
        for m in i['messages'][1:]:
            gh('issue', 'comment', url, '--body-file', '-', text=m)
        if i['closed']:
            gh('issue', 'close', url)
        print(url)

if __name__ == '__main__':
    try:
        main()
    except FileNotFoundError:
        sys.exit('未找到 gh，请先安装 GitHub CLI。')
    except subprocess.CalledProcessError as e:
        sys.exit(f'执行失败：{e.stderr.strip()}')
