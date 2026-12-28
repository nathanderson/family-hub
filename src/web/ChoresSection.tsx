import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  PARTS_OF_DAY,
  type Chore,
  type ManageState,
  type PartOfDay,
  type Person,
  type Refusal,
  type Schedule,
  type Turns,
  type Weekday,
} from '../shared/api.ts';
import { checkChore, MOST_WEEKS, nextDue, turnsFor } from '../shared/chores.ts';
import { ask, Refused } from './ask.ts';
import { ordinal, planText, WEEKDAY_NAMES, whenText } from './chore-words.ts';
import {
  Icon,
  NameField,
  problemOf,
  ProblemText,
  Status,
  useEditing,
  useOneAtATime,
  type SectionProps,
} from './manage-parts.tsx';
import styles from './ManagePage.module.css';

type Field = Refusal['field'];
interface Problem {
  text: string;
  field?: Field;
}

const TURN_NAMES: Record<Turns, string> = {
  chore: 'Every chore',
  week: 'Weekly',
  twoWeeks: 'Two weeks',
  month: 'Monthly',
};
/** Fields that say themselves what is wrong. Any other problem is said below the buttons. */
const OWN_MESSAGE: Field[] = ['name', 'person', 'days', 'date'];

interface ChoiceProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  color?: string | undefined;
  onChange: (value: T) => void;
}

function Choice<T extends string>({ id, label, value, options, color, onChange }: ChoiceProps<T>) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={`${styles.choice} ${color ? '' : styles.plain}`}>
        {color && <span className={styles.dot} style={{ background: `var(--${color})` }} />}
        <select id={id} value={value} onChange={({ target }) => onChange(target.value as T)}>
          {options.map(([option, text]) => (
            <option key={option} value={option}>
              {text}
            </option>
          ))}
        </select>
        <Icon name="open" />
      </div>
    </div>
  );
}

interface GroupProps {
  legend: string;
  /** Focused when this is what has to be corrected. */
  problem?: Problem | null;
  hint?: string;
  className: string | undefined;
  children: ReactNode;
}

function Group({ legend, problem, hint, className, children }: GroupProps) {
  return (
    <fieldset className={styles.group}>
      <legend>{legend}</legend>
      <div className={`${className} ${problem ? styles.wrong : ''}`}>{children}</div>
      {problem ? (
        <ProblemText problem={{ text: problem.text, inName: false }} />
      ) : (
        hint && <p className={styles.explanation}>{hint}</p>
      )}
    </fieldset>
  );
}

interface FormProps {
  /** Null to add one. */
  chore: Chore | null;
  people: Person[];
  today: string;
  reload: () => Promise<void>;
  onSaved: (state: ManageState, done: string) => void;
  onCancel: () => void;
}

