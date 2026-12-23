import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installTestHook } from './debug/testHook';

installTestHook();

const root = document.getElementById('root');
if (!root) throw new Error('#root missing from index.html');

// Dev-only pose lab (debug/Lab.tsx): /?lab
if (import.meta.env.DEV && new URLSearchParams(location.search).has('lab')) {
  void import('./debug/Lab').then(({ Lab }) =>
    createRoot(root).render(
      <StrictMode>
        <Lab />
      </StrictMode>,
    ),
  );
} else {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
