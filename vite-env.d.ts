/// <reference types="vite/client" />
/// <reference types="vite-plugin-svgr/client" />
declare module '*?paths' {
  const paths: { name: string; adcode: string | number; path: string }[];
  export default paths;
}
declare module 'virtual:activity-routes' {
  const urls: Record<string, string>;
  export default urls;
}
