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
  type Health,
  type HubState,
  type ManageState,
  type Refusal,
  type Settings,
  type Weather,
} from '../shared/api.ts';
import { checkChore, fromNextTurn, listChores } from '../shared/chores.ts';
import { addDays, daysFrom } from '../shared/days.ts';
import { checkMealName } from '../shared/meals.ts';
import { checkPerson } from '../shared/people.ts';
import { eventPeople } from './event-people.ts';
import { combineEvents, type Occurrence } from './occurrences.ts';
import { isFromOwnPage } from './own-pages.ts';
import type { Store } from './store.ts';
import type { WebBuild } from './web-build.ts';
import { wallTime } from './zoned-time.ts';

export interface CalendarSource {
  readonly name: string;
  readonly feed: {
    readonly latest: Occurrence[] | null;
    readonly lastSuccess: Date | null;
  };
}

export interface AppOptions {
  settings: Settings;
  weather: { readonly latest: Weather | null };
  calendars: readonly CalendarSource[];
  store: Store;
  /** Where other devices find the phone page. */
  manageUrl: string;
  /** The branch and commit that were deployed, if the hub runs from such a copy. */
  deployed?: string | null;
  /** Left out in development, where Vite serves the display. */
  web?: WebBuild;
  logger?: FastifyServerOptions['logger'];
}

const NOT_LISTED = 'That meal is no longer in the list.';
const NO_SUCH_CHORE = 'That chore is no longer in the list.';
const NO_SUCH_PERSON = 'That person is no longer in the list.';

/** A field of a request's body, which can be anything at all. */
const entry = (body: unknown, name: string): unknown =>
  typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[name] : undefined;

