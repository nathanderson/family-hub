import { createRoot } from 'react-dom/client';
import { ManagePage } from './ManagePage.tsx';
import './tokens.css';

createRoot(document.getElementById('root')!).render(<ManagePage />);
