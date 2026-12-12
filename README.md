# DBMS_Project

## Server database connection

The server reads its SQL Server settings from `server/.env`. Configure these values:

```env
DB_SERVER=localhost
DB_NAME=OrderBookDB
DB_USER=your_sql_login
DB_PASSWORD=your_sql_password
JWT_SECRET=replace-with-a-long-random-string
GOOGLE_CLIENT_ID=your_google_oauth_client_id
```

Email/password login is stored in the `AppUser` table (created automatically on first use). Google sign-in uses the same table.

For Google login, create an OAuth 2.0 Web client ID in Google Cloud Console, add authorized JavaScript origins `http://localhost:5173` and `http://localhost:5000`, then put the client ID in `GOOGLE_CLIENT_ID`. Optionally copy it to `client/.env` as `VITE_GOOGLE_CLIENT_ID`.

By default, the server connects to the `SQLEXPRESS` named instance. Named-instance
discovery requires SQL Server Browser to be running and reachable. If that is not
available, enable TCP/IP for the SQL Server instance, assign it a static TCP port,
restart the SQL Server service, and specify that port instead:

```env
DB_SERVER=localhost
DB_PORT=1433
```

Use the actual port configured for your instance; `1433` is only an example. When
`DB_PORT` is set, `DB_INSTANCE` is not used.