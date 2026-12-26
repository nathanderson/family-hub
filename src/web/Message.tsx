import type { Condition } from '../shared/api.ts';
import styles from './Message.module.css';
import { WeatherIcon } from './WeatherIcon.tsx';

interface Props {
  icon?: Condition;
  title: string;
  /** One sentence about what happens next. */
  children: string;
}

/** Takes the place of content that cannot be shown. */
export function Message({ icon, title, children }: Props) {
  return (
    <section className={styles.message} role="status">
      {icon && <WeatherIcon condition={icon} size="icon-md" />}
      <h2>{title}</h2>
      <p>{children}</p>
    </section>
  );
}

export function FullScreenMessage(props: Props) {
  return (
    <main className={styles.fullScreen}>
      <Message {...props} />
    </main>
  );
}
