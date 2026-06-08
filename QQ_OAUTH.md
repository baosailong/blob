## OAuth 接入说明

当前前端已经支持发起 QQ / GitHub OAuth 登录、接收 `code` 回调、展示登录态并限制投票。真实生产接入时，不要在前端保存 QQ `appKey` 或 GitHub `client_secret`，需要后端完成 token 交换和用户资料获取。

1. 在 QQ 互联后台配置回调地址，例如 `https://your-domain.example/` 或后端回调地址。
2. 在 GitHub Developer settings 创建 OAuth App，并配置 Authorization callback URL，例如 `http://140.143.122.179:4173/`、正式域名根路径，或后端回调地址。
2. 构建前端前配置：

```bash
export VITE_QQ_APP_ID="你的 QQ 互联 App ID"
export VITE_QQ_REDIRECT_URI="https://your-domain.example/"
export VITE_GITHUB_CLIENT_ID="你的 GitHub OAuth App Client ID"
export VITE_GITHUB_REDIRECT_URI="https://your-domain.example/"
npm run build
```

3. 前端收到 `?code=...&state=...` 后，后端应按登录来源使用 `code` 换取 `access_token`，再获取 QQ `openid` 或 GitHub 用户资料。
4. 投票数据建议由后端按 QQ `openid` 或 GitHub `id` 落库，前端当前的 `localStorage` 只适合演示和无后端预览。

推荐后端接口：

```text
GET  /api/auth/qq/callback?code=...&state=...
GET  /api/auth/github/callback?code=...&state=...
GET  /api/me
POST /api/votes
GET  /api/votes
```
