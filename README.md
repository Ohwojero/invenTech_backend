# InvenTech Backend

NestJS + TypeORM backend for InvenTech.

## 1) Prerequisites

- Node.js 20+
- PostgreSQL 14+

## 2) Setup

```bash
cd backend
cp .env.example .env
npm install
```

Update `.env` values for your database and JWT secrets.

## 3) Run Migrations

```bash
npm run migration:run
```

## 4) Seed Initial Admin

Optional environment variables:

- `SEED_ADMIN_EMAIL`
- `SEED_ADMIN_PASSWORD`
- `SEED_ADMIN_NAME`
- `SEED_STORE_NAME`

Run:

```bash
npm run seed:admin
```

## 5) Start API

```bash
npm run start:dev
```

Base URL: `http://localhost:4000/api`  
Swagger docs: `http://localhost:4000/api/docs`  
Health check: `http://localhost:4000/api/health`

## 6) Environment Variables

Required:

- `DB_HOST`
- `DB_PORT`
- `DB_USERNAME`
- `DB_PASSWORD`
- `DB_NAME`
- `JWT_ACCESS_SECRET`
- `JWT_ACCESS_EXPIRES`
- `JWT_REFRESH_SECRET`
- `JWT_REFRESH_EXPIRES`

Optional:

- `NODE_ENV`
- `PORT`
- `CORS_ORIGIN` (comma-separated list, e.g. `http://localhost:3000,http://localhost:3001`)
- `DB_SSL`
