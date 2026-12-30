/* 闸北村公益站 · Supabase 鉴权模块（纯前端，无服务端代码）
 * 职责：客户端懒初始化、注册/登录/退出、会话状态、资料补齐、收藏云端同步。
 * 约定：
 *   · 未在 auth.config.js 填写 supabaseUrl / supabaseAnonKey 时，本模块静默退出，
 *     站点回退“未登录 / 本机偏好”模式，不发起任何后端请求。
 *   · 登录标识为用户填写的真实邮箱；Supabase Auth 以邮箱为原生账号，昵称仅作展示。
 *     密码由 Supabase 哈希存储，前端不保存明文密码。
 *   · 数据访问由后端 RLS 策略保护（见 supabase/schema.sql）。
 */
(function () {
  'use strict';

  var cfg = window.ZB_AUTH_CONFIG || {};
  var BASE_URL = (cfg.supabaseUrl || '').replace(/\/+$/, '');
  var ANON_KEY = cfg.supabaseAnonKey || '';
  var configured = !!(BASE_URL && ANON_KEY);

  // 未配置后端：暴露空实现，全站按未登录 / 本机模式运行
  if (!configured) {
    window.ZB_AUTH = {
      enabled: false,
      isLoggedIn: false,
      getUser: function () { return null; },
      getNickname: function () { return ''; },
      signUp: function () { return Promise.resolve({ ok: false, error: '账号服务未配置' }); },
      signIn: function () { return Promise.resolve({ ok: false, error: '账号服务未配置' }); },
      signInWithMagicLink: function () { return Promise.resolve({ ok: false, error: '账号服务未配置' }); },
      resetPassword: function () { return Promise.resolve({ ok: false, error: '账号服务未配置' }); },
      updatePassword: function () { return Promise.resolve({ ok: false, error: '账号服务未配置' }); },
      signOut: function () { return Promise.resolve({ ok: true }); },
      getCheckinStatus: function () { return Promise.resolve({ ok: false, status: {} }); },
      checkIn: function () { return Promise.resolve({ ok: false, status: {} }); },
      syncFavorites: function (local) { return Promise.resolve(local || []); },
      isRecovery: function () { return false; },
      onRecovery: function (cb) {},
      onReady: function (cb) { if (typeof cb === 'function') cb(); }
    };
    return;
  }

  var client = null;
  var user = null;
  var ready = false;
  var readyCbs = [];
  var recovery = false;
  var recoveryCbs = [];

  function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
  }

  function redirectUrl() {
    try {
      var dir = location.pathname.replace(/[^/]*$/, '');
      return location.origin + dir + 'login.html';
    } catch (e) {
      return '';
    }
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('sdk_load_failed')); };
      document.head.appendChild(s);
    });
  }

  function notify() {
    window.ZB_AUTH.isLoggedIn = !!user;
    readyCbs.forEach(function (cb) { try { cb(user); } catch (e) {} });
    readyCbs = [];
  }

  function notifyRecovery() {
    if (recovery && user) {
      recoveryCbs.forEach(function (cb) { try { cb(user); } catch (e) {} });
      recoveryCbs = [];
    }
  }

  function init() {
    var boot = window.supabase ? Promise.resolve(window.supabase) : loadScript('assets/supabase.min.js?v=226').then(function () {
      if (!window.supabase) throw new Error('sdk_missing');
      return window.supabase;
    });
    boot
      .then(function () {
        client = window.supabase.createClient(BASE_URL, ANON_KEY, {
          auth: { experimental: { passkey: true } }
        });
        client.auth.onAuthStateChange(function (ev, session) {
          user = (session && session.user) || null;
          recovery = (ev === 'PASSWORD_RECOVERY') || (/type=recovery/i.test(location.hash || ''));
          loadProfile().then(function () { notify(); notifyRecovery(); });
        });
        return client.auth.getSession();
      })
      .then(async function (res) {
        user = (res && res.data && res.data.session && res.data.session.user) || null;
        recovery = /type=recovery/i.test(location.hash || '');
        await loadProfile();
        ready = true;
        notify();
        notifyRecovery();
      })
      .catch(function () { ready = true; notify(); });
  }

  var NET_ERR = '网络或服务暂时不可用，请检查网络后重试';

  // 注册：邮箱 + 密码 + 昵称（可选）
  async function signUp(email, password, nickname) {
    if (!client) return { ok: false, error: '账号服务初始化中，请稍后重试' };
    var mail = normalizeEmail(email);
    if (!mail) return { ok: false, error: '请填写邮箱' };
    try {
      var meta = { username: mail.split('@')[0], nickname: String(nickname || '').trim() };
      var { data, error } = await client.auth.signUp({
        email: mail,
        password: password,
        options: { data: meta, emailRedirectTo: redirectUrl() }
      });
      if (error) return { ok: false, error: error.message };
      // 若后台开启了邮箱确认，data.session 可能为空，需提示用户
      if (!data.session) return { ok: true, pendingConfirm: true };
      user = data.user || null;
      await upsertProfile();
      await loadProfile();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 重发确认邮件（注册后未完成邮箱确认时使用）
  async function resendConfirm(email) {
    if (!client) return { ok: false, error: '账号服务初始化中，请稍后重试' };
    var mail = normalizeEmail(email);
    if (!mail) return { ok: false, error: '请填写邮箱' };
    try {
      var { error } = await client.auth.resend({ type: 'signup', email: mail, options: { emailRedirectTo: redirectUrl() } });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 登录：邮箱 + 密码
  async function signIn(email, password) {
    if (!client) return { ok: false, error: '账号服务初始化中，请稍后重试' };
    var mail = normalizeEmail(email);
    if (!mail) return { ok: false, error: '请填写邮箱' };
    try {
      var { data, error } = await client.auth.signInWithPassword({
        email: mail,
        password: password
      });
      if (error) return { ok: false, error: error.message };
      user = (data && data.user) || null;
      await upsertProfile();
      await loadProfile();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 邮件免密 Magic Link：发送含登录链接的邮件，用户点链接回跳后由回调建立会话（无需密码）。
  // 本方法返回后不直接建会话，回跳后 onAuthStateChange / getSession 会补齐资料。
  async function signInWithMagicLink(email) {
    if (!client) return { ok: false, error: '账号服务初始化中，请稍后重试' };
    var mail = normalizeEmail(email);
    if (!mail) return { ok: false, error: '请填写邮箱' };
    try {
      var { error } = await client.auth.signInWithOtp({
        email: mail,
        options: { emailRedirectTo: redirectUrl() }
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true, pending: true };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 找回密码：向邮箱发送重置邮件；用户点邮件链接回跳后由会话进入「设置新密码」流程。
  async function resetPassword(email) {
    if (!client) return { ok: false, error: '账号服务初始化中，请稍后重试' };
    var mail = normalizeEmail(email);
    if (!mail) return { ok: false, error: '请填写邮箱' };
    try {
      var { error } = await client.auth.resetPasswordForEmail(mail, { redirectTo: redirectUrl() });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 第三方 OAuth 登录（GitHub）：跳转第三方授权页，授权后回本站由回调建立会话。
  // 本方法返回后浏览器即跳转，无需在前端等待会话；回跳后 onAuthStateChange 会补齐资料。
  async function signInWithOAuth(provider) {
    if (!client) return { ok: false, error: '账号服务初始化中，请稍后重试' };
    var p = String(provider || 'github');
    try {
      var { error } = await client.auth.signInWithOAuth({
        provider: p,
        options: { redirectTo: redirectUrl() }
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 好运发统一账号登录（Supabase Custom OAuth2 Provider）。
  // 与 GitHub 走同一 OAuth 通道：跳转授权 → 回本站 → SDK 自动交换会话。
  async function signInWithSSO() {
    var p = cfg.ssoProvider || '';
    if (!p) return { ok: false, error: '统一账号登录暂未开放' };
    return signInWithOAuth(p);
  }

  // 通行密钥（WebAuthn）能力探测
  function webAuthnSupported() {
    return !!(window && navigator && navigator.credentials && window.PublicKeyCredential);
  }

  // 注册通行密钥：须处于已登录状态（账号已确认、非匿名）
  async function registerPasskey() {
    if (!client || !user) return { ok: false, error: '未登录' };
    if (!webAuthnSupported()) return { ok: false, error: '当前浏览器不支持通行密钥' };
    try {
      var { data, error } = await client.auth.registerPasskey();
      if (error) return { ok: false, error: error.message };
      return { ok: true, id: data && data.id };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 通行密钥登录：可发现凭证，无需先填邮箱
  async function signInWithPasskey() {
    if (!client) return { ok: false, error: '账号服务初始化中，请稍后重试' };
    if (!webAuthnSupported()) return { ok: false, error: '当前浏览器不支持通行密钥' };
    try {
      var { data, error } = await client.auth.signInWithPasskey();
      if (error) return { ok: false, error: error.message };
      user = (data && data.user) || null;
      await upsertProfile();
      await loadProfile();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 列出当前账号已存通行密钥
  async function listPasskeys() {
    if (!client || !user) return { ok: false, list: [] };
    try {
      var { data, error } = await client.auth.passkey.list();
      if (error) return { ok: false, list: [] };
      return { ok: true, list: data || [] };
    } catch (e) {
      return { ok: false, list: [] };
    }
  }

  // 删除指定通行密钥
  async function deletePasskey(id) {
    if (!client || !user) return { ok: false, error: '未登录' };
    if (!id) return { ok: false, error: '缺少通行密钥标识' };
    try {
      var { error } = await client.auth.passkey.delete({ passkeyId: id });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  async function signOut() {
    try { if (client) await client.auth.signOut(); } catch (e) {}
    user = null;
    notify();
    return { ok: true };
  }

  // 兼容第三方 OAuth（如 GitHub）回传的元数据字段：
  // 邮箱账号用 username/nickname；GitHub 首次登录回传 user_name(login)/name，据此兜底。
  function profileMeta() {
    var meta = user.user_metadata || {};
    return {
      username: String(meta.username || meta.user_name || meta.screen_name || meta.name || '').trim(),
      nickname: String(meta.nickname || meta.name || meta.user_name || '').trim()
    };
  }

  async function upsertProfile() {
    if (!client || !user) return;
    try {
      var pm = profileMeta();
      await client.from('profiles').upsert({
        id: user.id,
        username: pm.username,
        nickname: pm.nickname
      }, { onConflict: 'id' });
    } catch (e) {}
  }

  // 从 profiles 表回读昵称/用户名，覆盖本地会话元数据，避免改昵称或刷新后显示旧值
  async function loadProfile() {
    if (!client || !user) return;
    try {
      var { data } = await client.from('profiles').select('username,nickname').eq('id', user.id).maybeSingle();
      if (data) {
        var old = user.user_metadata || {};
        user.user_metadata = Object.assign({}, old, {
          username: data.username || old.username,
          nickname: data.nickname || old.nickname
        });
      }
    } catch (e) {}
  }

  // 更新昵称（同时写回本地用户元数据，保证会话内一致）
  async function updateNickname(nickname) {
    if (!client || !user) return { ok: false, error: '未登录' };
    var nick = String(nickname || '').trim();
    try {
      var { error } = await client.from('profiles').upsert({
        id: user.id,
        username: String((user.user_metadata || {}).username || '').trim(),
        nickname: nick
      }, { onConflict: 'id' });
      if (error) return { ok: false, error: error.message };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
    try { user.user_metadata = Object.assign({}, user.user_metadata, { nickname: nick }); } catch (e) {}
    return { ok: true };
  }

  // 更新头像（预置头像 key，存 Auth 元数据；不上传图片），同时写回本地用户元数据
  async function updateAvatar(avatar) {
    if (!client || !user) return { ok: false, error: '未登录' };
    var key = String(avatar || '');
    try {
      var { error } = await client.auth.updateUser({ data: { avatar: key } });
      if (error) return { ok: false, error: error.message };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
    try { user.user_metadata = Object.assign({}, user.user_metadata, { avatar: key }); } catch (e) {}
    return { ok: true };
  }

  // 修改密码：已登录会话内更新；邮箱密码、OAuth、通行密钥账号均可在此设置 / 重置密码。
  async function updatePassword(newPwd) {
    if (!client || !user) return { ok: false, error: '未登录' };
    var pwd = String(newPwd || '');
    if (pwd.length < 6) return { ok: false, error: '新密码至少 6 位' };
    try {
      var { error } = await client.auth.updateUser({ password: pwd });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 注销账号：先清本站云端收藏，再经 SECURITY DEFINER RPC 删除当前用户（仅本人）
  async function deleteAccount() {
    if (!client || !user) return { ok: false, error: '未登录' };
    try {
      try { await client.from('favorites').delete().eq('user_id', user.id); } catch (e) {}
      var { error } = await client.rpc('delete_own_account');
      if (error) return { ok: false, error: error.message };
      user = null;
      return { ok: true };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 读取打卡与积分状态：累计积分、连续天数、累计打卡天数、今日是否已打
  async function getCheckinStatus() {
    if (!client || !user) return { ok: false, error: '未登录' };
    try {
      var { data, error } = await client.rpc('get_checkin_status');
      if (error) return { ok: false, error: error.message };
      return { ok: true, status: data || {} };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 今日打卡：服务端判定当日是否重复并结算积分，返回最新状态
  async function checkIn() {
    if (!client || !user) return { ok: false, error: '未登录' };
    try {
      var { data, error } = await client.rpc('check_in_today');
      if (error) return { ok: false, error: error.message };
      return { ok: true, status: data || {} };
    } catch (e) {
      return { ok: false, error: NET_ERR };
    }
  }

  // 收藏云端同步。prune=false（首次登录）：只合并，把云端与本机取并集，避免新设备清空旧收藏；
  // prune=true（本机收藏切换后）：以本机清单为准，移除云端已被取消的项。未登录原样返回。
  async function syncFavorites(localNames, prune) {
    var local = Array.isArray(localNames) ? localNames.slice() : [];
    if (!client || !user) return local;
    try {
      var { data, error } = await client.from('favorites').select('id,name');
      if (error) return local;
      var cloud = data || [];
      var cloudNames = cloud.map(function (r) { return r.name; });
      var toAdd = local.filter(function (n) { return cloudNames.indexOf(n) < 0; });
      if (toAdd.length) {
        await client.from('favorites').insert(
          toAdd.map(function (name) { return { user_id: user.id, name: name }; })
        );
      }
      if (prune) {
        var toDel = cloud.filter(function (r) { return local.indexOf(r.name) < 0; });
        if (toDel.length) {
          await client.from('favorites').delete().in('id', toDel.map(function (r) { return r.id; }));
        }
        return local;
      }
      var merged = local.concat(cloudNames).filter(function (n, i, arr) { return n && arr.indexOf(n) === i; });
      return merged;
    } catch (e) {
      return local;
    }
  }

  window.ZB_AUTH = {
    enabled: true,
    isLoggedIn: false,
    getUser: function () { return user; },
    getNickname: function () {
      if (!user) return '';
      var m = user.user_metadata || {};
      return m.nickname || m.username || '';
    },
    getAvatar: function () {
      if (!user) return '';
      return (user.user_metadata || {}).avatar || '';
    },
    signUp: signUp,
    resendConfirm: resendConfirm,
    signIn: signIn,
    signInWithMagicLink: signInWithMagicLink,
    resetPassword: resetPassword,
    signInWithOAuth: signInWithOAuth,
    signInWithSSO: signInWithSSO,
    ssoProvider: cfg.ssoProvider || '',
    passkeySupported: webAuthnSupported,
    registerPasskey: registerPasskey,
    signInWithPasskey: signInWithPasskey,
    listPasskeys: listPasskeys,
    deletePasskey: deletePasskey,
    signOut: signOut,
    updateNickname: updateNickname,
    updateAvatar: updateAvatar,
    updatePassword: updatePassword,
    deleteAccount: deleteAccount,
    getCheckinStatus: getCheckinStatus,
    checkIn: checkIn,
    syncFavorites: syncFavorites,
    isRecovery: function () { return !!recovery && !!user; },
    onRecovery: function (cb) {
      if (typeof cb !== 'function') return;
      if (recovery && user) cb(user); else recoveryCbs.push(cb);
    },
    onReady: function (cb) {
      if (ready) { if (typeof cb === 'function') cb(user); }
      else readyCbs.push(cb);
    }
  };

  init();
})();
