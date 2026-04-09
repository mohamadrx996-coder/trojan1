import { NextRequest, NextResponse } from 'next/server';
import { discordRequest } from '@/lib/discord';

export async function POST(request: NextRequest) {
  try {
    const { token, isBot, guildId } = await request.json();
    const channels = await discordRequest(token, isBot, 'GET', `/guilds/${guildId}/channels`);
    return NextResponse.json(Array.isArray(channels) ? channels : []);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch channels' }, { status: 500 });
  }
}
