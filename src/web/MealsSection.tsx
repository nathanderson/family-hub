import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ManageState, Meal } from '../shared/api.ts';
import { checkMealName } from '../shared/meals.ts';
import { ask } from './ask.ts';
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
  useEffect(() => setProblem((last) => (last?.field === 'name' ? null : last)), [meals]);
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
    if ('problem' in checked) return fail({ text: checked.problem, field: 'name' });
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
      {problem && <ProblemText problem={problem} id="new-meal-problem" />}
      <Status done={done} />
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
    if ('problem' in checked) return setProblem({ text: checked.problem, field: 'name' });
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
      {problem && <ProblemText problem={problem} id="meal-name-problem" />}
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

/** The meals to choose dinners from. */
export function MealsSection({ state: { meals }, onState }: SectionProps) {
  const [done, setDone] = useState<string | null>(null);
  const { editing, heading, edit, close, rowRef } = useEditing(meals);
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        Meals
      </h1>
      <p className={styles.explanation}>
        Choose from these on the wall display: open a day in Our Week and touch Dinner.
      </p>
      <AddMeal
        meals={meals}
        done={done}
        onAdded={(state, name) => {
          onState(state);
          setDone(`${name} added`);
        }}
        onProblem={() => setDone(null)}
      />
      {meals.length === 0 && (
        <div className={styles.empty}>
          <p>No meals yet</p>
          <p className={styles.explanation}>
            Start with a few that your family makes often. “Leftovers” and “Eating out” work too.
          </p>
        </div>
      )}
      {meals.length > 0 && (
        <ul className={styles.list}>
          {meals.map((meal) => (
            <li key={meal.id}>
              {editing === meal.id ? (
                <EditMeal
                  meal={meal}
                  others={meals.filter(({ id }) => id !== meal.id)}
                  onSaved={(state, text) => {
                    onState(state);
                    setDone(text);
                    close(meal.id);
                  }}
                  onCancel={() => close(meal.id)}
                />
              ) : (
                <button
                  type="button"
                  className={styles.row}
                  aria-label={`Edit ${meal.name}`}
                  ref={rowRef(meal.id)}
                  onClick={() => {
                    setDone(null);
                    edit(meal.id);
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
    </>
  );
}
