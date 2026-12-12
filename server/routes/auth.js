const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const { sql, poolPromise } = require('../db');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(64).toString('hex');
if (!process.env.JWT_SECRET) {
    console.warn('JWT_SECRET is not set; active sessions will expire when the server restarts.');
}
const JWT_EXPIRES_IN = '7d';

let tableReady;
const sellerTables = ['Customer', 'Staff', 'Supplier', 'Product', 'Orders'];

async function removeSingleColumnUniqueConstraint(pool, table, column) {
    const result = await pool.request()
        .input('object_name', sql.VarChar, `dbo.${table}`)
        .input('column_name', sql.VarChar, column)
        .query(`
            SELECT TOP 1 kc.name
            FROM sys.key_constraints kc
            JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE kc.parent_object_id = OBJECT_ID(@object_name)
              AND kc.type = 'UQ'
              AND ic.key_ordinal > 0
            GROUP BY kc.name
            HAVING COUNT(*) = 1 AND MAX(c.name) = @column_name
        `);
    if (!result.recordset[0]) return;

    const constraintName = result.recordset[0].name.replace(/]/g, ']]');
    await pool.request().query(`ALTER TABLE dbo.${table} DROP CONSTRAINT [${constraintName}]`);
}

async function addSellerOwnership(pool, userId) {
    for (const table of sellerTables) {
        const tableResult = await pool.request()
            .input('table_name', sql.VarChar, `dbo.${table}`)
            .query("SELECT OBJECT_ID(@table_name, 'U') AS table_id");
        if (!tableResult.recordset[0].table_id) continue;

        await pool.request().query(`
            IF COL_LENGTH('dbo.${table}', 'owner_user_id') IS NULL
                ALTER TABLE dbo.${table} ADD owner_user_id INT NULL
        `);
        await pool.request()
            .input('user_id', sql.Int, userId)
            .query(`
                UPDATE dbo.${table}
                SET owner_user_id = @user_id
                WHERE owner_user_id IS NULL
            `);
        await pool.request().query(`
            IF EXISTS (
                SELECT 1
                FROM sys.columns
                WHERE object_id = OBJECT_ID('dbo.${table}')
                  AND name = 'owner_user_id'
                  AND is_nullable = 1
            )
                ALTER TABLE dbo.${table} ALTER COLUMN owner_user_id INT NOT NULL
        `);
        await pool.request().query(`
            IF NOT EXISTS (
                SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_${table}_AppUser'
            )
                ALTER TABLE dbo.${table}
                ADD CONSTRAINT FK_${table}_AppUser
                FOREIGN KEY (owner_user_id) REFERENCES dbo.AppUser(user_id)
        `);
    }

    await pool.request().query(`
        IF EXISTS (
            SELECT 1
            FROM sys.key_constraints kc
            JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE kc.parent_object_id = OBJECT_ID('dbo.Product')
              AND kc.type = 'UQ'
              AND c.name = 'name'
              AND (SELECT COUNT(*) FROM sys.index_columns x WHERE x.object_id = kc.parent_object_id AND x.index_id = kc.unique_index_id) = 1
        )
        BEGIN
            DECLARE @productConstraint SYSNAME;
            SELECT TOP 1 @productConstraint = kc.name
            FROM sys.key_constraints kc
            JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE kc.parent_object_id = OBJECT_ID('dbo.Product')
              AND kc.type = 'UQ'
              AND c.name = 'name'
              AND (SELECT COUNT(*) FROM sys.index_columns x WHERE x.object_id = kc.parent_object_id AND x.index_id = kc.unique_index_id) = 1;
            DECLARE @productSql NVARCHAR(300) = N'ALTER TABLE dbo.Product DROP CONSTRAINT ' + QUOTENAME(@productConstraint);
            EXEC sp_executesql @productSql;
        END;

        IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.Product') AND name = 'UX_Product_Owner_Name')
            CREATE UNIQUE INDEX UX_Product_Owner_Name ON dbo.Product(owner_user_id, name);

        IF EXISTS (
            SELECT 1
            FROM sys.key_constraints kc
            JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE kc.parent_object_id = OBJECT_ID('dbo.Staff')
              AND kc.type = 'UQ'
              AND c.name = 'username'
              AND (SELECT COUNT(*) FROM sys.index_columns x WHERE x.object_id = kc.parent_object_id AND x.index_id = kc.unique_index_id) = 1
        )
        BEGIN
            DECLARE @staffConstraint SYSNAME;
            SELECT TOP 1 @staffConstraint = kc.name
            FROM sys.key_constraints kc
            JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE kc.parent_object_id = OBJECT_ID('dbo.Staff')
              AND kc.type = 'UQ'
              AND c.name = 'username'
              AND (SELECT COUNT(*) FROM sys.index_columns x WHERE x.object_id = kc.parent_object_id AND x.index_id = kc.unique_index_id) = 1;
            DECLARE @staffSql NVARCHAR(300) = N'ALTER TABLE dbo.Staff DROP CONSTRAINT ' + QUOTENAME(@staffConstraint);
            EXEC sp_executesql @staffSql;
        END;

        IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.Staff') AND name = 'UX_Staff_Owner_Username')
            CREATE UNIQUE INDEX UX_Staff_Owner_Username ON dbo.Staff(owner_user_id, username);

        IF EXISTS (
            SELECT 1
            FROM sys.key_constraints kc
            JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE kc.parent_object_id = OBJECT_ID('dbo.CustomerPhone')
              AND kc.type = 'UQ'
              AND c.name = 'phone'
              AND (SELECT COUNT(*) FROM sys.index_columns x WHERE x.object_id = kc.parent_object_id AND x.index_id = kc.unique_index_id) = 1
        )
        BEGIN
            DECLARE @phoneConstraint SYSNAME;
            SELECT TOP 1 @phoneConstraint = kc.name
            FROM sys.key_constraints kc
            JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE kc.parent_object_id = OBJECT_ID('dbo.CustomerPhone')
              AND kc.type = 'UQ'
              AND c.name = 'phone'
              AND (SELECT COUNT(*) FROM sys.index_columns x WHERE x.object_id = kc.parent_object_id AND x.index_id = kc.unique_index_id) = 1;
            DECLARE @phoneSql NVARCHAR(300) = N'ALTER TABLE dbo.CustomerPhone DROP CONSTRAINT ' + QUOTENAME(@phoneConstraint);
            EXEC sp_executesql @phoneSql;
        END;
    `);
}

