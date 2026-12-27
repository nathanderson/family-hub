import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import type { PageInfo } from './reload.ts';
import './tokens.css';
import './base.css';

// The hub fills this in when it serves the page. Vite's development server does not.
const version = document.querySelector<HTMLMetaElement>('meta[name="hub-version"]')?.content;
const page: PageInfo = {
  version: !version || version === '__HUB_VERSION__' ? null : version,
  loadedAt: Date.now(),
};
const reload = () => location.reload();

createRoot(document.getElementById('root')!).render(<App page={page} reload={reload} />);
