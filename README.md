# Second Brain

> Your personal AI-powered knowledge hub. Save, organize, search, and chat with everything you learn.

## Overview

Second Brain is a full-stack web application that helps you build a digital second brain by capturing links, notes, tweets, videos, documents, and more. It goes beyond a traditional bookmark manager by combining intelligent organization, AI agents, RAG-powered chat, and secure sharing capabilities. Think of it as your personal knowledge base that you can actually talk to.

## Key Features

### 📥 Content Management
- **Multi-format capture** - Save tweets, YouTube videos, documents, links, tags, and rich Markdown notes
- **Auto-metadata extraction** - Automatically fetches OpenGraph data (title, description, images, site name) for saved links
- **Smart embeddings** - YouTube and X (Twitter) links get automatic preview embeds
- **Duplicate detection** - Prevents duplicate saves using normalized URL hashing per user
- **Full-text search** - MongoDB-powered text search across titles, descriptions, and tags
- **Favorites & Read Later** - Quick access to important or bookmarked content
- **Collections** - Organize content into custom collections
- **Bulk operations** - Manage multiple items at once
- **Tags with merge/rename/delete** - Keep your taxonomy clean and organized

### 🔐 Authentication & Security
- **Multiple auth methods** - Email/password, Google OAuth, and GitHub OAuth
- **Email verification** - Secure account activation
- **Password recovery** - Forgot password and reset flows with email tokens
- **JWT-based auth** - Secure token-based authentication
- **Rate limiting** - Redis-backed rate limiting with in-memory fallback to protect against abuse
- **Security headers** - Helmet.js for security best practices
- **Request tracing** - Unique request IDs for debugging and observability

### 🤖 AI & RAG ("Ask Your Brain")
- **Nuro AI Assistant** - Conversational agent that knows your entire knowledge base
- **RAG-powered chat** - Ask questions and get answers grounded in your saved content with cited sources
- **Smart agents** - Specialized agents for summarization, organization, research, and weekly digests
- **Tool-using agents** - Agents can search, save, summarize, schedule reminders, and analyze your brain
- **Streaming responses** - Real-time streaming chat experience
- **Graceful fallback** - Works without LLM API keys with deterministic rule-based responses
- **Groq integration** - Powered by fast LLM inference (default: `qwen/qwen3.8-27b`)

### 🔗 Sharing & Collaboration
- **Custom share links** - Share your brain or collections with unique URLs
- **Password protection** - Add optional passwords to shared links
- **Expiration dates** - Set time-limited access to shared content
- **Public brain view** - Let others explore curated parts of your knowledge base

### 📊 Productivity Tools
- **Reminders** - Schedule reminders with natural language parsing
- **Weekly digest** - Automated weekly summaries of your saved content
- **Import/Export** - Migrate data in JSON, CSV, or Markdown formats
- **Knowledge graph** - Visualize connections between your saved content with 2D/3D force graphs
- **PWA support** - Install as a progressive web app for offline-capable access

## Tech Stack

