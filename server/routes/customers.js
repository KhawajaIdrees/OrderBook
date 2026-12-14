const express = require('express');
const router = express.Router();
const { poolPromise, sql } = require('../db');

function parsePhones(value) {
    if (value === undefined || value === null || value === '') {
        return [];
    }
    if (typeof value !== 'string') {
        return null;
    }
    const phones = value.split(',').map(phone => phone.trim()).filter(Boolean);
    if (phones.some(phone => phone.length > 20)) {
        return null;
    }
    return [...new Set(phones)];
}

// GET all customers with their phone numbers and referrer name
router.get('/', async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .query(`
                SELECT c.customer_id, c.name, c.area, c.street, c.city, c.credit_limit, c.referred_by,
                       ref.name AS referred_by_name,
                       (SELECT STRING_AGG(phone, ', ') FROM CustomerPhone WHERE customer_id = c.customer_id) AS phones
                FROM Customer c
                LEFT JOIN Customer ref ON c.referred_by = ref.customer_id
                WHERE c.owner_user_id = @owner_user_id
            `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.put('/:id', async (req, res) => {
    const { name, area, street, city, credit_limit, phone, referred_by } = req.body;
    const numericCreditLimit = Number(credit_limit || 0);
    const customerId = Number(req.params.id);
    const phones = parsePhones(phone);
    if (!Number.isInteger(customerId) || customerId <= 0) {
        return res.status(400).json({ error: 'Invalid customer ID.' });
    }
    if (!Number.isFinite(numericCreditLimit) || numericCreditLimit < 0) {
        return res.status(400).json({ error: 'Credit limit cannot be negative.' });
    }
    if (phones === null) {
        return res.status(400).json({ error: 'Enter phone numbers separated by commas; each number must be 20 characters or fewer.' });
    }
    if (referred_by && Number(referred_by) === customerId) {
        return res.status(400).json({ error: 'A customer cannot refer themselves.' });
    }
    let transaction;
    let transactionStarted = false;
    try {
        const pool = await poolPromise;
        transaction = new sql.Transaction(pool);
        await transaction.begin();
        transactionStarted = true;
        const result = await transaction.request()
            .input('id', sql.Int, customerId)
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .input('name', sql.VarChar, name)
            .input('area', sql.VarChar, area)
            .input('street', sql.VarChar, street)
            .input('city', sql.VarChar, city)
            .input('credit_limit', sql.Decimal(10,2), numericCreditLimit)
            .input('referred_by', sql.Int, referred_by ? Number(referred_by) : null)
            .query(`
                UPDATE Customer
                SET name = @name, area = @area, street = @street, city = @city, credit_limit = @credit_limit, referred_by = @referred_by
                WHERE customer_id = @id AND owner_user_id = @owner_user_id
            `);
        if (result.rowsAffected[0] === 0) {
            await transaction.rollback();
            transactionStarted = false;
            return res.status(404).json({ error: 'Customer not found.' });
        }
        await transaction.request()
            .input('id', sql.Int, customerId)
            .query('DELETE FROM CustomerPhone WHERE customer_id = @id');
        for (const phoneNumber of phones) {
            await transaction.request()
                .input('id', sql.Int, customerId)
                .input('phone', sql.VarChar(20), phoneNumber)
                .query('INSERT INTO CustomerPhone (customer_id, phone) VALUES (@id, @phone)');
        }
        await transaction.commit();
        transactionStarted = false;
        res.json({ message: 'Customer updated successfully!' });
    } catch (err) {
        if (transactionStarted) {
            await transaction.rollback();
        }
        if (err.number === 2627 || err.number === 2601) {
            return res.status(409).json({ error: 'This phone number is already in use.' });
        }
        res.status(500).json({ error: err.message });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('id', sql.Int, req.params.id)
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .query('DELETE FROM Customer WHERE customer_id = @id AND owner_user_id = @owner_user_id');
        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({ error: 'Customer not found.' });
        }
        res.json({ message: 'Customer deleted successfully!' });
    } catch (err) {
        if (err.number === 547) {
            return res.status(409).json({ error: 'This customer cannot be deleted because related records exist.' });
        }
        res.status(500).json({ error: err.message });
    }
});

// POST a new customer
router.post('/', async (req, res) => {
    const { name, area, street, city, credit_limit, phone, referred_by } = req.body;
    const numericCreditLimit = Number(credit_limit || 0);
    const phones = parsePhones(phone);
    if (!Number.isFinite(numericCreditLimit) || numericCreditLimit < 0) {
        return res.status(400).json({ error: 'Credit limit cannot be negative.' });
    }
    if (phones === null) {
        return res.status(400).json({ error: 'Enter phone numbers separated by commas; each number must be 20 characters or fewer.' });
    }
    let transaction;
    let transactionStarted = false;
    try {
        const pool = await poolPromise;
        transaction = new sql.Transaction(pool);
        await transaction.begin();
        transactionStarted = true;
        const result = await transaction.request()
            .input('name', sql.VarChar, name)
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .input('area', sql.VarChar, area)
            .input('street', sql.VarChar, street)
            .input('city', sql.VarChar, city)
            .input('credit_limit', sql.Decimal(10,2), numericCreditLimit)
            .input('referred_by', sql.Int, referred_by ? Number(referred_by) : null)
            .query(`
                INSERT INTO Customer (owner_user_id, name, area, street, city, credit_limit, referred_by)
                OUTPUT INSERTED.customer_id
                VALUES (@owner_user_id, @name, @area, @street, @city, @credit_limit, @referred_by)
            `);
            
        const newCustomerId = result.recordset[0].customer_id;

        for (const phoneNumber of phones) {
            await transaction.request()
                .input('customer_id', sql.Int, newCustomerId)
                .input('phone', sql.VarChar(20), phoneNumber)
                .query('INSERT INTO CustomerPhone (customer_id, phone) VALUES (@customer_id, @phone)');
        }

        await transaction.commit();
        transactionStarted = false;
        res.status(201).json({ message: 'Customer added successfully!', customer_id: newCustomerId });
    } catch (err) {
        if (transactionStarted) {
            await transaction.rollback();
        }
        if (err.number === 2627 || err.number === 2601) {
            return res.status(409).json({ error: 'This phone number is already in use.' });
        }
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;