import express from 'express';
import {describe, before, after, test} from 'node:test';
import {equal} from 'node:assert/strict';
import {startServer, closeServer, fetchData} from './helpers.js';
import {errorHandler} from '../app/middleware.js';

const testApp = express();

testApp.use(express.json());

testApp.get('/api/test-error', () => {
    throw new Error('Test error.');
});

testApp.post('/api/test-json', (_request, response) => {
    response.status(200).json({});
});

testApp.use(errorHandler);

describe('Error handling middleware', () => {
    before(async () => {
        await startServer(testApp);
    });

    test('should preserve 400 for malformed JSON', async () => {
        const {response, result} = await fetchData('test-json', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: '{ Invalid json',
        });
        equal(response.status, 400);
        equal(typeof result.error, 'string');
    });

    test('should return 500 for an unexpected error', async () => {
        const {response, result} = await fetchData('test-error');
        equal(response.status, 500);
        equal(result.error, 'Internal server error.');
    });

    after(async () => {
        await closeServer();
    });
});
