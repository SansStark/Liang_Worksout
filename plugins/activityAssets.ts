import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import type { Activity } from '../src/utils/utils';

const normalizePath = (path: string) => path.replaceAll('\\', '/');

export function splitActivities(rows: Activity[]) {
  const routes = new Map<string, Record<number, string>>();
  const metadata = rows.map(({ summary_polyline, ...row }) => {
    if (summary_polyline) {
      const year = row.start_date_local.slice(0, 4);
      if (!/^\d{4}$/.test(year)) throw new Error('Invalid activity year');
      if (!routes.has(year)) routes.set(year, {});
      routes.get(year)![row.run_id] = summary_polyline;
    }
    return row;
  });
  return { metadata, routes };
}

// Only the web build splits data. Keep the source JSON intact for sync and tests.
export function activityAssets(): Plugin {
  const file = normalizePath(resolve('src/static/activities.json'));
  const id = 'virtual:activity-routes';
  let data: ReturnType<typeof splitActivities> | undefined;
  const getData = () =>
    (data ??= splitActivities(JSON.parse(readFileSync(file, 'utf8'))));
  return {
    name: 'activity-assets',
    enforce: 'pre',
    resolveId(source) {
      if (source === id) return '\0' + id;
    },
    load(source) {
      if (source === file) return JSON.stringify(getData().metadata);
      if (source !== '\0' + id) return;
      this.addWatchFile(file);
      const urls = [...getData().routes].map(([year, rows]) => {
        if (this.environment.mode === 'dev')
          return year + ':import.meta.env.BASE_URL+"@routes/' + year + '.json"';
        const ref = this.emitFile({
          type: 'asset',
          name: 'routes-' + year + '.json',
          source: JSON.stringify(rows),
        });
        return year + ':import.meta.ROLLUP_FILE_URL_' + ref;
      });
      return 'export default {' + urls.join(',') + '}';
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const year = req.url?.match(/\/@routes\/(\d{4})\.json$/)?.[1];
        if (!year) return next();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(getData().routes.get(year) ?? {}));
      });
    },
    watchChange(path) {
      if (normalizePath(path) === file) data = undefined;
    },
    handleHotUpdate(ctx) {
      if (normalizePath(ctx.file) === file) {
        data = undefined;
        ctx.server.ws.send({ type: 'full-reload' });
        return [];
      }
    },
  };
}
