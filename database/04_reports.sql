USE OrderBookDB;
GO

-- ==========================================
-- Report 1: Equi Join
-- ==========================================
SELECT o.order_id, c.name AS customer_name, o.order_date, o.status
FROM Orders o
JOIN Customer c ON o.customer_id = c.customer_id;

-- ==========================================
-- Report 2: Theta Join
-- ==========================================
SELECT p.name AS product_name, p.price, pb.band_name
FROM Product p
JOIN PriceBand pb ON p.price BETWEEN pb.min_price AND pb.max_price
ORDER BY p.price;

-- ==========================================
-- Report 3: Inner Equi-Join
-- ==========================================
SELECT p.name AS product_name, c.name AS category_name
FROM Product p
JOIN Category c ON p.category_id = c.category_id;

-- ==========================================
-- Report 4: Left Join
-- ==========================================
SELECT c.name AS customer_name, o.order_id
FROM Customer c
LEFT JOIN Orders o ON c.customer_id = o.customer_id;

-- ==========================================
-- Report 5: Right Join
-- ==========================================
SELECT p.name AS product_name, ol.order_id
FROM OrderLine ol
RIGHT JOIN Product p ON ol.product_id = p.product_id;

-- ==========================================
-- Report 6: Full Outer Join
-- ==========================================
SELECT p.name AS product_name, s.name AS supplier_name
FROM Product p
FULL OUTER JOIN Supply sp ON p.product_id = sp.product_id
FULL OUTER JOIN Supplier s ON sp.supplier_id = s.supplier_id;

-- ==========================================
-- Report 7: Self Join
-- ==========================================
SELECT 
    referrer.name AS referrer_name, 
    referred.name AS referred_name
FROM Customer referrer
JOIN Customer referred ON referrer.customer_id = referred.referred_by;

-- ==========================================
-- Report 8: GROUP BY with HAVING
-- ==========================================
;WITH OrderTotals AS (
    SELECT order_id, SUM(quantity * unit_price) AS order_total
    FROM OrderLine
    GROUP BY order_id
),
PaymentTotals AS (
    SELECT order_id, SUM(amount) AS total_paid
    FROM Payment
    GROUP BY order_id
)
SELECT 
    c.name AS customer_name,
    SUM(ot.order_total) AS total_order_value,
    ISNULL(SUM(pt.total_paid), 0) AS total_paid,
    SUM(ot.order_total) - ISNULL(SUM(pt.total_paid), 0) AS balance_due
FROM Customer c
JOIN Orders o ON c.customer_id = o.customer_id
JOIN OrderTotals ot ON o.order_id = ot.order_id
LEFT JOIN PaymentTotals pt ON o.order_id = pt.order_id
GROUP BY c.customer_id, c.name
HAVING SUM(ot.order_total) - ISNULL(SUM(pt.total_paid), 0) > 1000;

-- ==========================================
-- Report 9: Subqueries
-- ==========================================
-- 9a. NOT EXISTS
SELECT c.name 
FROM Customer c
WHERE NOT EXISTS (
    SELECT 1 FROM Orders o 
    WHERE o.customer_id = c.customer_id 
    AND o.order_date >= DATEADD(day, -30, GETDATE())
);

-- 9b. IN
SELECT name 
FROM Customer 
WHERE customer_id IN (
    SELECT o.customer_id 
    FROM Orders o
    JOIN OrderLine ol ON o.order_id = ol.order_id
    JOIN Product p ON ol.product_id = p.product_id
    JOIN Category c ON p.category_id = c.category_id
    WHERE c.name = 'Cakes'
);

-- 9c. Correlated Subquery
SELECT o.order_id, o.customer_id
FROM Orders o
WHERE (SELECT SUM(quantity * unit_price) FROM OrderLine WHERE order_id = o.order_id) > 
      (SELECT AVG(order_total) FROM (
          SELECT SUM(quantity * unit_price) AS order_total 
          FROM OrderLine ol2 
          JOIN Orders o2 ON ol2.order_id = o2.order_id
          WHERE o2.customer_id = o.customer_id
          GROUP BY o2.order_id
      ) AS customer_avg);

-- ==========================================
-- Report 10: Best Sellers and Low-Stock Alerts
-- ==========================================
-- 10a. Best Sellers
SELECT TOP 5 p.name AS product_name, SUM(ol.quantity) AS total_sold
FROM Product p
JOIN OrderLine ol ON p.product_id = ol.product_id
GROUP BY p.product_id, p.name
ORDER BY total_sold DESC;

-- 10b. Low Stock Alerts
SELECT p.name AS product_name, sp.quantity_in_stock, sp.reorder_level
FROM Product p
JOIN StockProduct sp ON p.product_id = sp.product_id
WHERE sp.quantity_in_stock <= sp.reorder_level;
GO