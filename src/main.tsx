import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Scene } from './scene/Scene';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Scene />
  </StrictMode>,
);
