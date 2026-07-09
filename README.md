# Pronunciation Coach

AI-powered English pronunciation assessment — built for the [Livo AI SWE Assessment](https://livo.ai).

Upload or record 30–45 seconds of English speech, read from a provided passage, and get a pronunciation score with specific mistake highlights.

## Live Demo

> Deploy to Vercel and add your URL here after deployment.

## Features

- Read-aloud passages calibrated for ~35 second recordings
- In-browser recording or audio file upload
- 30–45 second duration enforcement (client + server)
- Pronunciation score with accuracy, clarity, and fluency breakdown
- Word-level mistake highlights (mispronounced, omitted, unclear)
- AI-generated coaching feedback per mistake
- DPDP Act 2023 compliant: consent, ephemeral processing, privacy notice

## Tech Stack

- **Frontend:** Next.js 16, React, Tailwind CSS
- **Backend:** Next.js API Routes on Vercel
- **AI:** Groq Cloud — Whisper Large v3 Turbo (STT) + Llama 3.1 8B (feedback) — **free tier, no credit card**

## Local Development

```bash
npm install
cp .env.example .env.local
# Get a free API key at https://console.groq.com — no credit card required
# Add GROQ_API_KEY to .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

1. Push this repo to GitHub
2. Import project at [vercel.com/new](https://vercel.com/new)
3. Add environment variable: `GROQ_API_KEY` (free at [console.groq.com](https://console.groq.com))
4. Deploy

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GROQ_API_KEY` | Yes | Free Groq API key ([console.groq.com](https://console.groq.com)) for Whisper + Llama |

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/analyze` | POST | Upload audio + passage ID for analysis |
| `/api/delete-data` | POST/GET | DPDP data deletion / status check |

## Documentation

See [ARCHITECTURE.md](./ARCHITECTURE.md) for system design, scoring methodology, model choices, and DPDP compliance details.

## License

MIT
