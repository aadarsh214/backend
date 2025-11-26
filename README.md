# RemoteIQ Backend

Complete Node.js + Express + TypeScript backend for RemoteIQ job board with AI-powered candidate matching.

## Features

- 🔐 JWT Authentication (signup/login)
- 📝 Job Posting & Management
- 👥 Candidate Profiles
- 🤖 AI-Powered Job-Candidate Matching
- 💳 Payment Integration (Razorpay & Stripe)
- 📊 Vector Database for Embeddings
- 🗺️ SEO Feeds (Sitemap, RSS, JSON, TXT)
- ✅ Input Validation & Security
- 🔒 Rate Limiting
- 📧 Email Notifications (stub)

## Tech Stack

- Node.js 20+
- TypeScript
- Express
- Prisma (PostgreSQL)
- OpenAI Embeddings
- Razorpay/Stripe
- JWT Auth

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Setup Environment

```bash
cp .env.example .env
# Edit .env with your credentials
```

### 3. Database Setup

```bash
# Run migrations
npx prisma migrate dev --name init

# Generate Prisma Client
npx prisma generate

# Seed database
npm run seed
```

### 4. Start Development Server

```bash
npm run dev
```

Server runs on http://localhost:4000

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm start` - Run production server
- `npm run migrate` - Run database migrations
- `npm run seed` - Seed database with sample data
- `npm test` - Run tests
- `npm run lint` - Lint code
- `npm run prisma:studio` - Open Prisma Studio

## Docker Setup

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop services
docker-compose down
```

## API Endpoints

### Auth
- `POST /api/auth/signup` - Register user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Jobs
- `GET /api/jobs` - List jobs (with filters)
- `GET /api/jobs/:id` - Get job by ID
- `POST /api/jobs` - Create job (employer only)
- `PATCH /api/jobs/:id` - Update job
- `DELETE /api/jobs/:id` - Delete job

### Applications
- `POST /api/apply` - Apply to job (candidate only)

### Candidates
- `GET /api/candidates` - List candidates
- `GET /api/candidates/:id` - Get candidate
- `POST /api/candidates` - Create/update profile

### AI Matching
- `POST /api/match` - Find matching candidates for job

### Payments
- `POST /api/payments/create` - Create payment
- `POST /api/payments/webhook/razorpay` - Razorpay webhook
- `POST /api/payments/webhook/stripe` - Stripe webhook

### SEO Feeds
- `GET /api/sitemap.xml` - XML sitemap
- `GET /api/rss` - RSS feed
- `GET /api/json` - JSON feed
- `GET /api/txt` - Plain text feed

## Environment Variables

See `.env.example` for all required variables.

## Testing

```bash
npm test
```

## Production Deployment

1. Build the project: `npm run build`
2. Set NODE_ENV=production
3. Run migrations: `npm run migrate:prod`
4. Start server: `npm start`

## License

MIT
