#!/usr/bin/env bash
# 闸北村公益站点 · 新闻定时更新与发布脚本（云端定时任务调用）
# 步骤：1) 运行抓取脚本刷新 news-data.json；2) 整站复发布覆盖线上应用。
set -u
set -o pipefail

APP_DIR="/home/user/apps/zhabei-site"
APP_ID="app_17mtr7ve56s"

cd "$APP_DIR" || exit 1

echo "===== $(date '+%Y-%m-%d %H:%M:%S') 开始更新新闻 ====="

# 0) 先同步 GitHub 后台改动：后台在维护页提交的知识库等内容拉到本地再发布。
#    本地未提交的临时改动（含 news-data.json）先暂存、不恢复，随后由抓取脚本重新生成。
git stash push -u -m "auto-sync" 2>/dev/null || true
git pull --ff-only origin main || echo "提示：GitHub 同步未成功，沿用本地版本"

# 1) 抓取灌南要闻、闸北村动态，刷新 news-data.json（失败时沿用旧缓存，不编造）
#    注：首页“国务院信息”由浏览器直连中国政府网 JSONP 推送，不经本脚本；近期地震动态由浏览器 fetch 第三方接口。
python3 scripts/fetch_news.py || { echo "抓取脚本执行失败，保留现有 news-data.json，不发布"; exit 1; }

# 2) 整站复发布到线上应用（目录模式，打包全部页面与素材）
lark-cli apps +deploy --dir ./ --app-id "$APP_ID" || { echo "复发布受理失败"; exit 1; }

echo "===== 新闻更新任务已受理，等待平台发布完成 ====="
