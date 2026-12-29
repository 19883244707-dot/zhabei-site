/* 闸北村公益站 · 全站入口徽章（依赖 auth.js 暴露的 window.ZB_AUTH）
 * 入口不再使用站内弹窗：点击「登录 / 注册」或已登录昵称，跳转独立账号页 login.html。
 * 收藏沿用本机 localStorage 键 zb_favorites；登录后由 ZB_AUTH 与云端合并同步。
 */
(function () {
  'use strict';

  function localFavs() {
    try { return JSON.parse(localStorage.getItem('zb_favorites') || '[]'); } catch (e) { return []; }
  }

  function ready() {
    var A = window.ZB_AUTH;
    if (!A || !A.enabled) return; // 后端未配置：静默，不显示入口

    // 入口链接样式（与头部其他工具按钮外观一致）
    var css = document.createElement('style');
    css.textContent = '#authEntry{border:1px solid #cfe0f0;background:#fff;color:#015293;border-radius:18px;padding:7px 14px;font-size:13px;cursor:pointer;font-family:inherit;white-space:nowrap;text-decoration:none;display:inline-flex;align-items:center}' +
      '#authEntry.on{background:#e6f3fb}';
    document.head.appendChild(css);

    // 注入入口链接（挂到头部按钮区，找不到则挂 body 末尾）
    var badge = document.createElement('a');
    badge.id = 'authEntry';
    badge.href = 'login.html';
    badge.textContent = '登录 / 注册';
    var ops = document.querySelector('.masthead .ops') || document.querySelector('.ops');
    if (ops) ops.appendChild(badge); else document.body.appendChild(badge);

    function render() {
      if (A.isLoggedIn) {
        var av = A.getAvatar ? A.getAvatar() : '';
        badge.textContent = (av ? av + ' ' : '') + (A.getNickname() || '个人中心');
        badge.classList.add('on');
      } else {
        badge.textContent = '登录 / 注册';
        badge.classList.remove('on');
      }
    }

    A.onReady(function () {
      if (A.isLoggedIn) {
        A.syncFavorites(localFavs()).then(function (merged) {
          try { localStorage.setItem('zb_favorites', JSON.stringify(merged)); } catch (e) {}
          render();
        });
      } else {
        render();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ready);
  } else {
    ready();
  }
})();
