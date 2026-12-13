const express = require('express');
const router = express.Router();
const { poolPromise, sql } = require('../db');

async function runReport(req, res, query, report) {
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('owner_user_id', sql.Int, req.auth.user_id)
            .query(query);
        res.json({ ...report, rows: result.recordset });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Could not load report.' });
    }
}

router.get('/equi-join', (req, res) => runReport(req, res, `
    SELECT o.order_id, c.name AS customer_name, o.order_date, o.status
    FROM Orders o
    JOIN Customer c ON o.customer_id = c.customer_id
    WHERE o.owner_user_id = @owner_user_id
`, {
    title: 'Orders with Customer Names',
    sql: 'SELECT o.order_id, c.name AS customer_name... FROM Orders o JOIN Customer c ON o.customer_id = c.customer_id'
}));

router.get('/theta-join', (req, res) => runReport(req, res, `
    SELECT p.name AS product_name, p.price, pb.band_name
    FROM Product p
    JOIN PriceBand pb ON p.price BETWEEN pb.min_price AND pb.max_price
    WHERE p.owner_user_id = @owner_user_id
    ORDER BY p.price
`, {
    title: 'Products by Price Band (Theta Join)',
    sql: 'SELECT p.name, p.price, pb.band_name FROM Product p JOIN PriceBand pb ON p.price BETWEEN pb.min_price AND pb.max_price'
}));

router.get('/natural-join', (req, res) => runReport(req, res, `
    SELECT p.name AS product_name, c.name AS category_name
    FROM Product p
    JOIN Category c ON p.category_id = c.category_id
    WHERE p.owner_user_id = @owner_user_id
`, {
    title: 'Products with Categories (Inner Equi-Join)',
    sql: 'SELECT p.name, c.name FROM Product p JOIN Category c ON p.category_id = c.category_id'
}));

router.get('/left-join', (req, res) => runReport(req, res, `
    SELECT c.name AS customer_name, o.order_id
    FROM Customer c
    LEFT JOIN Orders o ON c.customer_id = o.customer_id AND o.owner_user_id = @owner_user_id
    WHERE c.owner_user_id = @owner_user_id
`, {
    title: 'All Customers (Left Join)',
    sql: 'SELECT c.name, o.order_id FROM Customer c LEFT JOIN Orders o ON c.customer_id = o.customer_id'
}));

router.get('/right-join', (req, res) => runReport(req, res, `
    SELECT p.name AS product_name, ol.order_id
    FROM OrderLine ol
    RIGHT JOIN Product p ON ol.product_id = p.product_id
    WHERE p.owner_user_id = @owner_user_id
`, {
    title: 'All Products (Right Join)',
    sql: 'SELECT p.name, ol.order_id FROM OrderLine ol RIGHT JOIN Product p ON ol.product_id = p.product_id'
}));

router.get('/full-join', (req, res) => runReport(req, res, `
    SELECT p.name AS product_name, s.name AS supplier_name
    FROM (SELECT product_id, name FROM Product WHERE owner_user_id = @owner_user_id) p
    FULL OUTER JOIN (
        SELECT sp.product_id, sp.supplier_id
        FROM Supply sp
        JOIN Product p ON p.product_id = sp.product_id
        JOIN Supplier s ON s.supplier_id = sp.supplier_id
        WHERE p.owner_user_id = @owner_user_id AND s.owner_user_id = @owner_user_id
    ) sp ON p.product_id = sp.product_id
    FULL OUTER JOIN (
        SELECT supplier_id, name FROM Supplier WHERE owner_user_id = @owner_user_id
    ) s ON sp.supplier_id = s.supplier_id
`, {
    title: 'Products and Suppliers (Full Outer Join)',
    sql: 'SELECT p.name, s.name FROM Product p FULL OUTER JOIN Supply sp ON p.product_id = sp.product_id FULL OUTER JOIN Supplier s ON sp.supplier_id = s.supplier_id'
}));

