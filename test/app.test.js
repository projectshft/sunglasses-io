import {describe, before, after, test} from 'node:test';
import {equal} from 'node:assert/strict';
import {startServer, closeServer, fetchData} from './helpers.js';
import app from '../app/app.js';

describe('Unknown API routes', () => {
    before(async () => {
        await startServer(app);
    });

    test('should return 404 for an unknown API endpoint', async () => {
        const {response, result} = await fetchData('unknown');
        equal(response.status, 404);
        equal(result.error, 'API endpoint not found.');
    });

    after(async () => {
        await closeServer();
    });
});
