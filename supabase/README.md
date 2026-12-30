# 账号体系接入指南（Supabase）

本站默认以纯静态、未登录模式运行；如需启用可选的注册登录与收藏云端同步，按下列步骤在 Supabase 开通后端，再把凭证填入前端配置。

## 一、开通 Supabase 项目（需人工在控制台操作）

1. 打开 https://supabase.com ，注册免费账号并登录。
2. 创建一个新项目（New Project），选择就近区域，设置数据库密码（妥善保管，前端不使用）。
3. 等待项目初始化完成后，进入 **Project Settings → API**，记录两个前端公开值：
   - **Project URL**（形如 `https://xxxxxxxx.supabase.co`）
   - **anon public** Key（`sb_publishable_...` 或一长串 JWT）
   > 这两个值是前端公开值，可出现在网页代码中；数据安全由行级安全策略（RLS）保证，请勿使用 service_role 等服务端密钥。

## 二、创建数据库表与权限

1. 进入项目 **SQL Editor**，执行 [`schema.sql`](./schema.sql) 全部语句，创建 `profiles`、`favorites` 表及 RLS 策略、新用户触发器。
2. 进入 **Authentication → Providers / Settings**，关闭 **Confirm email（邮箱确认）**，使注册后可直接登录，无需点击邮件链接。
3. 在 **Authentication → URL Configuration** 中，把本站域名加入 **Site URL** 与 **Redirect URLs**。

## 三、填写前端配置

把第一步拿到的两个值填入 `assets/auth.config.js`：

```js
window.ZB_AUTH_CONFIG = {
  supabaseUrl: 'https://xxxxxxxx.supabase.co',
  supabaseAnonKey: 'sb_publishable_xxxxxxxx'
};
```

- 两个值留空时，站点自动回退未登录 / 本机模式，不发起任何后端请求。
- 填入后刷新页面，头部出现「登录 / 注册」入口；注册使用**邮箱 + 密码 + 可选昵称**，邮箱即 Supabase Auth 登录账号，密码由 Supabase 哈希存储。登录页另提供**邮件链接免密登录**（Email OTP / Magic Link）：在 Providers 的 Email 面板保持「Enable magic links and email OTP」开启，输入邮箱后向该邮箱发送一次性登录链接，点链接即登录、无需密码。
- **找回密码**：登录页「忘记密码？」调用 `resetPasswordForEmail(email, { redirectTo })`，由托管服务向该邮箱发送重置链接；用户点链接回跳本站后，SDK 以 `type=recovery` 会话自动建立，前端识别后进入「设置新密码」视图，提交后在会话内 `updateUser({ password })` 更新密码，成功后退出并返回登录。重置链接与 Magic Link 共用同一邮件通道，无需额外 SMTP 配置；Redirect URLs 需覆盖本站登录页地址。

## 三之一、启用 GitHub 第三方登录（可选）

1. 在 GitHub 账号 **Settings → Developer settings → OAuth Apps → New OAuth App** 创建应用：
   - **Homepage URL**：本站首页地址；
   - **Authorization callback URL**：Supabase 回调地址，形如 `https://<project-ref>.supabase.co/auth/v1/callback`（在 Supabase GitHub provider 弹窗内可复制）。
   - 创建后记录 **Client ID**，并生成一次 **Client Secret**（Secret 只显示一次，妥善保管）。
2. 进入 Supabase **Authentication → Sign In / Providers → GitHub**：打开开关，填入 Client ID / Client Secret，保存。
3. 前端登录 / 注册面板已内置「使用 GitHub 登录」按钮；OAuth 回跳后由 Supabase 建立会话，触发器按 GitHub 公开昵称 / 账号名补齐本站资料。
4. 全程不在前端写入任何 Client Secret；Secret 仅保存在 Supabase 后台。

## 三之二、启用通行密钥（WebAuthn，可选）

1. 进入 Supabase **Authentication → Passkeys**：打开 **Enable Passkey authentication**，填写：
   - **Relying Party Display Name**：通行密钥注册弹窗里展示的站名（如「闸北村公益站」）；
   - **Relying Party ID**：本站裸域名（不含 scheme / 端口 / 路径），须为当前 origin 的域或其子域；
   - **Relying Party Origins**：逗号分隔的允许来源，形如 `https://<host>`（HTTPS，loopback 除外）。
