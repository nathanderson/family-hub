/** What the sections of the phone page share. */
import { useCallback, useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import type { ManageState, Refusal } from '../shared/api.ts';
import { Refused } from './ask.ts';
import styles from './ManagePage.module.css';

export interface SectionProps {
  state: ManageState;
  onState: (state: ManageState) => void;
  /** Asks the hub again, because someone else has changed something. */
  reload: () => Promise<void>;
}

const icons = {
  done: 'M8 21L16 29L32 11',
  problem: 'M20 5L37 34H3ZM20 16V24M20 29V29.01',
  edit: 'M7 33L9 25L27 7L33 13L15 31ZM23 11L29 17',
  open: 'M10 15L20 26L30 15',
};

export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={styles.icon}>
      <path d={icons[name]} />
    </svg>
  );
}

export const CHECK_WIFI = 'Check that this phone is on the home Wi-Fi, then try again.';

export interface Problem {
  text: string;
  /** The entry that has to change, if that is the reason. */
  field?: Refusal['field'];
}

export function problemOf(error: unknown): Problem {
  return error instanceof Refused
    ? { text: error.message, field: error.field }
    : { text: `Not saved, because the hub can’t be reached. ${CHECK_WIFI}` };
}

export function ProblemText({ problem, id }: { problem: Problem; id?: string }) {
  return (
    <p className={`${styles.message} ${styles.problem}`} role="alert" id={id}>
      <Icon name="problem" />
      <span>{problem.text}</span>
    </p>
  );
}

/** Says what was done. Always there, so that screen readers notice when it does. */
export function Status({ done }: { done: string | null }) {
  return (
    <div role="status" className={styles.status}>
      {done && (
        <p className={styles.message}>
          <Icon name="done" />
          <span>{done}</span>
        </p>
      )}
    </div>
  );
}

interface NameFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  problem: Problem | null;
  field: Ref<HTMLInputElement>;
  /** What a problem calls this entry. */
  of?: Refusal['field'];
  /** Such as the keyboard to show. */
  input?: InputHTMLAttributes<HTMLInputElement>;
  children?: ReactNode;
}

/** The problem is shown wherever the form puts it, with the id `${id}-problem`. */
export function NameField({
  id,
  label,
  value,
  onChange,
  problem,
  field,
  of = 'name',
  input,
  children,
}: NameFieldProps) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className={styles.controls}>
        <input
          {...input}
          ref={field}
          id={id}
          type="text"
          autoComplete="off"
          enterKeyHint="done"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={problem?.field === of || undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
        />
        {children}
      </div>
    </>
  );
}

/** Runs one request at a time, so that touching a button twice does nothing twice. */
export function useOneAtATime() {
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

/**
 * Which row of a list is open for editing. Closing it moves the focus back to its button, or to
 * the heading if the row is gone.
 */
export function useEditing(list: readonly { id: number }[]) {
  const [editing, setEditing] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const rows = useRef(new Map<number, HTMLButtonElement>());
  /** The row to go back to once it is a button again. */
  const returnTo = useRef<number | null>(null);
  useEffect(() => {
    if (editing !== null || returnTo.current === null) return;
    (rows.current.get(returnTo.current) ?? heading.current)?.focus();
    returnTo.current = null;
  }, [editing, list]);
  return {
    editing,
    heading,
    edit: setEditing,
    close: (id: number) => {
      returnTo.current = id;
      // Saving can take a while, and another row may have been opened by then.
      setEditing((now) => (now === id ? null : now));
    },
    rowRef: (id: number) => (button: HTMLButtonElement | null) => {
      if (button) rows.current.set(id, button);
      else rows.current.delete(id);
    },
  };
}
