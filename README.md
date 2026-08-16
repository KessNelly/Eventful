# 🎟️ Eventful API

**Eventful is more than just a ticketing platform; it’s your passport to a world of unforgettable moments.**

From pulsating concerts to captivating theater performances, and thrilling sports events to enlightening cultural gatherings — Eventful powers the entire ticketing lifecycle.

Built with **Node.js + TypeScript**, following production best practices.

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| **Authentication & Authorization** | JWT-based auth for Creators and Eventees. Role-based access control. |
| **Event Management** | Create, update, publish, list and share events. Creators see their own events + applicants. |
| **QR Code Tickets** | Cryptographically signed QR codes generated on successful payment. Scannable for entry verification. |
| **Shareability** | Every event gets a unique `shareSlug` + frontend share URL. Ready for social media. |
| **Flexible Reminders** | Creators set default reminders (1h / 1d / 3d / 1w / custom). Eventees can set personal reminders. Email notifications via cron. |
| **Analytics** | Creator overview + per-event metrics: tickets sold, revenue, QR scans, attendance rate, unique attendees. |
| **Payments** | Full Paystack integration (initialize → webhook → verify → issue QR). Creators see payment history. |
| **Caching** | Redis cache layer for events, profiles and analytics to reduce DB load. |
| **Rate Limiting** | Global + stricter limits on auth and payment endpoints. |
| **API Docs** | Swagger UI at `/docs` + complete Postman collection. |
| **Tests** | Unit tests (validators, QR) + integration test skeletons with Jest + Supertest. |

---

## 🛠 Tech Stack

- **Runtime**: Node.js ≥ 18
- **Language**: TypeScript
- **Framework**: Express
- **ORM**: Prisma (PostgreSQL)
- **Cache**: Redis (ioredis)
- **Auth**: JWT + bcrypt
- **Payments**: Paystack
- **QR**: `qrcode` + HMAC signing
- **Validation**: Zod
- **Docs**: Swagger UI + Postman
- **Testing**: Jest + Supertest
- **Email**: Nodemailer
- **Scheduler**: node-cron

---

## 🚀 Quick Start

### 1. Prerequisites

- Node.js 18+
- PostgreSQL
- Redis
- Paystack test keys

### 2. Clone & Install

```bash
cd eventful
cp .env.example .env
# Edit .env with your credentials

npm install
```

### 3. Database

```bash
npx prisma generate
npx prisma migrate dev --name init
# Optional: npx prisma db seed
```

### 4. Run

```bash
# Development
npm run dev

# Production
npm run build
npm start
```

API will be available at `http://localhost:3000/api/v1`  
Swagger docs: `http://localhost:3000/docs`

### 5. Postman

Import `docs/Eventful.postman_collection.json` into Postman.  
Set the `baseUrl` variable and use the collection variables for tokens / IDs.

---

## 📁 Project Structure

```
eventful/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── config/          # env, database, redis
│   ├── controllers/
│   ├── middlewares/     # auth, validate, rateLimiter, errorHandler
│   ├── routes/
│   ├── services/        # business logic
│   ├── utils/           # jwt, qrcode, validators, errors, response
│   ├── app.ts
│   └── server.ts
├── tests/
│   ├── unit/
│   └── integration/
├── docs/
│   └── Eventful.postman_collection.json
├── package.json
├── tsconfig.json
└── README.md
```

---

## 🔐 Auth Flow

1. `POST /auth/register` (role: `CREATOR` or `EVENTEE`)
2. `POST /auth/login` → receive `accessToken` + `refreshToken`
3. Use `Authorization: Bearer <accessToken>` on protected routes

---

## 💳 Payment + QR Flow

1. Eventee calls `POST /tickets/purchase` → receives Paystack `authorization_url`
2. User completes payment on Paystack
3. Paystack hits `POST /payments/webhook`
4. System verifies, marks ticket `PAID`, generates signed QR code
5. At the venue, staff calls `POST /tickets/verify-qr` with the QR data → ticket marked `USED`

---

## 📊 Analytics Endpoints (Creator only)

- `GET /analytics/overview` – all-time stats
- `GET /analytics/events/:eventId` – per-event deep dive
- `GET /analytics/attendees` – unique attendees across all events

---

## 🔔 Reminders

Creators can attach reminders when creating an event.  
Eventees who own a ticket can set personal reminders via `POST /notifications/reminders`.

A cron job runs every 5 minutes and sends due reminder emails.

---

## 🧪 Testing

```bash
npm test                 # all tests
npm run test:unit        # unit only
npm run test:integration # integration only
```

---

## 🔒 Best Practices Implemented

- ✅ TypeScript strict mode
- ✅ Zod request validation
- ✅ Centralized error handling
- ✅ Redis caching (events, analytics, user lookups)
- ✅ Rate limiting (global + auth + payment)
- ✅ Helmet security headers
- ✅ Role-based authorization
- ✅ Cryptographically signed QR codes
- ✅ Idempotent payment webhook handling
- ✅ Soft DB load via cache
- ✅ Unit + integration tests
- ✅ Swagger + Postman documentation
- ✅ Graceful shutdown

---

## 📝 Environment Variables

See `.env.example` for the full list. Critical ones:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `JWT_SECRET` | Access token secret (≥32 chars) |
| `PAYSTACK_SECRET_KEY` | Paystack secret key |
| `QR_SECRET` | Secret for signing QR payloads |

---

## License

MIT
