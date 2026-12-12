USE OrderBookDB;
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'AppUser')
BEGIN
    CREATE TABLE AppUser (
        user_id INT IDENTITY(1,1) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        username VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NULL,
        google_id VARCHAR(255) NULL,
        facebook_id VARCHAR(255) NULL,
        store_name VARCHAR(120) NULL,
        created_at DATETIME DEFAULT GETDATE()
    );
END
GO

IF COL_LENGTH('AppUser', 'store_name') IS NULL
    ALTER TABLE AppUser ADD store_name VARCHAR(120) NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.AppUser') AND name = 'UX_AppUser_GoogleId')
    CREATE UNIQUE INDEX UX_AppUser_GoogleId ON dbo.AppUser(google_id) WHERE google_id IS NOT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.AppUser') AND name = 'UX_AppUser_FacebookId')
    CREATE UNIQUE INDEX UX_AppUser_FacebookId ON dbo.AppUser(facebook_id) WHERE facebook_id IS NOT NULL;
GO
