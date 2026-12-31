import { expect, test } from 'vitest';
import { FeedError, fetchOccurrences, readFeed } from './calendar-feed.ts';
import { combineEvents } from './occurrences.ts';

// These run with the system in Asia/Tokyo, so reading a time in the system's zone would fail.
const HOME = 'America/New_York';

const zone = `BEGIN:VTIMEZONE
TZID:Team time
BEGIN:DAYLIGHT
TZOFFSETFROM:-0600
TZOFFSETTO:-0500
DTSTART:19700308T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:-0500
TZOFFSETTO:-0600
DTSTART:19701101T020000
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
END:STANDARD
END:VTIMEZONE`;

const event = (...lines: string[]) =>
  ['BEGIN:VEVENT', 'UID:1', 'SUMMARY:Event', ...lines, 'END:VEVENT'].join('\n');
const calendar = (...parts: string[]) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', ...parts, 'END:VCALENDAR'].join('\n');
/** Reads events as of noon in New York on a date. */
const read = (date: string, ...parts: string[]) =>
  readFeed(calendar(...parts), HOME, Date.parse(`${date}T17:00:00Z`));
const starts = (date: string, ...parts: string[]) =>
  read(date, ...parts)
    .occurrences.map(({ start }) => start.replace(':00.000Z', 'Z'))
    .sort();

const DAY = '2026-12-26';

test.each([
  ['a named zone with no definition', ['DTSTART;TZID=America/Chicago:20261226T180000'], '2026-12-27T00:00Z'],
  ['a zone only the feed defines', ['DTSTART;TZID=Team time:20261226T180000'], '2026-12-27T00:00Z'],
  ['a quoted zone', ['DTSTART;TZID="America/Chicago":20261226T180000'], '2026-12-27T00:00Z'],
  ['universal time', ['DTSTART:20261227T000000Z'], '2026-12-27T00:00Z'],
  ['no zone', ['DTSTART:20261226T180000'], '2026-12-26T23:00Z'],
  ['an unknown zone', ['DTSTART;TZID=Nowhere:20261226T180000'], '2026-12-26T23:00Z'],
])('reads a time with %s', (_, lines, expected) => {
  expect(starts(DAY, zone, event(...lines))).toEqual([expected]);
});

test('reads an unknown zone in the feed’s own, and a time without one as written', () => {
  const feedZone = 'X-WR-TIMEZONE:America/Los_Angeles';
  expect(starts(DAY, feedZone, event('DTSTART;TZID=Nowhere:20261226T180000'))).toEqual([
    '2026-12-27T02:00Z',
  ]);
  expect(starts(DAY, feedZone, event('DTSTART:20261226T180000'))).toEqual(['2026-12-26T23:00Z']);
});

test('keeps all-day events as dates', () => {
  const [trip] = read(DAY, event('DTSTART;VALUE=DATE:20261225', 'DTEND;VALUE=DATE:20261228'))
    .occurrences;
  expect(trip).toMatchObject({ allDay: true, start: '2026-12-25', end: '2026-12-28' });
  const [day] = read(DAY, event('DTSTART;VALUE=DATE:20261226')).occurrences;
  expect(day).toMatchObject({ allDay: true, start: '2026-12-26', end: '2026-12-27' });
});

test('covers today and the seven days after it, whole', () => {
  const at = (day: string) => event(`DTSTART:${day}`, 'DURATION:PT1H').replace('UID:1', `UID:${day}`);
  expect(
    starts(
      DAY,
      at('20261225T223000'),
      at('20261225T233000'),
      at('20261226T001500'),
      at('20270102T230000'),
      at('20270103T000000'),
      event('DTSTART;VALUE=DATE:20261224', 'DTEND;VALUE=DATE:20261226').replace('UID:1', 'UID:a'),
      event('DTSTART;VALUE=DATE:20270102').replace('UID:1', 'UID:b'),
      event('DTSTART;VALUE=DATE:20270103').replace('UID:1', 'UID:c'),
    ),
  ).toEqual(['2026-12-26T04:30Z', '2026-12-26T05:15Z', '2027-01-02', '2027-01-03T04:00Z']);
});

const practice = [
  'DTSTART;TZID=America/New_York:20260907T160000',
  'DTEND;TZID=America/New_York:20260907T170000',
  'RRULE:FREQ=WEEKLY;BYDAY=MO,WE',
];

test('repeats, at the same hour across a daylight saving change', () => {
  const { occurrences } = read('2026-10-28', event(...practice));
  expect(occurrences.map(({ start, end }) => [start, end])).toEqual([
    ['2026-10-28T20:00:00.000Z', '2026-10-28T21:00:00.000Z'],
    ['2026-11-02T21:00:00.000Z', '2026-11-02T22:00:00.000Z'],
    ['2026-11-04T21:00:00.000Z', '2026-11-04T22:00:00.000Z'],
  ]);
});