function ensureUsersTable() {
    if (!tableReady) {
        const setup = (async () => {
            const pool = await poolPromise;
            await pool.request().query(`
                IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'AppUser')
                CREATE TABLE AppUser (
                    user_id INT IDENTITY(1,1) PRIMARY KEY,
                    name VARCHAR(100) NOT NULL,
                    username VARCHAR(50) UNIQUE NOT NULL,
                    email VARCHAR(255) UNIQUE NOT NULL,
                    password_hash VARCHAR(255) NULL,
                    google_id VARCHAR(255) NULL,
                    facebook_id VARCHAR(255) NULL,
                    store_name VARCHAR(120) NULL,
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
            await pool.request().query(`
                IF COL_LENGTH('AppUser', 'store_name') IS NULL
                    ALTER TABLE AppUser ADD store_name VARCHAR(120) NULL
            `);
            await removeSingleColumnUniqueConstraint(pool, 'AppUser', 'google_id');
            await removeSingleColumnUniqueConstraint(pool, 'AppUser', 'facebook_id');
            await pool.request().query(`
                IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.AppUser') AND name = 'UX_AppUser_GoogleId')
                    CREATE UNIQUE INDEX UX_AppUser_GoogleId ON dbo.AppUser(google_id) WHERE google_id IS NOT NULL;
                IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.AppUser') AND name = 'UX_AppUser_FacebookId')
                    CREATE UNIQUE INDEX UX_AppUser_FacebookId ON dbo.AppUser(facebook_id) WHERE facebook_id IS NOT NULL;
            `);

            const demoHash = await bcrypt.hash('123', 10);
            await pool.request()
                .input('name', sql.VarChar, 'Idrees')
                .input('username', sql.VarChar, 'idrees')
                .input('email', sql.VarChar, 'idrees@orderbook.local')
                .input('password_hash', sql.VarChar, demoHash)
                .input('store_name', sql.VarChar, 'Idrees Store')
                .query(`
                    IF NOT EXISTS (SELECT 1 FROM AppUser WHERE username = 'idrees')
                    INSERT INTO AppUser (name, username, email, password_hash, store_name)
                    VALUES (@name, @username, @email, @password_hash, @store_name)
                `);
            await pool.request().query(`
                UPDATE AppUser
                SET store_name = LEFT(CONCAT(name, '''s Store'), 120)
                WHERE store_name IS NULL OR LTRIM(RTRIM(store_name)) = '';
                UPDATE AppUser
                SET store_name = 'Idrees Store'
                WHERE username = 'idrees' AND store_name = LEFT(CONCAT(name, '''s Store'), 120);
            `);
            const demoUser = await pool.request()
                .input('username', sql.VarChar, 'idrees')
                .query('SELECT user_id FROM AppUser WHERE username = @username');
            await addSellerOwnership(pool, demoUser.recordset[0].user_id);
        })();
        tableReady = setup.catch((error) => {
            tableReady = undefined;
            throw error;
        });
    }
    return tableReady;
}

function publicUser(row) {
    return {
        user_id: row.user_id,
        name: row.name,
        username: row.username,
        email: row.email,
        store_name: row.store_name
    };
}

function signToken(user) {
    return jwt.sign(
        { user_id: user.user_id, email: user.email, name: user.name, username: user.username, store_name: user.store_name },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

async function authRequired(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
        return res.status(401).json({ error: 'Not signed in' });
    }
    try {
        req.auth = jwt.verify(token, JWT_SECRET);
        await ensureUsersTable();
        const pool = await poolPromise;
        const account = await pool.request()
            .input('user_id', sql.Int, req.auth.user_id)
            .query('SELECT user_id FROM AppUser WHERE user_id = @user_id');
        if (!account.recordset[0]) {
            return res.status(401).json({ error: 'Account not found. Please sign in again.' });
        }
        return next();
    } catch (error) {
        if (error.name !== 'JsonWebTokenError' && error.name !== 'TokenExpiredError') {
            console.error(error);
            return res.status(500).json({ error: 'Could not verify account access' });
        }
        return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
}

function personalAccountRequired(req, res, next) {
    if (req.auth.username === 'idrees') {
        return res.status(403).json({ error: 'Account settings are unavailable in demo mode.' });
    }
    return next();
}

async function findUserByEmail(pool, email) {
    const result = await pool.request()
        .input('email', sql.VarChar, email)
        .query('SELECT user_id, name, username, email, password_hash, google_id, facebook_id, store_name FROM AppUser WHERE email = @email');
    return result.recordset[0] || null;
}

async function findUserByLogin(pool, login) {
    const result = await pool.request()
        .input('login', sql.VarChar, login)
        .query(`
            SELECT user_id, name, username, email, password_hash, google_id, facebook_id, store_name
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
        const storeName = (req.body.store_name || `${name}'s Store`).trim();

        if (!name || !username || !email || !password || !storeName) {
            return res.status(400).json({ error: 'Name, username, email, store name, and password are required' });
        }
        if (storeName.length > 120) {
            return res.status(400).json({ error: 'Store name must be 120 characters or fewer' });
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
            .input('store_name', sql.VarChar(120), storeName)
            .query(`
                INSERT INTO AppUser (name, username, email, password_hash, store_name)
                OUTPUT INSERTED.user_id, INSERTED.name, INSERTED.username, INSERTED.email, INSERTED.store_name
                VALUES (@name, @username, @email, @password_hash, @store_name)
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
        .query(`SELECT user_id, name, username, email, store_name FROM AppUser WHERE ${providerIdColumn} = @provider_id`);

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
    const storeName = `${name}'s Store`.slice(0, 120);
    const created = await pool.request()
        .input('name', sql.VarChar, name.slice(0, 100))
        .input('username', sql.VarChar, username)
        .input('email', sql.VarChar, email)
        .input('provider_id', sql.VarChar, providerId)
        .input('store_name', sql.VarChar(120), storeName)
        .query(`
            INSERT INTO AppUser (name, username, email, ${providerIdColumn}, store_name)
            OUTPUT INSERTED.user_id, INSERTED.name, INSERTED.username, INSERTED.email, INSERTED.store_name
            VALUES (@name, @username, @email, @provider_id, @store_name)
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

router.put('/password', authRequired, personalAccountRequired, async (req, res) => {
    try {
        const currentPassword = req.body.current_password || '';
        const newPassword = req.body.new_password || '';

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: 'Current and new passwords are required.' });
        }
        if (newPassword.length < 3) {
            return res.status(400).json({ error: 'New password must be at least 3 characters.' });
        }

        const pool = await poolPromise;
        const result = await pool.request()
            .input('user_id', sql.Int, req.auth.user_id)
            .query('SELECT password_hash FROM AppUser WHERE user_id = @user_id');
        const row = result.recordset[0];
        if (!row || !row.password_hash || !(await bcrypt.compare(currentPassword, row.password_hash))) {
            return res.status(400).json({ error: 'Current password is incorrect or password changes are unavailable for this account.' });
        }

        const password_hash = await bcrypt.hash(newPassword, 10);
        await pool.request()
            .input('user_id', sql.Int, req.auth.user_id)
            .input('password_hash', sql.VarChar, password_hash)
            .query('UPDATE AppUser SET password_hash = @password_hash WHERE user_id = @user_id');

        res.json({ message: 'Password updated successfully.' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Error updating password.' });
    }
});

router.get('/me', authRequired, async (req, res) => {
    try {
        await ensureUsersTable();
        const pool = await poolPromise;
        const result = await pool.request()
            .input('user_id', sql.Int, req.auth.user_id)
            .query('SELECT user_id, name, username, email, store_name FROM AppUser WHERE user_id = @user_id');

        if (!result.recordset[0]) {
            return res.status(401).json({ error: 'Account not found' });
        }
        res.json(publicUser(result.recordset[0]));
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Error loading account' });
    }
});

router.put('/store', authRequired, personalAccountRequired, async (req, res) => {
    try {
        const storeName = typeof req.body.store_name === 'string' ? req.body.store_name.trim() : '';
        if (!storeName || storeName.length > 120) {
            return res.status(400).json({ error: 'Enter a store name of 1 to 120 characters.' });
        }

        const pool = await poolPromise;
        const result = await pool.request()
            .input('user_id', sql.Int, req.auth.user_id)
            .input('store_name', sql.VarChar(120), storeName)
            .query(`
                UPDATE AppUser
                SET store_name = @store_name
                OUTPUT INSERTED.user_id, INSERTED.name, INSERTED.username, INSERTED.email, INSERTED.store_name
                WHERE user_id = @user_id
            `);

        if (!result.recordset[0]) {
            return res.status(404).json({ error: 'Account not found.' });
        }
        res.json({ user: publicUser(result.recordset[0]) });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Error updating store settings' });
    }
});

router.get('/providers', (_req, res) => {
    res.json({
        googleClientId: process.env.GOOGLE_CLIENT_ID || '',
        facebookAppId: process.env.FACEBOOK_APP_ID || ''
    });
});

module.exports = { router, authRequired };
