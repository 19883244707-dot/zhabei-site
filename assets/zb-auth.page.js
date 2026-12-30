/* 闸北村公益站 · 独立账号页脚本（login.html 专用，依赖 auth.js 暴露的 window.ZB_AUTH）
 * 三视图：登录表单、注册表单、个人中心（昵称 / 心愿收藏 / 改昵称 / 退出）。
 * 收藏沿用本机 localStorage 键 zb_favorites；登录后与云端合并同步。
 */
(function () {
  'use strict';

  function localFavs() {
    try { return JSON.parse(localStorage.getItem('zb_favorites') || '[]'); } catch (e) { return []; }
  }

  // 内置可选头像（emoji）；空 key 表示使用昵称首字徽章
  var AVATARS = ['🌾', '🌳', '🌊', '🏞️', '⚡', '🐦', '🌻', '🍂', '🏔️', '🚣'];

  function ready() {
    var A = window.ZB_AUTH;
    var app = document.getElementById('authApp');
    if (!A || !A.enabled) {
      if (app) app.innerHTML = '<div class="doc"><h2>账号服务暂未开放</h2><p>本站浏览无需登录；账号与收藏同步功能稍后开放。</p><p class="meta"><a href="index.html">← 返回首页</a></p></div>';
      return;
    }

    var $ = function (id) { return document.getElementById(id); };
    var msg = function (text, el) { (el || $('authMsg')).textContent = text || ''; };

    function show(pane) {
      $('paneLogin').style.display = pane === 'login' ? '' : 'none';
      $('paneSignup').style.display = pane === 'signup' ? '' : 'none';
      $('paneProfile').style.display = pane === 'profile' ? '' : 'none';
      var fg = $('paneForgot');
      if (fg) fg.style.display = pane === 'forgot' ? '' : 'none';
      [['tabLogin', pane === 'login'], ['tabSignup', pane === 'signup'],
       ['tabLogin2', pane === 'login'], ['tabSignup2', pane === 'signup']].forEach(function (p) {
        var b = $(p[0]);
        if (b) b.classList.toggle('active', p[1]);
      });
    }

    // 找回密码：邮件链接回跳进入设置新密码段；否则停留在发送邮件段
    function showForgotStep(step) {
      var send = $('fgStepSend'), set = $('fgStepSet');
      if (send) send.style.display = step === 'send' ? '' : 'none';
      if (set) set.style.display = step === 'set' ? '' : 'none';
    }

    function renderFavs() {
      var list = $('authProfileList');
      if (!list) return;
      var favs = localFavs();
      list.innerHTML = favs.length ? '' : '<li style="color:#9db8cc">暂无收藏，可在景点卡片上点「☆ 收藏」加入心愿清单。</li>';
      favs.forEach(function (n) { var li = document.createElement('li'); li.textContent = n; list.appendChild(li); });
    }

    function fmtDate(v) {
      if (!v) return '';
      try { return new Date(v).toLocaleDateString('zh-CN'); } catch (e) { return ''; }
    }

    // 打卡与积分状态渲染
    function applyCheckin(st) {
      st = st || {};
      var total = $('ciTotal'), streak = $('ciStreak'), days = $('ciDays'), btn = $('btnCheckIn');
      if (total) total.textContent = st.total || 0;
      if (streak) streak.textContent = st.streak || 0;
      if (days) days.textContent = st.total_days || 0;
      var done = !!st.checked_today;
      if (btn) { btn.disabled = done; btn.textContent = done ? '今日已打卡' : '今日打卡 +10'; }
    }

    function renderCheckin(retry) {
      var tip = $('ciMsg');
      A.getCheckinStatus().then(function (r) {
        if (r.ok) { applyCheckin(r.status); if (tip) tip.textContent = ''; }
        else if (!retry) setTimeout(function () { renderCheckin(true); }, 1200);
        else if (tip) tip.textContent = r.error || '';
      });
    }

    async function renderPasskeys() {
      var box = $('pfPasskeyBox'), list = $('pfPasskeyList'), addBtn = $('btnAddPasskey');
      if (!list) return;
      if (!A.passkeySupported()) { if (box) box.style.display = 'none'; return; }
      list.innerHTML = '<li style="color:#9db8cc">读取中…</li>';
      var r = await A.listPasskeys();
      if (!r.ok) { list.innerHTML = '<li style="color:#9db8cc">暂无法读取通行密钥。</li>'; return; }
      var keys = r.list || [];
      if (!keys.length) { list.innerHTML = '<li style="color:#9db8cc">尚未添加通行密钥。</li>'; return; }
      list.innerHTML = '';
      keys.forEach(function (k) {
        var li = document.createElement('li');
        li.style.display = 'flex'; li.style.justifyContent = 'space-between';
        li.style.alignItems = 'center'; li.style.gap = '10px';
        var left = document.createElement('span');
        left.textContent = (k.friendly_name || '通行密钥') + (k.created_at ? ' · ' + fmtDate(k.created_at) : '');
        var del = document.createElement('button');
        del.type = 'button'; del.className = 'auth-danger';
        del.style.padding = '6px 10px'; del.style.fontSize = '12px'; del.textContent = '移除';
        del.addEventListener('click', function () { removePasskey(k.id, del); });
        li.appendChild(left); li.appendChild(del); list.appendChild(li);
      });
    }

    async function addPasskey() {
      var addBtn = $('btnAddPasskey'), tip = $('pfPasskeyMsg');
      if (addBtn) addBtn.disabled = true;
      if (tip) tip.textContent = '请在弹窗中完成指纹 / 面容验证…';
      var r = await A.registerPasskey();
      if (!r.ok) { if (tip) tip.textContent = r.error || '添加失败'; if (addBtn) addBtn.disabled = false; return; }
      if (tip) tip.textContent = '通行密钥已添加';
      await renderPasskeys();
    }

    async function removePasskey(id, btn) {
      if (btn) btn.disabled = true;
      var tip = $('pfPasskeyMsg');
      var r = await A.deletePasskey(id);
      if (!r.ok) { if (tip) tip.textContent = r.error || '移除失败'; if (btn) btn.disabled = false; return; }
      renderPasskeys();
    }

    function showProfile() {
      show('profile');
      var nick = A.getNickname() || '已登录';
      var u = A.getUser() || {};
      var meta = u.user_metadata || {};
      $('pfName').textContent = nick;
      var account = u.email ? '邮箱：' + u.email : (meta.username || meta.user_name || meta.name ? '账号：' + (meta.username || meta.user_name || meta.name) : '');
      $('pfUser').textContent = account;
      var avKey = A.getAvatar() || '';
      var av = $('pfAvatar');
      if (av) {
        av.textContent = avKey || (nick || '闸').charAt(0);
        av.classList.toggle('is-emoji', !!avKey);
      }
      var nickInput = $('pfNick');
      if (nickInput && document.activeElement !== nickInput) nickInput.value = meta.nickname || '';
      renderAvatars();
      renderFavs();
      renderPasskeys();
      renderCheckin();
    }

    function renderAvatars() {
      var box = $('pfAvatarList');
      if (!box) return;
      box.innerHTML = '';
      var cur = A.getAvatar() || '';
      AVATARS.forEach(function (em) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'av-item' + (em === cur ? ' active' : '');
        b.textContent = em;
        b.addEventListener('click', function () { pickAvatar(em); });
        box.appendChild(b);
      });
      var d = document.createElement('button');
      d.type = 'button';
      d.className = 'av-item' + (!cur ? ' active' : '');
      d.textContent = '字';
      d.addEventListener('click', function () { pickAvatar(''); });
      box.appendChild(d);
    }

    async function pickAvatar(key) {
      var tip = $('pfAvatarMsg');
      var r = await A.updateAvatar(key);
      if (!r.ok) { if (tip) tip.textContent = r.error || '头像更新失败'; return; }
      if (tip) tip.textContent = '头像已更新';
      showProfile();
    }

    function render() {
      if (A.isLoggedIn) showProfile(); else show('login');
    }

    // 面板切换
    var goSignup = $('goSignup'), goLogin = $('goLogin');
    if (goSignup) goSignup.addEventListener('click', function () { show('signup'); });
    if (goLogin) goLogin.addEventListener('click', function () { show('login'); });
    var goForgot = $('goForgot'), goLoginFromForgot = $('goLoginFromForgot'), goLoginFromSet = $('goLoginFromSet');
    if (goForgot) goForgot.addEventListener('click', function () { showForgotStep('send'); show('forgot'); });
    if (goLoginFromForgot) goLoginFromForgot.addEventListener('click', function () { show('login'); });
    if (goLoginFromSet) goLoginFromSet.addEventListener('click', function () { show('login'); });
    var tabLogin = $('tabLogin'), tabSignup = $('tabSignup'), tabLogin2 = $('tabLogin2'), tabSignup2 = $('tabSignup2');
    if (tabLogin) tabLogin.addEventListener('click', function () { show('login'); });
    if (tabSignup) tabSignup.addEventListener('click', function () { show('signup'); });
    if (tabLogin2) tabLogin2.addEventListener('click', function () { show('login'); });
    if (tabSignup2) tabSignup2.addEventListener('click', function () { show('signup'); });

    var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // 登录
    $('btnLogin').addEventListener('click', async function () {
      var mail = $('lgEmail').value.trim(), pwd = $('lgPwd').value;
      if (!EMAIL_RE.test(mail)) { msg('请填写正确的邮箱'); return; }
      if (!pwd) { msg('请填写密码'); return; }
      var btn = $('btnLogin'); btn.disabled = true;
      msg('登录中…');
      try {
        var r = await A.signIn(mail, pwd);
        if (!r.ok) { msg(r.error || '登录失败'); return; }
        await A.syncFavorites(localFavs());
        msg(''); render();
      } catch (e) { msg('网络或服务暂时不可用，请检查网络后重试'); }
      finally { btn.disabled = false; }
    });

    // 邮件免密 Magic Link：校验邮箱后发送登录链接，回跳后由 onReady 自动建立会话
    var btnMagic = $('btnMagicLogin');
    if (btnMagic) btnMagic.addEventListener('click', async function () {
      var mail = $('lgEmail').value.trim();
      if (!EMAIL_RE.test(mail)) { msg('请先填写正确的邮箱，再发送登录链接'); if ($('lgEmail')) $('lgEmail').focus(); return; }
      btnMagic.disabled = true;
      msg('正在发送登录链接…');
      try {
        var r = await A.signInWithMagicLink(mail);
        if (!r.ok) { msg(r.error || '发送失败，请稍后重试'); btnMagic.disabled = false; return; }
        msg('登录链接已发送到 ' + mail + '，请在邮箱中点击链接完成登录（无需密码）。');
      } catch (e) { msg('网络或服务暂时不可用，请检查网络后重试'); btnMagic.disabled = false; }
    });

    // 找回密码：发送重置邮件
    var btnSendReset = $('btnSendReset');
    if (btnSendReset) btnSendReset.addEventListener('click', async function () {
      var mail = $('fgEmail').value.trim();
      if (!EMAIL_RE.test(mail)) { msg('请填写正确的邮箱', $('authMsg3')); return; }
      btnSendReset.disabled = true;
      msg('正在发送重置邮件…', $('authMsg3'));
      try {
        var r = await A.resetPassword(mail);
        if (!r.ok) { msg(r.error || '发送失败，请稍后重试', $('authMsg3')); btnSendReset.disabled = false; return; }
        msg('重置邮件已发送到 ' + mail + '，请在邮箱中点击链接设置新密码（链接有时效）。', $('authMsg3'));
      } catch (e) { msg('网络或服务暂时不可用，请检查网络后重试', $('authMsg3')); btnSendReset.disabled = false; }
    });

    // 找回密码：邮件链接回跳后设置新密码（recovery 会话内）
    var btnSetNewPwd = $('btnSetNewPwd');
    if (btnSetNewPwd) btnSetNewPwd.addEventListener('click', async function () {
      var p1 = $('fgPwdNew').value, p2 = $('fgPwd2').value, tip = $('fgPwdMsg');
      if (p1.length < 6) { tip.textContent = '新密码至少 6 位'; return; }
      if (p1 !== p2) { tip.textContent = '两次输入的密码不一致'; return; }
      btnSetNewPwd.disabled = true;
      tip.textContent = '设置中…';
      try {
        var r = await A.updatePassword(p1);
        if (!r.ok) { tip.textContent = r.error || '更新失败'; btnSetNewPwd.disabled = false; return; }
        tip.textContent = '新密码已设置，请使用新密码登录。';
        try { await A.signOut(); } catch (e) {}
        show('login');
      } catch (e) { tip.textContent = '网络或服务暂时不可用，请检查网络后重试'; btnSetNewPwd.disabled = false; }
    });

    // GitHub 第三方 OAuth 登录/注册（跳转 GitHub 授权页，回跳后自动建立会话）
    async function githubAuth(btn) {
      if (!A.signInWithOAuth) return;
      if (btn) btn.disabled = true;
      try {
        var r = await A.signInWithOAuth('github');
        if (!r.ok) {
          if (btn) btn.disabled = false;
          msg(r.error || 'GitHub 登录失败，请稍后重试');
        }
        // 成功后浏览器跳转，无需前端处理会话
      } catch (e) {
        if (btn) btn.disabled = false;
        msg('网络或服务暂时不可用，请检查网络后重试');
      }
    }
    var ghLogin = $('btnGithubLogin'), ghSignup = $('btnGithubSignup');
    if (ghLogin) ghLogin.addEventListener('click', function () { githubAuth(ghLogin); });
    if (ghSignup) ghSignup.addEventListener('click', function () { githubAuth(ghSignup); });

    // 好运发统一账号登录/注册（走 Supabase Custom OAuth2 通道，回跳后自动建立会话）
    async function hyfAuth(btn) {
      if (!A.signInWithSSO) return;
      if (btn) btn.disabled = true;
      try {
        var r = await A.signInWithSSO();
        if (!r.ok) {
          if (btn) btn.disabled = false;
          msg(r.error || '好运发集团单点登录失败，请稍后重试');
        }
        // 成功后浏览器跳转，无需前端处理会话
      } catch (e) {
        if (btn) btn.disabled = false;
        msg('网络或服务暂时不可用，请检查网络后重试');
      }
    }
    var hyfLogin = $('btnHyfLogin'), hyfSignup = $('btnHyfSignup');
    if (hyfLogin) hyfLogin.addEventListener('click', function () { hyfAuth(hyfLogin); });
    if (hyfSignup) hyfSignup.addEventListener('click', function () { hyfAuth(hyfSignup); });

    // 通行密钥登录：本地唤起 WebAuthn 验证，成功后建立会话
    async function passkeyLogin() {
      var btn = $('btnPasskeyLogin');
      if (btn) btn.disabled = true;
      msg('正在唤起通行密钥…');
      try {
        var r = await A.signInWithPasskey();
        if (!r.ok) { msg(r.error || '通行密钥登录失败'); if (btn) btn.disabled = false; return; }
        await A.syncFavorites(localFavs());
        msg(''); render();
      } catch (e) { msg('网络或服务暂时不可用，请检查网络后重试'); if (btn) btn.disabled = false; }
    }
    var pkLogin = $('btnPasskeyLogin');
    if (pkLogin) pkLogin.addEventListener('click', function () { passkeyLogin(); });
    if (!A.passkeySupported() && pkLogin) pkLogin.style.display = 'none';

    // 注册
    var btnResend = $('btnResend');
    function showResend(email) {
      if (!btnResend) return;
      btnResend.style.display = '';
      btnResend.onclick = async function () {
        btnResend.disabled = true;
        msg('发送中…', $('authMsg2'));
        var rr = await A.resendConfirm(email);
        btnResend.disabled = false;
        msg(rr.ok ? '确认邮件已重新发送，请查收邮箱' : (rr.error || '重发失败'), $('authMsg2'));
      };
    }
    function hideResend() { if (btnResend) btnResend.style.display = 'none'; }

    $('btnSignup').addEventListener('click', async function () {
      var mail = $('sgEmail').value.trim(), nick = $('sgNick').value.trim(), pwd = $('sgPwd').value;
      if (!EMAIL_RE.test(mail)) { msg('请填写正确的邮箱', $('authMsg2')); return; }
      if (pwd.length < 6) { msg('密码至少 6 位', $('authMsg2')); return; }
      hideResend();
      var btn = $('btnSignup'); btn.disabled = true;
      msg('注册中…', $('authMsg2'));
      try {
        var r = await A.signUp(mail, pwd, nick);
        if (!r.ok) { msg(r.error || '注册失败', $('authMsg2')); return; }
        if (r.pendingConfirm) { msg('注册成功，确认邮件已发送到 ' + mail + '，请在邮箱内完成确认后再登录。', $('authMsg2')); showResend(mail); return; }
        await A.syncFavorites(localFavs());
        msg('', $('authMsg2')); render();
      } catch (e) { msg('网络或服务暂时不可用，请检查网络后重试', $('authMsg2')); }
      finally { btn.disabled = false; }
    });

    // 改昵称
    $('btnSaveNick').addEventListener('click', async function () {
      var nick = $('pfNick').value.trim();
      var tip = $('pfNickMsg');
      if (!nick) { tip.textContent = '昵称不能为空'; return; }
      if (nick.length > 20) { tip.textContent = '昵称不超过 20 字'; return; }
      tip.textContent = '保存中…';
      try {
        var r = await A.updateNickname(nick);
        if (!r.ok) { tip.textContent = r.error || '保存失败'; return; }
        tip.textContent = ''; render();
      } catch (e) { tip.textContent = '网络或服务暂时不可用，请检查网络后重试'; }
    });

    // 每日打卡
    var btnCheckIn = $('btnCheckIn');
    if (btnCheckIn) btnCheckIn.addEventListener('click', async function () {
      var tip = $('ciMsg');
      btnCheckIn.disabled = true;
      try {
        var r = await A.checkIn();
        if (!r.ok) { if (tip) tip.textContent = r.error || '打卡失败'; btnCheckIn.disabled = false; return; }
        applyCheckin(r.status);
        if (tip) tip.textContent = '打卡成功，积分 +' + (r.status.points || 10);
      } catch (e) { if (tip) tip.textContent = '网络或服务暂时不可用，请稍后重试'; btnCheckIn.disabled = false; }
    });

    // 修改密码
    $('btnSavePwd').addEventListener('click', async function () {
      var p1 = $('pfPwdNew').value, p2 = $('pfPwd2').value, tip = $('pfPwdMsg');
      if (p1.length < 6) { tip.textContent = '新密码至少 6 位'; return; }
      if (p1 !== p2) { tip.textContent = '两次输入的密码不一致'; return; }
      var btn = $('btnSavePwd'); btn.disabled = true;
      tip.textContent = '更新中…';
      try {
        var r = await A.updatePassword(p1);
        if (!r.ok) { tip.textContent = r.error || '更新失败'; btn.disabled = false; return; }
        tip.textContent = '密码已更新';
        $('pfPwdNew').value = ''; $('pfPwd2').value = '';
      } catch (e) { tip.textContent = '网络或服务暂时不可用，请检查网络后重试'; btn.disabled = false; }
    });

    // 退出
    $('btnLogout').addEventListener('click', async function () {
      try { await A.signOut(); } catch (e) {}
      render();
    });

    var btnAddPk = $('btnAddPasskey');
    if (btnAddPk) btnAddPk.addEventListener('click', addPasskey);

    // 注销账号：二次确认 → 清云端收藏与账号 → 退出并清除本地收藏
    var btnDelete = $('btnDeleteAccount'),
      btnCancel = $('btnCancelDelete'),
      btnConfirm = $('btnConfirmDelete'),
      confirmBox = $('deleteConfirm');
    if (btnDelete) btnDelete.addEventListener('click', function () { confirmBox.style.display = ''; });
    if (btnCancel) btnCancel.addEventListener('click', function () { confirmBox.style.display = 'none'; });
    if (btnConfirm) btnConfirm.addEventListener('click', async function () {
      var tip = $('deleteMsg');
      btnConfirm.disabled = true;
      try {
        var r = await A.deleteAccount();
        if (!r.ok) { tip.textContent = r.error || '注销失败，请稍后重试'; btnConfirm.disabled = false; return; }
        try { localStorage.removeItem('zb_favorites'); } catch (e) {}
        try { await A.signOut(); } catch (e) {}
        location.href = 'index.html';
      } catch (e) { tip.textContent = '网络或服务暂时不可用，请检查网络后重试'; btnConfirm.disabled = false; }
    });

    // 登录态变化后刷新徽章与收藏
    A.onReady(function () {
      if (A.isRecovery && A.isRecovery()) { showForgotStep('set'); show('forgot'); return; }
      if (A.isLoggedIn) {
        A.syncFavorites(localFavs()).then(function (merged) {
          try { localStorage.setItem('zb_favorites', JSON.stringify(merged)); } catch (e) {}
          render();
        });
      } else {
        render();
      }
    });

    // 重置邮件链接回跳：会话以 recovery 类型建立时，直接进入设置新密码段
    A.onRecovery(function () { showForgotStep('set'); show('forgot'); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ready);
  } else {
    ready();
  }
})();
