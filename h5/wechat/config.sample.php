<?php
// 复制为 config.php 后填写。AppSecret 只能放在服务器上，不要提交到仓库
return [
    'appid'  => '',
    'secret' => '',
    // 允许签名和回跳的站点根地址（含协议，不带结尾斜杠）
    'origin' => 'https://www.qudongclub.cn',
    // H5 所在路径，以 / 开头和结尾
    'path'   => '/h5/',
    // access_token、jsapi_ticket 缓存目录：需可写，且不能被网页访问
    'cache_dir' => sys_get_temp_dir() . '/qd_h5_wechat',
];
