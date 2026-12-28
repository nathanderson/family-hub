import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  PERSON_COLORS,
  type Chore,
  type ManageState,
  type Person,
  type PersonColor,
  type Refusal,
} from '../shared/api.ts';
import { checkPerson, freeColors } from '../shared/people.ts';
import { ask, Refused } from './ask.ts';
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

const problemIn = ({ message, field }: Refusal): Problem => ({
  text: message,
  inName: field === 'name',
});

/** Whether the entry was at fault, perhaps because someone else was first. */
const isOutdated = (error: unknown) => error instanceof Refused && error.status === 400;

interface ColorChoiceProps {
  colors: PersonColor[];
  chosen: PersonColor | null;
  onChoose: (color: PersonColor) => void;
}

function ColorChoice({ colors, chosen, onChoose }: ColorChoiceProps) {
  return (
    <fieldset className={styles.colors}>
      <legend>Color</legend>
      {colors.map((color) => (
        <label key={color}>
          <input
            type="radio"
            name="color"
            value={color}
            checked={color === chosen}
            onChange={() => onChoose(color)}
          />
          <span className={styles.dot} style={{ background: `var(--${color})` }} />
          <span>{color[0]!.toUpperCase() + color.slice(1)}</span>
          {color === chosen && <Icon name="done" />}
        </label>
      ))}
    </fieldset>
  );
}

interface AddProps {
  people: Person[];
  reload: () => Promise<void>;
  done: string | null;
  problem: Problem | null;
  onProblem: (problem: Problem | null) => void;
  onAdded: (state: ManageState, name: string) => void;
}

function AddPerson({ people, reload, done, problem, onProblem, onAdded }: AddProps) {
  const [value, setValue] = useState('');
  /** Until someone chooses, the first color that is free. */
  const [picked, setPicked] = useState<PersonColor | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const once = useOneAtATime();
  const free = freeColors(people);
  const color = picked === null ? free[0]! : free.includes(picked) ? picked : null;
  const add = (event: FormEvent) => {
    event.preventDefault();
    // Ready for the next one, and the phone's keyboard stays open.
    field.current?.focus();
    const checked = checkPerson({ name: value, color }, people);
    if ('refusal' in checked) return onProblem(problemIn(checked.refusal));
    void once(async () => {
      try {
        onAdded(await ask<ManageState>('POST', '/api/people', checked), checked.name);
        // Keeps anything typed in the meantime.
        setValue((now) => (now === value ? '' : now));
        setPicked((now) => (now === picked ? null : now));
      } catch (error) {
        // So that a color someone else has just taken is not quietly swapped for another.
        setPicked((now) => now ?? checked.color);
        onProblem(problemOf(error));
        if (isOutdated(error)) await reload();
      }
    });
  };
  return (
    <form className={styles.add} onSubmit={add} noValidate>
      <NameField
        id="new-person"
        label="Add a person"
        value={value}
        onChange={(text) => {
          setValue(text);
          onProblem(null);
        }}
        problem={problem}
        field={field}
      />
      <ColorChoice
        colors={free}
        chosen={color}
        onChoose={(color) => {
          setPicked(color);
          onProblem(null);
        }}
      />
      <button type="submit" className={styles.primary}>
        Add
      </button>
      {problem && <ProblemText problem={problem} id="new-person-problem" />}
      <Status done={done} />
    </form>
  );
}

interface EditProps {
  person: Person;
  chores: Chore[];
  others: Person[];
  /** The names of the calendars linked to this person. */
  linked: string[];
  reload: () => Promise<void>;
  onSaved: (state: ManageState, done: string) => void;
  onCancel: () => void;
}

const allOf = new Intl.ListFormat('en-US');

/** What happens to someone's chores when they are removed, or nothing if they have none. */
function aboutChores(person: Person, others: Person[], chores: Chore[]): string {
  const theirs = chores.filter(({ personIds }) => personIds.includes(person.id));
  const alone = theirs.filter(({ turns }) => !turns);
  const shared = theirs.filter(({ turns }) => turns);
  let text = '';
  if (alone.length > 0) {
    text += alone.length > 1 ? ` ${alone.length} chores stay` : ` ${alone[0]!.name} stays`;
    text += ' too, for anyone to do.';
  }
  if (shared.length > 1) {
    text += ` ${shared.length} chores that ${person.name} takes turns with go on without them.`;
  } else if (shared.length === 1) {
    const [{ name, personIds }] = shared as [Chore];
    const left = others.filter(({ id }) => personIds.includes(id)).map(({ name }) => name);
    text +=
      left.length > 1
        ? ` ${allOf.format(left)} go on taking turns with ${name}.`
        : ` ${name} is then always ${left[0]}’s.`;
  }
  return text;
}

