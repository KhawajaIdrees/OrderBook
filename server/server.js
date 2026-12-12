const express = require('express');
const cors = require('cors');
const { poolPromise } = require('./db');
const { router: authRoutes, authRequired } = require('./routes/auth');

const app = express();

// CORS Configuration (Allow your Vercel frontend to talk to this backend)
app.use(cors({
    origin: ['https://your-frontend-url.vercel.app', 'http://localhost:5173'], // Update this later!
    credentials: true
}));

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

// Local development listener
const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'production') {
    app.listen(PORT, () => {
        console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
}

// CRITICAL FOR VERCEL:
module.exports = app;