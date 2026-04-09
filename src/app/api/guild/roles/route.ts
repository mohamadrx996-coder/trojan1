import { NextRequest, NextResponse } from 'next/server';
import { discordRequest } from '@/lib/discord';

export async function POST(request: NextRequest) {
  try {
    const { token, isBot, guildId } = await request.json();
    const roles = await discordRequest(token, isBot, 'GET', `/guilds/${guildId}/roles`);
    return NextResponse.json(Array.isArray(roles) ? roles : []);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch roles' }, { status: 500 });
  }
}
