# 路线地图

首页和轨迹墙通过 `Dashboard/components/RouteMap.tsx` 共用交互地图。地图控件、样式和加载预览改编自 [Neewii Workouts](https://github.com/Niewei-Yang/Neewii_workouts)，沿用[项目 MIT 许可](../LICENSE)。运动记录、地铁文件与地图访问配置来自 Liang 项目。GPX 探索页仍使用独立的 `Explore/TrailMap.tsx`。

## 显示规则

- `RouteData.tsx` 按年份加载轨迹并应用已有显示修正。`Dashboard/utils/mapRoutes.ts` 排除 Flight，保留 Train 和 RoadTrip。选中飞行记录时地图为空，不显示其他路线。此过滤不修改历史文件或运动统计。
- 地图按活动 ID 计数。同一活动的多个分段分开画线，选中时使用全段计算视野。单段活动可回放，比赛分段和光标位置随所选记录切换。
- `RunMap/mapStyles.ts` 配置底图和线条。经典底图跟随页面明暗，标准和卫星底图使用 Mapbox Standard 的日夜光照。标准样式通过降低道路颜色对比度来弱化路网，部分道路轮廓可能仍可见。地图文字与路网偏好仅保存在本站浏览器存储中。
- 普通地图高 320 像素，三个工具按钮在底部居中。展开后高度超过 420 像素时，工具按钮移到右上角。定位只在用户点击定位控件后请求。

## 加载和验证

使用项目的 pnpm 锁文件安装依赖。交互地图使用 Mapbox GL JS 3 和 WebGL 2。`DeferredMap.tsx` 在引擎加载时显示 SVG 预览，8 秒后提供重试。底图样式 12 秒未就绪时，已有交互引擎改用纯色背景显示本地轨迹。若 WebGL 无法启动，保留预览和重试入口。

运行 `pnpm run test:dashboard`、`pnpm run typecheck` 和 `pnpm run build`。在首页和轨迹墙分别检查深浅色、切换底图、地铁、关闭底图、全屏返回与空筛选。发布前仍需按项目约定复核个人路线端点和时间。隐藏底图或过滤飞行仅影响呈现，不会从静态数据文件删除坐标。
