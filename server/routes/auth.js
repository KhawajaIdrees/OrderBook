const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { sql, poolPromise } = require('../db');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const JWT_SECRET = process.env.JWT_SECRET || 'orderbook-dev-secret';
const JWT_EXPIRES_IN = '7d';

let tableReady;
function ensureUsersTable() {
    if (!tableReady) {
        tableReady = (async () => {
            const pool = await poolPromise;
            await pool.request().query(`
                IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'AppUser')
                CREATE TABLE AppUser (
                    user_id INT IDENTITY(1,1) PRIMARY KEY,
                    name VARCHAR(100) NOT NULL,
                    username VARCHAR(50) UNIQUE NOT NULL,
                    email VARCHAR(255) UNIQUE NOT NULL,
                    password_hash VARCHAR(255) NULL,
                    google_id VARCHAR(255) NULL UNIQUE,
                    facebook_id VARCHAR(255) NULL UNIQUE,
                    created_at DATETIME DEFAULT GETDATE()
                )
            `);
            await pool.request().query(`
                IF COL_LENGTH('AppUser', 'username') IS NULL
                    ALTER TABLE AppUser ADD username VARCHAR(50) NULL
            `);
            await pool.request().query(`
                IF COL_LENGTH('AppUser', 'facebook_id') IS NULL
                    ALTER TABLE AppUser ADD facebook_id VARCHAR(255) NULL
            `);

            const demoHash = await bcrypt.hash('123', 10);
            await pool.request()
                .input('name', sql.VarChar, 'Idrees')
                .input('username', sql.VarChar, 'idrees')
                .input('email', sql.VarChar, 'idrees@orderbook.local')
                .input('password_hash', sql.VarChar, demoHash)
                .query(`
                    IF NOT EXISTS (SELECT 1 FROM AppUser WHERE username = 'idrees')
                    INSERT INTO AppUser (name, username, email, password_hash)
                    VALUES (@name, @username, @email, @password_hash)
                `);
        })();
    }
    return tableReady;
}

function publicUser(row) {
    return {
        user_id: row.user_id,
        name: row.name,
        username: row.username,
        email: row.email
    };
}

function signToken(user) {
    return jwt.sign(
        { user_id: user.user_id, email: user.email, name: user.name, username: user.username },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

function authRequired(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
        return res.status(401).json({ error: 'Not signed in' });
    }
    try {
        req.auth = jwt.verify(token, JWT_SECRET);
        next();
    } catch {
        return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
}

async function findUserByEmail(pool, email) {
    const result = await pool.request()
        .input('email', sql.VarChar, email)
        .query('SELECT user_id, name, username, email, password_hash, google_id, facebook_id FROM AppUser WHERE email = @email');
    return result.recordset[0] || null;
}

async function findUserByLogin(pool, login) {
    const result = await pool.request()
        .input('login', sql.VarChar, login)
        .query(`
            SELECT user_id, name, username, email, password_hash, google_id, facebook_id
            FROM AppUser
            WHERE username = @login OR email = @login
        `);
    return result.recordset[0] || null;
}

function usernameFromEmail(email, fallback) {
    const base = (email.split('@')[0] || fallback || 'user').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 40);
    return base || fallback || 'user';
}

async function uniqueUsername(pool, desired) {
    let username = desired.slice(0, 50);
    let n = 1;
    while (true) {
        const found = await pool.request()
            .input('username', sql.VarChar, username)
            .query('SELECT user_id FROM AppUser WHERE username = @username');
        if (!found.recordset[0]) return username;
        username = `${desired.slice(0, 40)}${n}`;
        n += 1;
    }
}

router.post('/register', async (req, res) => {
    try {
        await ensureUsersTable();
        const name = (req.body.name || '').trim();
        const username = (req.body.username || '').trim().toLowerCase();
        const email = (req.body.email || '').trim().toLowerCase();
        const password = req.body.password || '';

        if (!name || !username || !email || !password) {
            return res.status(400).json({ error: 'Name, username, email, and password are required' });
        }
        if (password.length < 3) {
            return res.status(400).json({ error: 'Password must be at least 3 characters' });
        }

        const pool = await poolPromise;
        const existingLogin = await findUserByLogin(pool, username);
        const existingEmail = await findUserByEmail(pool, email);
        if (existingLogin || existingEmail) {
            return res.status(400).json({ error: 'An account with this username or email already exists' });
        }

        const password_hash = await bcrypt.hash(password, 10);
        const created = await pool.request()
            .input('name', sql.VarChar, name)
            .input('username', sql.VarChar, username)
            .input('email', sql.VarChar, email)
            .input('password_hash', sql.VarChar, password_hash)
            .query(`
                INSERT INTO AppUser (name, username, email, password_hash)
                OUTPUT INSERTED.user_id, INSERTED.name, INSERTED.username, INSERTED.email
                VALUES (@name, @username, @email, @password_hash)
            `);

        const user = publicUser(created.recordset[0]);
        res.status(201).json({ token: signToken(user), user });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Error creating account' });
    }
});

router.post('/login', async (req, res) => {
    try {
        await ensureUsersTable();
        const login = (req.body.username || req.body.email || '').trim();
        const password = req.body.password || '';

        if (!login || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        const pool = await poolPromise;
        const row = await findUserByLogin(pool, login);
        if (!row || !row.password_hash) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }

        const ok = await bcrypt.compare(password, row.password_hash);
        if (!ok) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }

        const user = publicUser(row);
        res.json({ token: signToken(user), user });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Error signing in' });
    }
});

