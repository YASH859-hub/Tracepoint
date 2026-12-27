import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';

// Offline bundled fonts: Doto (dot-matrix display) + JetBrains Mono (UI & data)
import '@fontsource/doto/400.css';
import '@fontsource/doto/600.css';
import '@fontsource/doto/700.css';
import '@fontsource/doto/800.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';

import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>
);