### Frontend
| Technology | Purpose |
|------------|---------|
| [React 19](https://react.dev/) | UI framework |
| [TypeScript](https://www.typescriptlang.org/) | Type safety |
| [Vite](https://vitejs.dev/) | Build tool & dev server |
| [Tailwind CSS](https://tailwindcss.com/) | Styling |
| [Zustand](https://zustand-demo.pmnd.rs/) | State management |
| [React Router v6](https://reactrouter.com/) | Client-side routing |
| [Axios](https://axios-http.com/) | HTTP client |
| [react-force-graph](https://github.com/vasturiano/react-force-graph) | Knowledge graph visualization |
| [react-markdown](https://github.com/remarkjs/react-markdown) | Markdown rendering |
| [Lucide React](https://lucide.dev/) | Icon library |

### Backend
| Technology | Purpose |
|------------|---------|
| [Node.js](https://nodejs.org/) | Runtime environment |
| [Express 5](https://expressjs.com/) | Web framework |
| [TypeScript](https://www.typescriptlang.org/) | Type safety |
| [MongoDB](https://www.mongodb.com/) + [Mongoose](https://mongoosejs.com/) | Database & ODM |
| [Redis](https://redis.io/) + [ioredis](https://github.com/luin/ioredis) | Caching & distributed rate limiting |
| [Zod](https://zod.dev/) | Schema validation |
| [JWT](https://jwt.io/) + [bcryptjs](https://github.com/dcodeIO/bcrypt.js) | Authentication |
| [Passport.js](http://www.passportjs.org/) | OAuth strategies (Google, GitHub) |
| [Vercel AI SDK](https://sdk.vercel.ai/) | AI/LLM orchestration |
| [Groq](https://console.groq.com/) / [OpenAI](https://openai.com/) | LLM providers |
| [Cheerio](https://cheerio.js.org/) | Web scraping for metadata |
| [Nodemailer](https://nodemailer.com/) | Email sending |
| [Helmet](https://helmetjs.github.io/) + [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) | Security |

### Infrastructure
| Technology | Purpose |
|------------|---------|
| [Docker](https://www.docker.com/) & [Docker Compose](https://docs.docker.com/compose/) | Containerization |
| [Nginx](https://nginx.org/) | Frontend serving (production) |
| [Vitest](https://vitest.dev/) + [Supertest](https://github.com/ladjs/supertest) | Testing |

## Architecture

### Backend Architecture
```
backend/src/
├── agents/          # AI agent system (registry, runtime, tools)
├── config/          # DB, Redis, Passport, env, rate limiting
├── controllers/     # Request handlers
├── jobs/            # Background workers (reminders, digest)
├── middlewares/     # Auth, caching, error handling
├── models/          # Mongoose schemas (User, Content, Collection, etc.)
├── routes/          # API route definitions
├── services/        # Business logic (AI, RAG, email, metadata)
└── utils/           # Helper functions
```

The backend follows a layered architecture with clear separation of concerns:
- **Routes** - Define endpoints with appropriate rate limiters
- **Controllers** - Handle HTTP requests/responses
- **Services** - Contain business logic and external integrations
- **Models** - Define data schemas and database interactions
- **Middlewares** - Cross-cutting concerns (auth, errors, caching)

### Frontend Architecture
```
frontend/src/
├── api/             # Axios instance & API calls
├── components/      # Reusable UI components
├── hooks/           # Custom React hooks
├── pages/           # Route pages
├── store/           # Zustand stores
├── types/           # TypeScript type definitions
└── utils/           # Helper functions
```

### API Design
- **Dual routing** - Supports both `/api` and `/api/v1` prefixes for backward compatibility
- **RESTful design** - Standard HTTP methods and resource-based URLs
- **Rate limiting tiers** - Different limits for auth (100/15min), content (120/min), AI (20/min), and share (30/min) endpoints
- **Request tracing** - Every request gets a unique UUID attached
- **Health monitoring** - `/health` and `/api/health` endpoints report DB and Redis status

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)
- [MongoDB](https://www.mongodb.com/) (or use Docker)
- [Redis](https://redis.io/) (optional, falls back to in-memory)
- [Groq API key](https://console.groq.com/keys) or [OpenAI API key](https://platform.openai.com/api-keys) (optional for full AI features)

### Installation

#### Option 1: Local Development

**1. Clone the repository**
```bash
git clone <repository-url>
cd brainly
```

**2. Setup Backend**
```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` with your configuration:
```env
PORT=3001
MONGO_URI=mongodb://localhost:27017/secondBrain
JWT_SECRET=your_super_secret_jwt_key
CLIENT_URL=http://localhost:5173

# Optional: AI Features
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=qwen/qwen3.8-27b

# Optional: OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret

# Optional: Email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM=your_email@gmail.com

# Optional: Redis
REDIS_URL=redis://localhost:6379
```

Start the backend:
```bash
npm run dev
```

**3. Setup Frontend**
```bash
cd frontend
npm install
cp .env.example .env
```

Edit `frontend/.env`:
```env
VITE_API_URL=http://localhost:3001
```

Start the frontend:
```bash
npm run dev
```

**4. Access the app**
Open [http://localhost:5173](http://localhost:5173) in your browser.

#### Option 2: Docker Compose (Production-like)

```bash
# Set required environment variables
export JWT_SECRET=your_secure_random_string
export CLIENT_URL=http://localhost

# Optional AI/OAuth/Email vars
export GROQ_API_KEY=your_key
# ... other vars

# Start all services
docker-compose up --build
```

Access at [http://localhost](http://localhost). MongoDB and Redis will be automatically provisioned.

## Testing

```bash
cd backend
npm test
```

The test suite includes 55+ tests using Vitest and Supertest covering authentication, content management, and API endpoints.

## Usage Guide

### Saving Content
1. Click "Add Content" in the dashboard
2. Choose content type (link, note, tweet, video, etc.)
3. Paste a URL or write a Markdown note
4. Add tags and save - metadata will be auto-fetched for links

### Chatting with Your Brain
1. Navigate to "Ask Your Brain" / Nuro chat
2. Ask questions like "What did I save about React?", "Summarize my notes on AI", or "Give me a weekly digest"
3. Nuro will search your knowledge base and provide answers with sources
4. Use the agent tools to save, organize, or schedule reminders

### Sharing Content
1. Go to a collection or use the share feature
2. Generate a share link with optional password and expiration
3. Share the URL with others

### Organizing
- Use tags to categorize content
- Create collections for projects or topics
- Favorite important items
- Use bulk actions to manage multiple items

## Environment Variables

### Backend Required
- `MONGO_URI` - MongoDB connection string
- `JWT_SECRET` - Secret key for JWT tokens
- `CLIENT_URL` - Frontend URL for CORS

### Backend Optional
- `PORT` - Server port (default: 3001)
- `REDIS_URL` - Redis connection (falls back to in-memory if unavailable)
- `GROQ_API_KEY` / `OPENAI_API_KEY` - Enable AI features
- `GROQ_MODEL` / `OPENAI_MODEL` - LLM model selection
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` - Google OAuth
- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` - GitHub OAuth
- `SMTP_*` - Email configuration for verification/password reset

## API Endpoints

Key endpoints (both `/api` and `/api/v1` supported):

| Route | Purpose |
|-------|---------|
| `/api/auth/*` | Authentication (register, login, OAuth, password reset) |
| `/api/content/*` | Content CRUD, search, favorites, bulk operations |
| `/api/tags/*` | Tag management (rename, merge, delete) |
| `/api/collections/*` | Collection management |
| `/api/brain/*` | Sharing functionality |
| `/api/agents/*` | AI agent chat and execution |
| `/api/ai/*` | AI features (summarize, autocomplete) |
| `/api/reminders/*` | Reminder management |
| `/api/capture/*` | Quick capture endpoints |
| `/api/import/*` | Data import |
| `/api/user/*` | User profile management |
| `/health` | Health check (DB + Redis status) |

## Performance & Reliability

- **Resilient rate limiting** - Uses Redis when available, gracefully falls back to in-memory
- **Graceful shutdown** - Properly closes DB, Redis, and server connections
- **Request tracing** - All requests tagged with unique IDs in logs
- **Health checks** - Docker health checks for MongoDB and Redis
- **Error handling** - Centralized error handler with proper status codes
- **Input validation** - Zod schemas validate all inputs
- **Database indexing** - Optimized indexes for queries, deduplication, and full-text search

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is private/proprietary. All rights reserved.

## Documentation

For more detailed information, check out:
- [DOCUMENTATION.md](./DOCUMENTATION.md) - Comprehensive implementation documentation
- [FEATURES_IMPLEMENTATION.md](./FEATURES_IMPLEMENTATION.md) - Detailed feature breakdown
- [projectflow.md](./projectflow.md) - Project flow and development history

---

**Built with ❤️ to help you remember everything that matters.**
