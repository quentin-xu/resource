import { api, go } from '../router.js'
import { html, icon, art, avatar, cd } from '../ui.js'
import { topBar, changePlace, share, contactSheet } from '../parts.js'
import * as R from '../rules.js'
import config from '../config.js'

const shop = { title: `${config.brand} ${config.slogan}`, desc: '在家门口，和小伙伴一起拼班上体育课', path: '/' }

export default {
  '/': async ({ paint }) => {
    const [top, d] = await Promise.all([topBar(), api('home')])
    let all = false
    return {
      tab: '首页', title: `${config.brand} ${config.slogan}`, share: shop,
      view: () => html`${top}
      <section class="hero">${art('park')}<div>把体育课<br>带到家门口<small>体适能 · 篮球 · 跳绳 · 英语戏剧</small></div></section>
      <div class="shop"><img src="img/logo.png" alt=""><div class="grow"><b>${config.brand}</b> <span class="muted">${config.slogan}</span></div><button data-act="share">${icon('share')}分享店铺</button></div>
      <div class="quick"><a href="#/coupons">新人好礼<small>立即领取</small></a><a href="#/book/join">开始拼班<small>立即拼班</small></a><a href="#/mall">积分商城<small>立即兑换</small></a></div>
      <section class="card">
        ${d.next ? html`<a class="line" href="#/class/${d.next.id}">${icon('bell')}<b>上课提醒</b><span class="grow">${R.md(d.next.start)} ${R.hm(d.next.start)} ${d.next.project}</span>${cd('', d.next.start)}</a>` : ''}
        <div class="line"><b>平台介绍</b><span class="grow muted">${config.brand}，上门体育</span><a href="#/about">展开详情</a></div>
        <div class="line"><b>近期活动</b><span class="grow muted">晨跑、露营、篮球赛</span><a href="#/activities/recent">去看看</a></div>
        <div class="line"><b>联系客服</b><span class="grow muted">我是客服 ${config.service.name}</span><button data-act="service" aria-label="联系客服">${icon('chat')}</button></div>
      </section>
      <section class="card"><div class="line"><b>教练团队</b><a class="grow muted" href="#/coaches">${d.coaches.length}人，查看全部</a><a href="#/coach-apply">申请成为教练</a></div>
      <div class="team">${(all ? d.coaches : d.coaches.slice(0, 5)).map(c => html`<a href="#/coach/${c.id}">${avatar(c.name)}${c.followed ? icon('star') : ''}${c.name}</a>`)}</div>
      ${d.coaches.length > 5 ? html`<button data-act="more" class="btn ghost sm" style="display:flex;margin:12px auto 0">${all ? '收起' : '展开更多'}</button>` : ''}</section>
      <h2 class="sec">课程中心</h2>
      ${d.courses.map(c => html`<a class="media" href="#/course/${c.id}">${art(c.project)}<div class="grow"><h3>${c.name}</h3><span class="muted">${c.tags}</span><span class="muted">${c.ages}</span><span class="btn sm">立即查看</span></div></a>`)}`,
      actions: { place: changePlace, share: () => share(shop), service: contactSheet, more: () => { all = !all; paint() } },
    }
  },
  '/course/:id': async ({ params }) => {
    const c = await api('course', params)
    return {
      title: c.name, share: { title: c.name, desc: c.tags, path: `/course/${c.id}` },
      view: () => html`<div style="height:200px;padding:12px">${art(c.project)}</div><section class="card"><h2>${c.name}</h2><span class="tag">${c.ages}</span><span class="tag o">${c.tags}</span><p style="margin-top:10px">${c.desc}</p></section>
      <section class="card"><h2>课程体系</h2>${c.stages.map((s, i) => html`<div class="row"><span>第 ${i + 1} 阶段</span><div>${s}</div></div>`)}</section>`,
      bar: () => html`<a class="btn ghost" href="#/book/create?project=${encodeURIComponent(c.project)}">发起拼班</a><a class="btn" href="#/book/join?project=${encodeURIComponent(c.project)}">找班加入</a>`,
    }
  },
  '/about': async () => ({
    title: '平台介绍',
    view: () => html`<div style="text-align:center;padding:26px"><img src="img/brand.png" alt="${config.company}" width="220"></div><section class="card prose">婉曰科技是一家专注于运动产业数字化升级的科技公司，致力于构建智能化的运动服务平台。我们为教练及运动机构提供高效的课程排期、会员运营及资源调度解决方案，同时为运动爱好者打造集课程预约、活动参与、装备采购于一体的可信消费平台。

平台采用双向信用评价体系与动态数据匹配机制，确保服务透明化；严选供应链保障运动装备品质，形成“服务+商品”的闭环生态。</section>
    <section class="card"><h2>核心价值</h2><p>赋能 B 端：提供数字化工具包及精准流量支持，降低运营成本。</p><p>服务 C 端：建立标准化运动消费保障体系，提升决策效率。</p><p>产业升级：通过数据驱动重构运动服务供应链，促进资源优化配置。</p></section>
    <a class="btn block ghost" href="${config.mallUrl}">访问官网商城</a>`,
  }),
}
