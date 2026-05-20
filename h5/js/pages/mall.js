/** 积分商城、优惠券、兑换记录 */
import { api, refresh, go } from '../router.js'
import { html, icon, art, toast, empty, confirmBox } from '../ui.js'
import * as R from '../rules.js'
import config from '../config.js'

let pending = null // 待确认的兑换
export default {
  '/mall': async () => {
    const [s, goods] = await Promise.all([api('session'), api('goods')])
    return {
      tab: '商城', nav: true, title: '积分商城',
      view: () => html`<section class="card line"><img src="img/icons/points.png" width="30" alt=""><span class="grow">${s.user ? html`<b style="font-size:20px">${s.points}</b> 积分` : '登录后查看积分'}</span><a href="#/points">${s.user ? '积分明细' : '去登录'} ›</a></section>
      <h2 class="sec">热销商品<a href="#/redeems">兑换记录 ›</a></h2><div class="goods">${goods.map(g => html`<a href="#/goods/${g.id}">${art(g.art)}<h3 style="font-size:15px">${g.name}</h3><span class="red">${g.points} 积分</span></a>`)}</div>
      <a class="media" href="${config.mallUrl}"><img src="img/logo.png" width="52" height="52" alt=""><div class="grow"><h3>官网运动商城</h3><span class="muted">运动器械、户外装备现金购买</span></div>${icon('right')}</a>`,
    }
  },
  '/goods/:id': async ({ params, paint }) => {
    const g = await api('goodsDetail', params)
    const spec = {}
    return {
      title: '商品详情',
      view: () => html`<div class="card" style="height:280px">${art(g.art)}</div><section class="card"><h2>${g.name}</h2><b class="red">${g.points} 积分</b></section><section class="card"><h2>规格</h2>${Object.entries(g.specs).map(([k, list]) => html`<p class="muted">${k}</p><div class="scroll" style="padding:8px 0 12px">${list.map(v => html`<button class="chip ${spec[k] === v ? 'on' : ''}" style="background:${spec[k] === v ? '' : 'var(--bg)'}" data-act="spec" data-v="${k}|${v}">${v}</button>`)}</div>`)}</section>`,
      bar: () => html`<button class="btn" data-act="ok">立即兑换</button>`,
      actions: {
        spec: ({ v }) => { const [k, x] = v.split('|'); spec[k] = x; paint() },
        ok: () => { const miss = Object.keys(g.specs).find(k => !spec[k]); if (miss) return toast('请选择' + miss); pending = { g, spec }; go('/redeem') },
      },
    }
  },
  '/redeem': async () => {
    if (!pending) { go('/mall', true); return }
    const { g, spec } = pending
    const { points } = await api('points')
    return {
      title: '确认订单',
      view: () => html`<section class="media">${art(g.art)}<div class="grow"><h3>${g.name}</h3><span class="muted">${Object.values(spec).join(' / ')}</span><span>${g.points} 积分</span></div></section><section class="card"><div class="row"><span>总价</span><div>${g.points} 积分</div></div><div class="row"><span>我的积分</span><div class="${points < g.points ? 'red' : ''}">${points}</div></div></section><div class="note">兑换后由客服联系确认领取方式。</div>`,
      bar: () => html`<div class="sum"><small>实付</small><b>${g.points}积分</b></div><button class="btn" data-act="ok" ${points < g.points ? html`disabled` : ''}>${points < g.points ? '积分不足' : '确认兑换'}</button>`,
      actions: { async ok() { if (!await confirmBox('确认兑换', `将扣除 ${g.points} 积分，兑换后不可退。`)) return; await api('redeem', { id: g.id, spec }); pending = null; toast('兑换成功'); go('/redeems', true) } },
    }
  },
  '/redeems': async () => {
    const l = await api('redeems')
    return { title: '兑换中心', view: () => (l.length ? l.map(r => html`<div class="media">${art(r.art)}<div class="grow"><h3>${r.name}</h3><span class="muted">${r.spec}</span><span class="muted">${R.ymd(r.t)} · ${r.points} 积分</span><span class="tag o">${r.status}</span></div></div>`) : empty('还没有兑换记录', html`<a class="btn" href="#/mall">去兑换</a>`)) }
  },
  '/points': async () => {
    const p = await api('points')
    return { title: '我的积分', view: () => html`<section class="card" style="text-align:center"><b style="font-size:34px">${p.points}</b><p class="muted">每日首次分享 +${R.RULES.sharePoints}，评价课程 +${R.RULES.reviewPoints}</p></section><div class="list">${p.log.map(x => html`<div><div class="grow">${x.text}<br><small class="muted">${R.ymd(x.t)} ${R.hm(x.t)}</small></div><b class="${x.n > 0 ? 'grn' : 'red'}">${x.n > 0 ? '+' : ''}${x.n}</b></div>`)}</div><a class="btn block" href="#/mall">去兑换</a>` }
  },
  '/coupons': async () => {
    const l = await api('coupons')
    const S = { claimed: '已领取', used: '已使用' }
    return {
      title: '优惠详情',
      view: () => l.map(c => html`<div class="coupon"><div><b>¥${c.amount}</b>无门槛</div><div class="grow"><b>${c.name}</b><p class="muted">有效期至 ${c.until}</p><button class="muted" data-act="rule" style="padding:6px 0">使用规则 ›</button></div><button class="btn sm" data-act="claim" data-v="${c.id}" ${c.status === 'new' ? '' : html`disabled`}>${S[c.status] || '立即领取'}</button></div>`),
      actions: {
        async claim({ v }) { await api('claimCoupon', { id: v }); toast('领取成功，下单时可用'); refresh() },
        rule: () => confirmBox('使用规则', '拼班预付时可抵扣，每单限用一张，不找零、不兑现。未成班或在截止前取消，优惠券退回；优惠券抵扣的部分不参与结课退款。', '我知道了', ''),
      },
    }
  },
}
