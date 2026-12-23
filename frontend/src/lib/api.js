import { API_URL } from './config';
import { storage } from './storage';

const TIMEOUT = 12000;

export class ApiError extends Error {
    constructor(status, code) {
        super(code || `HTTP ${status}`);
        this.status = status;
        this.code = code;
    }
}

/** Запрос к серверу с токеном. status === 0 означает, что сервер недоступен. */
export async function api(path, body) {
    const token = storage.get('token');
    let response;
    try {
        response = await fetch(`${API_URL}/api${path}`, {
            method: body ? 'POST' : 'GET',
            headers: {
                ...(body && { 'Content-Type': 'application/json' }),
                ...(token && { Authorization: `Bearer ${token}` }),
            },
            body: body && JSON.stringify(body),
            signal: AbortSignal.timeout(TIMEOUT),
        });
    } catch {
        throw new ApiError(0);
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new ApiError(response.status, data.code);
    return data;
}