export function buildApp({
  settings,
  weather,
  calendars,
  store,
  manageUrl,
  deployed = null,
  web,
  logger = false,
}: AppOptions): FastifyInstance {
  // Displays poll constantly, so logging each request would bury everything else.
  const app = Fastify({
    logger,
    logController: new LogController({ disableRequestLogging: true }),
    // Addresses contain the names of calendars, which can be long once they are encoded.
    routerOptions: { maxParamLength: 2_000 },
  });
  const version = web?.version ?? 'development';
  // Copied field by field so that nothing else in the configuration, such as the home's
  // coordinates, can reach a display.
  const { locationName, timeZone, temperatureUnit, clockFormat } = settings;

  app.addHook('onRequest', async (request, reply) => {
    if (request.url.startsWith('/api/')) reply.header('cache-control', 'no-store');
    const { host, origin } = request.headers;
    if (!['GET', 'HEAD'].includes(request.method) && !isFromOwnPage(host, origin)) {
      return refuse(reply, 403, {
        message: 'Only the hub’s own pages can change this.',
      });
    }
  });

  const refuse = (reply: FastifyReply, status: number, refusal: Refusal) =>
    reply.code(status).send(refusal);
  const today = () => new Date(wallTime(Date.now(), timeZone)).toISOString().slice(0, 10);

  const state = (): HubState => {
    const date = today();
    const people = store.people();
    const personOf = store.calendarLinks();
    const chores = store.chores();
    const linkedTo = calendars.map(({ name }) => personOf(name));
    return {
      version,
      settings: { locationName, timeZone, temperatureUnit, clockFormat },
      weather: weather.latest,
      calendars: calendars.map(({ name, feed }) => ({
        name,
        lastUpdated: feed.lastSuccess?.toISOString() ?? null,
      })),
      // Worked out for each answer, so that a new person or link does not wait for the calendars.
      events: combineEvents(calendars.map(({ feed }) => feed.latest ?? [])).map(
        ({ event, calendars }) => ({
          ...event,
          people: eventPeople(event.title, calendars.map((calendar) => linkedTo[calendar]), people),
        }),
      ),
      people,
      meals: store.meals(),
      dinners: store.dinners(date, addDays(date, CALENDAR_DAYS - 1)),
      chores: {
        date,
        exist: chores.length > 0,
        listed: listChores(chores, store.completions(), date),
      },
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

  type OfCompletion = { Params: { id: string; date: string } };
  /** Only what the display lists now can be checked off or undone. Both can be repeated. */
  const listedChore = ({ id, date }: OfCompletion['Params']) =>
    listChores(store.chores(), store.completions(), today()).find(
      (chore) => chore.id === Number(id) && chore.dueOn === date,
    );
  const NOT_DUE = 'That chore is no longer on today’s list.';
  app.put<OfCompletion>('/api/chores/:id/completions/:date', ({ params }, reply) => {
    const chore = listedChore(params);
    if (!chore) return refuse(reply, 409, { message: NOT_DUE });
    store.completeChore(chore.id, {
      dueOn: chore.dueOn,
      since: chore.overdueSince ?? chore.dueOn,
      completedOn: today(),
    });
    return state();
  });
  app.delete<OfCompletion>('/api/chores/:id/completions/:date', ({ params }, reply) => {
    if (!listedChore(params)) return refuse(reply, 409, { message: NOT_DUE });
    store.uncompleteChore(Number(params.id), params.date);
    return state();
  });

  const manage = (): ManageState => {
    const personOf = store.calendarLinks();
    return {
      meals: store.meals(),
      people: store.people(),
      calendars: calendars.map(({ name }) => ({
        name,
        personId: personOf(name) ?? null,
      })),
      chores: store.chores().map((chore) => fromNextTurn(chore, today())),
      today: today(),
    };
  };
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

  type OfPerson = { Params: { id: string } };
  const personIn = (body: unknown) => ({
    name: entry(body, 'name'),
    color: entry(body, 'color'),
  });
  app.post('/api/people', (request, reply) => {
    const checked = checkPerson(personIn(request.body), store.people());
    if ('refusal' in checked) return refuse(reply, 400, checked.refusal);
    store.addPerson(checked);
    return manage();
  });
  app.put<OfPerson>('/api/people/:id', (request, reply) => {
    const id = Number(request.params.id);
    const people = store.people();
    if (!people.some((person) => person.id === id)) {
      return refuse(reply, 404, { message: NO_SUCH_PERSON });
    }
    const others = people.filter((person) => person.id !== id);
    const checked = checkPerson(personIn(request.body), others);
    if ('refusal' in checked) return refuse(reply, 400, checked.refusal);
    store.changePerson(id, checked);
    return manage();
  });
  app.delete<OfPerson>('/api/people/:id', (request) => {
    store.removePerson(Number(request.params.id), today());
    return manage();
  });

  type OfChore = { Params: { id: string } };
  app.post('/api/chores', (request, reply) => {
    const checked = checkChore(request.body, {
      people: store.people(),
      today: today(),
    });
    if ('refusal' in checked) return refuse(reply, 400, checked.refusal);
    store.addChore(checked);
    return manage();
  });
  app.put<OfChore>('/api/chores/:id', (request, reply) => {
    const before = store.chores().find(({ id }) => id === Number(request.params.id));
    if (!before) return refuse(reply, 404, { message: NO_SUCH_CHORE });
    const checked = checkChore(request.body, {
      people: store.people(),
      today: today(),
      before,
    });
    if ('refusal' in checked) return refuse(reply, 400, checked.refusal);
    store.changeChore(before.id, checked);
    return manage();
  });
  app.delete<OfChore>('/api/chores/:id', (request) => {
    store.removeChore(Number(request.params.id));
    return manage();
  });

  type OfCalendar = { Params: { name: string } };
  app.put<OfCalendar>('/api/calendar-links/:name', (request, reply) => {
    const calendar = calendars.find(({ name }) => name === request.params.name);
    if (!calendar)
      return refuse(reply, 404, {
        message: 'That calendar is no longer set up.',
      });
    const personId = entry(request.body, 'personId');
    const person = store.people().find(({ id }) => id === personId);
    if (!person) return refuse(reply, 409, { message: NO_SUCH_PERSON });
    store.linkCalendar(calendar.name, person.id);
    return manage();
  });
  app.delete<OfCalendar>('/api/calendar-links/:name', (request) => {
    store.unlinkCalendar(request.params.name);
    return manage();
  });

  app.get(
    '/api/health',
    (): Health => ({
      status: 'ok',
      version,
      deployed,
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
