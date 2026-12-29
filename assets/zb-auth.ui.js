/* 闸北村公益站 · 登录/注册弹层与个人中心 UI（依赖 auth.js 暴露的 window.ZB_AUTH）
 * 未配置后端（ZB_AUTH.enabled=false）时不注入任何登录入口，站点保持纯浏览模式。
 * 收藏沿用本机 localStorage 键 zb_favorites；登录后由 ZB_AUTH 与云端合并同步。
 */
(function () {
  'use strict';

  function ready() {
    var A = window.ZB_AUTH;
    if (!A || !A.enabled) return; // 后端未配置：静默，不显示入口

    var cfg = {
      card: 'border-radius:16px;background:#fff;box-shadow:0 18px 50px rgba(1,82,147,.22);width:360px;max-width:calc(100vw - 32px);overflow:hidden',
      head: 'display:flex;align-items:center;justify-content:space-between;padding:16px 20px;background:#015293;color:#fff',
      body: 'padding:18px 20px',
      field: 'margin-bottom:12px',
      label: 'display:block;font-size:12.5px;color:#5a6b7b;margin-bottom:5px',
      input: 'width:100%;border:1px solid #e5e9ef;border-radius:10px;padding:10px 12px;font-family:inherit;font-size:14px;outline:none',
      btn: 'width:100%;border:0;border-radius:12px;background:#015293;color:#fff;padding:11px;font-size:14px;cursor:pointer;font-family:inherit',
      ghost: 'border:1px solid #015293;background:#fff;color:#015293;border-radius:12px;padding:9px 14px;font-size:13px;cursor:pointer;font-family:inherit'
    };

    // 注入样式
    var css = document.createElement('style');
    css.textContent =
      '#authModal{position:fixed;inset:0;z-index:110;background:rgba(15,30,28,.55);display:none;align-items:center;justify-content:center;padding:16px}' +
      '#authModal .auth-card{'+cfg.card+'}' +
      '#authModal .auth-head{'+cfg.head+'}' +
      '#authModal .auth-body{'+cfg.body+'}' +
      '#authModal .auth-field{'+cfg.field+'}' +
      '#authModal label{'+cfg.label+'}' +
      '#authModal input{'+cfg.input+'}' +
      '#authModal .auth-primary{'+cfg.btn+'}' +
      '#authModal .auth-ghost{'+cfg.ghost+'}' +
      '#authModal .auth-msg{font-size:12.5px;margin:8px 0;min-height:16px;color:#CA2444}' +
      '#authModal .auth-switch{margin-top:12px;text-align:center;font-size:12.5px;color:#5a6b7b}' +
      '#authModal .auth-switch a{color:#015293;cursor:pointer;text-decoration:underline}' +
      '#authEntry{border:1px solid #cfe0f0;background:#fff;color:#015293;border-radius:18px;padding:7px 14px;font-size:13px;cursor:pointer;font-family:inherit;white-space:nowrap}' +
      '#authEntry.on{background:#e6f3fb}' +
      '#authProfileList{list-style:none;margin:10px 0 0;padding:0;max-height:140px;overflow-y:auto}' +
      '#authProfileList li{padding:8px 0;border-top:1px dashed #e5e9ef;font-size:13.5px}';
    document.head.appendChild(css);

    // 弹层 DOM
    var modal = document.createElement('div');
    modal.id = 'authModal';
    modal.innerHTML =
      '<div class="auth-card" role="dialog" aria-label="账号登录">'+
        '<div class="auth-head"><b id="authTitle">登录</b><button type="button" id="authClose" aria-label="关闭" style="background:none;border:0;color:#fff;font-size:22px;cursor:pointer">×</button></div>'+
        '<div class="auth-body">'+
          '<div id="authPaneLogin">'+
            '<div class="auth-field"><label for="lgUser">用户名</label><input id="lgUser" type="text" autocomplete="username" placeholder="请输入用户名"></div>'+
            '<div class="auth-field"><label for="lgPwd">密码</label><input id="lgPwd" type="password" autocomplete="current-password" placeholder="请输入密码"></div>'+
            '<div class="auth-msg" id="authMsg"></div>'+
            '<button class="auth-primary" id="btnLogin">登 录</button>'+
            '<div class="auth-switch">还没有账号？<a id="goSignup">注册新账号</a></div>'+
          '</div>'+
          '<div id="authPaneSignup" style="display:none">'+
            '<div class="auth-field"><label for="sgUser">用户名</label><input id="sgUser" type="text" autocomplete="username" placeholder="3–20 位字母、数字或下划线"></div>'+
            '<div class="auth-field"><label for="sgNick">昵称（可选）</label><input id="sgNick" type="text" placeholder="展示给他人的称呼"></div>'+
            '<div class="auth-field"><label for="sgPwd">密码</label><input id="sgPwd" type="password" autocomplete="new-password" placeholder="至少 6 位"></div>'+
            '<div class="auth-msg" id="authMsg2"></div>'+
            '<button class="auth-primary" id="btnSignup">注 册</button>'+
            '<div class="auth-switch">已有账号？<a id="goLogin">返回登录</a></div>'+
          '</div>'+
          '<div id="authPaneProfile" style="display:none">'+
            '<div class="auth-field"><b id="pfName" style="font-family:Noto Serif SC,serif;color:#015293"></b><div id="pfUser" style="font-size:12.5px;color:#9db8cc;margin-top:3px"></div></div>'+
            '<div class="auth-field"><label for="pfNick">昵称</label><input id="pfNick" type="text" placeholder="展示昵称"><div style="display:flex;gap:10px;margin-top:8px"><button class="auth-ghost" id="btnSaveNick" type="button">保存昵称</button><span id="pfNickMsg" style="font-size:12.5px;line-height:30px;color:#CA2444"></span></div></div>'+
            '<div class="auth-field" style="font-size:13px;color:#5a6b7b">我的心愿收藏（本机与云端同步）</div>'+
            '<ul id="authProfileList"></ul>'+
            '<div style="display:flex;gap:10px;margin-top:16px">'+
              '<button class="auth-ghost" id="btnCloseProfile" style="flex:1">关闭</button>'+
              '<button class="auth-primary" id="btnLogout" style="flex:1">退出登录</button>'+
            '</div>'+
          '</div>'+
        '</div>'+
      '</div>';
    document.body.appendChild(modal);

    // 徽章入口（挂到头部按钮区，找不到则挂 body 末尾）
    var badge = document.createElement('button');
    badge.id = 'authEntry';
    badge.type = 'button';
    badge.textContent = '登录 / 注册';
    var ops = document.querySelector('.masthead .ops') || document.querySelector('.ops');
    if (ops) ops.appendChild(badge); else document.body.appendChild(badge);

    var $ = function (id) { return document.getElementById(id); };
    var msg = function (text, el) { (el || $('authMsg')).textContent = text || ''; };

    function show(pane) {
      $('authPaneLogin').style.display = pane === 'login' ? '' : 'none';
      $('authPaneSignup').style.display = pane === 'signup' ? '' : 'none';
      $('authPaneProfile').style.display = pane === 'profile' ? '' : 'none';
      $('authTitle').textContent = pane === 'login' ? '登录' : pane === 'signup' ? '注册' : '个人中心';
    }
    function open() { modal.classList.add('open'); modal.style.display = 'flex'; render(); }
    function close() { modal.classList.remove('open'); modal.style.display = 'none'; }

    function localFavs() {
      try { return JSON.parse(localStorage.getItem('zb_favorites') || '[]'); } catch (e) { return []; }
    }

    function render() {
      var u = A.getUser();
      if (u) {
        var meta = u.user_metadata || {};
        var uname = meta.username || '';
        var nick = A.getNickname() || '已登录';
        badge.textContent = nick;
        badge.classList.add('on');
        show('profile');
        $('pfName').textContent = nick;
        $('pfUser').textContent = uname ? '用户名：' + uname : '';
        var nickInput = $('pfNick');
        if (nickInput && document.activeElement !== nickInput) nickInput.value = meta.nickname || '';
        var list = $('authProfileList');
        var favs = localFavs();
        list.innerHTML = favs.length ? '' : '<li style="color:#9db8cc">暂无收藏</li>';
        favs.forEach(function (n) { var li = document.createElement('li'); li.textContent = n; list.appendChild(li); });
      } else {
        badge.textContent = '登录 / 注册';
        badge.classList.remove('on');
        show('login');
      }
    }

    badge.addEventListener('click', function () {
      if (A.isLoggedIn) { render(); }
      open();
    });
    $('authClose').addEventListener('click', close);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });

    $('goSignup').addEventListener('click', function () { show('signup'); });
    $('goLogin').addEventListener('click', function () { show('login'); });
    $('btnCloseProfile').addEventListener('click', close);

    $('btnLogin').addEventListener('click', async function () {
      var name = $('lgUser').value.trim(), pwd = $('lgPwd').value;
      if (!name || !pwd) { msg('请填写用户名和密码'); return; }
      var btn = $('btnLogin'); btn.disabled = true;
      msg('登录中…');
      try {
        var r = await A.signIn(name, pwd);
        if (!r.ok) { msg(r.error || '登录失败'); return; }
        await A.syncFavorites(localFavs());
        msg(''); render();
      } catch (e) { msg('网络或服务暂时不可用，请检查网络后重试'); }
      finally { btn.disabled = false; }
    });

    $('btnSignup').addEventListener('click', async function () {
      var name = $('sgUser').value.trim(), nick = $('sgNick').value.trim(), pwd = $('sgPwd').value;
      if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) { msg('用户名需为 3–20 位字母、数字或下划线', $('authMsg2')); return; }
      if (pwd.length < 6) { msg('密码至少 6 位', $('authMsg2')); return; }
      var btn = $('btnSignup'); btn.disabled = true;
      msg('注册中…', $('authMsg2'));
      try {
        var r = await A.signUp(name, pwd, nick);
        if (!r.ok) { msg(r.error || '注册失败', $('authMsg2')); return; }
        if (r.pendingConfirm) { msg('注册成功，请按提示完成邮箱确认后再登录', $('authMsg2')); return; }
        await A.syncFavorites(localFavs());
        msg('', $('authMsg2')); render();
      } catch (e) { msg('网络或服务暂时不可用，请检查网络后重试', $('authMsg2')); }
      finally { btn.disabled = false; }
    });

    $('btnSaveNick').addEventListener('click', async function () {
      var nick = $('pfNick').value.trim();
      var tip = $('pfNickMsg');
      if (!nick) { tip.textContent = '昵称不能为空'; return; }
      if (nick.length > 20) { tip.textContent = '昵称不超过 20 字'; return; }
      tip.textContent = '保存中…';
      try {
        var r = await A.updateNickname(nick);
        if (!r.ok) { tip.textContent = r.error || '保存失败'; return; }
        tip.textContent = '';
        render();
      } catch (e) { tip.textContent = '网络或服务暂时不可用，请检查网络后重试'; }
    });

    $('btnLogout').addEventListener('click', async function () {
      try { await A.signOut(); } catch (e) {}
      render(); close();
    });

    // 登录后，收藏按钮新增/取消时自动与云端同步
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-fav]');
      if (b && A.isLoggedIn) {
        setTimeout(function () {
          A.syncFavorites(localFavs(), true).then(function (merged) {
            try { localStorage.setItem('zb_favorites', JSON.stringify(merged)); } catch (e) {}
          });
        }, 120);
      }
    });

    // 登录态变化后刷新徽章与收藏
    A.onReady(function () {
      if (A.isLoggedIn) A.syncFavorites(localFavs()).then(function (merged) {
        try { localStorage.setItem('zb_favorites', JSON.stringify(merged)); } catch (e) {}
        render();
      }); else render();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ready);
  } else {
    ready();
  }
})();
