/** Звук и вибрация. Звуки синтезируются на лету, поэтому файлов нет. */
import { storage } from '../lib/storage.js';

let context = null;
let muted = storage.get('muted') === '1';

export const isMuted = () => muted;
export function setMuted(value) {
    muted = value;
    storage.set('muted', value ? '1' : '0');
}

function tone(frequency, { at = 0, length = 0.08, volume = 0.06, type = 'triangle', slideTo = frequency } = {}) {
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
}

const SOUNDS = {
    move: () => tone(330, { length: 0.035, volume: 0.025 }),
    rotate: () => tone(440, { length: 0.06, volume: 0.04, slideTo: 590 }),
    turn: () => tone(220, { length: 0.18, volume: 0.06, slideTo: 440, type: 'sine' }),
    lock: () => tone(150, { length: 0.11, volume: 0.12, slideTo: 70 }),
    fill: () => tone(196, { length: 0.2, volume: 0.09, slideTo: 392 }),
    clear: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.09, length: 0.32, volume: 0.09 })),
    over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, { at: i * 0.16, length: 0.36, volume: 0.08 })),
};

/*
 * navigator.vibrate работает в Android. В iOS вибрация из WebView недоступна:
 * в приложении на Capacitor замените тело vibrate() на вызов @capacitor/haptics.
 */
const VIBRATIONS = { rotate: 8, turn: 14, lock: 12, fill: 12, clear: [30, 40, 60], over: [60, 60, 120] };
function vibrate(pattern) {
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern);
}

export function feedback(name) {
    if (muted) return;
    if (VIBRATIONS[name]) vibrate(VIBRATIONS[name]);
    try {
        // Браузеры разрешают звук только после первого касания.
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
        context ??= new AudioContext();
        if (context.state === 'suspended') context.resume();
        SOUNDS[name]?.();
    } catch {
        // Без звука тоже можно играть.
    }
}
