# 北京与重庆地铁图层

地铁按钮控制两地的静态轨道交通图层，默认关闭。线路绘制在运动轨迹下方。9 级显示线路名称，11 级显示站点，12 级显示站名，14 级加载出入口，16 级加载车站结构。地图会避让重叠文字。

绘制组件及北京数据来自 [Neewii_workouts](https://github.com/Niewei-Yang/Neewii_workouts)，代码许可见 [LICENSE](LICENSE)。两地地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。坐标为 WGS84。数据不反映实时运营状态，出入口及站体覆盖有限，不能用于站内导航。

## 重庆

使用 [Geofabrik 重庆](https://download.geofabrik.de/asia/china/chongqing/) 2026-12-14 快照。选取 16 条单向线路关系，合并 6 号线两段后共 15 条线路（支线单列，包括单轨、江跳线和璧铜线）。未包含云巴及重复的快车交路。江跳线缺少颜色标签，采用自选青色。站名相同的停靠点合并，换乘标记按不同线路判断。站体和站台按站点距离筛选，地下通道仅保留与出入口或结构相连的部分，可能存在误差。

更新前先检查脚本中的线路关系及运营范围。使用安装了 osmium 4.4 的 Python 在项目根目录运行以下命令，生成三份 GeoJSON。日常构建无需 Python。

```sh
python Subway_map/Chongqing/update.py chongqing-latest.osm.pbf
```
