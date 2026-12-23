/** Данные игрока на устройстве: рекорд, незаконченная партия, цвет блоков. */
import { storage } from './storage';

const owner = user => user?.id ?? 'guest';

export const getBest = user => Number(storage.get(`best_${owner(user)}`)) || 0;
/** @returns {boolean} побит ли рекорд */
export function saveBest(user, score) {
    if (score <= getBest(user)) return false;
    storage.set(`best_${owner(user)}`, score);
    return true;
}

export const getSavedGame = user => storage.getJSON(`game_${owner(user)}`);
export const saveGame = (user, state) => storage.setJSON(`game_${owner(user)}`, state);
export const clearSavedGame = user => storage.remove(`game_${owner(user)}`);

export const getBlockColor = user => storage.get(`blockColor_${owner(user)}`);
export function setBlockColor(user, color) {
    if (color) storage.set(`blockColor_${owner(user)}`, color);
    else storage.remove(`blockColor_${owner(user)}`);
}
