const { MongoClient } = require('mongodb');
const path = require('path');

// Build the connection URI from either DATABASE_URL or the discrete DB_* variables.
const buildUri = () => {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  const host = process.env.DB_HOST;
  const port = process.env.DB_PORT || '27017';
  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;
  const database = process.env.DB_NAME || '';
  const authSource = process.env.DB_AUTH_SOURCE || 'admin';

  const credentials = user
    ? `${encodeURIComponent(user)}:${encodeURIComponent(password || '')}@`
    : '';

  return `mongodb://${credentials}${host}:${port}/${database}?authSource=${authSource}`;
};

// MongoDB selects the working database separately from the auth database, so resolve it explicitly.
const resolveDbName = (uri) => {
  if (process.env.DB_NAME) {
    return process.env.DB_NAME;
  }

  try {
    const pathname = new URL(uri).pathname.replace(/^\//, '');
    if (pathname) {
      return pathname;
    }
  } catch (error) {
    // Fall through to the default below.
  }

  return 'admin';
};

const buildClientOptions = () => {
  const options = {
    maxPoolSize: Number(process.env.DB_CONNECTION_LIMIT) || 10,
    serverSelectionTimeoutMS: 10000
  };

  const sslMode = (process.env.DB_SSL_MODE || 'disable').toLowerCase();

  if (sslMode !== 'disable') {
    options.tls = true;

    if (process.env.DB_SSL_CA_PATH) {
      options.tlsCAFile = path.resolve(process.cwd(), process.env.DB_SSL_CA_PATH);
    } else {
      // Allow connectivity testing even when no CA bundle is supplied.
      options.tlsAllowInvalidCertificates = true;
    }
  }

  return options;
};

const uri = buildUri();
const dbName = resolveDbName(uri);
const client = new MongoClient(uri, buildClientOptions());

let db;

const connect = async () => {
  if (db) {
    return db;
  }
  await client.connect();
  db = client.db(dbName);
  return db;
};

const getDb = () => {
  if (!db) {
    throw new Error('Database not initialized. Call connect() before using the database.');
  }
  return db;
};

const getCollection = (name) => getDb().collection(name);

const verifyConnection = async () => {
  try {
    await connect();
    await db.command({ ping: 1 });
    console.log(`MongoDB connection established successfully (database: ${dbName}).`);
  } catch (error) {
    console.error('MongoDB connection failed.', error.message);
    throw error;
  }
};

const close = async () => {
  await client.close();
  db = undefined;
};

module.exports = {
  client,
  connect,
  getDb,
  getCollection,
  verifyConnection,
  close
};
