# 构建与验证

使用 pnpm 安装锁定的依赖。运行 `pnpm run test:dashboard`、`pnpm run typecheck` 和 `pnpm run build`。使用 `pnpm exec vite preview --host 127.0.0.1 --port 5187 --strictPort` 访问本地生产构建，或用 `start-explore.cmd` 启动同端口的开发服务。一次运行一个服务。

验证首页、`/?page=tracks`、`/summary` 和 `/explore` 的直达链接。站点需支持单页应用路由回退，并按原样提供 `assets` 下带内容哈希的年度轨迹 JSON。验证最新活动数、地图选线和轨迹断点。

推送主分支前先获取远端最新运动数据。主站与 [Surge 备用站](surge.md) 应部署同一版本。路线库按浏览器和站点来源隔离，本机路线不会自动同步到线上，详见 [数据说明](DATA.md)。
