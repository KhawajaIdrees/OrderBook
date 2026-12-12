const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const sql = require('mssql');

// All connection settings come from server/.env (never hardcode passwords).
const config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || 'localhost',
    database: process.env.DB_NAME || 'OrderBookDB',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

if (process.env.DB_PORT) {
    config.port = Number(process.env.DB_PORT);
} else {
    config.options.instanceName = process.env.DB_INSTANCE || 'SQLEXPRESS';
}

const poolPromise = new sql.ConnectionPool(config)
    .connect()
    .then(pool => {
        console.log('Connected to SQL Server successfully.');
        return pool;
    })
    .catch(err => {
        console.error('Failed to connect to SQL Server:', err.message);
        throw err;
    });

module.exports = { sql, poolPromise };
