# DBMS Project

## Project Summary
OrderBook is a full-stack order and payment manager designed for home-based sellers (such as bakers, tailors, and crafters) who currently take orders via WhatsApp and track them in a notebook. This application replaces the notebook by storing customers, products, orders, part-payments, and deliveries in a single SQL Server database. It is built as the "Online Shop" scenario from the course list and answers four key business questions: who owes money, what inventory is running low, who the best customers are, and which orders are late.

**Tech Stack:** React (Vite) | Node.js (Express) | Microsoft SQL Server (SSMS)

---

## 🚀 Setup Instructions

### 1. Database Setup
a. Open **SQL Server Management Studio (SSMS)** and connect to your `SQLEXPRESS` instance.
2. Execute the scripts in the `database/` folder **in this exact order**:
   - `01_schema.sql` (Creates all 14 tables with constraints, PKs, FKs, and ON DELETE rules)
   - `02_trigger.sql` (Creates the stock reduction trigger)
   - `03_seed.sql` (Inserts 10+ realistic rows into all main tables)
   - `04_reports.sql` (Contains the 10 required SQL report queries)

### 2. Backend Setup
1. Open a terminal and navigate to the `server` folder: 
   ```bash
   cd server
Install dependencies:

bash
npm install
Create a .env file in the server folder and add your database credentials:

env
DB_USER=your_sql_login
DB_PASSWORD=your_sql_password
DB_SERVER=localhost
DB_PORT=1433
DB_NAME=OrderBookDB
PORT=5000
Start the backend API:

bash
node server.js
3. Frontend Setup
Open a new terminal window and navigate to the client folder:

bash
cd client
Install dependencies:

bash
npm install
Start the React development server:

bash
npm run dev
Open your browser and go to http://localhost:5173.

📸 Screenshots
1. Products Form & Reusable Table
https://docs/images/products.png

2. Customers Form
https://docs/images/customers.png

3. Orders Form
https://docs/images/orders.png

4. Many-to-Many Form (Order Details)
https://docs/images/order_details.png

5. Payments Form (Weak Entity)
https://docs/images/payments.png

6. Reports Dashboard with "View SQL" Box
https://docs/images/reports.png

7. Trigger Error Handling
https://docs/images/trigger_error.png

8. ER Diagram
https://docs/images/er_diagram.png

9. EER Diagram
https://docs/images/eer_diagram.png
