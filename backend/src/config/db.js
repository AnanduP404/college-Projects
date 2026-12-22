const { Pool, types } = require('pg');
require('dotenv').config();

// Keep PostgreSQL DATE (OID 1082) as 'YYYY-MM-DD' strings to match API expectations
types.setTypeParser(1082, (val) => val);

const connectionString = process.env.DATABASE_URL;

const isLocalHost =
  connectionString &&
  (connectionString.includes('127.0.0.1') || connectionString.includes('localhost'));

const useSsl =
  process.env.DB_SSL === 'true' ||
  (process.env.DB_SSL !== 'false' && Boolean(connectionString) && !isLocalHost);

const poolConfig = connectionString
  ? {
      connectionString,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
    }
  : {
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'postgres',
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      max: 10,
    };

const pool = new Pool(poolConfig);

module.exports = pool;
