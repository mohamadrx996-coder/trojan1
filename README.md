# TRJ BOT v2.0

A modern Discord tools website built with Next.js 14, TypeScript, and Tailwind CSS.

## Features

- **Verify Token**: Check token validity and get user info
- **Quick Nuker**: Server destruction tools (channels, roles, emojis, etc.)
- **Copy Server**: Clone server structure with correct order
- **User Sniper**: Check username availability
- **Leveling**: Auto-send messages for leveling
- **Macro**: Custom spam messages
- **Speed Settings**: Configure execution speed

## Tech Stack

- **Next.js 14** - App Router
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Lucide Icons** - Icons
- **Discord API v10** - Backend

## Deployment on Vercel

1. Push this project to GitHub
2. Import to Vercel
3. Set environment variable:
   - `WEBHOOK_URL` - Your Discord webhook URL for logging
4. Deploy!

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Environment Variables

Create a `.env.local` file:

```
WEBHOOK_URL=https://discord.com/api/webhooks/YOUR_ID/YOUR_TOKEN
```

## Responsive Design

- Mobile-friendly sidebar (collapsible)
- Touch-optimized buttons
- Responsive grid layouts
- Hidden console on mobile (toggle button)

## License

MIT
