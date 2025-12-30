/** 演示数据。内容取自原型与官网；人名、坐标、评分均为示例 */
import { ymd, at, addDays, HOUR } from './rules.js'

export const VENUES = [
  { id: 1, name: '河滨公园', city: '上海', district: '长宁区', lat: 31.2224, lng: 121.4043, fee: 0 },
  { id: 2, name: '中山公园', city: '上海', district: '长宁区', lat: 31.2235, lng: 121.4165, fee: 0 },
  { id: 3, name: '长风公园', city: '上海', district: '普陀区', lat: 31.2262, lng: 121.3966, fee: 10 },
  { id: 4, name: '世纪公园', city: '上海', district: '浦东新区', lat: 31.2185, lng: 121.5512, fee: 10 },
  { id: 5, name: '苏州河步道', city: '上海', district: '普陀区', lat: 31.2371, lng: 121.4312, fee: 0 },
]
export const REGIONS = {
  上海: ['长宁区', '普陀区', '黄浦区', '浦东新区'],
  北京: ['朝阳区', '海淀区'],
  广州: ['天河区', '越秀区'],
  南京: ['玄武区', '鼓楼区'],
}
export const DEFAULT_PLACE = { name: '长宁路1436号', city: '上海', lat: 31.2205, lng: 121.4128 }

export const PROJECTS = ['体适能', '篮球', '体适能+篮球', '体适能+跳绳', '田径', '英语戏剧']
export const AGES = [[3, 6], [5, 8], [6, 12], [12, 18]]

export const COURSES = [
  { id: 1, name: '体能训练课', project: '体适能', tags: '体能+平衡+协调', ages: '3-6岁', desc: '用游戏化的跑、跳、爬、投，建立基础动作模式，提升平衡、协调与核心力量。', stages: ['动作启蒙', '协调与平衡', '力量与耐力', '综合挑战'] },
  { id: 2, name: '篮球初级', project: '篮球', tags: '平衡+协调+团队合作', ages: '5-8岁', desc: '从球感、运球到简单配合，在小场对抗中学会规则与合作。', stages: ['球感启蒙', '运球与传接', '投篮基础', '小场比赛'] },
  { id: 3, name: '跳绳专项', project: '体适能+跳绳', tags: '耐力+节奏+协调', ages: '5-12岁', desc: '纠正摇绳与起跳节奏，循序渐进完成单摇、花样与计时挑战。', stages: ['节奏练习', '连续单摇', '花样跳绳', '一分钟挑战'] },
  { id: 4, name: '英语戏剧', project: '英语戏剧', tags: '表达+自信+合作', ages: '3-12岁', desc: '在户外情景中用英语说、唱、演，锻炼表达与合作能力。', stages: ['情景热身', '角色台词', '分组排练', '小小展演'] },
]

const coach = (id, name, sex, major, tags, score, hours, extra = {}) => ({
  id, name, sex, age: 24 + (id * 3) % 11, school: '体育院校', major, tags, score, hours,
  assistant: id % 2 ? '杨杨教练' : '小白龙', bad: 0,
  certs: [['体适能教练证书', '已认证'], ['国家田径裁判员', '已审核'], ['运动拉伸指导', '待审核']],
  intro: '上课有耐心，注重动作质量与安全，善于用游戏带动孩子参与。', ...extra,
})
export const COACHES = [
  coach(1, '小龙教练', '男', '田径', ['体适能', '篮球', '体适能+篮球'], 5.0, 268, { ages: [3, 18] }),
  coach(2, '阳光老师', '女', '学前体育', ['体适能', '英语戏剧'], 4.9, 196, { ages: [3, 8] }),
  coach(3, 'Hope教练', '女', '运动训练', ['体适能', '体适能+跳绳'], 4.8, 168, { ages: [3, 12] }),
  coach(4, '大鹏教练', '男', '篮球', ['篮球', '体适能+篮球'], 4.6, 142, { ages: [5, 18] }),
  coach(5, '小满老师', '女', '体育教育', ['体适能', '田径'], 4.5, 120, { ages: [3, 12] }),
  coach(6, '阿杰教练', '男', '田径', ['田径', '体适能+跳绳'], 4.3, 98, { ages: [6, 18] }),
  coach(7, 'Mia老师', '女', '戏剧教育', ['英语戏剧'], 4.2, 68, { ages: [3, 12] }),
]

