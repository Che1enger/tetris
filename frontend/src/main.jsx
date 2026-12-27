import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import '@fontsource-variable/bitter';
import './styles/base.css';
import './styles/ui.css';
import './lib/i18n';
import { applyTheme } from './lib/theme';
import App from './App';

applyTheme();

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
