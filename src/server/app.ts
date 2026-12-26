import { join } from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify, {
  LogController,
  type FastifyInstance,
  type FastifyServerOptions,
} from 'fastify';
import type { CalendarColor, Health, HubState, Settings, Weather } from '../shared/api.ts';
import { combineEvents, type Occurrence } from './occurrences.ts';
import type { WebBuild } from './web-build.ts';

export interface CalendarSource {
  readonly name: string;
  readonly color: CalendarColor;
  readonly feed: { readonly latest: Occurrence[] | null; readonly lastSuccess: Date | null };
}

export interface AppOptions {
  settings: Settings;
  weather: { readonly latest: Weather | null };
  calendars: readonly CalendarSource[];
  /** Left out in development, where Vite serves the display. */
  web?: WebBuild;
  logger?: FastifyServerOptions['logger'];
}

export function buildApp({
  settings,
  weather,
  calendars,
  web,
  logger = false,
}: AppOptions): FastifyInstance {
  // Displays poll constantly, so logging each request would bury everything else.
  const app = Fastify({
    logger,
    logController: new LogController({ disableRequestLogging: true }),
  });
  const version = web?.version ?? 'development';
  // Copied field by field so that nothing else in the configuration, such as the home's
  // coordinates, can reach a display.
  const { locationName, timeZone, temperatureUnit, clockFormat } = settings;

  app.addHook('onRequest', async (request, reply) => {
    if (request.url.startsWith('/api/')) reply.header('cache-control', 'no-store');
  });

  app.get(
    '/api/state',
    (): HubState => ({
      version,
      settings: { locationName, timeZone, temperatureUnit, clockFormat },
      weather: weather.latest,
      calendars: calendars.map(({ name, color, feed }) => ({
        name,
        color,
        lastUpdated: feed.lastSuccess?.toISOString() ?? null,
      })),
      events: combineEvents(calendars.map(({ feed }) => feed.latest ?? [])),
    }),
  );

  app.get(
    '/api/health',
    (): Health => ({
      status: 'ok',
      version,
      weather: { lastRetrievedAt: weather.latest?.fetchedAt ?? null },
      calendars: calendars.map(({ name, feed }) => ({
        name,
        lastRetrievedAt: feed.lastSuccess?.toISOString() ?? null,
      })),
    }),
  );

  if (web) {
    app.get('/', (_, reply) =>
      reply.type('text/html; charset=utf-8').header('cache-control', 'no-cache').send(web.indexHtml),
    );
    app.register(fastifyStatic, {
      root: join(web.directory, 'assets'),
      prefix: '/assets/',
      index: false,
      immutable: true,
      maxAge: '1y',
    });
  }
  return app;
}