test('moves a changed occurrence', () => {
  const moved = event(
    'RECURRENCE-ID;TZID=America/New_York:20261102T160000',
    'DTSTART;TZID=America/New_York:20261103T180000',
    'DTEND;TZID=America/New_York:20261103T190000',
  );
  const expected = ['2026-10-28T20:00Z', '2026-11-03T23:00Z', '2026-11-04T21:00Z'];
  expect(starts('2026-10-28', event(...practice), moved)).toEqual(expected);
  expect(starts('2026-10-28', moved, event(...practice))).toEqual(expected);
  // Google gives the original time in universal time when the event's zone has changed.
  const universal = moved.replace(/RECURRENCE-ID.*/, 'RECURRENCE-ID:20261102T210000Z');
  expect(starts('2026-10-28', event(...practice), universal)).toEqual(expected);
});

test.each([
  ['deleted', [event(...practice, 'EXDATE;TZID=America/New_York:20261102T160000')]],
  ['deleted in universal time', [event(...practice, 'EXDATE:20261102T210000Z')]],
  ['deleted by date', [event(...practice, 'EXDATE;VALUE=DATE:20261102')]],
  [
    'cancelled',
    [
      event(...practice),
      event(
        'STATUS:CANCELLED',
        'RECURRENCE-ID;TZID=America/New_York:20261102T160000',
        'DTSTART;TZID=America/New_York:20261102T160000',
      ),
    ],
  ],
])('leaves out an occurrence that was %s', (_, events) => {
  expect(starts('2026-10-28', ...events)).toEqual(['2026-10-28T20:00Z', '2026-11-04T21:00Z']);
});

test('leaves out a cancelled event', () => {
  expect(starts('2026-10-28', event(...practice, 'STATUS:CANCELLED'))).toEqual([]);
});

