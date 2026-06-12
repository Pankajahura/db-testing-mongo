# MongoDB CRUD Connectivity Tester

Minimal Node.js + Express application that performs end-to-end CRUD calls against an existing MongoDB database. Use it to confirm that network rules, credentials, and TLS settings are correct before wiring a full application. Built to validate managed clusters such as DigitalOcean Managed Databases (MongoDB).

## 1. Project Setup (Step-by-Step)
1. **Clone or copy the project** into your test machine.
2. **Install dependencies**: `npm install`.
3. **Configure environment variables**:
  - Update the `.env` file with your real MongoDB connection values.
  - Alternatively, set a single `DATABASE_URL=mongodb+srv://user:pass@host/defaultdb?tls=true&authSource=admin` entry; it overrides the individual `DB_*` variables.
  - Keep the dummy values committed; only your local copy should carry secrets.
  - Optional: store the TLS CA file under `certs/` and point `DB_SSL_CA_PATH` to the PEM/CRT file.
4. **Start the API server**:
   - Development with live reload: `npm run dev`.
   - Production-style run: `npm start`.
5. **Ping the health endpoint** at `GET http://localhost:3000/health` to confirm the server booted.
6. **Exercise CRUD endpoints** using Postman or curl (examples below).

## 2. Folder Structure
```
mongo-db-app-test/
├─ .env (dummy placeholders only)
├─ .env.example
├─ package.json
├─ src/
│  ├─ config/db.js
│  ├─ controllers/userController.js
│  ├─ middleware/errorHandler.js
│  ├─ models/userModel.js
│  ├─ routes/userRoutes.js
│  └─ server.js
└─ README.md
```
- `server.js`: Express entry point that loads env vars, attaches middleware, and boots the HTTP listener after verifying MongoDB connectivity.
- `config/db.js`: Centralized `mongodb` `MongoClient` configuration, including optional TLS handling and database selection.
- `models/`: Collection-based document operations against the `users` collection.
- `controllers/`: HTTP-friendly wrappers that validate payloads, invoke models, and return status codes.
- `routes/`: Express router mounting CRUD endpoints under `/api/users`.
- `middleware/errorHandler.js`: Consistent JSON error responses for failed database calls or validation issues.

## 3. Database Connection Logic
- Located in `src/config/db.js`.
- Accepts either discrete `DB_HOST`/`DB_USER`/etc. variables **or** a single `DATABASE_URL`; the connection string takes precedence. From the discrete variables it builds a `mongodb://user:pass@host:port/db?authSource=...` URI.
- Uses the official `mongodb` driver `MongoClient` with a connection pool (`maxPoolSize`) and a `serverSelectionTimeoutMS` so an unreachable cluster fails fast instead of hanging.
- MongoDB authenticates against one database (`DB_AUTH_SOURCE`, usually `admin`) but reads/writes another (`DB_NAME`); both are resolved explicitly.
- The `verifyConnection()` helper runs `client.connect()` + a `{ ping: 1 }` command during startup, logging success or throwing to stop the server if credentials/network are invalid.
- TLS:
  - Set `DB_SSL_MODE=require` (or include `tls=true` in the connection string) to enable TLS. Any value other than `disable` enables TLS.
  - Provide `DB_SSL_CA_PATH` if your provider mandates CA verification; it is passed as `tlsCAFile`. Without a CA path the client falls back to `tlsAllowInvalidCertificates: true` so that you can at least test connectivity.

**Connection string example**

```
DATABASE_URL="mongodb+srv://doadmin:p%40ssw0rd@db-mongodb-nyc1-12345.mongo.ondigitalocean.com/defaultdb?tls=true&authSource=admin&replicaSet=db-mongodb-nyc1-12345"
DB_SSL_CA_PATH=./certs/ca-certificate.crt
```

Remember to URL-encode special characters in the username/password portion.

## 4. Sample `users` Collection
MongoDB creates collections on first write, so no schema is required. To mirror the relational testers' unique-email behaviour, create a unique index once:
```js
// From mongosh, connected to your target database:
db.users.createIndex({ email: 1 }, { unique: true })
```
Each document looks like:
```json
{
  "_id": "ObjectId",
  "name": "Test User",
  "email": "test@example.com",
  "created_at": "2026-06-12T00:00:00.000Z"
}
```
The API returns `_id` as the string field `id`.

## 5. CRUD Implementation
- All data access lives in `src/models/userModel.js` via the native driver's collection API.
- `createUser`: `insertOne` with a server-side `created_at` timestamp, returning the persisted document.
- `getUsers`: `find().sort({ created_at: -1 })` over all documents.
- `getUserById`: `findOne` by `_id` (string ids are validated and converted to `ObjectId`).
- `updateUser`: `findOneAndUpdate` with `$set` of the provided fields, returning the updated document.
- `deleteUser`: `deleteOne` by `_id`, returning whether a document was removed (`deletedCount`).
- Invalid `_id` strings are rejected with a `400` before hitting the database.

## 6. API Reference & Test Calls
Base URL defaults to `http://localhost:3000/api/users`. Note that `:id` is a 24-character MongoDB ObjectId.

| Action | Method & URL | Sample curl |
| --- | --- | --- |
| Create | `POST /api/users` | `curl -X POST http://localhost:3000/api/users -H "Content-Type: application/json" -d '{"name":"Test User","email":"test@example.com"}'` |
| Read all | `GET /api/users` | `curl http://localhost:3000/api/users` |
| Read by id | `GET /api/users/:id` | `curl http://localhost:3000/api/users/507f1f77bcf86cd799439011` |
| Update | `PUT /api/users/:id` | `curl -X PUT http://localhost:3000/api/users/507f1f77bcf86cd799439011 -H "Content-Type: application/json" -d '{"name":"Updated User"}'` |
| Delete | `DELETE /api/users/:id` | `curl -X DELETE http://localhost:3000/api/users/507f1f77bcf86cd799439011` |

**Postman workflow**
1. Import the requests manually or via a collection.
2. Set `{{baseUrl}}` environment variable to `http://localhost:3000`.
3. For TLS-enabled databases, confirm your CA cert path is configured before starting the server.
4. Send each CRUD request in order (POST → GET all → GET by ID → PUT → DELETE) and inspect HTTP status codes plus JSON bodies. Copy the `id` returned by POST into the later requests.

## 7. Error Handling & Logging
- Connection failures throw during startup and stop the server, so you immediately know if credentials or firewall rules are wrong.
- Controller-level validation returns `400` when mandatory fields are missing, `400` for malformed ids, and `404` when records do not exist.
- The error middleware (`src/middleware/errorHandler.js`) maps the MongoDB duplicate-key error (`11000`) to a `409` and includes stack traces outside production to aid debugging.

## 8. Next Steps
- Swap the dummy `.env` values with your secrets locally (never commit real credentials).
- Adjust the `users` collection or create new models/routes to test other collections.
- Integrate the API into automated health checks or CI smoke tests as needed.