export const GOODS = [
  { id: 1, name: '儿童篮球', art: 'ball', points: 500, specs: { 尺寸: ['4号', '5号', '7号'], 颜色: ['橙色', '蓝色'] } },
  { id: 2, name: '计数跳绳', art: 'rope', points: 200, specs: { 颜色: ['粉色', '蓝色', '绿色'] } },
  { id: 3, name: '运动水壶', art: 'bottle', points: 300, specs: { 容量: ['400ml', '600ml'], 颜色: ['蓝色', '橙色'] } },
  { id: 4, name: '训练标志桶', art: 'cone', points: 150, specs: { 数量: ['6只装', '12只装'] } },
]

export function activities(now) {
  const day = n => at(ymd(addDays(now, n)), '09:00')
  return [
    { id: 1, type: '运动比赛', name: '苏州河沿河5公里晨跑', time: '每日（晴天）早晨 7:00', start: null, place: '苏州河沿河', venueId: 5, fee: '公益免费', limit: 0, joined: 36, host: '123GO!', desc: '沿苏州河步道慢跑 5 公里，家长可陪同。请穿运动鞋并自备饮水，雨天自动取消。' },
    { id: 2, type: '生活学习交友', name: '淀山湖露营', start: day(9), place: '淀山湖', fee: '公益免费', limit: 40, joined: 22, host: '小婉', desc: '亲子露营日：搭帐篷、定向寻宝与篝火分享。请自备帐篷与防蚊用品。' },
    { id: 3, type: '运动比赛', name: '田径赛跑接力赛', start: day(12), place: '世纪公园', venueId: 4, fee: '¥30/人', limit: 60, joined: 41, host: '小龙教练', desc: '4 人一组接力，按年龄分组进行。现场缴费，含号码布与完赛奖牌。' },
    { id: 4, type: '运动比赛', name: '跨区篮球赛', start: day(16), place: '河滨公园', venueId: 1, fee: '¥50/人', limit: 48, joined: 30, host: '大鹏教练', desc: '3V3 小场赛制，每队 4-5 人，可个人报名由平台组队。现场缴费。' },
    { id: 5, type: '运动比赛', name: '秋日亲子趣味跑', start: day(-20), place: '中山公园', venueId: 2, fee: '公益免费', limit: 50, joined: 50, host: '123GO!', desc: '亲子两人三足、障碍跑与趣味接力。' },
  ]
}

const NAMES = ['一诺妈妈', '期千万', '小宇', '乐乐', '糖豆', '安安', '可可', '果果']
export const members = (n, offset = 0) =>
  Array.from({ length: n }, (_, i) => ({ name: NAMES[(i + offset) % NAMES.length], sex: i % 2 ? '女' : '男' }))

/** 一批可加入的公开班级 */
export function openClasses(now, firstId) {
  const mk = (i, day, time, project, ages, size, venueId, coachId, n) => {
    const start = at(ymd(addDays(now, day)), time)
    return { id: firstId + i, project, ages, size, venueId, coachId, accepted: !!coachId, start, end: start + HOUR, members: members(n, i), createdAt: now }
  }
  return [
    mk(0, 1, '16:20', '体适能', [3, 6], '4-6', 1, 2, 4),
    mk(1, 1, '17:30', '篮球', [5, 8], '6-8', 2, 4, 5),
    mk(2, 2, '16:20', '体适能+跳绳', [5, 8], '3-4', 3, 3, 2),
    mk(3, 3, '09:00', '体适能+篮球', [3, 6], '6-8', 1, null, 4),
    mk(4, 3, '10:30', '英语戏剧', [3, 6], '4-6', 2, 7, 6),
    mk(5, 4, '15:00', '田径', [6, 12], '6-8', 4, null, 3),
    mk(6, 5, '16:30', '体适能', [3, 6], '3-4', 5, 5, 1),
  ]
}

