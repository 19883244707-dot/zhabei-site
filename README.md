# 闸北村公益站点（zhabei-site）

江苏省连云港市灌南县新安镇闸北村村情公益门户，纯静态站点（原生 HTML5 + CSS + JavaScript，无后端、无数据库、无登录态）。

## 站点地址

- 线上应用：https://4mmnjq9kfz537.doubao.link/app/app_17mtr7ve56s
- 页面：村情概览、区位地图、村域地标、片区风貌、公园介绍、便民办事、营商环境、便民贴士、信息来源、隐私说明、更新日志等。

## 目录结构

```
zhabei-site/
├── index.html / village.html / park.html / services.html   # 主页面
├── links.html / sources.html / privacy.html / source-code.html / changelog.html
├── assets/
│   ├── ai.js / site.js / kb.json / news-data.json / tips.json   # 自有脚本与本地数据
│   ├── dayjs.min.js / swiper-bundle.min.js / chart.umd.min.js / leaflet.js / lozad.min.js  # 本地化开源组件
│   └── ...                                                    # 图片与样式素材
└── scripts/fetch_news.py                                       # 定时新闻离线缓存抓取（失败保留旧缓存）
```

## 本地预览

```bash
# 在站点目录执行静态服务器，再浏览器访问对应地址
python3 -m http.server 8000
```

无需安装依赖、无需联网配置；页面用到的第三方开源组件已随 `assets/` 本地化。

## 所用开源组件

- [Swiper](https://github.com/nolimits4web/swiper) — 轮播
- [Day.js](https://github.com/iamkun/dayjs) — 日期处理
- [Chart.js](https://github.com/chartjs/Chart.js) — 趋势图表
- [Leaflet](https://github.com/Leaflet/Leaflet) — 交互地图（高德路网瓦片）
- [lozad.js](https://github.com/ApoorvSaxena/lozad.js) — 图片懒加载
- [Vercount](https://github.com/EvanNotFound/vercount) — 匿名访问统计

## 数据与合规口径

- 纯静态前端，不采集姓名、手机号等个人信息；收藏等偏好仅存于本机浏览器。
- 新闻离线缓存由定时脚本抓取，失败时保留上一次成功结果，不编造、不写空列表。
- 村情文字、图片来源于公开志书、政务资料与风光资料，版权归原权利方及网页技术支持主体所有；具体村情以新安镇人民政府及地方志主管部门公布为准。
- 仓库内不含任何账号凭证、密钥或用户个人信息。

## 反馈

如发现信息有误、链接失效或有便民建议，可在本仓库提交 [Issues](https://github.com/19883244707-dot/zhabei-site/issues)。
