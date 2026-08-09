# LexiEase Frontend 📚✨

This is the Next.js client-side application for **LexiEase.io**.

Refer to the main [Root README.md](../README.md) for the full project architecture, features, and setup instructions.

## Getting Started

First, make sure you configure your `.env.local` using `.env.local.example` inside this directory:
```env
GROQ_API_KEY=gsk_your_groq_api_key_here
```

Then, run the development server:

```bash
npm run dev
# or
pnpm dev
# or
yarn dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the application.

## API Proxy Routing

API calls under `/api/v2` are automatically proxied to the Python FastAPI backend running at `http://localhost:8000/api` via the Next.js `rewrites` configuration in `next.config.ts`. Make sure the backend server is running to enable voice capabilities, progress tracking, and database actions!
