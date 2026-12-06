import express from 'express';
import jwt from 'jsonwebtoken';
import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import {Scalar} from '@scalar/express-api-reference';
import {authenticateToken, errorHandler} from './middleware.js';
import {brands, products, users} from './data.js';

const app = express();
const openapi = parse(readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8'));

app.use(express.json());

app.use(
    '/docs',
    Scalar({
        content: openapi,
        hiddenClients: true,
        theme: 'saturn',
        authentication: {
            preferredSecurityScheme: 'bearerAuth',
        },
    }),
);

app.get('/api/brands', (_request, response) => {
    response.status(200).json(brands);
});

app.get('/api/brands/:id/products', (request, response) => {
    const brand = brands.find(item => item.id === request.params.id);
    if (!brand) return response.status(404).json({error: 'Brand not found.'});
    const brandProducts = products.filter(product => product.categoryId === brand.id);
    response.status(200).json(brandProducts);
});

app.get('/api/products', (request, response) => {
    const query = request.query.q;
    if (query !== undefined && typeof query !== 'string') return response.status(400).json({error: 'The q parameter must be a single string.'});
    const search = query?.trim().toLowerCase();
    if (!search) return response.status(200).json(products);
    const searchProducts = products.filter(product => {
        const brand = brands.find(item => item.id === product.categoryId);
        return (
            product.name.toLowerCase().includes(search) ||
            product.description.toLowerCase().includes(search) ||
            brand?.name.toLowerCase().includes(search)
        );
    });
    response.status(200).json(searchProducts);
});

app.post('/api/login', (request, response) => {
    const {email, password} = request.body ?? {};
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
        return response.status(400).json({error: 'A valid email address is required.'});
    if (typeof password !== 'string' || password.length === 0) return response.status(400).json({error: 'Password is required.'});
    const user = users.find(item => item.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || user.login.password !== password) return response.status(401).json({error: 'Invalid email or password.'});
    const token = jwt.sign({sub: user.email}, process.env.JWT_SECRET, {expiresIn: '1h'});
    response.status(200).json({token});
});

app.get('/api/me/cart', authenticateToken, (request, response) => {
    const items = request.user.cart;
    const total = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    response.status(200).json({items, total});
});

app.post('/api/me/cart', authenticateToken, (request, response) => {
    const {productId, quantity = 1} = request.body ?? {};
    if (typeof productId !== 'string' || !productId.trim()) return response.status(400).json({error: 'Product ID is required.'});
    if (!Number.isInteger(quantity) || quantity < 1) return response.status(400).json({error: 'Quantity must be a positive integer.'});
    const product = products.find(item => item.id === productId.trim());
    if (!product) return response.status(404).json({error: 'No product found.'});
    if (!product.available) return response.status(409).json({error: 'Product is currently unavailable.'});
    const items = request.user.cart;
    const cartItem = items.find(item => item.product.id === product.id);
    if (cartItem) cartItem.quantity += quantity;
    else items.push({product, quantity});
    const total = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    response.status(200).json({items, total});
});

app.patch('/api/me/cart/:productId', authenticateToken, (request, response) => {
    const {quantity} = request.body ?? {};
    if (!Number.isInteger(quantity) || quantity < 1) return response.status(400).json({error: 'Quantity must be a positive integer.'});
    const items = request.user.cart;
    const cartItem = items.find(item => item.product.id === request.params.productId);
    if (!cartItem) return response.status(404).json({error: 'Product not found in the cart.'});
    cartItem.quantity = quantity;
    const total = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    response.status(200).json({items, total});
});

app.delete('/api/me/cart/:productId', authenticateToken, (request, response) => {
    const items = request.user.cart;
    const itemIndex = items.findIndex(item => item.product.id === request.params.productId);
    if (itemIndex === -1) return response.status(404).json({error: 'Product not found in the cart.'});
    items.splice(itemIndex, 1);
    response.status(204).end();
});

app.use('/api', (_request, response) => {
    response.status(404).json({error: 'API endpoint not found.'});
});

app.use(errorHandler);

export default app;
