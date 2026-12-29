#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
灌南村村情门户 · 离线新闻缓存抓取脚本（公益静态导航）

用途：
- guannan（灌南要闻）：抓灌南要闻列表，取前若干条。
- zhabei_news（闸北村动态）：遍历灌南要闻、乡镇动态、部门信息列表，进入详情页，
  正文包含“闸北村”才收录；只保留标题、日期、原文链接，不复制全文。

前端页面读取同目录 news-data.json 渲染；抓取失败时保留上一次成功数据，绝不编造。

说明：
- 首页“国务院信息”由浏览器直连中国政府网 JSONP 推送，不经本脚本、不经此文件。
- 本脚本在服务端 / 构建环境运行；纯浏览器直连政府站点会受 CORS 限制，不能由前端抓取。
- 列表页结构若变化导致解析为空，对应来源标记 ok=false 并沿用旧数据，不写空列表。
- 访问克制：每列表仅取前若干条，详情页逐一读取，不刷接口。
"""

import json
import re
import time
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import Request, urlopen
from html import unescape

CN_TZ = timezone(timedelta(hours=8))
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "news-data.json"
HEADERS = {
    "User-Agent": "ZhabeiVillageNews/1.0 (public welfare site; static link navigation)",
    "Accept": "text/html,*/*",
}

FETCH_TIMEOUT = 20
SLEEP_BETWEEN = 0.5
PER_LIST = 30
KEYWORD = "闸北村"

LIST_SOURCES = {
    "gnyw": "http://www.guannan.gov.cn/gnzx/gnyw/gnyw.html",
    "xzdt": "http://www.guannan.gov.cn/gnzx/xzdt/xzdt.html",
    "bmxx": "http://www.guannan.gov.cn/gnzx/bmxx/bmxx.html",
}
GUANNAN_LIMIT = 6

NAV_WORDS = {"首页", "登录", "注册", "更多", "查看全部", "网站地图", "搜索", "English"}


def fetch_text(url: str) -> str:
    req = Request(url, headers=HEADERS)
    with urlopen(req, timeout=FETCH_TIMEOUT) as r:
        raw = r.read()
    for enc in ("utf-8", "gb18030", "gbk"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="ignore")


def clean_title(t: str) -> str:
    t = re.sub(r"<[^>]+>", "", t)
    t = unescape(re.sub(r"\s+", " ", t)).strip()
    return t


def norm_url(href: str) -> str:
    """归一化 URL：去协议/域名差异，统一 .htm/.html 结尾，用于跨列表去重。"""
    h = href.split("#", 1)[0].split("?", 1)[0]
    h = re.sub(r"^https?://(www\.)?guannan\.gov\.cn", "", h)
    h = re.sub(r"\.html?$", "", h)
    return h


def list_items(html: str):
    """解析列表：标题 + 列表内日期 + 链接（兼容 .htm/.html）。"""
    pairs = re.findall(
        r'<a href="([^"]*content/[a-z0-9-]+\.htm[l]?)"[^>]*><em></em>([^<]+)</a><span>([^<]+)</span>',
        html,
    )
    items, seen = [], set()
    for href, title, date in pairs:
        title = clean_title(title)
        if len(title) < 8 or title in NAV_WORDS:
            continue
        if href.startswith("/"):
            href = "http://www.guannan.gov.cn" + href
        if href in seen:
            continue
        seen.add(href)
        items.append({"title": title, "url": href, "date": date.strip()})
    return items


def body_text(html: str) -> str:
    body = re.sub(r"<script[\s\S]*?</script>", " ", html, flags=re.I)
    body = re.sub(r"<style[\s\S]*?</style>", " ", body, flags=re.I)
    body = re.sub(r"<[^>]+>", " ", body)
    return unescape(re.sub(r"\s+", " ", body))


def load_old() -> dict:
    if OUT.exists():
        try:
            return json.loads(OUT.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def main() -> None:
    now = datetime.now(CN_TZ).strftime("%Y-%m-%d %H:%M:%S")
    old = load_old()
    old_sources = old.get("sources", {})
    data = {"updated_at": now, "sources": {}}

    # 1) 灌南要闻：取 gnyw 列表前若干条
    try:
        gnyw_html = fetch_text(LIST_SOURCES["gnyw"])
        guannan = list_items(gnyw_html)[:GUANNAN_LIMIT]
        if not guannan:
            raise RuntimeError("灌南要闻列表解析为空")
        data["sources"]["guannan"] = {"name": "灌南要闻", "ok": True, "updated_at": now, "items": guannan}
    except Exception as e:
        prev = old_sources.get("guannan")
        if prev and prev.get("items"):
            prev["ok"] = False
            prev["last_failed_at"] = now
            prev["error"] = str(e)[:200]
            data["sources"]["guannan"] = prev
        else:
            data["sources"]["guannan"] = {"name": "灌南要闻", "ok": False, "updated_at": now, "items": [], "error": str(e)[:200]}

    # 2) 闸北村动态：遍历三类列表，详情正文命中关键词才收录；保留旧缓存并按 URL 去重合并
    prev_zh = old_sources.get("zhabei_news")
    zhabei = list(prev_zh.get("items", [])) if prev_zh and prev_zh.get("items") else []
    seen_urls = {norm_url(it["url"]) for it in zhabei}
    try:
        for src, url in LIST_SOURCES.items():
            html = fetch_text(url)
            for it in list_items(html)[:PER_LIST]:
                try:
                    body = body_text(fetch_text(it["url"]))
                    key = norm_url(it["url"])
                    if KEYWORD in body and key not in seen_urls:
                        seen_urls.add(key)
                        zhabei.append(it)
                    time.sleep(SLEEP_BETWEEN)
                except Exception:
                    continue
        # 保留下架条目的旧缓存，但按 URL 归一化去重后再合并本轮新命中
        seen_all = set()
        merged = []
        for it in zhabei:
            key = norm_url(it["url"])
            if key in seen_all:
                continue
            seen_all.add(key)
            merged.append(it)
        zhabei = merged
        zhabei.sort(key=lambda x: x["date"], reverse=True)
        if not zhabei:
            raise RuntimeError("遍历后未命中闸北村相关报道")
        data["sources"]["zhabei_news"] = {"name": "闸北村动态", "ok": True, "updated_at": now, "items": zhabei}
    except Exception as e:
        if prev_zh and prev_zh.get("items"):
            prev_zh["ok"] = False
            prev_zh["last_failed_at"] = now
            prev_zh["error"] = str(e)[:200]
            data["sources"]["zhabei_news"] = prev_zh
        else:
            data["sources"]["zhabei_news"] = {"name": "闸北村动态", "ok": False, "updated_at": now, "items": [], "error": str(e)[:200]}

    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    for k, v in data["sources"].items():
        print(k, "ok" if v.get("ok") else "FAIL", len(v.get("items", [])), v.get("error", ""))
    print("written:", OUT)


if __name__ == "__main__":
    main()
