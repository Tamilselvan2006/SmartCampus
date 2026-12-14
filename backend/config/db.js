
const mysql = require('mysql2/promise');
const fs = require('fs');
require('dotenv').config();

let sslCa;

if (process.env.DB_SSL_CA) {
  sslCa = process.env.DB_SSL_CA.replace(/\\n/g, '\n');
} else if (process.env.DB_SSL_CA_PATH) {
  sslCa = fs.readFileSync(process.env.DB_SSL_CA_PATH, 'utf8');
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: {
    ca: sslCa,
    rejectUnauthorized: true
  },
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = pool;
