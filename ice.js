// 可选 TURN 中继。严格 NAT（例如部分手机流量）直连失败时，中继可以兜底。
// 仓库公开时这里的凭据所有人可见，建议用有额度上限的免费账号，或使用短期凭据。
// 示例（Cloudflare Calls TURN / metered.ca 等）：
// export const turn=[{urls:['turn:turn.example.com:3478?transport=udp','turns:turn.example.com:443?transport=tcp'],
//   username:'用户名',credential:'密码'}]
export const turn=[]
