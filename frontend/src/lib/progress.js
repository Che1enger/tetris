/** Данные игрока на устройстве: рекорды, незаконченные партии, цвет блоков, выбранный режим. */
import { gridFromString } from '../game/engine';
import { MODES } from './modes';
import { storage } from './storage';

const owner = user => user?.id ?? 'guest';
// Ключи классики остались без приставки, чтобы не потерять рекорды и партии прежних версий.
const key = (name, mode, user) => `${name}_${mode === 'classic' ? '' : `${mode}_`}${owner(user)}`;

export const getBest = (user, mode = 'classic') => Number(storage.get(key('best', mode, user))) || 0;
/** @returns {boolean} побит ли рекорд */
export function saveBest(user, mode, score) {
    if (score <= getBest(user, mode)) return false;
    storage.set(key('best', mode, user), score);
    return true;
}

/** Партии прежней версии, где ряды заполнялись без ограничений, не продолжаем: они обогнали бы честные рекорды. */
export function getSavedGame(user, mode) {
    const game = storage.getJSON(key('game', mode, user));
    if (!game || game.assisted) return null;
    // Классику на поле прежнего размера продолжить нельзя.
    return mode === 'classic' && !gridFromString(game.grid) ? null : game;
}
export const saveGame = (user, mode, state) => storage.setJSON(key('game', mode, user), state);
export const clearSavedGame = (user, mode) => storage.remove(key('game', mode, user));

export const getBlockColor = user => storage.get(`blockColor_${owner(user)}`);
export function setBlockColor(user, color) {
    if (color) storage.set(`blockColor_${owner(user)}`, color);
    else storage.remove(`blockColor_${owner(user)}`);
}

/** Стирает с устройства всё, что связано с удалённым аккаунтом. */
export function forgetPlayer(user) {
    for (const mode of ['classic', 'place']) {
        storage.remove(key('best', mode, user));
        storage.remove(key('game', mode, user));
    }
    storage.remove(`blockColor_${owner(user)}`);
}

export const getLastMode = () => MODES.find(mode => mode.id === storage.get('mode')) ?? MODES[0];
export const setLastMode = id => storage.set('mode', id);
