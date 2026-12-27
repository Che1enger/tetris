/** Тема оформления: как в системе, светлая или тёмная. */
import { paintSystemBars } from './native';
import { storage } from './storage';

const system = window.matchMedia('(prefers-color-scheme: dark)');
const BACKGROUND = { light: '#f0f1eb', dark: '#121212' };

/** @returns {'auto' | 'light' | 'dark'} */
export const getThemeChoice = () => storage.get('theme') || 'auto';
export const getTheme = () => {
    const choice = getThemeChoice();
    return choice === 'auto' ? (system.matches ? 'dark' : 'light') : choice;
};

export function applyTheme() {
    const theme = getTheme();
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BACKGROUND[theme]);
    paintSystemBars(theme);
}

export function setThemeChoice(choice) {
    storage.set('theme', choice);
    applyTheme();
}

system.addEventListener('change', applyTheme);
