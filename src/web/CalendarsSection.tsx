import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CalendarCheck, ManagedCalendar, ManageState, Person } from '../shared/api.ts';
import { checkCalendarName } from '../shared/calendars.ts';
import { ask, CALENDAR_TIMEOUT_MS, Refused } from './ask.ts';
import {
  Icon,
  NameField,
  problemOf,
  ProblemText,
  Status,
  useEditing,
  useOneAtATime,
  type Problem,
  type SectionProps,
} from './manage-parts.tsx';
import styles from './ManagePage.module.css';

const ADDRESS_INPUT = {
  inputMode: 'url',
  autoCapitalize: 'none',
  autoCorrect: 'off',
  spellCheck: false,
} as const;

const NO_ADDRESS: Problem = { text: 'Enter the calendar’s address.', field: 'address' };

/** Where a calendar comes from, without its address, which is a secret. */
function Source({ site, feedName }: CalendarCheck) {
  return (
    <p className={styles.source}>
      {feedName && <span>{feedName}</span>}
      <span className={styles.explanation}>{site}</span>
    </p>
  );
}

interface PersonChoiceProps {
  id: string;
  people: Person[];
  personId: number | null;
  onChange: (personId: number | null) => void;
}

function PersonChoice({ id, people, personId, onChange }: PersonChoiceProps) {
  if (people.length === 0) return null;
  const person = people.find((person) => person.id === personId);
  return (
    <div className={styles.field}>
      <label htmlFor={id}>Whose events they are</label>
      <div className={styles.choice}>
        <span
          className={`${styles.dot} ${person ? '' : styles.nobody}`}
          style={person && { background: `var(--${person.color})` }}
        />
        <select
          id={id}
          value={person?.id ?? ''}
          onChange={({ target }) => onChange(target.value === '' ? null : Number(target.value))}
        >
          <option value="">Nobody</option>
          {people.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <Icon name="open" />
      </div>
    </div>
  );
}

/** Someone who has been removed in the meantime can no longer be chosen. */
const stillThere = (people: Person[], personId: number | null) =>
  people.some(({ id }) => id === personId) ? personId : null;

interface AddProps {
  calendars: ManagedCalendar[];
  people: Person[];
  done: string | null;
  reload: () => Promise<void>;
  onStart: () => void;
  onAdded: (state: ManageState, name: string) => void;
}

/** First the address, which the hub checks, and then what to call the calendar and whose it is. */
function AddCalendar({ calendars, people, done, reload, onStart, onAdded }: AddProps) {
  const [address, setAddress] = useState('');
  const [found, setFound] = useState<CalendarCheck | null>(null);
  const [name, setName] = useState('');
  /** The name that was filled in, to tell it from one that someone typed. */
  const [suggested, setSuggested] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const once = useOneAtATime();
  const step = found ? 'name' : 'address';
  /** Nothing gets the focus when the page opens, because nobody has asked to add anything yet. */
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current !== step) field.current?.focus();
    lastStep.current = step;
  }, [step]);
  const personId = stillThere(people, picked);

  const send = (work: () => Promise<void>) =>
    once(async () => {
      setBusy(true);
      setProblem(null);
      onStart();
      try {
        await work();
      } catch (error) {
        setProblem(problemOf(error));
        // Someone else may have been first.
        if (error instanceof Refused && error.field !== 'address') await reload();
      } finally {
        setBusy(false);
      }
    });
  const check = (event: FormEvent) => {
    event.preventDefault();
    if (!address.trim()) return setProblem(NO_ADDRESS);
    void send(async () => {
      const check = await ask<CalendarCheck>(
        'POST',
        '/api/calendar-checks',
        { address },
        CALENDAR_TIMEOUT_MS,
      );
      if (name === suggested) setName(check.feedName ?? '');
      setSuggested(check.feedName ?? '');
      setFound(check);
    });
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    const checked = checkCalendarName(name, calendars);
    if ('problem' in checked) return setProblem({ text: checked.problem, field: 'name' });
    void send(async () => {
      const body = { name: checked.name, address, personId };
      onAdded(
        await ask<ManageState>('POST', '/api/calendars', body, CALENDAR_TIMEOUT_MS),
        checked.name,
      );
      setAddress('');
      setName('');
      setSuggested('');
      setPicked(null);
      setFound(null);
    });
  };

  if (!found) {
    return (
      <form className={styles.add} onSubmit={check} noValidate>
        <NameField
          id="new-calendar"
          label="Add a calendar by its address"
          value={address}
          onChange={(text) => {
            setAddress(text);
            setProblem(null);
          }}
          problem={problem}
          field={field}
          of="address"
          input={{ ...ADDRESS_INPUT, readOnly: busy }}
        />
        <p className={styles.explanation}>
          In Google Calendar’s settings on a computer, copy the “Secret address in iCal format”. On
          other sites, look for “Subscribe” or “iCal”.
        </p>
        <button type="submit" className={styles.primary} aria-disabled={busy}>
          {busy ? 'Checking…' : 'Continue'}
        </button>
        {problem && <ProblemText problem={problem} id="new-calendar-problem" />}
        <Status done={done} />
      </form>
    );
  }
  return (
    <form
      className={`${styles.add} ${styles.edit}`}
      onSubmit={add}
      noValidate
      aria-label="Add a calendar"
    >
      <Source {...found} />
      <NameField
        id="new-calendar-name"
        label="Name to show on the display"
        value={name}
        onChange={(text) => {
          setName(text);
          setProblem(null);
        }}
        problem={problem}
        field={field}
        input={{ readOnly: busy }}
      />
      <PersonChoice
        id="new-calendar-person"
        people={people}
        personId={personId}
        onChange={(id) => {
          setPicked(id);
          setProblem(null);
        }}
      />
      {problem && <ProblemText problem={problem} id="new-calendar-name-problem" />}
      <div className={styles.controls}>
        <button type="submit" className={styles.primary} aria-disabled={busy}>
          {busy ? 'Adding…' : 'Add'}
        </button>
        <button
          type="button"
          aria-disabled={busy}
          onClick={() => {
            if (busy) return;
            setProblem(null);
            setFound(null);
          }}
        >
          Back
        </button>
      </div>
    </form>
  );
}

