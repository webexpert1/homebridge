# HomeBridge API

Backend API for HomeBridge — a remittance platform that lets users in the UK send money to family in Nigeria. Built with NestJS, Prisma, PostgreSQL, and Redis.

---

## Tech Stack

- **Framework**: NestJS 11
- **Database**: PostgreSQL via Prisma ORM
- **Cache / Queue**: Redis (BullMQ for email queues, cache-manager for response caching)
- **Auth**: JWT (access + refresh tokens), bcrypt password hashing
- **Payments**: Flutterwave or Paystack (switchable via env)
- **Email**: Nodemailer (SMTP)
- **API Docs**: Swagger at `/api/docs`

---

## Prerequisites

- Node.js >= 18
- Docker Desktop (for Postgres + Redis)

---

## Local Setup

### 1. Clone and install

```bash
git clone <repo-url>
cd homebridge-api
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Open `.env` and set at minimum:

```env
DB_PASS=change_me                          # must match docker-compose
JWT_SECRET=any-long-random-string
JWT_REFRESH_SECRET=another-long-random-string

# Use mock providers — no external API keys needed for local dev
PAYMENT_PROVIDER_NAME=mock
TRANSFER_PROVIDER_NAME=mock
BENEFICIARY_VERIFICATION_PROVIDER_NAME=mock
```

All other values have safe defaults in `.env.example`.

### 3. Start Docker services

Starts Postgres (port 5433) and Redis (port 6379):

```bash
docker compose up -d
```

Verify both containers are running:

```bash
docker compose ps
```

### 4. Run database migrations

Applies all migrations in `prisma/migrations/` in order:

```bash
npx prisma migrate deploy
```

> **First time only.** On subsequent runs, only new migrations are applied.

To generate the Prisma client after any schema change:

```bash
npx prisma generate
```

### 5. Seed the database

Creates two local accounts and a pre-verified beneficiary:

```bash
npm run db:seed
```

Seeded credentials:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@homebridge.local` | `Admin1234!` |
| User | `user@homebridge.local` | `User1234!` |

### 6. Start the API

```bash
npm run start:dev
```

The API will be available at `http://localhost:3000/api/v1`.  
Swagger docs at `http://localhost:3000/api/docs`.

---

## Stopping and resetting

```bash
# Stop containers (data is preserved in the postgres_data volume)
docker compose down

# Stop and wipe all data (full reset)
docker compose down -v
```

After a full reset, re-run steps 4 and 5.

---

## Common database tasks

```bash
# Create a new migration after editing schema.prisma
npx prisma migrate dev --name describe_your_change

# Apply pending migrations (CI / production)
npx prisma migrate deploy

# Push schema without a migration file (quick prototyping only)
npx prisma db push

# Open Prisma Studio GUI
npx prisma studio

# Re-run seed
npm run db:seed
```

---

## Environment Variables

