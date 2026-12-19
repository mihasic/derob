import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

import { useGameStore } from './store/useGameStore';

async function boot() {
  await useGameStore.persist.rehydrate();
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void boot();
