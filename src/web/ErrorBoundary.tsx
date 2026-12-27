import { Component, type ReactNode } from 'react';
import { fetchState } from './hub.ts';
import { FullScreenMessage } from './Message.tsx';

const RETRY_MS = 60_000;

interface Props {
  reload: () => void;
  children: ReactNode;
}

/** Shows a message instead of a blank screen, then reloads once the hub answers. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };
  #timer: ReturnType<typeof setTimeout> | undefined;

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {
    this.#retryLater();
  }

  override componentWillUnmount() {
    clearTimeout(this.#timer);
  }

  #retryLater() {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      fetchState().then(this.props.reload, () => this.#retryLater());
    }, RETRY_MS);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <FullScreenMessage title="Something went wrong">Trying again in a minute.</FullScreenMessage>
    );
  }
}
