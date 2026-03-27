/** 活动 */
import { api, refresh } from '../router.js'
import { html, art, seg, empty, confirmBox, toast } from '../ui.js'
import { share } from '../parts.js'
import * as R from '../rules.js'

const when = a => a.time || `${R.ymd(a.start)} ${R.weekday(a.start)} ${R.hm(a.start)}`
const people = a => (a.limit ? `${a.joined}/${a.limit}` : `${a.joined} 人已报名，不限`)

async function listPage({ params, paint }) {
  const mine = params.tab === 'mine'
  const list = await api('activities', { mine })
  let cur = mine ? 'all' : '运动比赛'
  const opts = mine ? [['all', '全部活动'], ['todo', '待参加'], ['done', '已结束']] : [['运动比赛', '运动比赛'], ['生活学习交友', '生活学习交友']]
  return {
    title: '活动行',
    view: () => {
      const l = list.filter(a => (mine ? cur === 'all' || (cur === 'done') === a.ended : a.type === cur))
      return html`<div class="tabs"><a href="#/activities/recent" class="${mine ? '' : 'on'}">近期活动</a><a href="#/activities/mine" class="${mine ? 'on' : ''}">我的参与</a></div>${seg(opts, cur, 'seg')}
      ${l.length ? l.map(a => html`<a class="media" href="#/activity/${a.id}">${art(a.name)}<div class="grow"><h3>${a.name}</h3><span class="muted">${when(a)}</span><span class="muted">${a.place} · ${a.fee}</span><span class="muted">人数 ${people(a)}</span><span class="muted">发起人 ${a.host}</span><span class="btn sm ${a.ended ? 'ghost' : 'green'}">${a.ended ? '已结束' : a.signed ? '待开始' : '报名'}</span></div></a>`) : empty('暂无活动')}`
    },
    actions: { seg: ({ v }) => { cur = v; paint() } },
  }
}

export default {
  '/activities': () => { location.replace('#/activities/recent') },
  '/activities/:tab': listPage,
  '/activity/:id': async ({ params }) => {
    const a = await api('activity', params)
    const me = { title: a.name, desc: `${when(a)} ${a.place}`, path: `/activity/${a.id}` }
    const full = a.limit && a.joined >= a.limit
    return {
      title: '活动详情', share: me,
      view: () => html`<div style="height:200px;padding:12px">${art(a.name)}</div><section class="card"><h2>${a.name}</h2><div class="row"><span>时间</span><div>${when(a)}</div></div><div class="row"><span>地点</span><div>${a.place}</div></div><div class="row"><span>费用</span><div>${a.fee}</div></div><div class="row"><span>人数</span><div>${people(a)}</div></div><div class="row"><span>发起人</span><div>${a.host}</div></div></section><section class="card"><h2>活动说明</h2><p>${a.desc}</p></section>`,
      bar: () => html`<button class="btn ghost" data-act="share">分享</button>${a.ended ? html`<button class="btn" disabled>已结束</button>` : a.signed ? html`<button class="btn ghost" data-act="off">取消报名</button>` : html`<button class="btn green" data-act="on" ${full ? html`disabled` : ''}>${full ? '名额已满' : '报名'}</button>`}`,
      actions: {
        share: () => share(me),
        async on() { await api('signActivity', { id: a.id, on: true }); toast('报名成功'); refresh() },
        async off() { if (await confirmBox('取消报名', `确定不参加“${a.name}”了吗？`)) { await api('signActivity', { id: a.id, on: false }); toast('已取消报名'); refresh() } },
      },
    }
  },
}
