import {describe, before, after, test} from 'node:test';
import {equal} from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {startServer, closeServer, fetchData} from './helpers.js';
import {users} from '../app/data.js';
import app from '../app/app.js';

describe('Login API', () => {
    const user = users[0];
    const credentials = {email: user.email, password: user.login.password};

    before(async () => {
        await startServer(app);
    });

    async function login(body) {
        return fetchData('login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(body),
        });
    }

    test('POST /api/login should return a JWT for valid credentials', async () => {
        const jwtSecret = 'test-only-secret';
        process.env.JWT_SECRET = jwtSecret;
        const {response, result} = await login(credentials);
        equal(response.status, 200);
        jwt.verify(result.token, jwtSecret, {subject: user.email});
    });

    test('POST /api/login should return 400 when email is missing', async () => {
        const {response, result} = await login({password: credentials.password});
        equal(response.status, 400);
        equal(typeof result.error, 'string');
    });

    test('POST /api/login should return 400 when password is missing', async () => {
        const {response, result} = await login({email: credentials.email});
        equal(response.status, 400);
        equal(typeof result.error, 'string');
    });

    test('POST /api/login should return 400 for an invalid email format', async () => {
        const {response, result} = await login({email: 'invalid-email', password: credentials.password});
        equal(response.status, 400);
        equal(typeof result.error, 'string');
    });

    test('POST /api/login should return 401 for incorrect credentials', async () => {
        const {response, result} = await login({email: credentials.email, password: 'incorrect-password'});
        equal(response.status, 401);
        equal(typeof result.error, 'string');
    });

    after(async () => {
        await closeServer();
    });
});
