const express = require('express');
const router = express.Router();
const { poolPromise, sql } = require('../db');

// POST a new payment
router.post('/', async (req, res) => {
    const { order_id, amount, method } = req.body;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({ error: 'Payment amount must be greater than zero.' });
    }
    try {
        const pool = await poolPromise;
        const order = await pool.request()
            .input('order_id', sql.Int, order_id)
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .query('SELECT order_id FROM Orders WHERE order_id = @order_id AND owner_user_id = @owner_user_id');
        if (!order.recordset[0]) {
            return res.status(404).json({ error: 'Order not found.' });
        }
        
        // Auto-generate payment_no based on the order_id
        const nextPaymentNoResult = await pool.request()
            .input('order_id', sql.Int, order_id)
            .query('SELECT ISNULL(MAX(payment_no), 0) + 1 AS next_no FROM Payment WHERE order_id = @order_id');
        
        const payment_no = nextPaymentNoResult.recordset[0].next_no;

        await pool.request()
            .input('order_id', sql.Int, order_id)
            .input('payment_no', sql.Int, payment_no)
            .input('amount', sql.Decimal(10,2), numericAmount)
            .input('method', sql.VarChar, method)
            .query(`
                INSERT INTO Payment (order_id, payment_no, amount, method) 
                VALUES (@order_id, @payment_no, @amount, @method)
            `);
        res.status(201).json({ message: 'Payment recorded successfully!' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET all payments (just so we can show them in a table)
router.get('/', async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .query(`
                SELECT p.order_id, p.payment_no, p.amount, p.method, p.payment_date, c.name AS customer_name
                FROM Payment p
                JOIN Orders o ON p.order_id = o.order_id
                JOIN Customer c ON o.customer_id = c.customer_id
                WHERE o.owner_user_id = @owner_user_id
            `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.put('/:orderId/:paymentNo', async (req, res) => {
    const { amount, method } = req.body;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({ error: 'Payment amount must be greater than zero.' });
    }
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('order_id', sql.Int, req.params.orderId)
            .input('payment_no', sql.Int, req.params.paymentNo)
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .input('amount', sql.Decimal(10,2), numericAmount)
            .input('method', sql.VarChar, method)
            .query(`
                UPDATE p
                SET amount = @amount, method = @method
                FROM Payment p
                JOIN Orders o ON o.order_id = p.order_id
                WHERE p.order_id = @order_id AND p.payment_no = @payment_no
                  AND o.owner_user_id = @owner_user_id
            `);
        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({ error: 'Payment not found.' });
        }
        res.json({ message: 'Payment updated successfully!' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.delete('/:orderId/:paymentNo', async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('order_id', sql.Int, req.params.orderId)
            .input('payment_no', sql.Int, req.params.paymentNo)
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .query(`
                DELETE p
                FROM Payment p
                JOIN Orders o ON o.order_id = p.order_id
                WHERE p.order_id = @order_id AND p.payment_no = @payment_no
                  AND o.owner_user_id = @owner_user_id
            `);
        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({ error: 'Payment not found.' });
        }
        res.json({ message: 'Payment deleted successfully!' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;