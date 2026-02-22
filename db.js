const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: {
    rejectUnauthorized: false
  }
});

const initializeDatabase = async () => {
  try {
    // We are creating the database tables if they do not exist.
    await pool.query(`
      CREATE TABLE IF NOT EXISTS KodUser (
        uid SERIAL PRIMARY KEY,
        username VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        balance DECIMAL(15, 2) DEFAULT 100000.00,
        phone VARCHAR(20),
        role VARCHAR(20) DEFAULT 'Customer'
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS UserToken (
        tid SERIAL PRIMARY KEY,
        token TEXT NOT NULL,
        uid INT NOT NULL,
        expiry TIMESTAMP NOT NULL,
        FOREIGN KEY (uid) REFERENCES KodUser(uid) ON DELETE CASCADE
      );
    `);

    console.log("Database initialized and tables verified.");
  } catch (error) {
    console.error("Error initializing database:", error);
  }
};

initializeDatabase();

module.exports = pool;
