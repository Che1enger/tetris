/** Звук и вибрация. Звуки синтезируются на лету, поэтому файлов нет. */
import { haptic, isNative } from '../lib/native.js';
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
    grab: () => tone(520, { length: 0.05, volume: 0.03, slideTo: 640 }),
    refuse: () => tone(190, { length: 0.12, volume: 0.05, slideTo: 130 }),
    deal: () => [392, 494, 587].forEach((f, i) => tone(f, { at: i * 0.05, length: 0.07, volume: 0.03 })),
    place: () => tone(180, { length: 0.1, volume: 0.12, slideTo: 90 }),
    attack: () => tone(300, { length: 0.3, volume: 0.07, slideTo: 1200, type: 'sawtooth' }),
    incoming: () => [440, 440].forEach((f, i) => tone(f, { at: i * 0.12, length: 0.08, volume: 0.05, type: 'square' })),
    rise: () => tone(90, { length: 0.28, volume: 0.16, slideTo: 60, type: 'sawtooth' }),
    lock: () => tone(150, { length: 0.11, volume: 0.12, slideTo: 70 }),
    fill: () => [150, 170, 190, 215].forEach((f, i) => tone(f, { at: 0.13 + i * 0.07, length: 0.08, volume: 0.1, slideTo: f / 2 })),
    row: () => [494, 659].forEach((f, i) => tone(f, { at: i * 0.07, length: 0.14, volume: 0.05 })),
    clear: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.09, length: 0.32, volume: 0.09 })),
    over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, { at: i * 0.16, length: 0.36, volume: 0.08 })),
};

/** На сайте — длительности для navigator.vibrate, в приложении — системные отклики (HAPTICS). */
const VIBRATIONS = {
    rotate: 8,
    turn: 14,
    lock: 12,
    fill: [12, 40, 12, 40, 12],
    row: 20,
    grab: 8,
    place: 14,
    refuse: [10, 30, 10],
    rise: [40, 30, 40],
    clear: [30, 40, 60],
    over: [60, 60, 120],
};
const HAPTICS = {
    rotate: 'LIGHT',
    turn: 'MEDIUM',
    lock: 'LIGHT',
    fill: 'HEAVY',
    row: 'MEDIUM',
    grab: 'LIGHT',
    place: 'MEDIUM',
    refuse: 'WARNING',
    rise: 'HEAVY',
    clear: 'SUCCESS',
    over: 'ERROR',
};
function vibrate(name) {
    if (!VIBRATIONS[name]) return;
    if (isNative) haptic(HAPTICS[name]);
    else if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(VIBRATIONS[name]);
}

export function feedback(name) {
    if (muted) return;
    vibrate(name);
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
