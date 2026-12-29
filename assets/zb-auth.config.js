/* 闸北村公益站 · Supabase 鉴权配置位
 * 说明：
 *   · supabaseUrl 与 supabaseAnonKey 均为前端公开值（anon public key），可安全出现在前端代码，
 *     数据访问由 Supabase 行级安全策略（RLS）保护，不使用服务端密钥。
 *   · 两个值留空时，站点自动回退“未登录 / 本机偏好”模式，登录入口不暴露，不发起任何后端请求。
 *   · 接入步骤见仓库 supabase/README.md。
 */
window.ZB_AUTH_CONFIG = {
  supabaseUrl: 'https://omoayvmxzokqyjufovlj.supabase.co',
  supabaseAnonKey: 'sb_publishable_cAE8j1b5b0LhSvCh55thjA_Y3m_5WwD'
};