function ChoreForm({ chore, people, today, reload, onSaved, onCancel }: FormProps) {
  const planned = chore?.schedule;
  const [name, setName] = useState(chore?.name ?? '');
  const [who, setWho] = useState(chore?.turns ? 'turns' : String(chore?.personIds[0] ?? 'anyone'));
  const [order, setOrder] = useState<number[]>(chore?.turns ? chore.personIds : []);
  /** What is null here has not been chosen, and follows from the schedule. */
  const [pickedTurns, setPickedTurns] = useState<Turns | null>(chore?.turns ?? null);
  const [pickedCarryOver, setPickedCarryOver] = useState<boolean | null>(chore?.carryOver ?? null);
  const [pickedStart, setPickedStart] = useState<string | null>(chore?.startsOn ?? null);
  const [every, setEvery] = useState<Schedule['every']>(planned?.every ?? 'day');
  const [weeks, setWeeks] = useState(planned?.every === 'week' ? planned.weeks : 1);
  const [on, setOn] = useState<Weekday[]>(planned?.every === 'week' ? planned.on : []);
  const [day, setDay] = useState(
    planned?.every === 'month' ? planned.day : Number(today.slice(8)),
  );
  const [date, setDate] = useState(planned?.every === 'once' ? planned.date : today);
  const [partOfDay, setPartOfDay] = useState<PartOfDay | null>(chore?.partOfDay ?? null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [removing, setRemoving] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const question = useRef<HTMLParagraphElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const once = useOneAtATime();
  useEffect(() => (removing ? question.current : nameField.current)?.focus(), [removing]);
  useEffect(() => {
    if (problem?.field) {
      form.current?.querySelector<HTMLElement>(`[data-field="${problem.field}"]`)?.focus();
    }
  }, [problem]);

  /** Whatever changes, what was wrong before may no longer be. */
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setProblem(null);
    };
  const schedule: Schedule =
    every === 'day'
      ? { every }
      : every === 'week'
        ? { every, weeks, on: WEEKDAY_NAMES.map(({ day }) => day).filter((day) => on.includes(day)) }
        : every === 'month'
          ? { every, day }
          : { every, date };
  const lengths = turnsFor(schedule);
  const canTakeTurns = lengths.length > 0 && people.length > 1;
  const inTurns = who === 'turns' && canTakeTurns;
  const person = people.find(({ id }) => String(id) === who);
  const suggested = every === 'day' || (every === 'week' && weeks === 1) ? 'week' : 'chore';
  const turns = pickedTurns && lengths.includes(pickedTurns) ? pickedTurns : suggested;
  const carryOver = pickedCarryOver ?? every !== 'day';
  const startsOn = pickedStart ?? nextDue({ schedule: { every: 'week', weeks: 1, on }, startsOn: today }, today) ?? today;
  // Another schedule needs another first date.
  const changeSchedule = <T,>(set: (value: T) => void) =>
    change((value: T) => {
      set(value);
      setPickedStart(null);
    });

  const entered = {
    name,
    personIds: inTurns ? order : person ? [person.id] : [],
    turns: inTurns ? turns : null,
    schedule,
    startsOn,
    partOfDay,
    carryOver,
  };
  const check = (input: object) =>
    checkChore(input, { people, today, ...(chore && { before: chore }) });
  // The name can come last, and the plan is worth reading before that.
  const plan = check({ ...entered, name: 'Any' });

  const path = `/api/chores${chore ? `/${chore.id}` : ''}`;
  const fail = async (error: unknown) => {
    const { text } = problemOf(error);
    const refused = error instanceof Refused;
    setProblem({ text, ...(refused && error.field && { field: error.field }) });
    if (refused) await reload();
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const checked = check(entered);
    if ('refusal' in checked) {
      const { message: text, field } = checked.refusal;
      return setProblem({ text, field });
    }
    void once(() =>
      ask<ManageState>(chore ? 'PUT' : 'POST', path, entered).then(
        (state) => onSaved(state, `${checked.name} ${chore ? 'saved' : 'added'}`),
        fail,
      ),
    );
  };
  const remove = () =>
    void once(() =>
      ask<ManageState>('DELETE', path).then(
        (state) => onSaved(state, `${chore!.name} removed`),
        fail,
      ),
    );
  const inField = (field: Field) => (problem?.field === field ? problem : null);

  if (removing) {
    return (
      <div className={styles.edit} role="group" aria-label={`Remove ${chore!.name}`}>
        <p ref={question} tabIndex={-1}>{`Remove ${chore!.name}?`}</p>
        <p className={styles.explanation}>It leaves the wall display too.</p>
        {problem && <ProblemText problem={{ text: problem.text, inName: false }} />}
        <div className={styles.controls}>
          <button type="button" className={styles.remove} onClick={remove}>
            Remove
          </button>
          <button type="button" onClick={onCancel}>
            Keep
          </button>
        </div>
      </div>
    );
  }
  const nameProblem = inField('name') && { text: inField('name')!.text, inName: true };
  const dateProblem = inField('date');
  const dateField = (label: string, value: string, set: (value: string) => void) => (
    <div className={styles.field}>
      <label htmlFor="chore-date">{label}</label>
      <input
        id="chore-date"
        type="date"
        data-field="date"
        value={value}
        onChange={({ target }) => change(set)(target.value)}
        aria-invalid={dateProblem ? true : undefined}
        aria-describedby={dateProblem ? 'chore-date-problem' : undefined}
      />
      {dateProblem && (
        <ProblemText problem={{ text: dateProblem.text, inName: false }} id="chore-date-problem" />
      )}
    </div>
  );
  return (
    <form
      ref={form}
      className={`${styles.edit} ${styles.chore}`}
      onSubmit={save}
      noValidate
      aria-label={chore ? `Edit ${chore.name}` : 'Add a chore'}
    >
      <div className={styles.field}>
        <NameField
          id="chore-name"
          label="Name"
          value={name}
          onChange={change(setName)}
          problem={nameProblem}
          field={nameField}
        />
        {nameProblem && <ProblemText problem={nameProblem} id="chore-name-problem" />}
      </div>
      <Choice
        id="chore-who"
        label="Who does it"
        value={inTurns ? 'turns' : person ? who : 'anyone'}
        color={inTurns ? undefined : person?.color}
        options={[
          ['anyone', 'Anyone'],
          ...people.map(({ id, name }) => [String(id), name] as const),
          ...(canTakeTurns ? [['turns', 'Take turns'] as const] : []),
        ]}
        onChange={change(setWho)}
      />
      {inTurns && (
        <>
          <Group
            legend="Who takes turns"
            problem={inField('person')}
            hint="Touch people in the order they take turns."
            className={styles.turns}
          >
            {people.map(({ id, name, color }, i) => {
              const place = order.indexOf(id) + 1;
              return (
                <button
                  key={id}
                  type="button"
                  data-field={i === 0 ? 'person' : undefined}
                  aria-pressed={place > 0}
                  onClick={() =>
                    change(setOrder)(
                      place ? order.filter((other) => other !== id) : [...order, id],
                    )
                  }
                >
                  <span className={styles.dot} style={{ background: `var(--${color})` }} />
                  <span className={styles.name}>{name}</span>
                  {place > 0 && <b>{place}</b>}
                </button>
              );
            })}
          </Group>
          <Choice
            id="chore-turns"
            label="Change turns"
            value={turns}
            options={lengths.map((length) => [length, TURN_NAMES[length]])}
            onChange={change(setPickedTurns)}
          />
        </>
      )}
      {!inTurns && inField('person') && (
        <ProblemText problem={{ text: problem!.text, inName: false }} />
      )}
      <Choice
        id="chore-every"
        label="How often"
        value={every}
        options={[
          ['day', 'Every day'],
          ['week', 'Weekly'],
          ['month', 'Monthly'],
          ['once', 'Once'],
        ]}
        onChange={changeSchedule(setEvery)}
      />
      {every === 'week' && (
        <>
          <Choice
            id="chore-weeks"
            label="Repeat"
            value={String(weeks)}
            options={Array.from({ length: MOST_WEEKS }, (_, i) => [
              String(i + 1),
              i === 0 ? 'Every week' : `Every ${i + 1} weeks`,
            ])}
            onChange={changeSchedule((value) => setWeeks(Number(value)))}
          />
          <Group legend="On these days" problem={inField('days')} className={styles.days}>
            {WEEKDAY_NAMES.map(({ day, name }, i) => (
              <button
                key={day}
                type="button"
                data-field={i === 0 ? 'days' : undefined}
                aria-label={name}
                aria-pressed={on.includes(day)}
                onClick={() =>
                  changeSchedule(setOn)(
                    on.includes(day) ? on.filter((other) => other !== day) : [...on, day],
                  )
                }
              >
                {name.slice(0, 2)}
              </button>
            ))}
          </Group>
          {weeks > 1 && dateField('First date', startsOn, setPickedStart)}
        </>
      )}
      {every === 'month' && (
        <Choice
          id="chore-day"
          label="Day of the month"
          value={String(day)}
          options={Array.from({ length: 31 }, (_, i) => [
            String(i + 1),
            i < 28 ? ordinal(i + 1) : `${ordinal(i + 1)}, or the last day`,
          ])}
          onChange={changeSchedule((value) => setDay(Number(value)))}
        />
      )}
      {every === 'once' && dateField('Date', date, setDate)}
      <Choice
        id="chore-part"
        label="Part of the day"
        value={partOfDay ?? 'any'}
        options={[
          ['any', 'Any time'],
          ...PARTS_OF_DAY.map((part) => [part, part[0]!.toUpperCase() + part.slice(1)] as const),
        ]}
        onChange={change((value) => setPartOfDay(value === 'any' ? null : value))}
      />
      <Group legend="If it isn’t done that day" className={styles.radios}>
        {[
          { value: false, text: 'Drop it and start fresh' },
          { value: true, text: 'Keep it as overdue until it’s done' },
        ].map(({ value, text }) => (
          <label key={text}>
            <input
              type="radio"
              name="carry-over"
              checked={carryOver === value}
              onChange={() => change(setPickedCarryOver)(value)}
            />
            <span className={styles.circle} />
            <span>{text}</span>
          </label>
        ))}
      </Group>
      {!('refusal' in plan) && (
        <p className={styles.plan} data-testid="plan">
          {planText(plan, people, today)}
        </p>
      )}
      <div className={styles.controls}>
        <button type="submit" className={styles.primary}>
          {chore ? 'Save' : 'Add'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {problem && !OWN_MESSAGE.includes(problem.field) && (
        <ProblemText problem={{ text: problem.text, inName: false }} />
      )}
      {chore && (
        <button
          type="button"
          className={styles.remove}
          onClick={() => {
            setProblem(null);
            setRemoving(true);
          }}
        >
          Remove this chore
        </button>
      )}
    </form>
  );
}

function Who({ chore, people }: { chore: Chore; people: Person[] }) {
  const doing = chore.personIds.flatMap((id) => people.find((person) => person.id === id) ?? []);
  return (
    <>
      {doing.map(({ id, color }) => (
        <span key={id} className={styles.dot} style={{ background: `var(--${color})` }} />
      ))}
      {doing.length === 0 ? 'Anyone' : doing[0]!.name + (doing.length > 1 ? ' next' : '')}
    </>
  );
}

/** What there is to do, how often, and who does it. */
export function ChoresSection({ state, onState, reload }: SectionProps) {
  const { chores, people, today } = state;
  const [done, setDone] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const { editing, heading, edit, close, rowRef } = useEditing(chores);
  const addButton = useRef<HTMLButtonElement>(null);
  const wasAdding = useRef(false);
  useEffect(() => {
    if (wasAdding.current && !adding) addButton.current?.focus();
    wasAdding.current = adding;
  }, [adding]);
  const shared = { people, today, reload };
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        Chores
      </h1>
      <p className={styles.explanation}>
        The wall display lists what is due today. Touch a chore there to check it off.
      </p>
      {adding ? (
        <ChoreForm
          {...shared}
          chore={null}
          onSaved={(state, text) => {
            onState(state);
            setDone(text);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <div className={styles.add}>
          <button
            ref={addButton}
            type="button"
            className={styles.primary}
            onClick={() => {
              setDone(null);
              edit(null);
              setAdding(true);
            }}
          >
            Add a chore
          </button>
          <Status done={done} />
        </div>
      )}
      {!adding && chores.length === 0 && (
        <div className={styles.empty}>
          <p>No chores yet</p>
          <p className={styles.explanation}>
            Add the regular jobs, and who does them. Chores for anyone don’t need a name.
          </p>
        </div>
      )}
      {!adding && chores.length > 0 && (
        <ul className={styles.list}>
          {chores.map((chore) => (
            <li key={chore.id}>
              {editing === chore.id ? (
                <ChoreForm
                  {...shared}
                  chore={chore}
                  onSaved={(state, text) => {
                    onState(state);
                    setDone(text);
                    close(chore.id);
                  }}
                  onCancel={() => close(chore.id)}
                />
              ) : (
                <button
                  type="button"
                  className={styles.row}
                  aria-label={`Edit ${chore.name}, ${whenText(chore)}`}
                  ref={rowRef(chore.id)}
                  onClick={() => {
                    setDone(null);
                    edit(chore.id);
                  }}
                >
                  <span>
                    {chore.name}
                    <span className={styles.summary}>
                      <Who chore={chore} people={people} /> · {whenText(chore)}
                    </span>
                  </span>
                  <Icon name="edit" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
