# 闸北村公益站点（zhabei-site）

江苏省连云港市灌南县新安镇闸北村村情公益门户，纯静态前端（原生 HTML5 + CSS + JavaScript），账号/收藏/打卡数据由托管服务 Supabase 存储。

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

- 纯静态前端（原生 HTML5/CSS/JavaScript），账号、收藏与打卡数据由托管服务 Supabase 存储，前端不持服务端密钥；不采集姓名、手机号、身份证号等个人信息。
- 新闻离线缓存由定时脚本抓取，失败时保留上一次成功结果，不编造、不写空列表。
- 村情文字、图片来源于公开志书、政务资料与风光资料，版权归原权利方及网页技术支持主体所有；具体村情以新安镇人民政府及地方志主管部门公布为准。
- 仓库内不含任何账号凭证、密钥或用户个人信息。

## 后端结构（Supabase，见 `supabase/schema.sql`）

- 表：`profiles`（账号昵称/头像等资料）、`favorites`（心愿地标云端收藏）、`checkins`（每日打卡记录：得分、日期、累计积分、连续/累计天数）。
- 行级安全（RLS）：所有表仅本人可读写；打卡表匿名/未登录不可访问。
- RPC（SECURITY DEFINER，仅登录用户可执行）：`handle_new_user()` 新用户建档触发器；`delete_own_account()` 自助注销；`check_in_today()` 当日打卡并返回积分状态；`get_checkin_status()` 读取打卡与积分状态。
- 打卡防重复：唯一约束 `(user_id, check_date)` 兜底，是否今日已打、积分与连续天数由服务端按 Asia/Shanghai 时区结算，前端无法改本地时间刷分。

## 反馈

如发现信息有误、链接失效或有便民建议，可在本仓库提交 [Issues](https://github.com/19883244707-dot/zhabei-site/issues)。
