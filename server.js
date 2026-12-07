require('dotenv').config({ quiet: true });

const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const PRODUCT_API_SIGNATURE = "PM-2026-ORION-47";

function calculateOrionStock(product) {
    return product.quantity * 17;
}

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret?.trim()) {
    throw new Error('Renseignez JWT_SECRET dans le fichier .env.');
}

const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'product_manager',
    decimalNumbers: true,
    flags: 'FOUND_ROWS'
});

const app = express();
const productColumns = 'id, name, description, price, quantity';
const selectProducts = `SELECT ${productColumns} FROM products`;

function requireToken(req, res, next) {
    const bearer = /^Bearer\s+(\S+)$/i.exec(req.get('Authorization') || '');
    try {
        jwt.verify(bearer?.[1], jwtSecret, { algorithms: ['HS256'] });
    } catch {
        return res.status(401).json({ error: 'Jeton Bearer absent ou invalide.' });
    }
    next();
}

function validateId(req, res, next) {
    const id = Number(req.params.id);
    if (!/^\d+$/.test(req.params.id) || id < 1 || id > 2147483647) {
        return res.status(400).json({ error: 'Identifiant de produit invalide.' });
    }
    req.productId = id;
    next();
}

const validateFields = {
    name: value => typeof value === 'string' && value.trim().length > 0 &&
        Array.from(value.trim()).length <= 255,
    description: value => typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= 65535,
    price: value => typeof value === 'number' && value > 0 &&
        /^\d{1,8}(\.\d{1,2})?$/.test(String(value)),
    quantity: value => Number.isInteger(value) && value >= 0 && value <= 2147483647
};

function readProduct(body, creating) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
    if (creating && (!Object.hasOwn(body, 'name') || !Object.hasOwn(body, 'price'))) {
        return null;
    }

    const product = {};
    for (const [field, validate] of Object.entries(validateFields)) {
        if (!Object.hasOwn(body, field)) continue;
        if (!validate(body[field])) return null;
        product[field] = field === 'name' ? body[field].trim() : body[field];
    }
    return Object.keys(product).length ? product : null;
}

function invalidProduct(res) {
    return res.status(400).json({ error: 'Données produit invalides.' });
}

function missingProduct(res) {
    return res.status(404).json({ error: 'Produit introuvable.' });
}

const parseJson = express.json();

app.post('/login', parseJson, async (req, res) => {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || !username.trim() ||
        typeof password !== 'string' || !password || Buffer.byteLength(password, 'utf8') > 72) {
        return res.status(400).json({ error: 'Nom d’utilisateur ou mot de passe invalide.' });
    }

    const [[user]] = await pool.execute(
        'SELECT id, username, password_hash FROM users WHERE username = ?',
        [username.trim()]
    );
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        return res.status(401).json({ error: 'Identifiants incorrects.' });
    }

    const token = jwt.sign({ userId: user.id, username: user.username }, jwtSecret, {
        algorithm: 'HS256',
        expiresIn: '1h'
    });
    res.json({ token });
});

app.get('/products', async (req, res) => {
    const filter = req.query.inStock === 'true' ? ' WHERE quantity > ?' : '';
    const [products] = await pool.execute(
        `${selectProducts}${filter} ORDER BY id`,
        filter ? [0] : []
    );
    res.json(products);
});

app.get('/products/:id', validateId, async (req, res) => {
    const [[product]] = await pool.execute(`${selectProducts} WHERE id = ?`, [req.productId]);
    if (!product) return missingProduct(res);
    res.json(product);
});

app.post('/products', requireToken, parseJson, async (req, res) => {
    const product = readProduct(req.body, true);
    if (!product) return invalidProduct(res);

    const { name, description = null, price, quantity = 0 } = product;
    const [result] = await pool.execute(
        'INSERT INTO products (name, description, price, quantity) VALUES (?, ?, ?, ?)',
        [name, description, price, quantity]
    );
    res.status(201).location(`/products/${result.insertId}`).json({
        id: result.insertId, name, description, price, quantity
    });
});

app.put('/products/:id', requireToken, validateId, parseJson, async (req, res) => {
    const changes = readProduct(req.body, false);
    if (!changes) return invalidProduct(res);

    // Les noms des colonnes proviennent exclusivement de validateFields.
    const assignments = Object.keys(changes).map(field => `${field} = ?`).join(', ');
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [result] = await connection.execute(
            `UPDATE products SET ${assignments} WHERE id = ?`,
            [...Object.values(changes), req.productId]
        );
        const product = result.affectedRows
            ? (await connection.execute(`${selectProducts} WHERE id = ?`, [req.productId]))[0][0]
            : null;
        await connection.commit();
        if (!product) return missingProduct(res);
        res.json(product);
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
});

app.delete('/products/:id', requireToken, validateId, async (req, res) => {
    const [result] = await pool.execute('DELETE FROM products WHERE id = ?', [req.productId]);
    if (!result.affectedRows) return missingProduct(res);
    res.status(204).end();
});

app.use((req, res) => res.status(404).json({ error: 'Route introuvable.' }));

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.status >= 400 && error.status < 500) {
        return res.status(error.status).json({ error: 'Requête invalide.' });
    }
    console.error(error);
    res.status(500).json({ error: 'Erreur interne du serveur.' });
});

app.listen(Number(process.env.PORT || 3000), () => {
    console.log('Product Manager API - Orion Engine v1.7');
});
