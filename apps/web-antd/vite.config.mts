import { ServerResponse } from 'node:http';

import { defineConfig } from '@vben/vite-config';

export default defineConfig(async () => {
  const groups = new Map<string, string | undefined>();
  return {
    application: {
      compress: true,
    },
    vite: {
      optimizeDeps: {
        exclude: ['@nuxt/kit', 'jiti', 'c12', 'unconfig', 'nitropack'],
      },
      plugins: [
        {
          name: 'vite:leetcode-proxy',
          enforce: 'pre',
          configureServer(server) {
            server.middlewares.use((req: any, res: any, next: any) => {
              const url = req?.url || '';
              if (!url.startsWith('/leetcode-api/graphql')) {
                next();
                return;
              }

              if (req.method === 'OPTIONS') {
                res.setHeader(
                  'Access-Control-Allow-Headers',
                  'content-type, x-leetcode-cookie',
                );
                res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
                res.statusCode = 204;
                res.end();
                return;
              }

              if (req.method !== 'POST') {
                res.statusCode = 405;
                res.end();
                return;
              }

              (async () => {
                const chunks: Buffer[] = [];
                await new Promise<void>((resolve, reject) => {
                  req.on('data', (chunk: Buffer) => chunks.push(chunk));
                  req.on('end', () => resolve());
                  req.on('error', (err: any) => reject(err));
                });
                const body = Buffer.concat(chunks).toString('utf-8');

                const targetPath = url.replace(/^\/leetcode-api/, '');
                const upstreamUrl = `https://leetcode.cn${targetPath}`;

                const cookie = req.headers['x-leetcode-cookie'];

                const upstream = await fetch(upstreamUrl, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Referer: 'https://leetcode.cn/',
                    Origin: 'https://leetcode.cn',
                    ...(cookie ? { Cookie: cookie as string } : {}),
                  },
                  body,
                });

                const text = await upstream.text().catch(() => '');
                res.statusCode = upstream.status;
                res.setHeader(
                  'Content-Type',
                  upstream.headers.get('content-type') || 'application/json',
                );
                res.end(text);
              })().catch((error) => {
                if (!res.headersSent) {
                  res.statusCode = 502;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(
                    JSON.stringify({
                      errors: [
                        {
                          message:
                            error instanceof Error
                              ? error.message
                              : 'Upstream request failed',
                        },
                      ],
                    }),
                  );
                  return;
                }
                next(error);
              });
            });
          },
        },
      ],
      build: {
        target: 'es2022',
        rollupOptions: {
          external: (id) =>
            /[\\/]jiti[\\/]/.test(id) || /[\\/]@nuxt[\\/]kit[\\/]/.test(id),
          output: {
            // 不把共享依赖一并吸入手工分块，避免入口被迫加载完整表单。
            onlyExplicitManualChunks: true,
            manualChunks(id, { getModuleInfo, getModuleIds }) {
              const locale = id.match(
                /\/(?:locales\/src|src\/locales)\/langs\/([^/]+)\//,
              );
              if (locale) return `locale-${locale[1]}`;
              if (groups.size === 0) {
                // 仅沿静态依赖合并。先保留启动时已有的 Ant 依赖，再收集表单控件和配套图标。
                const ant =
                  /\/(?:ant-design-vue|@ant-design\/icons-(?:vue|svg))\//;
                const home = '/src/views/dashboard/home/';
                function collect(file: string, group?: string) {
                  if (groups.has(file)) return;
                  const info = getModuleInfo(file);
                  if (!info) return;
                  if (group === 'home-cards') {
                    if (
                      !file.includes(home) ||
                      info.importers.some((parent) => !parent.includes(home))
                    )
                      return;
                  } else if (!ant.test(file)) return;
                  groups.set(file, group);
                  for (const dependency of info.importedIds)
                    collect(dependency, group);
                }
                const modules = [...getModuleIds()];
                const components = modules.filter((file) =>
                  file.includes('/ant-design-vue/es/'),
                );
                for (const file of components) {
                  if (
                    /\/es\/(?:app|config-provider|locale|theme|modal|notification|message|button)\//.test(
                      file,
                    )
                  )
                    collect(file);
                }
                for (const file of components) {
                  if (
                    /\/es\/(?:form|input|select|date-picker|tree|radio|checkbox|input-number)\/index\.js$/.test(
                      file,
                    )
                  )
                    collect(file, 'antd-fields');
                }
                // 路由 glob 会将每个子组件视为动态入口。合并首页私有组件，保留图表的动态边界。
                for (const file of modules) {
                  if (file.endsWith(`${home}home-content.vue`))
                    collect(file, 'home-cards');
                }
              }
              return groups.get(id);
            },
          },
        },
      },
      server: {
        proxy: {
          '/query-api': {
            target: 'http://127.0.0.1:45680',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/query-api/, ''),
            configure: (proxy) => {
              proxy.on('error', (_error, _request, response) => {
                if (
                  !(response instanceof ServerResponse) ||
                  response.headersSent ||
                  response.writableEnded
                ) {
                  return;
                }
                response.writeHead(503, {
                  'Cache-Control': 'no-store',
                  'Content-Type': 'application/json; charset=utf-8',
                });
                response.end(
                  JSON.stringify({
                    rscode: 'UPSTREAM_UNAVAILABLE',
                    result: '无法连接本地 Query 服务，请确认网关已启动后重试',
                  }),
                );
              });
            },
          },
          '/shanbay-api': {
            target: 'https://www.shanbay.com',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/shanbay-api/, ''),
            headers: {
              Referer: 'https://www.shanbay.com/',
              Origin: 'https://www.shanbay.com',
            },
            configure: (proxy, options) => {
              proxy.on('proxyReq', (proxyReq, req, res) => {
                if (req.headers.cookie) {
                  proxyReq.setHeader('Cookie', req.headers.cookie);
                }
                if (req.headers['user-agent']) {
                  proxyReq.setHeader('User-Agent', req.headers['user-agent']);
                }
              });
            },
          },
          '/api': {
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api/, ''),
            // mock代理目标地址
            target: 'http://localhost:45678/api',
            ws: true,
          },
        },
      },
    },
  };
});
