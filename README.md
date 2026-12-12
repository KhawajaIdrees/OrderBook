# OrderBook

OrderBook is a full-stack store and order management application for small, home-based sellers. It provides one place to manage products, stock, customers, orders, payments, and business reports.

## Features

- **Home dashboard:** shows orders to fulfill and products at or below their reorder levels.
- **Products:** create, update, and remove products; track stocked items or mark products as made to order.
- **Customers:** maintain customer details and contact information.
- **Orders:** create and update orders, manage order items, and track delivery status.
- **Inventory:** stocked products have a quantity and reorder level. An SQL trigger deducts stock when order items are added and rejects orders that exceed available stock.
- **Payments:** record and manage payments associated with orders.
- **Reports:** ten database reports covering joins, referrals, balances, subqueries, best sellers, and low stock.
- **Store settings:** customize the store name and change the account password.
- **Demo mode:** explore a seeded sample store with one click; create an account afterward to use a separate store.
- **Authentication:** username/email and password, with optional Google and Facebook sign-in.

## Technology

- **Frontend:** React 19, Vite, React Router, Bootstrap, and Font Awesome
- **Backend:** Node.js, Express, and the `mssql` driver
- **Database:** Microsoft SQL Server
- **Authentication:** bcrypt password hashes and signed JSON Web Tokens (JWT)

## Project structure

```text
client/                 React application
  src/components/       Shared dialogs and table/action components
  src/context/          Authentication state and session handling
  src/pages/            Home, products, customers, orders, payments,
                        reports, settings, and login pages
  .env                  Optional public OAuth client IDs for Vite
server/                 Express API
  routes/               Auth, products, customers, orders, payments, reports
  db.js                 SQL Server connection pool
  server.js             API setup and route mounting
  .env                  Database and server configuration (keep private)
database/               SQL schema, trigger, seed, auth, and report scripts
```

## Requirements

- Node.js and npm
- Microsoft SQL Server and SQL Server Management Studio (SSMS)
- A SQL Server login with access to the `OrderBookDB` database

The backend uses SQL Server Authentication from `server/.env`. Enable **SQL Server and Windows Authentication mode** (Mixed Mode) and create or configure a SQL login for the app. Using Windows Authentication in SSMS alone does not verify the app's SQL login.

## Database setup

1. In SSMS, connect to your SQL Server instance and create a database named `OrderBookDB` if it does not already exist.
2. Run the scripts from the `database/` folder:
   1. `01_schema.sql` — creates the business tables.
   2. `02_trigger.sql` — adds the stock-reduction trigger.
   3. `03_seed.sql` — inserts sample products, customers, orders, and related data.
   4. `04_app_user.sql` — creates or updates the application user table.
   5. `04_reports.sql` — contains the example report queries.

**Warning:** `01_schema.sql` drops and recreates the business tables. Use it only for a fresh or disposable database; rerunning it deletes existing business data. The application also performs authentication and seller-ownership setup on its first auth request. Existing shared seed records are assigned to the demo account; new seller accounts start with their own store data.

## Configuration

Create `server/.env` with your local settings:

```env
DB_SERVER=127.0.0.1
DB_PORT=1433
DB_NAME=OrderBookDB
DB_USER=your_sql_login
DB_PASSWORD=your_sql_password
JWT_SECRET=use-a-long-random-secret
PORT=5000

# Optional social sign-in
GOOGLE_CLIENT_ID=
FACEBOOK_APP_ID=
```

Use the actual SQL Server TCP port for your instance; `1433` is only an example. When `DB_PORT` is set, `DB_INSTANCE` is ignored. If using a named instance instead of a fixed port, omit `DB_PORT` and set `DB_INSTANCE` (defaults to `SQLEXPRESS`); SQL Server Browser must be available for named-instance discovery.

Keep `.env` files and real credentials private. Configure a stable, long random `JWT_SECRET`; otherwise, server restarts invalidate existing sessions.

For social sign-in, configure the provider's application/client ID on the server and add the matching public value to `client/.env`:

```env
VITE_GOOGLE_CLIENT_ID=
VITE_FACEBOOK_APP_ID=
```

For Google sign-in, authorize the local origins `http://localhost:5173` and `http://localhost:5000` in the Google OAuth client.

## Run locally

Open two terminals from the project root.

**Terminal 1 — backend API**

```powershell
cd server
npm install
npm start
```

The API listens on `http://localhost:5000`.

**Terminal 2 — frontend**

```powershell
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to the backend.

## Login and session data

- Sign in with a username or email and password. Google and Facebook sign-in are available when configured.
- **Try demo store** opens the shared sample account, which contains 10 products, 10 customers, 10 orders, and example inventory, supplier, delivery, and payment records. Demo edits are shared; log out and create an account for your own store.
- Account records are stored in `OrderBookDB.dbo.AppUser`. Passwords are saved as bcrypt hashes in `password_hash`; the original password cannot be retrieved.
- After successful login, the client stores a signed JWT in browser local storage under `orderbook_token`. Tokens expire after seven days; logging out removes the token. Treat it like a password and never share it.
- To list account details without password hashes in SSMS:

  ```sql
  USE OrderBookDB;
  SELECT user_id, name, username, email, store_name, created_at
  FROM dbo.AppUser
  ORDER BY user_id;
  ```

## Main database entities

The schema models categories, products, stocked and made-to-order product types, suppliers and supplies, staff, customers and phone numbers, orders and order lines, deliveries, payments, price bands, and app users. Foreign keys and checks enforce relationships and valid values. Orders connect customers to products through order lines; payments and delivery records belong to orders; suppliers connect to products through supplies; customers can refer other customers.

Stocked products have `quantity_in_stock` and `reorder_level`; made-to-order products instead have a preparation time. The order-line trigger deducts stock for stocked products and rejects quantities that exceed stock. The dashboard flags stock at or below its reorder level.

## Reports included

1. Equi join — orders and customers.
2. Theta join — products and price bands.
3. Inner join — products and categories.
4. Left join — all customers and any orders.
5. Right join — all products and any order lines.
6. Full outer join — products and suppliers.
7. Self join — customer referrals.
8. Grouping and `HAVING` — customer balances.
9. Subqueries — customers without recent orders and product-category queries.
10. Best sellers and low-stock alerts.

## API overview

- `/api/auth` — registration, password login, Google/Facebook sign-in, current-user details, password changes, store settings, and provider configuration.
- `/api/products` — list, add, update, and delete products.
- `/api/customers` — list, add, update, and delete customers.
- `/api/orders` — list and manage orders, order details, and order lines.
- `/api/payments` — list, add, update, and delete order payments.
- `/api/reports` — run one of the ten named business reports.

Auth routes handle login and registration. The remaining API routes require a valid bearer token.
