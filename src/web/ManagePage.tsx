import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { ManageState, Meal } from '../shared/api.ts';
import { checkMealName } from '../shared/meals.ts';
import { ask, Refused } from './ask.ts';
import styles from './ManagePage.module.css';

const icons = {
  done: 'M8 21L16 29L32 11',
  problem: 'M20 5L37 34H3ZM20 16V24M20 29V29.01',
  edit: 'M7 33L9 25L27 7L33 13L15 31ZM23 11L29 17',
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={styles.icon}>
      <path d={icons[name]} />
    </svg>
  );
}

const CHECK_WIFI = 'Check that this phone is on the home Wi-Fi, then try again.';

interface Problem {
  text: string;
  /** Whether the name is what has to change. */
  inName: boolean;
}

function problemOf(error: unknown): Problem {
  return error instanceof Refused
    ? { text: error.message, inName: error.field === 'name' }
    : { text: `Not saved, because the hub can’t be reached. ${CHECK_WIFI}`, inName: false };
}

function ProblemText({ problem, id }: { problem: Problem; id?: string }) {
  return (
    <p className={`${styles.message} ${styles.problem}`} role="alert" id={id}>
      <Icon name="problem" />
      <span>{problem.text}</span>
    </p>
  );
}

interface NameFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  problem: Problem | null;
  field: React.Ref<HTMLInputElement>;
  children?: React.ReactNode;
}

function NameField({ id, label, value, onChange, problem, field, children }: NameFieldProps) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className={styles.controls}>
        <input
          ref={field}
          id={id}
          type="text"
          autoComplete="off"
          enterKeyHint="done"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={problem?.inName || undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
        />
        {children}
      </div>
      {problem && <ProblemText problem={problem} id={`${id}-problem`} />}
    </>
  );
}

/** Runs one request at a time, so that touching a button twice does nothing twice. */
function useOneAtATime() {
  const busy = useRef(false);
  return useCallback(async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
    } finally {
      busy.current = false;
    }
  }, []);
}

interface AddProps {
  meals: Meal[];
  done: string | null;
  onAdded: (state: ManageState, name: string) => void;
  onProblem: () => void;
}

function AddMeal({ meals, done, onAdded, onProblem }: AddProps) {
  const [value, setValue] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  // Once the list is different, a name may no longer be wrong.
  useEffect(() => setProblem((last) => (last?.inName ? null : last)), [meals]);
  const fail = (problem: Problem) => {
    setProblem(problem);
    onProblem();
  };
  const field = useRef<HTMLInputElement>(null);
  const once = useOneAtATime();
  const add = (event: FormEvent) => {
    event.preventDefault();
    // Ready for the next one, and the phone's keyboard stays open.
    field.current?.focus();
    const checked = checkMealName(value, meals);
    if ('problem' in checked) return fail({ text: checked.problem, inName: true });
    void once(async () => {
      try {
        onAdded(await ask<ManageState>('POST', '/api/meals', checked), checked.name);
        // Keeps anything typed in the meantime.
        setValue((now) => (now === value ? '' : now));
        setProblem(null);
      } catch (error) {
        fail(problemOf(error));
      }
    });
  };
  return (
    <form className={styles.add} onSubmit={add} noValidate>
      <NameField
        id="new-meal"
        label="Add a meal"
        value={value}
        onChange={(text) => {
          setValue(text);
          setProblem(null);
        }}
        problem={problem}
        field={field}
      >
        <button type="submit" className={styles.primary}>
          Add
        </button>
      </NameField>
      <div role="status" className={styles.status}>
        {done && (
          <p className={styles.message}>
            <Icon name="done" />
            <span>{done}</span>
          </p>
        )}
      </div>
    </form>
  );
}

interface EditProps {
  meal: Meal;
  others: Meal[];
  onSaved: (state: ManageState, done: string) => void;
  onCancel: () => void;
}