interface EditProps {
  calendar: ManagedCalendar;
  others: ManagedCalendar[];
  people: Person[];
  reload: () => Promise<void>;
  onSaved: (state: ManageState, done: string) => void;
  /** Another phone has removed it. */
  onGone: () => Promise<void>;
  onCancel: () => void;
}

function EditCalendar(props: EditProps) {
  const { calendar, others, people, reload, onSaved, onGone, onCancel } = props;
  const [name, setName] = useState(calendar.name);
  const [picked, setPicked] = useState(calendar.personId);
  /** Null keeps the one that is saved. */
  const [address, setAddress] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const addressField = useRef<HTMLInputElement>(null);
  const replace = useRef<HTMLButtonElement>(null);
  const question = useRef<HTMLParagraphElement>(null);
  const once = useOneAtATime();
  useEffect(() => (removing ? question : nameField).current?.focus(), [removing]);
  const isReplacing = address !== null;
  const wasReplacing = useRef(false);
  useEffect(() => {
    if (isReplacing) addressField.current?.focus();
    else if (wasReplacing.current) replace.current?.focus();
    wasReplacing.current = isReplacing;
  }, [isReplacing]);
  const personId = stillThere(people, picked);
  const path = `/api/calendars/${calendar.id}`;

  const send = (request: () => Promise<ManageState>, done: string) =>
    once(async () => {
      setBusy(true);
      setProblem(null);
      try {
        onSaved(await request(), done);
      } catch (error) {
        if (error instanceof Refused && error.status === 404) return onGone();
        setBusy(false);
        setProblem(problemOf(error));
        if (error instanceof Refused && error.field !== 'address') await reload();
      }
    });
  const save = (event: FormEvent) => {
    event.preventDefault();
    const checked = checkCalendarName(name, others);
    if ('problem' in checked) return setProblem({ text: checked.problem, field: 'name' });
    if (address?.trim() === '') return setProblem(NO_ADDRESS);
    const changes: string[] = [];
    if (checked.name !== calendar.name) {
      changes.push(`${calendar.name} is now ${checked.name}`);
    }
    if (personId !== calendar.personId) {
      const person = people.find(({ id }) => id === personId);
      changes.push(`${checked.name} is now linked to ${person?.name ?? 'nobody'}`);
    }
    if (address !== null) changes.push(`${checked.name} has a new address`);
    if (changes.length === 0) return onCancel();
    const body = { name: checked.name, personId, ...(address !== null && { address }) };
    void send(
      () => ask<ManageState>('PUT', path, body, address === null ? undefined : CALENDAR_TIMEOUT_MS),
      changes.length === 1 ? changes[0]! : `Changes to ${checked.name} saved`,
    );
  };

  if (removing) {
    return (
      <div className={styles.edit} role="group" aria-label={`Remove ${calendar.name}`}>
        <p ref={question} tabIndex={-1}>{`Remove ${calendar.name} from the hub?`}</p>
        <p className={styles.explanation}>
          Its events leave the wall display. The calendar itself stays as it is. To add it again,
          you need its address.
        </p>
        {problem && <ProblemText problem={problem} />}
        <div className={styles.controls}>
          <button
            type="button"
            className={styles.remove}
            onClick={() =>
              void send(() => ask<ManageState>('DELETE', path), `${calendar.name} removed`)
            }
          >
            Remove
          </button>
          <button type="button" onClick={onCancel}>
            Keep
          </button>
        </div>
      </div>
    );
  }
  return (
    <form
      className={styles.edit}
      onSubmit={save}
      noValidate
      aria-label={`Edit ${calendar.name}`}
    >
      <NameField
        id="calendar-name"
        label="Name"
        value={name}
        onChange={(text) => {
          setName(text);
          setProblem(null);
        }}
        problem={problem?.field === 'address' ? null : problem}
        field={nameField}
        input={{ readOnly: busy }}
      />
      <PersonChoice
        id="calendar-person"
        people={people}
        personId={personId}
        onChange={(id) => {
          setPicked(id);
          setProblem(null);
        }}
      />
      <Source {...calendar} />
      {address === null ? (
        <button type="button" ref={replace} onClick={() => setAddress('')}>
          Replace address
        </button>
      ) : (
        <>
          <NameField
            id="calendar-address"
            label="New address"
            value={address}
            onChange={(text) => {
              setAddress(text);
              setProblem(null);
            }}
            problem={problem?.field === 'address' ? problem : null}
            field={addressField}
            of="address"
            input={{ ...ADDRESS_INPUT, readOnly: busy }}
          />
          <button
            type="button"
            aria-disabled={busy}
            onClick={() => {
              if (busy) return;
              setProblem(null);
              setAddress(null);
            }}
          >
            Keep the saved address
          </button>
        </>
      )}
      {problem && (
        <ProblemText
          problem={problem}
          id={problem.field === 'address' ? 'calendar-address-problem' : 'calendar-name-problem'}
        />
      )}
      <div className={styles.controls}>
        <button type="submit" className={styles.primary} aria-disabled={busy}>
          {busy && address !== null ? 'Checking…' : 'Save'}
        </button>
        <button type="button" aria-disabled={busy} onClick={() => busy || onCancel()}>
          Cancel
        </button>
      </div>
      <button
        type="button"
        className={styles.remove}
        aria-disabled={busy}
        onClick={() => {
          if (busy) return;
          setProblem(null);
          setRemoving(true);
        }}
      >
        Remove calendar
      </button>
    </form>
  );
}