| Variable | Description |
|---|---|
| `NODE_ENV` | `development` or `production` |
| `PORT` | Server port (default `3000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_HOST` | Redis host |
| `REDIS_PORT` | Redis port |
| `JWT_SECRET` | Access token signing secret |
| `JWT_EXPIRES_IN` | Access token TTL (e.g. `15m`) |
| `JWT_REFRESH_SECRET` | Refresh token signing secret |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token TTL (e.g. `7d`) |
| `APP_URL` | Base URL used in email links |
| `SMTP_HOST` | SMTP server host |
| `SMTP_PORT` | SMTP server port |
| `SMTP_USER` | SMTP username |
| `SMTP_PASSWORD` | SMTP password |
| `EMAIL_FROM` | Sender email address |
| `EMAIL_FROM_NAME` | Sender display name |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave secret key |
| `FLUTTERWAVE_PUBLIC_KEY` | Flutterwave public key |
| `FLUTTERWAVE_ENCRYPTION_KEY` | Flutterwave encryption key |
| `PAYSTACK_SECRET_KEY` | Paystack secret key |
| `PAYSTACK_BASE_URL` | Paystack base URL |
| `PAYMENT_CALLBACK_URL` | URL Flutterwave/Paystack redirects to after payment |
| `PAYMENT_PROVIDER_NAME` | `flutterwave` \| `paystack` \| `mock` |
| `TRANSFER_PROVIDER_NAME` | `flutterwave` \| `paystack` \| `mock` |
| `BENEFICIARY_VERIFICATION_PROVIDER_NAME` | `flutterwave` \| `paystack` \| `mock` |

---

## Provider Selection

All three external integrations are independently switchable via environment variables — no code changes required:

```env
# Use Flutterwave for everything
PAYMENT_PROVIDER_NAME=flutterwave
TRANSFER_PROVIDER_NAME=flutterwave
BENEFICIARY_VERIFICATION_PROVIDER_NAME=flutterwave

# Use mock providers for local development
PAYMENT_PROVIDER_NAME=mock
TRANSFER_PROVIDER_NAME=mock
BENEFICIARY_VERIFICATION_PROVIDER_NAME=mock
```

---

## API Modules

| Module | Base Path | Description |
|---|---|---|
| Auth | `/api/v1/auth` | Register, login, logout, token refresh, email verification, password reset |
| Users | `/api/v1/users` | User profile |
| Banks | `/api/v1/banks` | List supported Nigerian banks |
| Beneficiaries | `/api/v1/beneficiaries` | Manage and verify recipient bank accounts |
| Quotes | `/api/v1/quotes` | Generate exchange rate quotes (10 min TTL) |
| Transfers | `/api/v1/transfers` | Create transfers, trigger payouts |
| Payments | `/api/v1/payments` | Initialize and verify payments |
| Transactions | `/api/v1/transactions` | Transaction history and audit trail |
| Webhooks | `/api/v1/webhooks` | Flutterwave / Paystack webhook handlers |
| Reconciliation | `/api/v1/reconciliation` | Admin reconciliation runs and issue resolution |
| Audit | `/api/v1/audit` | Audit log per transaction |
| Testing | `/api/v1/testing` | Dev-only simulation endpoints (not available in production) |

---

## Transfer Flow

```
POST /quotes              → create quote (10 min expiry)
POST /beneficiaries       → add recipient
POST /beneficiaries/:id/verify → verify bank account with provider
POST /transfers           → create transaction (status: PAYMENT_PENDING)
POST /payments/initialize → get payment URL from provider
  → user completes payment on provider page
GET  /payments/callback   → provider redirects here after payment
  → payment marked SUCCESS
  → payout fired automatically
  → transaction → TRANSFER_PENDING → COMPLETED
```

---

## Development Simulation Endpoints

Available only when `NODE_ENV !== production`:

```
POST /api/v1/testing/transfers/:transactionId/simulate-success
POST /api/v1/testing/transfers/:transactionId/simulate-failure
```

Use these to simulate payout outcomes without a real provider.

---

## Exchange Rates (Development)

Fixed rates used in development via `FixedExchangeRateProvider`:

| Pair | Rate |
|---|---|
| GBP → NGN | 2010.00 |
| USD → NGN | 1500.00 |
| EUR → NGN | 1750.00 |
| NGN → NGN | 1.00 |

---

## Scripts

```bash
npm run start:dev     # Start with hot reload
npm run build         # Compile TypeScript
npm run start:prod    # Run compiled output
npm run lint          # Lint and auto-fix
npm run test          # Unit tests
npm run test:cov      # Unit tests with coverage
npm run test:e2e      # End-to-end tests
npm run db:seed       # Seed the database with dev accounts
```

---

## Database

```bash
npx prisma migrate dev --name <name>  # Create a new migration
npx prisma migrate deploy             # Apply pending migrations
npx prisma db push                    # Push schema (no migration file)
npx prisma studio                     # Open Prisma Studio GUI
npx prisma generate                   # Regenerate Prisma client
```
