/** localStorage, который не роняет игру, если хранилище недоступно или переполнено. */
const memory = new Map();

export const storage = {
    get(key) {
        try {
            return localStorage.getItem(key);
        } catch {
            return memory.get(key) ?? null;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch {
            memory.set(key, String(value));
        }
    },
    remove(key) {
        try {
            localStorage.removeItem(key);
        } catch {
            memory.delete(key);
        }
    },
    getJSON(key) {
        try {
            return JSON.parse(this.get(key));
        } catch {
            return null;
        }
    },
    setJSON(key, value) {
        this.set(key, JSON.stringify(value));
    },
};
