import type { Locale } from '../i18n';

const mapChinese = {
  'AttributionControl.ToggleAttribution': '显示或隐藏地图来源',
  'AttributionControl.MapFeedback': '地图反馈',
  'FullscreenControl.Enter': '进入全屏',
  'FullscreenControl.Exit': '退出全屏',
  'GeolocateControl.FindMyLocation': '定位到我的位置',
  'GeolocateControl.LocationNotAvailable':
    '无法定位，请允许定位权限，并使用 HTTPS 或本机地址访问',
  'LogoControl.Title': 'Mapbox 标志',
  'Map.Title': '地图',
  'NavigationControl.ResetBearing': '恢复正北朝上',
  'NavigationControl.ZoomIn': '放大',
  'NavigationControl.ZoomOut': '缩小',
  'ScrollZoomBlocker.CtrlMessage': '按住 Ctrl 并滚动鼠标滚轮缩放地图',
  'ScrollZoomBlocker.CmdMessage': '按住 ⌘ 并滚动鼠标滚轮缩放地图',
  'TouchPanBlocker.Message': '用双指移动地图',
};

export function mapLanguage(locale: Locale) {
  return locale === 'zh'
    ? { language: 'zh-Hans', controls: mapChinese }
    : { language: 'en', controls: undefined };
}

const englishProvinces: Record<string, string> = {
  北京市: 'Beijing',
  天津市: 'Tianjin',
  河北省: 'Hebei',
  山西省: 'Shanxi',
  内蒙古自治区: 'Inner Mongolia',
  辽宁省: 'Liaoning',
  吉林省: 'Jilin',
  黑龙江省: 'Heilongjiang',
  上海市: 'Shanghai',
  江苏省: 'Jiangsu',
  浙江省: 'Zhejiang',
  安徽省: 'Anhui',
  福建省: 'Fujian',
  江西省: 'Jiangxi',
  山东省: 'Shandong',
  河南省: 'Henan',
  湖北省: 'Hubei',
  湖南省: 'Hunan',
  广东省: 'Guangdong',
  广西壮族自治区: 'Guangxi',
  海南省: 'Hainan',
  重庆市: 'Chongqing',
  四川省: 'Sichuan',
  贵州省: 'Guizhou',
  云南省: 'Yunnan',
  西藏自治区: 'Tibet',
  陕西省: 'Shaanxi',
  甘肃省: 'Gansu',
  青海省: 'Qinghai',
  宁夏回族自治区: 'Ningxia',
  新疆维吾尔自治区: 'Xinjiang',
  台湾省: 'Taiwan',
  香港特别行政区: 'Hong Kong',
  澳门特别行政区: 'Macao',
};

export function provinceLabel(name: string, locale: Locale) {
  return locale === 'en' ? (englishProvinces[name] ?? name) : name;
}
