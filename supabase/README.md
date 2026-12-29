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
- 填入后刷新页面，头部出现「登录 / 注册」入口；注册使用**用户名 + 密码 + 可选昵称**，用户名在前端映射为伪邮箱 `<用户名>@zb.local`，密码由 Supabase 哈希存储。

## 四、启用后需做的核对

- 真实注册、登录、退出、收藏上云 / 拉取合并逐项自测通过后，再随站点整站发布。
- 个人中心展示昵称与云端收藏；退出登录后收藏回退本机清单。
- 隐私说明、源码说明中关于账号体系与数据存储的口径需同步更新。

## 合规口径

- 账号体系为**可选**：不注册、不登录也可完整浏览村情内容。
- 仅采集用户名、昵称、头像选择（内置 emoji）与本站收藏；不采集手机号、身份证号、住址等敏感信息；头像为站点内置图案，不上传、不收集用户图片。
- 账号资料与收藏存储于 Supabase 托管数据库；前端不保存明文密码。
- 用户可在个人中心自主注销：注销后删除云端收藏与本站资料并清除账号记录；删除动作由 schema.sql 中的 `delete_own_account()` 安全函数限定为仅删除本人，前端不接触服务端密钥。该函数随 schema.sql 在 SQL Editor 执行一次即可。
