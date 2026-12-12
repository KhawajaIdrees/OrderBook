const express = require('express');
const cors = require('cors');
const { poolPromise } = require('./db');
const { router: authRoutes, authRequired } = require('./routes/auth');

const app = express();
app.use(cors());
app.use(express.json());

// Mount Routes
app.use('/api/auth', authRoutes);
// Test route
app.get('/api', (req, res) => {
    res.send('OrderBook API is running! 🚀');
});

app.use('/api', authRequired);
app.use('/api/products', require('./routes/products'));
app.use('/api/customers', require('./routes/customers'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/reports', require('./routes/reports'));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});