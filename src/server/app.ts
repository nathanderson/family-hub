import { join } from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify, {
  LogController,
  type FastifyInstance,
  type FastifyReply,
  type FastifyServerOptions,
} from 'fastify';
import {
  CALENDAR_DAYS,
  type CalendarColor,
  type Health,
  type HubState,
  type ManageState,
  type Refusal,
  type Settings,
  type Weather,
} from '../shared/api.ts';
import { addDays, daysFrom } from '../shared/days.ts';
import { checkMealName } from '../shared/meals.ts';
import { combineEvents, type Occurrence } from './occurrences.ts';
import { isFromOwnPage } from './own-pages.ts';
import type { Store } from './store.ts';
import type { WebBuild } from './web-build.ts';
import { wallTime } from './zoned-time.ts';

export interface CalendarSource {
  readonly name: string;
  readonly color: CalendarColor;
  readonly feed: { readonly latest: Occurrence[] | null; readonly lastSuccess: Date | null };
}

export interface AppOptions {
  settings: Settings;
  weather: { readonly latest: Weather | null };
  calendars: readonly CalendarSource[];
  store: Store;
  /** Where other devices find the phone page. */
  manageUrl: string;
  /** What the hub is running, if it is in a Git repository. */
  commit?: string | null;
  /** Left out in development, where Vite serves the display. */
  web?: WebBuild;
  logger?: FastifyServerOptions['logger'];
}

const NOT_LISTED = 'That meal is no longer in the list.';

/** A field of a request's body, which can be anything at all. */
const entry = (body: unknown, name: string): unknown =>
  typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[name] : undefined;

export function buildApp({
  settings,
  weather,
  calendars,
  store,
  manageUrl,
  commit = null,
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
    const { host, origin } = request.headers;
    if (!['GET', 'HEAD'].includes(request.method) && !isFromOwnPage(host, origin)) {
      return refuse(reply, 403, { message: 'Only the hub’s own pages can change this.' });
    }
  });

  const refuse = (reply: FastifyReply, status: number, refusal: Refusal) =>
    reply.code(status).send(refusal);
  const today = () => new Date(wallTime(Date.now(), timeZone)).toISOString().slice(0, 10);

  const state = (): HubState => {
    const date = today();
    return {
      version,
      settings: { locationName, timeZone, temperatureUnit, clockFormat },
      weather: weather.latest,
      calendars: calendars.map(({ name, color, feed }) => ({
        name,
        color,
        lastUpdated: feed.lastSuccess?.toISOString() ?? null,
      })),
      events: combineEvents(calendars.map(({ feed }) => feed.latest ?? [])),
      meals: store.meals(),
      dinners: store.dinners(date, addDays(date, CALENDAR_DAYS - 1)),
      manageUrl,
    };
  };
  app.get('/api/state', state);

  // Both answer with the new state, so that the display need not ask for it.
  type OfDate = { Params: { date: string } };
  const NOT_SHOWN = 'That day is no longer on Our Week.';
  app.put<OfDate>('/api/dinners/:date', (request, reply) => {
    const { date } = request.params;
    if (!daysFrom(today()).includes(date)) return refuse(reply, 409, { message: NOT_SHOWN });
    const mealId = entry(request.body, 'mealId');
    const meals = [...store.meals(), ...store.dinners(date, date).map(({ meal }) => meal)];
    const meal = meals.find(({ id }) => id === mealId);
    if (!meal) return refuse(reply, 409, { message: NOT_LISTED });
    store.setDinner(date, meal.id);
    return state();
  });
  app.delete<OfDate>('/api/dinners/:date', (request, reply) => {
    const { date } = request.params;
    if (!daysFrom(today()).includes(date)) return refuse(reply, 409, { message: NOT_SHOWN });
    store.clearDinner(date);
    return state();
  });

  const manage = (): ManageState => ({ meals: store.meals() });
  app.get('/api/manage', manage);

  type OfMeal = { Params: { id: string } };
  app.post('/api/meals', (request, reply) => {
    const checked = checkMealName(entry(request.body, 'name'), store.meals());
    if ('problem' in checked) return refuse(reply, 400, { message: checked.problem, field: 'name' });
    store.addMeal(checked.name);
    return manage();
  });
  app.put<OfMeal>('/api/meals/:id', (request, reply) => {
    const id = Number(request.params.id);
    const meals = store.meals();
    if (!meals.some((meal) => meal.id === id)) return refuse(reply, 404, { message: NOT_LISTED });
    const others = meals.filter((meal) => meal.id !== id);
    const checked = checkMealName(entry(request.body, 'name'), others);
    if ('problem' in checked) return refuse(reply, 400, { message: checked.problem, field: 'name' });
    store.renameMeal(id, checked.name);
    return manage();
  });
  // Can be repeated: a meal that is already gone is what was asked for.
  app.delete<OfMeal>('/api/meals/:id', (request) => {
    store.removeMeal(Number(request.params.id));
    return manage();
  });

  app.get(
    '/api/health',
    (): Health => ({
      status: 'ok',
      version,
      commit,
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
    app.get('/manage', (_, reply) =>
      reply.type('text/html; charset=utf-8').header('cache-control', 'no-cache').send(web.manageHtml),
    );
    for (const folder of ['', 'manage/']) {
      app.register(fastifyStatic, {
        root: join(web.directory, folder, 'assets'),
        prefix: `/${folder}assets/`,
        index: false,
        immutable: true,
        maxAge: '1y',
        decorateReply: false,
      });
    }
  }
  return app;
}
