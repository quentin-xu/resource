/** 站点配置：部署时只需改这个文件 */
export default {
  brand: '123GO!',
  slogan: '少儿户外上门体适能',
  company: 'GOBLOOM 全民趣动',
  mallUrl: 'https://www.qudongclub.cn/',

  // 'demo'：数据存在本机 localStorage；'remote'：请求真实后端
  apiMode: 'demo',
  apiBase: '/h5api',

  wechat: {
    // 配好 wechat/config.php 后改为 true，启用网页授权和 JSSDK
    enabled: false,
    endpoint: 'wechat/index.php',
  },

  service: {
    name: '小婉',
    wechat: 'wwc_081215',
    phone: '', // 原型中的号码打了码，填入后自动显示“拨打电话”
  },
}