test.each([
  // Every second week from a Monday in 2015, checked against a day count.
  ['DTSTART:20150112T090000', 'RRULE:FREQ=WEEKLY;INTERVAL=2', ['2026-12-28T14:00Z']],
  ['DTSTART:20000101T090000', 'RRULE:FREQ=DAILY;INTERVAL=5', ['2026-12-30T14:00Z']],
  ['DTSTART;VALUE=DATE:19901230', 'RRULE:FREQ=YEARLY', ['2026-12-30']],
  ['DTSTART:20200131T090000', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=-1', ['2026-12-31T14:00Z']],
])('repeats %s with %s from years ago', (start, rule, expected) => {
  if (rule.includes('INTERVAL=2')) {
    expect((Date.parse('2026-12-28') - Date.parse('2015-01-12')) / 86_400_000 / 14).toBe(312);
  }
  if (rule.includes('INTERVAL=5')) {
    expect(((Date.parse('2026-12-30') - Date.parse('2000-01-01')) / 86_400_000) % 5).toBe(0);
  }
  expect(starts(DAY, event(start, rule))).toEqual(expected);
});

test('stops when a rule says to', () => {
  const daily = (rule: string) =>
    starts(DAY, event('DTSTART;TZID=Asia/Tokyo:20261220T150000', `RRULE:FREQ=DAILY;${rule}`));
  const last = ['2026-12-26T06:00Z', '2026-12-27T06:00Z', '2026-12-28T06:00Z'];
  expect(daily('COUNT=9')).toEqual(last);
  // The last start exactly, given in universal time as the standard requires.
  expect(daily('UNTIL=20261228T060000Z')).toEqual(last);
});

test('adds extra dates', () => {
  expect(starts(DAY, event('DTSTART:20261226T090000', 'RDATE:20261228T100000'))).toEqual([
    '2026-12-26T14:00Z',
    '2026-12-28T15:00Z',
  ]);
});

test('skips events it cannot read and keeps the others', () => {
  const good = event('DTSTART:20261226T180000');
  const { occurrences, unreadable } = read(
    DAY,
    event('DTSTART:whenever'),
    event('this line means nothing'),
    event('DTSTART:20261226T090000', 'RRULE:FREQ=SECONDLY'),
    event('DTSTART:20261226T090000', 'RRULE:FREQ=SOMETIMES'),
    'BEGIN:VEVENT\nSUMMARY:No start\nEND:VEVENT',
    good.replace('UID:1', 'UID:good'),
  );
  expect(occurrences.map(({ key }) => key)).toEqual(['good 2026-12-26T23:00:00.000Z']);
  expect(unreadable).toBe(5);
});

test('gives up on a rule that never matches', () => {
  const started = performance.now();
  read(DAY, event('DTSTART:20260101T090000', 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30'));
  expect(performance.now() - started).toBeLessThan(1000);
});

test('keeps only the title, time and place', () => {
  const [found] = read(
    DAY,
    event(
      'DTSTART:20261226T180000',
      'LOCATION:Field 2\\,\\n Riverside\n  Park',
      'DESCRIPTION:Door code 4321',
      'ATTENDEE;CN=Dad:mailto:dad@example.com',
      'ORGANIZER:mailto:coach@example.com',
      'URL:https://meet.example/abc',
    ),
  ).occurrences;
  expect(found).toEqual({
    key: '1 2026-12-26T23:00:00.000Z',
    title: 'Event',
    place: 'Field 2, Riverside Park',
    allDay: false,
    start: '2026-12-26T23:00:00.000Z',
    end: '2026-12-26T23:00:00.000Z',
  });
});

test('keeps an invitation once, on the first calendar, and remembers the others', () => {
  const shared = read('2026-10-28', event(...practice)).occurrences;
  const own = read(
    '2026-10-28',
    event('DTSTART:20261028T160000').replace('UID:1', 'UID:other'),
  ).occurrences;
  const combined = combineEvents([own, shared, shared]);
  expect(combined.map(({ event }) => event.calendar)).toEqual([0, 1, 1, 1]);
  expect(combined.map(({ calendars }) => calendars)).toEqual([[0], [1, 2], [1, 2], [1, 2]]);
});

const answer = (response: Response) => (async () => response) as typeof fetch;

test('reads a feed with Windows line endings and a byte order mark', async () => {
  const today = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const text = calendar(event(`DTSTART;VALUE=DATE:${today}`)).replaceAll('\n', '\r\n');
  const response = new Response(`\ufeff${text}`);
  const { occurrences } = await fetchOccurrences('https://a.example', 'UTC', answer(response));
  expect(occurrences).toHaveLength(1);
});

test('refuses a feed that never ends', async () => {
  let sent = 0;
  const endless = new ReadableStream({
    pull(controller) {
      sent += 1024 * 1024;
      controller.enqueue(new Uint8Array(1024 * 1024));
    },
  });
  await expect(
    fetchOccurrences('https://a.example', HOME, answer(new Response(endless))),
  ).rejects.toThrow('larger than 10 MB');
  expect(sent).toBeLessThan(15 * 1024 * 1024);
});

test('describes a slow source without its address', async () => {
  const slow = (async () => {
    throw new DOMException('https://a.example/secret', 'TimeoutError');
  }) as typeof fetch;
  await expect(fetchOccurrences('https://a.example/secret', HOME, slow)).rejects.toThrow(
    /^no answer within 20 seconds$/,
  );
});

test.each([
  [['X-WR-CALNAME:Nathan Tennis'], 'Nathan Tennis'],
  [['X-WR-CALNAME;VALUE=TEXT:GU19 NAL'], 'GU19 NAL'],
  [['X-WR-CALNAME:Games\\, home \\& away\\nand more\\\\'], 'Games, home \\& away and more\\'],
  [['X-WR-CALNAME:Anderson Fam', ' ily Cal', '\tendar'], 'Anderson Family Calendar'],
  [['NAME:Newer', 'X-WR-CALNAME:Older'], 'Older'],
  [['NAME;LANGUAGE=en:Newer'], 'Newer'],
  [['BEGIN:VLOCATION', 'NAME:Stadium', 'END:VLOCATION'], null],
  [['X-WR-CALNAME: '], null],
  [[], null],
  [['X-WR-CALNAME:nathan@example.com'], null],
  [['X-WR-CALNAME:Work (nathan@example.com)'], null],
  [[`X-WR-CALNAME:${'x'.repeat(41)}`], 'x'.repeat(40)],
  [[`X-WR-CALNAME:${'x'.repeat(39)}⚽️`], `${'x'.repeat(39)}⚽`],
  [[`X-WR-CALNAME:${'x'.repeat(39)}🏀`], 'x'.repeat(39)],
])('reads the name in %j', (lines, name) => {
  expect(read(DAY, ...lines, event('DTSTART:20261226T180000')).name).toBe(name);
  expect(read(DAY, ...lines)).toMatchObject({ name, occurrences: [] });
});

test.each([
  ['refused', async () => new Response('secret', { status: 403 })],
  ['not a calendar', async () => new Response('<html>secret</html>')],
  ['no answer', async () => { throw new TypeError('https://a.example/secret'); }],
  ['no answer', async () => new Response(new ReadableStream({ pull: (c) => c.error(new Error('secret')) }))],
])('says what kind of problem it is: %s', async (problem, fetcher) => {
  const error = await fetchOccurrences('https://a.example/secret', HOME, fetcher as typeof fetch).catch((e) => e);
  expect(error).toBeInstanceOf(FeedError);
  expect(error.problem).toBe(problem);
  expect(error.message).not.toMatch(/secret|a\.example/);
});
