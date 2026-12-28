import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { LiveMatchProvider } from './context/MatchContext.tsx';
import './index.css';

// Register PWA service worker for installability and offline scorecard shell
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <AuthProvider>
      <LiveMatchProvider>
        <App />
      </LiveMatchProvider>
    </AuthProvider>
  </BrowserRouter>
);
