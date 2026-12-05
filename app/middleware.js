import jwt from 'jsonwebtoken';
import {users} from './data.js';

export function authenticateToken(request, response, next) {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) return response.status(500).json({error: 'Server configuration error.'});
    const {authorization} = request.headers;
    if (!authorization?.startsWith('Bearer ')) return response.status(401).json({error: 'Missing authentication token.'});
    const token = authorization.slice(7).trim();
    if (!token) return response.status(401).json({error: 'Missing authentication token.'});
    let payload;
    try {
        payload = jwt.verify(token, jwtSecret);
    } catch {
        return response.status(401).json({error: 'Invalid or expired authentication token.'});
    }
    if (payload === null || typeof payload !== 'object' || typeof payload.sub !== 'string')
        return response.status(401).json({error: 'Invalid authentication token.'});
    const user = users.find(item => item.email.toLowerCase() === payload.sub.toLowerCase());
    if (!user) return response.status(401).json({error: 'Invalid authentication token.'});
    request.user = user;
    next();
}

export function errorHandler(error, _request, response, next) {
    console.error(error);
    if (response.headersSent) return next(error);
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
    response.status(status).json({error: status === 500 ? 'Internal server error.' : error.message});
}
