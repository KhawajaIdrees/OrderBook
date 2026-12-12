const express = require('express');
const router = express.Router();
const { poolPromise, sql } = require('../db');

// GET all products
router.get('/', async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .query(`
            SELECT p.product_id, p.name, p.price, p.description, p.category_id, c.name AS category_name,
                   sp.quantity_in_stock, sp.reorder_level
            FROM Product p
            JOIN Category c ON p.category_id = c.category_id
            LEFT JOIN StockProduct sp ON sp.product_id = p.product_id
            WHERE p.owner_user_id = @owner_user_id
            `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST a new product
router.post('/', async (req, res) => {
    const { name, price, description, category_id } = req.body;
    const numericPrice = Number(price);
    if (typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ error: 'Product name is required.' });
    }
    if (!Number.isInteger(numericPrice) || numericPrice <= 0) {
        return res.status(400).json({ error: 'Price must be greater than zero.' });
    }
    const quantity = Number(req.body.quantity_in_stock ?? 0);
    const reorderLevel = Number(req.body.reorder_level ?? 5);
    if (!Number.isInteger(quantity) || quantity < 0 || !Number.isInteger(reorderLevel) || reorderLevel < 0) {
        return res.status(400).json({ error: 'Stock quantity and reorder level must be non-negative whole numbers.' });
    }
    let transaction;
    let transactionStarted = false;
    try {
        const pool = await poolPromise;
        transaction = new sql.Transaction(pool);
        await transaction.begin();
        transactionStarted = true;
        const inserted = await transaction.request()
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .input('name', sql.VarChar, name.trim())
            .input('price', sql.Int, numericPrice)
            .input('description', sql.VarChar, description)
            .input('category_id', sql.Int, category_id)
            .query(`
                INSERT INTO Product (owner_user_id, name, price, description, category_id)
                OUTPUT INSERTED.product_id
                VALUES (@owner_user_id, @name, @price, @description, @category_id)
            `);
        await transaction.request()
            .input('product_id', sql.Int, inserted.recordset[0].product_id)
            .input('quantity_in_stock', sql.Int, quantity)
            .input('reorder_level', sql.Int, reorderLevel)
            .query(`
                INSERT INTO StockProduct (product_id, quantity_in_stock, reorder_level)
                VALUES (@product_id, @quantity_in_stock, @reorder_level)
            `);
        await transaction.commit();
        transactionStarted = false;
        res.status(201).json({ message: 'Product added successfully!' });
    } catch (err) {
        if (transactionStarted) await transaction.rollback();
        if (err.number === 2627 || err.number === 2601) {
            return res.status(409).json({ error: 'A product with this name already exists.' });
        }
        res.status(500).json({ error: err.message });
    }
});

// PUT an existing product
router.put('/:id', async (req, res) => {
    const { name, price, description, category_id } = req.body;
    const numericId = Number(req.params.id);
    const numericPrice = Number(price);
    const numericCategoryId = Number(category_id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
        return res.status(400).json({ error: 'Invalid product ID.' });
    }
    if (typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ error: 'Product name is required.' });
    }
    if (!Number.isInteger(numericPrice) || numericPrice <= 0) {
        return res.status(400).json({ error: 'Price must be greater than zero.' });
    }
    if (!Number.isInteger(numericCategoryId) || numericCategoryId <= 0) {
        return res.status(400).json({ error: 'A valid category is required.' });
    }
    const quantity = Number(req.body.quantity_in_stock ?? 0);
    const reorderLevel = Number(req.body.reorder_level ?? 5);
    if (!Number.isInteger(quantity) || quantity < 0 || !Number.isInteger(reorderLevel) || reorderLevel < 0) {
        return res.status(400).json({ error: 'Stock quantity and reorder level must be non-negative whole numbers.' });
    }
    let transaction;
    let transactionStarted = false;
    try {
        const pool = await poolPromise;
        transaction = new sql.Transaction(pool);
        await transaction.begin();
        transactionStarted = true;
        const result = await transaction.request()
            .input('id', sql.Int, numericId)
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .input('name', sql.VarChar, name.trim())
            .input('price', sql.Int, numericPrice)
            .input('description', sql.VarChar, description ? description.trim() : '')
            .input('category_id', sql.Int, numericCategoryId)
            .query(`
                UPDATE Product
                SET name = @name, price = @price, description = @description, category_id = @category_id
                WHERE product_id = @id AND owner_user_id = @owner_user_id
            `);
        if (result.rowsAffected[0] === 0) {
            await transaction.rollback();
            transactionStarted = false;
            return res.status(404).json({ error: 'Product not found.' });
        }
        await transaction.request()
            .input('product_id', sql.Int, numericId)
            .input('quantity_in_stock', sql.Int, quantity)
            .input('reorder_level', sql.Int, reorderLevel)
            .query(`
                UPDATE StockProduct
                SET quantity_in_stock = @quantity_in_stock, reorder_level = @reorder_level
                WHERE product_id = @product_id;
                IF @@ROWCOUNT = 0
                    INSERT INTO StockProduct (product_id, quantity_in_stock, reorder_level)
                    VALUES (@product_id, @quantity_in_stock, @reorder_level);
            `);
        await transaction.commit();
        transactionStarted = false;
        res.json({ message: 'Product updated successfully!' });
    } catch (err) {
        if (transactionStarted) await transaction.rollback();
        if (err.number === 2627 || err.number === 2601) {
            return res.status(409).json({ error: 'A product with this name already exists.' });
        }
        res.status(500).json({ error: err.message });
    }
});

// DELETE a product
router.delete('/:id', async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('id', sql.Int, req.params.id)
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .query('DELETE FROM Product WHERE product_id = @id AND owner_user_id = @owner_user_id');
        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({ error: 'Product not found.' });
        }
        res.json({ message: 'Product deleted successfully!' });
    } catch (err) {
        if (err.number === 547) {
            return res.status(409).json({ error: 'This product cannot be deleted because it is used by an order or supply record.' });
        }
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;