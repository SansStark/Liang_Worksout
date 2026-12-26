# Surge 备用站

备用站和原站共用 main 的公开运动数据。原站的域名、构建和发布流程保持不变。
只上传 Vite 生成的 dist，根路径为 /，200.html 用于直接访问 /summary 等前端路由。

## 配置与发布

1. 在 Surge 登录并为目标域名生成专用令牌。将令牌保存为 GitHub Actions 仓库密钥 SURGE_TOKEN。
2. 将仓库变量 SURGE_DOMAIN 设为小写的单个子域名，例如 liang-workouts.surge.sh，不含协议或路径。公开前确认现有轨迹端点、活动时间及名称适合在新域名展示。
3. 在 Actions 中选择 Publish Surge，在 main 上手动运行。检查首页、/summary 直达、地图底图和活动时间线。如果 Mapbox 限定了来源，需加入新域名。
4. 以后推送 main 或 Sync Strava and push 成功后会发布最新 main。单独的个人纪录回填随下次发布生效。

删除 SURGE_DOMAIN 可暂停后续自动发布，已上传的站点仍会在线。需要下线时使用 Surge 的 teardown 命令并核对目标域名。