function EditPerson({ person, chores, others, linked, reload, onSaved, onCancel }: EditProps) {
  const [value, setValue] = useState(person.name);
  const [picked, setPicked] = useState(person.color);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [removing, setRemoving] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const question = useRef<HTMLParagraphElement>(null);
  const once = useOneAtATime();
  useEffect(() => (removing ? question : field).current?.focus(), [removing]);

  const free = freeColors(others);
  const color = free.includes(picked) ? picked : null;
  const path = `/api/people/${person.id}`;
  const fail = async (error: unknown) => {
    setProblem(problemOf(error));
    if (isOutdated(error)) await reload();
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const checked = checkPerson({ name: value, color }, others);
    if ('refusal' in checked) return setProblem(problemIn(checked.refusal));
    const isRenamed = checked.name !== person.name;
    if (!isRenamed && checked.color === person.color) return onCancel();
    const done = isRenamed
      ? `${person.name} is now ${checked.name}`
      : `${person.name}’s color is now ${checked.color}`;
    void once(() =>
      ask<ManageState>('PUT', path, checked).then((state) => onSaved(state, done), fail),
    );
  };
  const remove = () =>
    void once(() =>
      ask<ManageState>('DELETE', path).then(
        (state) => onSaved(state, `${person.name} removed`),
        fail,
      ),
    );

  if (removing) {
    return (
      <div className={styles.edit} role="group" aria-label={`Remove ${person.name}`}>
        <p ref={question} tabIndex={-1}>{`Remove ${person.name} from the family?`}</p>
        <p className={styles.explanation}>
          {linked.length > 0
            ? `${allOf.format(linked)} will no longer be linked to ${person.name}. ` +
              `${linked.length > 1 ? 'Their' : 'Its'} events stay on the display.`
            : `${person.name}’s events stay on the display.`}
          {aboutChores(person, others, chores)}
        </p>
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
    <form className={styles.edit} onSubmit={save} noValidate aria-label={`Edit ${person.name}`}>
      <NameField
        id="person-name"
        label="Name"
        value={value}
        onChange={(text) => {
          setValue(text);
          setProblem(null);
        }}
        problem={problem}
        field={field}
      />
      <ColorChoice
        colors={PERSON_COLORS.filter((color) => free.includes(color))}
        chosen={color}
        onChoose={(color) => {
          setPicked(color);
          setProblem(null);
        }}
      />
      {problem && <ProblemText problem={problem} id="person-name-problem" />}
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
        Remove from the family
      </button>
    </form>
  );
}

/** Who is in the family. */
export function PeopleSection({ state, onState, reload }: SectionProps) {
  const { people, calendars, chores } = state;
  const [done, setDone] = useState<string | null>(null);
  /** What to correct in the form for adding someone. */
  const [problem, setProblem] = useState<Problem | null>(null);
  const { editing, heading, edit, close, rowRef } = useEditing(people);
  const isFull = freeColors(people).length === 0;
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        People
      </h1>
      <p className={styles.explanation}>
        Events on the wall display show whose they are by name and color.
      </p>
      {isFull ? (
        <div className={styles.empty}>
          <p>The list is full</p>
          <p className={styles.explanation}>
            There are six colors, one for each person. To add someone, remove someone else first.
          </p>
          <Status done={done} />
        </div>
      ) : (
        <AddPerson
          people={people}
          reload={reload}
          done={done}
          problem={problem}
          onProblem={(problem) => {
            setProblem(problem);
            if (problem) setDone(null);
          }}
          onAdded={(state, name) => {
            onState(state);
            setProblem(null);
            setDone(`${name} added`);
            // The form, and with it the focus, goes away once the list is full.
            if (freeColors(state.people).length === 0) heading.current?.focus();
          }}
        />
      )}
      {people.length === 0 && (
        <div className={styles.empty}>
          <p>No people yet</p>
          <p className={styles.explanation}>
            Add everyone in the family. Until then, events show the name of their calendar.
          </p>
        </div>
      )}
      {people.length > 0 && (
        <ul className={styles.list}>
          {people.map((person) => (
            <li key={person.id}>
              {editing === person.id ? (
                <EditPerson
                  person={person}
                  chores={chores}
                  others={people.filter(({ id }) => id !== person.id)}
                  linked={calendars
                    .filter(({ personId }) => personId === person.id)
                    .map(({ name }) => name)}
                  reload={reload}
                  onSaved={(state, text) => {
                    onState(state);
                    setDone(text);
                    // With the list different, what was entered above may no longer be wrong.
                    setProblem(null);
                    close(person.id);
                  }}
                  onCancel={() => close(person.id)}
                />
              ) : (
                <button
                  type="button"
                  className={styles.row}
                  aria-label={`Edit ${person.name}`}
                  ref={rowRef(person.id)}
                  onClick={() => {
                    setDone(null);
                    edit(person.id);
                  }}
                >
                  <span className={styles.person}>
                    <span className={styles.dot} style={{ background: `var(--${person.color})` }} />
                    <span>{person.name}</span>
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
