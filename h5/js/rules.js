/** 业务规则：纯函数，不依赖 DOM 和存储，便于测试，也作为后端实现的参照 */
export const HOUR = 3600e3
export const DAY = 24 * HOUR

export const RULES = {
  sizes: [
    { id: '3-4', min: 3, max: 4, name: '精品小班' },
    { id: '4-6', min: 4, max: 6, name: '精品班课' },
    { id: '6-8', min: 6, max: 8, name: '人气班' },
  ],
  basePrice: 110, // baseCount 人时的单价
  baseCount: 4,
  stepPrice: 5, // 每多 1 人，每人便宜的金额
  minPrice: 90,
  closeHours: 3, // 上课前几小时截止拼班
  cancelHours: 2, // 上课前几小时起不可取消
  lateCancelRate: 0.2, // 截止拼班后、不可取消前，取消的违约金比例
  nearHours: 24, // 选择的时间距现在不足该值时，弹出温馨提示
  leadHours: 4, // 发起拼班至少提前几小时
  lessonMinutes: 60,
  fixedLessons: 4, // 固定班需要余额覆盖的课次（1 个月）
  maxStudents: 8,
  insurance: 8, // 每人赠送的保险面值
  sharePoints: 10,
  reviewPoints: 20,
  badReviewLimit: 3, // 差评达到该次数，取消授课资格
  badReviewStars: 2,
}

export const sizeOf = id => RULES.sizes.find(s => s.id === id)

/** n 人成班时的单价 */
export function unitPrice(n) {
  return Math.max(RULES.minPrice, RULES.basePrice - RULES.stepPrice * (n - RULES.baseCount))
}

/** 预付单价：按该班型最少人数计算 */
export const prepayPrice = sizeId => unitPrice(sizeOf(sizeId).min)

export const closeAt = cls => cls.start - RULES.closeHours * HOUR

/** 班级状态：recruiting 拼班中 / waiting 待上课 / ongoing 上课中 / finished 已结课 / cancelled 已取消 */
export function classStatus(cls, now) {
  if (cls.cancelReason) return 'cancelled'
  const size = sizeOf(cls.size)
  const n = cls.members.length
  if (now < closeAt(cls)) return n >= size.max ? 'waiting' : 'recruiting'
  if (n < size.min) return 'cancelled'
  if (now < cls.start) return 'waiting'
  return now < cls.end ? 'ongoing' : 'finished'
}

export const cancelReason = (cls, now) =>
  cls.cancelReason || (classStatus(cls, now) === 'cancelled' ? '未达拼团人数' : '')

/** 用户取消订单的条件与退款 */
export function cancelQuote(cls, paid, now) {
  const status = classStatus(cls, now)
  if (status !== 'recruiting' && status !== 'waiting') return { ok: false, reason: '当前状态不可取消' }
  if (now >= cls.start - RULES.cancelHours * HOUR)
    return { ok: false, reason: `上课前 ${RULES.cancelHours} 小时内不可取消` }
  const penalty = now >= closeAt(cls) ? Math.round(paid * RULES.lateCancelRate) : 0
  return { ok: true, penalty, refund: paid - penalty }
}

/** 结课后按实际人数多退；优惠券抵扣的部分不退现 */
export function settleRefund(cls, order) {
  const diff = (order.prepay - unitPrice(cls.members.length)) * order.studentIds.length
  return Math.max(0, Math.min(diff, order.paid))
}

/** 设为固定班时，除本次课费外还需锁定的金额 */
export const fixedLock = (prepay, count) => prepay * count * (RULES.fixedLessons - 1)

export function ageOf(birthday, now) {
  const b = new Date(birthday + 'T00:00:00')
  const d = new Date(now)
  let age = d.getFullYear() - b.getFullYear()
  if (d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate())) age--
  return age
}

export function validIdCard(id) {
  if (!/^\d{17}[\dXx]$/.test(id)) return false
  const [y, m, d] = [+id.slice(6, 10), +id.slice(10, 12), +id.slice(12, 14)]
  const t = new Date(y, m - 1, d)
  if (t.getFullYear() !== y || t.getMonth() !== m - 1 || t.getDate() !== d) return false
  const w = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
  const sum = w.reduce((s, k, i) => s + k * id[i], 0)
  return '10X98765432'[sum % 11] === id[17].toUpperCase()
}

export function validCert(type, no) {
  if (type === '身份证') return validIdCard(no)
  if (type === '台胞证') return /^\d{8}(\d{2})?$/.test(no)
  return /^[A-Za-z0-9]{5,15}$/.test(no)
}

export const validPhone = s => /^1[3-9]\d{9}$/.test(s)
export const mask = s => (s.length > 7 ? s.slice(0, 3) + '*'.repeat(s.length - 7) + s.slice(-4) : s.slice(0, 1) + '****')

/** 两点距离（米） */
export function distance(a, b) {
  const r = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2
  return Math.round(2 * 6371e3 * Math.asin(Math.sqrt(h)))
}

const p2 = n => String(n).padStart(2, '0')
export const WEEK = ['日', '一', '二', '三', '四', '五', '六']
export const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` }
export const hm = t => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}` }
export const md = t => { const d = new Date(t); return `${p2(d.getMonth() + 1)}月${p2(d.getDate())}日` }
export const weekday = t => '周' + WEEK[new Date(t).getDay()]
export const span = c => `${md(c.start)} ${weekday(c.start)} ${hm(c.start)}-${hm(c.end)}`
export const at = (date, time) => new Date(`${date}T${time}:00`).getTime()
/** 从 t 起第 n 天（按日历日推进） */
export const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime() }

export function countdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400)
  return (d ? d + '天 ' : '') + [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map(p2).join(':')
}
