# CDS OTA General Studies Practice Platform

AI-powered CDS OTA General Studies practice platform that generates unlimited, personalized, exam-like MCQ tests using LLMs (OpenAI or Gemini).

## Features

- **AI-Generated Tests**: Up to 100 CDS-level MCQs per test in a single AI request
- **Exam Blueprint**: History, Polity, Geography, Economy, Science, Current Affairs
- **Duplicate Prevention**: Qdrant vector similarity checks against user's past questions
- **CDS Marking Scheme**: +1 correct, -1/3 wrong, 0 unattempted
- **Detailed Analytics**: Topic-wise breakdown, strengths, weaknesses, AI recommendations
- **PDF Reports**: Professional downloadable reports with all questions and explanations
- **Fully Containerized**: Docker Compose with React, Express, MongoDB, Redis, Qdrant

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, Recharts |
| Backend | Node.js 20, Express, TypeScript, Mongoose, Zod |
| Databases | MongoDB (persistence), Redis (cache/sessions), Qdrant (vectors) |
| AI | OpenAI GPT-4o / Google Gemini (env-switchable) |
| PDF | Puppeteer HTML-to-PDF |
| Infra | Docker Compose |

## Architecture

```
┌─────────────┐     REST/JWT     ┌──────────────────────────────────┐
│   React     │ ◄──────────────► │         Express API              │
│  Frontend   │                  │  Auth │ Tests │ AI │ Analytics   │
└─────────────┘                  └───────┬──────────┬────────┬───────┘
                                         │          │        │
                              ┌──────────┘    ┌─────┘   ┌────┘
                              ▼               ▼         ▼
                         ┌─────────┐    ┌─────────┐ ┌─────────┐
                         │ MongoDB │    │  Redis  │ │ Qdrant  │
                         └─────────┘    └─────────┘ └─────────┘
                                              │
                                         ┌────┴────┐
                                         ▼         ▼
                                    OpenAI    Gemini
```

## Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- OpenAI API key and/or Gemini API key

### Setup

1. Clone and install dependencies:
```bash
npm install
```

2. Copy environment file and configure:
```bash
cp .env.example .env
# Edit .env with your API keys
```

3. Start all services:
```bash
docker compose up -d
```

4. Access the application:
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000
- API Health: http://localhost:5000/api/health

### Development (without Docker)

```bash
# Start MongoDB, Redis, Qdrant via Docker
docker compose up -d mongodb redis qdrant

# Run dev servers
npm run dev
```

## Environment Variables

See [`.env.example`](.env.example) for all required variables.

Key variables:
- `LLM_PROVIDER` — `openai` or `gemini`
- `OPENAI_API_KEY` / `GEMINI_API_KEY` — AI provider keys
- `JWT_SECRET` — Authentication secret
- `MONGO_URI`, `REDIS_URL`, `QDRANT_URL` — Database connections

## API Documentation

See [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) for full endpoint documentation.

## Project Structure

```
exam-prep/
├── frontend/          # React + Vite application
├── backend/           # Express API server
├── shared/            # Shared TypeScript types and constants
├── docs/              # API contract and documentation
├── docker-compose.yml # Container orchestration
└── PROJECT_PLAN.txt   # Master step tracker
```

## CDS Marking Scheme

| Result | Marks |
|--------|-------|
| Correct | +1 |
| Wrong | -1/3 (0.33) |
| Unattempted | 0 |

## Future Roadmap

- Adaptive learning and difficulty adjustment
- Personalized revision plans and spaced repetition
- AI tutoring chat interface
- Current affairs auto-integration
- Mock exam series and leaderboards
- Advanced progress dashboards

## License

Private — All rights reserved.
