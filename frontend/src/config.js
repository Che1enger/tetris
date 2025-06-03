export const API_URL = process.env.NODE_ENV === 'production' 
    ? 'https://backend2-hazel.vercel.app' 
    : 'http://localhost:5000';

export const SOCKET_URL = process.env.NODE_ENV === 'production'
    ? 'https://backend2-hazel.vercel.app'
    : 'http://localhost:5000'; 