export function initialState(now) {
  const birthday = y => { const d = new Date(addDays(now, -40)); d.setFullYear(d.getFullYear() - y); return ymd(d) }
  const students = [
    { id: 1, nick: '墨墨', sex: '女', birthday: birthday(5), realName: '示例**', certType: '身份证', certNo: '310***********0001' },
    { id: 2, nick: '一诺', sex: '男', birthday: birthday(5), realName: '示例**', certType: '身份证', certNo: '310***********0002' },
  ]
  const S = {
    version: 1, seq: 200, user: null, place: DEFAULT_PLACE, students,
    balance: 1770, points: 800, pointLog: [{ t: now - 9 * 864e5, n: 800, text: '新人注册赠送' }],
    ledger: [{ t: now - 9 * 864e5, n: 1770, text: '会员卡充值' }],
    coupons: [
      { id: 1, name: '新人优惠券', amount: 68, status: 'new', until: ymd(addDays(now, 90)) },
      { id: 2, name: '六一优惠券', amount: 30, status: 'new', until: ymd(addDays(now, 60)) },
    ],
    classes: openClasses(now, 118), orders: [], redeems: [], feedback: [], follows: [2], recommends: [],
    activityJoined: [5], reviews: [
      { coachId: 1, stars: 5, name: '匿名用户', text: '孩子很喜欢，动作讲解清楚，课后还会反馈情况。', t: now - 12 * 864e5 },
      { coachId: 1, stars: 5, name: '乐乐妈妈', text: '准时到场，热身和拉伸都做得很认真。', t: now - 20 * 864e5 },
      { coachId: 2, stars: 5, name: '匿名用户', text: '老师温柔有耐心，第一次上课也没有怯场。', t: now - 8 * 864e5 },
    ],
    application: null, lastShareDay: '',
    coachSide: { closed: [], bio: null, withdraws: [], balance: 2360, notes: {} },
  }
  const mine = [students[0]]
  const add = (id, day, time, project, size, coachId, others, role, opt = {}) => {
    const start = at(ymd(addDays(now, day)), time)
    const orderId = id + 1000
    const prepay = { '3-4': 115, '4-6': 110, '6-8': 100 }[size]
    S.classes.push({
      id, project, ages: [3, 6], size, venueId: opt.venueId || 1, coachId, accepted: true, start, end: start + HOUR, createdAt: now,
      members: [{ name: '墨墨', sex: '女', studentId: 1, orderId }, ...members(others, 1)], cancelReason: opt.reason || '',
    })
    S.balance -= prepay
    S.ledger.unshift({ t: now - 3 * 864e5, n: -prepay, text: `拼班 ${id} 预付` })
    S.orders.push({ id: orderId, classId: id, studentIds: mine.map(s => s.id), prepay, discount: 0, paid: prepay, refund: 0, role, fixed: !!opt.fixed, lock: opt.fixed ? prepay * 3 : 0, status: 'active', reviewed: false, createdAt: now - 3 * 864e5 })
  }
  add(101, 2, '17:30', '体适能', '4-6', 1, 5, 'create', { fixed: true })
  add(102, 4, '16:20', '体适能+篮球', '6-8', 1, 4, 'join')
  add(103, -3, '16:20', '体适能', '6-8', 1, 7, 'join')
  add(104, -6, '16:20', '体适能', '4-6', 2, 5, 'create', { venueId: 2 })
  add(105, -5, '09:00', '篮球', '4-6', 4, 4, 'join', { reason: '天气不佳' })
  return S
}
