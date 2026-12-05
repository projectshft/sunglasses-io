import {describe, before, beforeEach, after, test} from 'node:test';
import {equal, deepEqual} from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {startServer, closeServer, fetchData} from './helpers.js';
import {products, users} from '../app/data.js';
import app from '../app/app.js';

describe('Cart API', () => {
    const product = products[0];
    const user = users[0];
    const jwtSecret = 'test-secret';

    before(async () => {
        process.env.JWT_SECRET = jwtSecret;
        await startServer(app);
    });

    beforeEach(() => {
        user.cart = [];
    });

    function getCart(token) {
        return fetchData('me/cart', {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });
    }

    function sendCartRequest(path, body, method) {
        const token = jwt.sign({sub: user.email}, jwtSecret, {expiresIn: '1h'});
        return fetchData(path, {
            method,
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        });
    }

    function addToCart(body) {
        return sendCartRequest('me/cart', body, 'POST');
    }

    function updateCartQuantity(productId, body) {
        return sendCartRequest(`me/cart/${productId}`, body, 'PATCH');
    }

    describe('GET /api/me/cart', () => {
        test('should return the authenticated user cart', async () => {
            const token = jwt.sign({sub: user.email}, jwtSecret, {expiresIn: '1h'});
            const {response, result} = await getCart(token);
            equal(response.status, 200);
            deepEqual(result, {items: user.cart, total: 0});
        });

        test('should return 401 for an expired token', async () => {
            const token = jwt.sign({sub: user.email}, jwtSecret, {expiresIn: '-1s'});
            const {response, result} = await getCart(token);
            equal(response.status, 401);
            equal(typeof result.error, 'string');
        });

        test('should return 401 for a token with an unknown user', async () => {
            const token = jwt.sign({sub: 'unknown@email.com'}, jwtSecret, {expiresIn: '1h'});
            const {response, result} = await getCart(token);
            equal(response.status, 401);
            equal(typeof result.error, 'string');
        });

        test('should return 401 for an invalid token', async () => {
            const {response, result} = await getCart('invalid-token');
            equal(response.status, 401);
            equal(typeof result.error, 'string');
        });

        test('should return 401 when token is missing', async () => {
            const {response, result} = await fetchData('me/cart');
            equal(response.status, 401);
            equal(typeof result.error, 'string');
        });
    });

    describe('POST /api/me/cart', () => {
        test('should add a product with a default quantity of 1', async () => {
            const {response, result} = await addToCart({productId: product.id});
            equal(response.status, 200);
            deepEqual(result, {
                items: [{product, quantity: 1}],
                total: product.price,
            });
        });

        test('should add a product with the specified quantity', async () => {
            const quantity = 2;
            const {response, result} = await addToCart({productId: product.id, quantity});
            equal(response.status, 200);
            deepEqual(result, {
                items: [{product, quantity}],
                total: product.price * quantity,
            });
        });

        test('should increase quantity when the product already exists', async () => {
            await addToCart({productId: product.id});
            const {response, result} = await addToCart({productId: product.id});
            equal(response.status, 200);
            deepEqual(result, {
                items: [{product, quantity: 2}],
                total: product.price * 2,
            });
        });

        test('should return 400 when productId is missing', async () => {
            const {response, result} = await addToCart({});
            equal(response.status, 400);
            equal(typeof result.error, 'string');
        });

        test('should return 400 for an invalid quantity', async () => {
            const {response, result} = await addToCart({productId: product.id, quantity: 0});
            equal(response.status, 400);
            equal(typeof result.error, 'string');
        });

        test('should return 404 for an unknown product', async () => {
            const {response, result} = await addToCart({productId: 'unknown'});
            equal(response.status, 404);
            equal(typeof result.error, 'string');
        });

        test('should return 409 for an unavailable product', async () => {
            await addToCart({productId: product.id});
            const {response, result} = await addToCart({productId: '11'});
            equal(response.status, 409);
            equal(typeof result.error, 'string');
            deepEqual(user.cart, [{product, quantity: 1}]);
        });
    });

    describe('PATCH /api/me/cart/:productId', () => {
        test('should update the product quantity', async () => {
            user.cart = [{product, quantity: 1}];
            const quantity = 3;
            const {response, result} = await updateCartQuantity(product.id, {quantity});
            equal(response.status, 200);
            deepEqual(result, {
                items: [{product, quantity}],
                total: product.price * quantity,
            });
        });

        test('should return 400 for an invalid quantity', async () => {
            user.cart = [{product, quantity: 1}];
            const {response, result} = await updateCartQuantity(product.id, {quantity: 0});
            equal(response.status, 400);
            equal(typeof result.error, 'string');
        });

        test('should return 400 when quantity is missing', async () => {
            user.cart = [{product, quantity: 1}];
            const {response, result} = await updateCartQuantity(product.id, {});
            equal(response.status, 400);
            equal(typeof result.error, 'string');
        });

        test('should return 404 when the product is not in the cart', async () => {
            const {response, result} = await updateCartQuantity(product.id, {quantity: 2});
            equal(response.status, 404);
            equal(typeof result.error, 'string');
        });
    });

    describe('DELETE /api/me/cart/:productId', () => {
        test('should remove the product but keep the other cart item', async () => {
            const otherProduct = products[1];
            const quantity = 1;
            user.cart = [
                {product, quantity: 2},
                {product: otherProduct, quantity},
            ];
            const token = jwt.sign({sub: user.email}, jwtSecret, {expiresIn: '1h'});
            const {response: deleteResponse, result: deleteResult} = await fetchData(`me/cart/${product.id}`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            equal(deleteResponse.status, 204);
            equal(deleteResult, '');
            const {response, result} = await getCart(token);
            equal(response.status, 200);
            deepEqual(result, {
                items: [{product: otherProduct, quantity}],
                total: otherProduct.price * quantity,
            });
        });

        test('should return 401 when the token is missing', async () => {
            const {response, result} = await fetchData(`me/cart/${product.id}`, {
                method: 'DELETE',
            });
            equal(response.status, 401);
            equal(typeof result.error, 'string');
        });

        test('should return 404 when the product is not in the cart', async () => {
            const token = jwt.sign({sub: user.email}, jwtSecret, {expiresIn: '1h'});
            const {response, result} = await fetchData(`me/cart/${product.id}`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            equal(response.status, 404);
            equal(typeof result.error, 'string');
        });
    });

    after(async () => {
        await closeServer();
    });
});