async function upsertSocialUser(pool, { providerIdColumn, providerId, email, name }) {
    const byProvider = await pool.request()
        .input('provider_id', sql.VarChar, providerId)
        .query(`SELECT user_id, name, username, email FROM AppUser WHERE ${providerIdColumn} = @provider_id`);

    if (byProvider.recordset[0]) {
        return publicUser(byProvider.recordset[0]);
    }

    const existing = email ? await findUserByEmail(pool, email) : null;
    if (existing) {
        await pool.request()
            .input('user_id', sql.Int, existing.user_id)
            .input('provider_id', sql.VarChar, providerId)
            .query(`UPDATE AppUser SET ${providerIdColumn} = @provider_id WHERE user_id = @user_id AND ${providerIdColumn} IS NULL`);
        return publicUser(existing);
    }

    const username = await uniqueUsername(pool, usernameFromEmail(email || '', name));
    const created = await pool.request()
        .input('name', sql.VarChar, name.slice(0, 100))
        .input('username', sql.VarChar, username)
        .input('email', sql.VarChar, email)
        .input('provider_id', sql.VarChar, providerId)
        .query(`
            INSERT INTO AppUser (name, username, email, ${providerIdColumn})
            OUTPUT INSERTED.user_id, INSERTED.name, INSERTED.username, INSERTED.email
            VALUES (@name, @username, @email, @provider_id)
        `);
    return publicUser(created.recordset[0]);
}

router.post('/google', async (req, res) => {
    try {
        await ensureUsersTable();
        if (!process.env.GOOGLE_CLIENT_ID) {
            return res.status(500).json({ error: 'Google sign-in is not configured' });
        }

        const credential = req.body.credential;
        if (!credential) {
            return res.status(400).json({ error: 'Google credential is required' });
        }

        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID
        });
        const payload = ticket.getPayload();
        const email = (payload.email || '').trim().toLowerCase();
        const name = (payload.name || email.split('@')[0] || 'Google user').trim();

        if (!email) {
            return res.status(400).json({ error: 'Google account did not provide an email' });
        }

        const pool = await poolPromise;
        const user = await upsertSocialUser(pool, {
            providerIdColumn: 'google_id',
            providerId: payload.sub,
            email,
            name
        });
        res.json({ token: signToken(user), user });
    } catch (err) {
        console.error(err);
        res.status(401).json({ error: 'Google sign-in failed' });
    }
});

router.post('/facebook', async (req, res) => {
    try {
        await ensureUsersTable();
        const accessToken = req.body.accessToken;
        if (!accessToken) {
            return res.status(400).json({ error: 'Facebook access token is required' });
        }

        const fbRes = await fetch(`https://graph.facebook.com/me?fields=id,name,email&access_token=${encodeURIComponent(accessToken)}`);
        const profile = await fbRes.json();
        if (!profile.id) {
            return res.status(401).json({ error: 'Facebook sign-in failed' });
        }

        const email = (profile.email || `fb_${profile.id}@facebook.local`).trim().toLowerCase();
        const name = (profile.name || 'Facebook user').trim();
        const pool = await poolPromise;
        const user = await upsertSocialUser(pool, {
            providerIdColumn: 'facebook_id',
            providerId: String(profile.id),
            email,
            name
        });
        res.json({ token: signToken(user), user });
    } catch (err) {
        console.error(err);
        res.status(401).json({ error: 'Facebook sign-in failed' });
    }
});

router.post('/forgot-password', async (req, res) => {
    try {
        await ensureUsersTable();
        const email = (req.body.email || '').trim().toLowerCase();
        const password = req.body.password || '';

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and a new password are required' });
        }
        if (password.length < 3) {
            return res.status(400).json({ error: 'Password must be at least 3 characters' });
        }

        const pool = await poolPromise;
        const row = await findUserByEmail(pool, email) || await findUserByLogin(pool, email);
        if (!row) {
            return res.status(404).json({ error: 'No account found for that email' });
        }

        const password_hash = await bcrypt.hash(password, 10);
        await pool.request()
            .input('user_id', sql.Int, row.user_id)
            .input('password_hash', sql.VarChar, password_hash)
            .query('UPDATE AppUser SET password_hash = @password_hash WHERE user_id = @user_id');

        res.json({ message: 'Password updated. You can sign in with your new password.' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Error resetting password' });
    }
});

router.get('/me', authRequired, async (req, res) => {
    try {
        await ensureUsersTable();
        const pool = await poolPromise;
        const result = await pool.request()
            .input('user_id', sql.Int, req.auth.user_id)
            .query('SELECT user_id, name, username, email FROM AppUser WHERE user_id = @user_id');

        if (!result.recordset[0]) {
            return res.status(401).json({ error: 'Account not found' });
        }
        res.json(publicUser(result.recordset[0]));
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Error loading account' });
    }
});

router.get('/providers', (_req, res) => {
    res.json({
        googleClientId: process.env.GOOGLE_CLIENT_ID || '',
        facebookAppId: process.env.FACEBOOK_APP_ID || ''
    });
});

module.exports = router;