function EditMeal({ meal, others, onSaved, onCancel }: EditProps) {
  const [value, setValue] = useState(meal.name);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [removing, setRemoving] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const question = useRef<HTMLParagraphElement>(null);
  const once = useOneAtATime();
  useEffect(() => (removing ? question : field).current?.focus(), [removing]);

  const path = `/api/meals/${meal.id}`;
  const save = (event: FormEvent) => {
    event.preventDefault();
    const checked = checkMealName(value, others);
    if ('problem' in checked) return setProblem({ text: checked.problem, inName: true });
    if (checked.name === meal.name) return onCancel();
    void once(() =>
      ask<ManageState>('PUT', path, checked).then(
        (state) => onSaved(state, `${meal.name} is now ${checked.name}`),
        (error) => setProblem(problemOf(error)),
      ),
    );
  };
  const remove = () =>
    void once(() =>
      ask<ManageState>('DELETE', path).then(
        (state) => onSaved(state, `${meal.name} removed`),
        (error) => setProblem(problemOf(error)),
      ),
    );

  if (removing) {
    return (
      <div className={styles.edit} role="group" aria-label={`Remove ${meal.name}`}>
        <p ref={question} tabIndex={-1}>{`Remove ${meal.name} from the list?`}</p>
        <p className={styles.explanation}>Days that already have it for dinner keep it.</p>
        {problem && <ProblemText problem={problem} />}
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
  return (
    <form className={styles.edit} onSubmit={save} noValidate aria-label={`Edit ${meal.name}`}>
      <NameField
        id="meal-name"
        label="Name"
        value={value}
        onChange={(text) => {
          setValue(text);
          setProblem(null);
        }}
        problem={problem}
        field={field}
      />
      <div className={styles.controls}>
        <button type="submit" className={styles.primary}>
          Save
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
      <button
        type="button"
        className={styles.remove}
        onClick={() => {
          setProblem(null);
          setRemoving(true);
        }}
      >
        Remove from the list
      </button>
    </form>
  );
}

/** Where the family keeps its list of meals, on a phone. */
export function ManagePage() {
  const [meals, setMeals] = useState<Meal[] | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const rows = useRef(new Map<number, HTMLButtonElement>());
  /** The row to go back to once it is a button again. */
  const returnTo = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      setMeals((await ask<ManageState>('GET', '/api/manage')).meals);
      setUnreachable(false);
    } catch {
      setUnreachable(true);
    }
  }, []);
  useEffect(() => {
    void load();
    // Someone else may have changed the list while the phone was in a pocket.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);
  useEffect(() => {
    if (editing !== null || returnTo.current === null) return;
    (rows.current.get(returnTo.current) ?? heading.current)?.focus();
    returnTo.current = null;
  }, [editing, meals]);

  const close = (id: number) => {
    returnTo.current = id;
    setEditing(null);
  };
  return (
    <main className={styles.page}>
      <h1 ref={heading} tabIndex={-1}>
        Meals
      </h1>
      <p className={styles.explanation}>
        Choose from these on the wall display: open a day in Our Week and touch Dinner.
      </p>
      {meals === null && unreachable && (
        <div className={styles.empty}>
          <ProblemText
            problem={{ text: `The hub can’t be reached. ${CHECK_WIFI}`, inName: false }}
          />
          <button type="button" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {meals && (
        <AddMeal
          meals={meals}
          done={done}
          onAdded={(state, name) => {
            setMeals(state.meals);
            setDone(`${name} added`);
          }}
          onProblem={() => setDone(null)}
        />
      )}
      {meals?.length === 0 && (
        <div className={styles.empty}>
          <p>No meals yet</p>
          <p className={styles.explanation}>
            Start with a few that your family makes often. “Leftovers” and “Eating out” work too.
          </p>
        </div>
      )}
      {meals && meals.length > 0 && (
        <ul className={styles.meals}>
          {meals.map((meal) => (
            <li key={meal.id}>
              {editing === meal.id ? (
                <EditMeal
                  meal={meal}
                  others={meals.filter(({ id }) => id !== meal.id)}
                  onSaved={(state, text) => {
                    setMeals(state.meals);
                    setDone(text);
                    close(meal.id);
                  }}
                  onCancel={() => close(meal.id)}
                />
              ) : (
                <button
                  type="button"
                  className={styles.meal}
                  aria-label={`Edit ${meal.name}`}
                  ref={(button) => {
                    if (button) rows.current.set(meal.id, button);
                    else rows.current.delete(meal.id);
                  }}
                  onClick={() => {
                    setDone(null);
                    setEditing(meal.id);
                  }}
                >
                  <span>{meal.name}</span>
                  <Icon name="edit" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