router.get('/self-join', (req, res) => runReport(req, res, `
    SELECT referrer.name AS referrer_name, referred.name AS referred_name
    FROM Customer referrer
    JOIN Customer referred ON referrer.customer_id = referred.referred_by
    WHERE referrer.owner_user_id = @owner_user_id
      AND referred.owner_user_id = @owner_user_id
`, {
    title: 'Customer Referrals (Self Join)',
    sql: 'SELECT referrer.name, referred.name FROM Customer referrer JOIN Customer referred ON referrer.customer_id = referred.referred_by'
}));

router.get('/high-balance', (req, res) => runReport(req, res, `
    WITH OrderTotals AS (
        SELECT ol.order_id, SUM(ol.quantity * ol.unit_price) AS order_total
        FROM OrderLine ol
        JOIN Orders owned_order ON owned_order.order_id = ol.order_id
        WHERE owned_order.owner_user_id = @owner_user_id
        GROUP BY ol.order_id
    ),
    PaymentTotals AS (
        SELECT p.order_id, SUM(p.amount) AS total_paid
        FROM Payment p
        JOIN Orders owned_order ON owned_order.order_id = p.order_id
        WHERE owned_order.owner_user_id = @owner_user_id
        GROUP BY p.order_id
    )
    SELECT c.name AS customer_name,
           SUM(ot.order_total) - ISNULL(SUM(pt.total_paid), 0) AS balance_due
    FROM Customer c
    JOIN Orders o ON c.customer_id = o.customer_id
    JOIN OrderTotals ot ON o.order_id = ot.order_id
    LEFT JOIN PaymentTotals pt ON o.order_id = pt.order_id
    WHERE c.owner_user_id = @owner_user_id AND o.owner_user_id = @owner_user_id
    GROUP BY c.customer_id, c.name
    HAVING SUM(ot.order_total) - ISNULL(SUM(pt.total_paid), 0) > 1000
`, {
    title: 'High Unpaid Balances (GROUP BY with HAVING)',
    sql: 'WITH OrderTotals AS (SELECT order_id, SUM(quantity * unit_price) AS order_total FROM OrderLine GROUP BY order_id), PaymentTotals AS (SELECT order_id, SUM(amount) AS total_paid FROM Payment GROUP BY order_id) SELECT c.name, SUM(ot.order_total) - ISNULL(SUM(pt.total_paid), 0) AS balance_due FROM Customer c JOIN Orders o ON c.customer_id = o.customer_id JOIN OrderTotals ot ON o.order_id = ot.order_id LEFT JOIN PaymentTotals pt ON o.order_id = pt.order_id GROUP BY c.customer_id, c.name HAVING SUM(ot.order_total) - ISNULL(SUM(pt.total_paid), 0) > 1000'
}));

router.get('/subquery', (req, res) => runReport(req, res, `
    SELECT c.name
    FROM Customer c
    WHERE c.owner_user_id = @owner_user_id
      AND NOT EXISTS (
          SELECT 1 FROM Orders o
          WHERE o.customer_id = c.customer_id
            AND o.owner_user_id = @owner_user_id
            AND o.order_date >= DATEADD(day, -30, GETDATE())
      )
`, {
    title: 'Customers with No Recent Orders (Subquery)',
    sql: 'SELECT c.name FROM Customer c WHERE NOT EXISTS (SELECT 1 FROM Orders o WHERE o.customer_id = c.customer_id AND o.order_date >= DATEADD(day, -30, GETDATE()))'
}));

router.get('/best-sellers', (req, res) => runReport(req, res, `
    SELECT TOP 5 p.name AS product_name, SUM(ol.quantity) AS total_sold
    FROM Product p
    JOIN OrderLine ol ON p.product_id = ol.product_id
    JOIN Orders o ON o.order_id = ol.order_id
    WHERE p.owner_user_id = @owner_user_id AND o.owner_user_id = @owner_user_id
    GROUP BY p.product_id, p.name
    ORDER BY total_sold DESC
`, {
    title: 'Top 5 Best Sellers',
    sql: 'SELECT TOP 5 p.name, SUM(ol.quantity) AS total_sold FROM Product p JOIN OrderLine ol ON p.product_id = ol.product_id GROUP BY p.product_id, p.name ORDER BY total_sold DESC'
}));

module.exports = router;
