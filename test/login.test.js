import {describe, before, after, test} from 'node:test';
import {equal} from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {startServer, closeServer, fetchData} from './helpers.js';
import {users} from '../app/data.js';
import app from '../app/app.js';

describe('Login API', () => {
    const user = users[0];
    const credentials = {email: user.email, password: user.login.password};
    const jwtSecret = 'test-secret';

    before(async () => {
        process.env.JWT_SECRET = jwtSecret;
        await startServer(app);
    });

    async function login(body) {
        return fetchData('login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(body),
        });
    }

    describe('POST /api/login', () => {
        test('should return a JWT for valid credentials', async () => {
            const {response, result} = await login(credentials);
            equal(response.status, 200);
            jwt.verify(result.token, jwtSecret, {subject: user.email});
        });

        test('should return 400 when email is missing', async () => {
            const {response, result} = await login({password: credentials.password});
            equal(response.status, 400);
            equal(typeof result.error, 'string');
        });

        test('should return 400 when password is missing', async () => {
            const {response, result} = await login({email: credentials.email});
            equal(response.status, 400);
            equal(typeof result.error, 'string');
        });

        test('should return 400 for an invalid email format', async () => {
            const {response, result} = await login({email: 'invalid-email', password: credentials.password});
            equal(response.status, 400);
            equal(typeof result.error, 'string');
        });

        test('should return 400 for an empty password', async () => {
            const {response, result} = await login({email: credentials.email, password: ''});
            equal(response.status, 400);
            equal(typeof result.error, 'string');
        });

        test('should return 401 for an unknown email', async () => {
            const {response, result} = await login({email: 'unknown@email.com', password: credentials.password});
            equal(response.status, 401);
            equal(typeof result.error, 'string');
        });

        test('should return 401 for incorrect credentials', async () => {
            const {response, result} = await login({email: credentials.email, password: 'incorrect-password'});
            equal(response.status, 401);
            equal(typeof result.error, 'string');
        });
    });

    after(async () => {
        await closeServer();
    });
});
