# L10 Meeting App

A web application for managing L10 meetings using the EOS (Entrepreneurial Operating System) methodology, with AI-powered facilitation and real-time collaboration.

## Features

- **Real-time L10 Meetings**: Run structured 90-minute meetings with all 7 sections
- **Scorecards**: Track weekly metrics and trends
- **Rocks**: Manage quarterly goals and their progress
- **Issues List**: IDS (Identify, Discuss, Solve) methodology support
- **To-Dos**: Task management with 90%+ completion tracking
- **AI Agents**: Automated facilitation, note-taking, and analytics
- **WebSocket Support**: Real-time updates for all meeting participants

## Tech Stack

### Backend
- Python 3.11+
- FastAPI
- SQLAlchemy 2.0
- PostgreSQL 15
- Redis
- OpenAI/Anthropic API for AI agents

### Frontend
- Next.js 14
- React 18
- TypeScript
- Tailwind CSS
- TanStack Query

## Getting Started

### Prerequisites

- Docker and Docker Compose
- Node.js 20+
- Python 3.11+

### Development Setup

1. Clone the repository:
```bash
git clone https://github.com/yourusername/l10-app.git
cd l10-app
```

2. Start the development environment:
```bash
docker-compose up -d postgres redis
```

3. Set up the backend:
```bash
cd backend
python -m venv venv
source venv/bin/activate  # or `venv\Scripts\activate` on Windows
pip install -e ".[dev]"
uvicorn app.main:app --reload
```

4. Set up the frontend:
```bash
cd frontend
npm install
npm run dev
```

5. Open http://localhost:3000 in your browser

### Environment Variables

Create a `.env` file in the backend directory:

```env
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=l10user
POSTGRES_PASSWORD=l10password
POSTGRES_DB=l10db
REDIS_HOST=localhost
REDIS_PORT=6379
SECRET_KEY=your-secret-key
OPENAI_API_KEY=your-openai-key
ANTHROPIC_API_KEY=your-anthropic-key
```

## Running Tests

### Backend Tests
```bash
cd backend
pytest tests/ -v --cov=app
```

### Frontend Tests
```bash
cd frontend
npm run lint
npm run build
```

### E2E Tests
```bash
cd frontend
npx playwright test
```

## Project Structure

```
l10-app/
├── backend/
│   ├── app/
│   │   ├── api/           # API endpoints
│   │   ├── agents/        # AI agents
│   │   ├── core/          # Configuration
│   │   ├── db/            # Database
│   │   ├── models/        # SQLAlchemy models
│   │   ├── schemas/       # Pydantic schemas
│   │   ├── services/      # Business logic
│   │   └── websocket/     # WebSocket handlers
│   ├── alembic/           # DB migrations
│   └── tests/             # Backend tests
├── frontend/
│   ├── src/
│   │   ├── app/           # Next.js pages
│   │   ├── components/    # React components
│   │   ├── lib/           # Utilities
│   │   ├── hooks/         # Custom hooks
│   │   └── types/         # TypeScript types
│   └── tests/             # E2E tests
└── .github/workflows/     # CI/CD
```

## API Documentation

Once the backend is running, access the API documentation at:
- Swagger UI: http://localhost:8000/api/v1/docs
- ReDoc: http://localhost:8000/api/v1/redoc

## L10 Meeting Flow

1. **Segue** (5 min): Personal and professional check-ins
2. **Scorecard** (5 min): Review weekly metrics
3. **Rock Review** (5 min): Check quarterly goals status
4. **Headlines** (5 min): Share customer/employee news
5. **To-Do Review** (5 min): Review last week's tasks
6. **IDS** (60 min): Identify, Discuss, Solve issues
7. **Conclude** (5 min): Recap, rate meeting, close

## License

MIT