2. 前端 `zb-auth.js` 创建客户端时已带 `auth.experimental.passkey: true`；登录面板提供「使用通行密钥登录」，个人中心可添加、查看与移除已存通行密钥。
3. 前提：页面须运行在 HTTPS 或 localhost 安全上下文；通行密钥与 RP ID 绑定，后续更换域名会导致已存密钥失效，需重新添加。
4. 生物特征与私钥仅保存在用户本人设备，本站与托管服务只存校验公钥与设备标识，不采集生物特征原图。

## 三之三、启用好运发统一账号登录（Supabase Custom OAuth2，可选）

原理：复用 Supabase 原生 Custom OAuth2 Provider，不另建中转后端。前端点「好运发集团单点登录」→ 跳好运发统一认证 → 回 Supabase `/auth/v1/callback` → 再回本站 login.html，SDK 自动用授权码换会话、按外部身份建号；Client Secret 只存在 Supabase 后台，不进前端包。

**1. 好运发侧（OA 后台「单点登录应用」）注册本站客户端**
- 管理员登录 OA，打开 `/hyf_ext/sso.php`（单点登录应用面板），新建应用：
  - 应用名称：闸北村公益站
  - 回调地址 redirect_uri：`https://omoayvmxzokqyjufovlj.supabase.co/auth/v1/callback`（必须与 Supabase 回调地址完全一致）
  - 授权范围 scope：`basic profile`
- 创建后记录该应用的 **Client ID** 与 **Client Secret**。

**2. Supabase 侧创建 Custom Provider**
- Authentication → Sign In / Providers → Custom Providers → **New Provider** → **Manual configuration**：
  - Provider Identifier：`custom:haoyunfa`（须与前端 `zb-auth.config.js` 的 `ssoProvider` 一致）
  - Display Name：好运发统一账号
  - Authorization URL：`https://oa.haoyunfagroup.de5.net/sso/authorize.php`
  - Token URL：`https://oa.haoyunfagroup.de5.net/sso/token.php`
  - UserInfo URL：`https://oa.haoyunfagroup.de5.net/sso/userinfo.php`
  - Client ID / Client Secret：上一步拿到的值
  - Scopes：`basic profile`
  - 打开 **Allow users without email**（外部身份可能不返回邮箱）
- 保存并启用。

**3. 前端**：登录 / 注册面板已内置「好运发集团单点登录」按钮，点击走 `signInWithOAuth('custom:haoyunfa')`，回跳自动建立会话；标识集中在 `assets/zb-auth.config.js` 的 `ssoProvider`。

> 核对要点：若外部 userinfo 未返回标准 `sub`/`email`/`name`，需在 Supabase 日志里观察映射结果，必要时让认证中心 userinfo 补齐这些字段；Confirm email 开启时，带邮箱的新用户会走邮件确认，无邮箱账号依赖「Allow users without email」放行。

## 四、启用后需做的核对

- 真实注册、登录、退出、收藏上云 / 拉取合并逐项自测通过后，再随站点整站发布。
- 个人中心展示昵称与云端收藏；退出登录后收藏回退本机清单。
- 隐私说明、源码说明中关于账号体系与数据存储的口径需同步更新。

## 合规口径

- 账号体系为**可选**：不注册、不登录也可完整浏览村情内容。
- 仅采集邮箱、昵称、头像选择（内置 emoji）与本站收藏；不采集手机号、身份证号、住址等敏感信息；头像为站点内置图案，不上传、不收集用户图片。GitHub 登录仅读取公开昵称与公开头像标识，不读取私有仓库信息。通行密钥仅存储校验公钥与设备标识，生物特征与私钥不出设备。
- 账号资料与收藏存储于 Supabase 托管数据库；前端不保存明文密码。
- 用户可在个人中心自主注销：注销后删除云端收藏与本站资料并清除账号记录；删除动作由 schema.sql 中的 `delete_own_account()` 安全函数限定为仅删除本人，前端不接触服务端密钥。该函数随 schema.sql 在 SQL Editor 执行一次即可。
