import mongoose from 'mongoose';

let connecting = null;

/** Подключается один раз; после неудачи следующий запрос пробует снова. */
export function connectDatabase() {
    if (mongoose.connection.readyState === 1) return Promise.resolve();
    connecting ??= mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
        .then(() => console.log('MongoDB connected'))
        .finally(() => { connecting = null; });
    return connecting;
}

/** Причина ошибки подключения одним кодом: без адреса базы, логина и пароля. */
export function databaseProblem(error) {
    const text = `${error.name} ${error.message}`;
    if (error.code === 18 || error.code === 8000 || /bad auth|authentication/i.test(text)) return 'DATABASE_AUTH_FAILED';
    if (/MongoParseError|Invalid URL|invalid scheme|URI malformed|ENOTFOUND|querySrv/i.test(text)) return 'MONGODB_URI_INVALID';
    return 'DATABASE_UNREACHABLE';
}

/** Что мешает серверу работать, или null, если всё в порядке. */
export async function findProblem(env = process.env, connect = connectDatabase) {
    if (!env.MONGODB_URI) return 'MONGODB_URI_MISSING';
    if (!env.JWT_SECRET) return 'JWT_SECRET_MISSING';
    try {
        await connect();
        return null;
    } catch (error) {
        console.error('MongoDB connection error:', error);
        return databaseProblem(error);
    }
}