/** The calendars that the display combines, and whose each one is. */
export function CalendarsSection({ state, onState, reload }: SectionProps) {
  const { people, calendars } = state;
  const [done, setDone] = useState<string | null>(null);
  const { editing, heading, edit, close, rowRef } = useEditing(calendars);
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        Calendars
      </h1>
      <p className={styles.explanation}>
        {people.length > 0
          ? 'All events of a calendar that is linked to a person are theirs. Leave shared calendars linked to nobody: their events go to the people named in the titles.'
          : 'Once you have added your family, you can choose here whose each calendar is.'}
      </p>
      {people.length === 0 && (
        <a className={styles.button} href="#people">
          Add people
        </a>
      )}
      <AddCalendar
        calendars={calendars}
        people={people}
        done={done}
        reload={reload}
        onStart={() => setDone(null)}
        onAdded={(state, name) => {
          onState(state);
          setDone(`${name} added`);
        }}
      />
      {calendars.length === 0 && (
        <div className={styles.empty}>
          <p>No calendars set up</p>
          <p className={styles.explanation}>
            Add the first one above. Its events then appear on the wall display.
          </p>
        </div>
      )}
      {calendars.length > 0 && (
        <ul className={styles.list}>
          {calendars.map((calendar) => {
            const person = people.find(({ id }) => id === calendar.personId);
            const whose = person?.name ?? 'Nobody';
            return (
              <li key={calendar.id}>
                {editing === calendar.id ? (
                  <EditCalendar
                    calendar={calendar}
                    others={calendars.filter(({ id }) => id !== calendar.id)}
                    people={people}
                    reload={reload}
                    onSaved={(state, text) => {
                      onState(state);
                      setDone(text);
                      close(calendar.id);
                    }}
                    onGone={async () => {
                      await reload();
                      setDone(`${calendar.name} is no longer in the list`);
                      close(calendar.id);
                    }}
                    onCancel={() => close(calendar.id)}
                  />
                ) : (
                  <button
                    type="button"
                    className={styles.row}
                    aria-label={`Edit ${calendar.name}, linked to ${person?.name ?? 'nobody'}`}
                    ref={rowRef(calendar.id)}
                    onClick={() => {
                      setDone(null);
                      edit(calendar.id);
                    }}
                  >
                    <span>
                      {calendar.name}
                      <span className={styles.summary}>
                        <span
                          className={`${styles.dot} ${person ? '' : styles.nobody}`}
                          style={person && { background: `var(--${person.color})` }}
                        />
                        {whose}
                      </span>
                    </span>
                    <Icon name="edit" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
