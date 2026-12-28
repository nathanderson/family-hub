import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  PARTS_OF_DAY,
  type Task,
  type ManageState,
  type PartOfDay,
  type Person,
  type Refusal,
  type Schedule,
  type Turns,
  type Weekday,
} from '../shared/api.ts';
import { checkTask, MOST_WEEKS, nextDue, turnsFor } from '../shared/tasks.ts';
import { ask, Refused } from './ask.ts';
import { ordinal, planText, WEEKDAY_NAMES, whenText } from './task-words.ts';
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
  time: 'Every time',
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
  task: Task | null;
  people: Person[];
  today: string;
  reload: () => Promise<void>;
  onSaved: (state: ManageState, done: string) => void;
  onCancel: () => void;
}

function TaskForm({ task, people, today, reload, onSaved, onCancel }: FormProps) {
  const planned = task?.schedule;
  const [name, setName] = useState(task?.name ?? '');
  const [who, setWho] = useState(task?.turns ? 'turns' : String(task?.personIds[0] ?? 'anyone'));
  const [order, setOrder] = useState<number[]>(task?.turns ? task.personIds : []);
  /** What is null here has not been chosen, and follows from the schedule. */
  const [pickedTurns, setPickedTurns] = useState<Turns | null>(task?.turns ?? null);
  const [pickedCarryOver, setPickedCarryOver] = useState<boolean | null>(task?.carryOver ?? null);
  const [pickedStart, setPickedStart] = useState<string | null>(task?.startsOn ?? null);
  const [every, setEvery] = useState<Schedule['every']>(planned?.every ?? 'undated');
  const [weeks, setWeeks] = useState(planned?.every === 'week' ? planned.weeks : 1);
  const [on, setOn] = useState<Weekday[]>(planned?.every === 'week' ? planned.on : []);
  const [day, setDay] = useState(
    planned?.every === 'month' ? planned.day : Number(today.slice(8)),
  );
  const [date, setDate] = useState(planned?.every === 'once' ? planned.date : today);
  const [partOfDay, setPartOfDay] = useState<PartOfDay | null>(task?.partOfDay ?? null);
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
          : every === 'once'
            ? { every, date }
            : { every };
  const lengths = turnsFor(schedule);
  const canTakeTurns = lengths.length > 0 && people.length > 1;
  const inTurns = who === 'turns' && canTakeTurns;
  const person = people.find(({ id }) => String(id) === who);
  const suggested = every === 'day' || (every === 'week' && weeks === 1) ? 'week' : 'time';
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
    checkTask(input, { people, today, ...(task && { before: task }) });
  // The name can come last, and the plan is worth reading before that.
  const plan = check({ ...entered, name: 'Any' });

  const path = `/api/tasks${task ? `/${task.id}` : ''}`;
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
      ask<ManageState>(task ? 'PUT' : 'POST', path, entered).then(
        (state) => onSaved(state, `${checked.name} ${task ? 'saved' : 'added'}`),
        fail,
      ),
    );
  };
  const remove = () =>
    void once(() =>
      ask<ManageState>('DELETE', path).then(
        (state) => onSaved(state, `${task!.name} removed`),
        fail,
      ),
    );
  const inField = (field: Field) => (problem?.field === field ? problem : null);

  if (removing) {
    return (
      <div className={styles.edit} role="group" aria-label={`Remove ${task!.name}`}>
        <p ref={question} tabIndex={-1}>{`Remove ${task!.name}?`}</p>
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
      <label htmlFor="task-date">{label}</label>
      <input
        id="task-date"
        type="date"
        data-field="date"
        value={value}
        onChange={({ target }) => change(set)(target.value)}
        aria-invalid={dateProblem ? true : undefined}
        aria-describedby={dateProblem ? 'task-date-problem' : undefined}
      />
      {dateProblem && (
        <ProblemText problem={{ text: dateProblem.text, inName: false }} id="task-date-problem" />
      )}
    </div>
  );
  return (
    <form
      ref={form}
      className={`${styles.edit} ${styles.task}`}
      onSubmit={save}
      noValidate
      aria-label={task ? `Edit ${task.name}` : 'Add a task'}
    >
      <div className={styles.field}>
        <NameField
          id="task-name"
          label="Name"
          value={name}
          onChange={change(setName)}
          problem={nameProblem}
          field={nameField}
        />
        {nameProblem && <ProblemText problem={nameProblem} id="task-name-problem" />}
      </div>
      <Choice
        id="task-every"
        label="When"
        value={every}
        options={[
          ['undated', 'No due date'],
          ['once', 'Once, on a date'],
          ['day', 'Every day'],
          ['week', 'On days of the week'],
          ['month', 'Every month'],
        ]}
        onChange={changeSchedule(setEvery)}
      />
      {every === 'week' && (
        <>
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
          <Choice
            id="task-weeks"
            label="Repeat"
            value={String(weeks)}
            options={Array.from({ length: MOST_WEEKS }, (_, i) => [
              String(i + 1),
              i === 0 ? 'Every week' : `Every ${i + 1} weeks`,
            ])}
            onChange={changeSchedule((value) => setWeeks(Number(value)))}
          />
          {weeks > 1 && dateField('First date', startsOn, setPickedStart)}
        </>
      )}
      {every === 'month' && (
        <Choice
          id="task-day"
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
      {every !== 'undated' && (
        <Choice
          id="task-part"
          label="Part of the day"
          value={partOfDay ?? 'any'}
          options={[
            ['any', 'Any time'],
            ...PARTS_OF_DAY.map((part) => [part, part[0]!.toUpperCase() + part.slice(1)] as const),
          ]}
          onChange={change((value) => setPartOfDay(value === 'any' ? null : value))}
        />
      )}
      <Choice
        id="task-who"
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
            id="task-turns"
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
      {every !== 'undated' && (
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
      )}
      {!('refusal' in plan) && (
        <p className={styles.plan} data-testid="plan">
          {planText(plan, people, today)}
        </p>
      )}
      <div className={styles.controls}>
        <button type="submit" className={styles.primary}>
          {task ? 'Save' : 'Add'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {problem && !OWN_MESSAGE.includes(problem.field) && (
        <ProblemText problem={{ text: problem.text, inName: false }} />
      )}
      {task && (
        <button
          type="button"
          className={styles.remove}
          onClick={() => {
            setProblem(null);
            setRemoving(true);
          }}
        >
          Remove this task
        </button>
      )}
    </form>
  );
}

function Who({ task, people }: { task: Task; people: Person[] }) {
  const doing = task.personIds.flatMap((id) => people.find((person) => person.id === id) ?? []);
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
export function TasksSection({ state, onState, reload }: SectionProps) {
  const { tasks, people, today } = state;
  const [done, setDone] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const { editing, heading, edit, close, rowRef } = useEditing(tasks);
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
        Tasks
      </h1>
      <p className={styles.explanation}>
        The wall display lists what is due today and what has no due date. Touch a task there to
        check it off.
      </p>
      {adding ? (
        <TaskForm
          {...shared}
          task={null}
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
            Add a task
          </button>
          <Status done={done} />
        </div>
      )}
      {!adding && tasks.length === 0 && (
        <div className={styles.empty}>
          <p>No tasks yet</p>
          <p className={styles.explanation}>
            Add anything there is to do, once or regularly, and who does it if it isn’t for anyone.
          </p>
        </div>
      )}
      {!adding && tasks.length > 0 && (
        <ul className={styles.list}>
          {tasks.map((task) => (
            <li key={task.id}>
              {editing === task.id ? (
                <TaskForm
                  {...shared}
                  task={task}
                  onSaved={(state, text) => {
                    onState(state);
                    setDone(text);
                    close(task.id);
                  }}
                  onCancel={() => close(task.id)}
                />
              ) : (
                <button
                  type="button"
                  className={styles.row}
                  aria-label={`Edit ${task.name}, ${whenText(task)}`}
                  ref={rowRef(task.id)}
                  onClick={() => {
                    setDone(null);
                    edit(task.id);
                  }}
                >
                  <span>
                    {task.name}
                    <span className={styles.summary}>
                      <Who task={task} people={people} /> · {whenText(task)}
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
