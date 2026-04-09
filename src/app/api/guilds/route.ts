import { NextRequest, NextResponse } from 'next/server';
import { discordRequest } from '@/lib/discord';

export async function POST(request: NextRequest) {
  try {
    const { token, isBot } = await request.json();
    const guilds = await discordRequest(token, isBot, 'GET', '/users/@me/guilds');
    return NextResponse.json(Array.isArray(guilds) ? guilds : []);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch servers' }, { status: 500 });
  }
}
