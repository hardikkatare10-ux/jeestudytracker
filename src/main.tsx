import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initializePwaInstall } from './utils/pwaInstall';

// Convert URLs created by the former HashRouter before BrowserRouter starts.
// Example: /#/syllabus?subject=Physics -> /syllabus?subject=Physics
const migrateLegacyHashRoute = (): void => {
  const { hash, pathname, search } = window.location;
  if (!hash.startsWith('#/')) return;

  const legacyRoute = new URL(hash.slice(1), window.location.origin);
  const validRoutes = new Set([
    '/',
    '/syllabus',
    '/sessions',
    '/tasks',
    '/backlog',
    '/revisions',
    '/mock-tests',
    '/mock-exam',
    '/habits',
    '/calendar',
    '/analytics',
    '/notes',
    '/settings',
  ]);

  // Keep unknown legacy paths on the current page; BrowserRouter's existing
  // fallback handles them without leaving a stale hash fragment in the URL.
  const nextPath = validRoutes.has(legacyRoute.pathname) ? legacyRoute.pathname : pathname;
  const query = new URLSearchParams(search);
  legacyRoute.searchParams.forEach((value, key) => {
    if (!query.has(key)) query.append(key, value);
  });
  const nextUrl = `${nextPath}${query.size ? `?${query.toString()}` : ''}`;
  window.history.replaceState(window.history.state, '', nextUrl);
};

migrateLegacyHashRoute();
initializePwaInstall();

createRoot(document.getElementById('root')!).render(<App />);
