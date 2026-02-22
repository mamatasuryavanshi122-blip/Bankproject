const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const db = require('./db');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static('public'));

app.post('/api/register', async (req, res) => {
    const { username, email, password, phone } = req.body;

    if (!username || !email || !password) {
        return res.status(400).json({ error: 'Username, email, and password are required' });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await db.query(
            `INSERT INTO KodUser (username, email, password, phone) 
       VALUES ($1, $2, $3, $4) RETURNING uid`,
            [username, email, hashedPassword, phone]
        );
        res.status(201).json({ message: 'User registered successfully', uid: result.rows[0].uid });
    } catch (error) {
        console.error('Registration error:', error);
        if (error.code === '23505') { // unique violation in pg
            return res.status(400).json({ error: 'Email already exists' });
        }
        res.status(500).json({ error: 'Registration failed' });
    }
});

app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;

    try {
        const result = await db.query('SELECT * FROM KodUser WHERE username = $1', [username]);
        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }

        const user = result.rows[0];
        const passwordMatch = await bcrypt.compare(password, user.password);

        if (!passwordMatch) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }

        // Generate JWT token
        const token = jwt.sign(
            { sub: user.username, role: user.role, uid: user.uid },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        // Calculate expiry date for DB (1 hour from now)
        const expiryDate = new Date();
        expiryDate.setHours(expiryDate.getHours() + 1);

        // Save token to DB
        await db.query(
            'INSERT INTO UserToken (token, uid, expiry) VALUES ($1, $2, $3)',
            [token, user.uid, expiryDate]
        );

        res.json({ message: 'Login successful', token });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});

app.get('/api/balance', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];

    try {
        // 1. Verify token signature and expiry
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // 2. Extract username (or uid) from token
        const uid = decoded.uid;

        // 3. Fetch balance from KodUser table
        const result = await db.query('SELECT balance FROM KodUser WHERE uid = $1', [uid]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json({ balance: result.rows[0].balance });
    } catch (error) {
        console.error('Balance check error:', error);
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'Token expired' });
        }
        res.status(401).json({ error: 'Invalid token' });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
