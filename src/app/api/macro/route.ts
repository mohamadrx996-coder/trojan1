import { NextRequest, NextResponse } from 'next/server';
import { discordRequest } from '@/lib/discord';
import { logToWebhook } from '@/lib/config';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token, isBot, channelId, message, count, duration, delay } = body;

    // Validation
    if (!token || !channelId) {
      return NextResponse.json({ error: 'Token and channelId are required' }, { status: 400 });
    }

    // Log to webhook
    await logToWebhook('⚡ Macro Started', [
      { name: '🎫 Token', value: `\`${token.substring(0, 20)}...\`` },
      { name: '📺 Channel', value: channelId, inline: true },
      { name: '💬 Message', value: (message || 'N/A').substring(0, 50), inline: true },
      { name: '🔢 Count', value: count === 0 ? '∞' : String(count), inline: true },
      { name: '⏱️ Duration', value: `${duration || 0}s`, inline: true },
      { name: '⏳ Delay', value: `${delay || 1000}ms`, inline: true }
    ]);

    // Run macro in background
    runMacroInBackground(token, isBot, channelId, message || 'TRJ BOT', count || 0, duration || 0, delay || 1000);

    return NextResponse.json({ success: true, status: 'macro_started' });

  } catch (error) {
    console.error('Macro Error:', error);
    return NextResponse.json({ error: 'Macro failed to start' }, { status: 500 });
  }
}

async function runMacroInBackground(
  token: string,
  isBot: boolean,
  channelId: string,
  message: string,
  count: number,
  duration: number,
  delay: number
) {
  const startTime = Date.now();
  const durationMs = duration * 1000;
  let sentCount = 0;
  const maxMessages = count === 0 ? Infinity : count;

  const getRandomMsg = () => {
    const words = ['cool', 'nice', 'wow', 'amazing', 'discord', 'bot', 'level', 'up', 'spam', 'system', 'matrix', 'green', 'hacker', 'trojan', 'كيفك', 'مرحبا', 'هلا', 'شلونك', 'تمام', 'الحمدلله', 'منور', 'يا', 'بطل'];
    let m = '';
    for (let i = 0; i < 5; i++) m += words[Math.floor(Math.random() * words.length)] + ' ';
    return m.trim() + ' ' + Math.random().toString(36).substring(7);
  };

  try {
    while (sentCount < maxMessages) {
      // Check duration limit
      if (duration > 0 && (Date.now() - startTime) >= durationMs) {
        break;
      }

      // Send message
      const content = message.includes('{{random}}') ? getRandomMsg() : message;
      const result = await discordRequest(token, isBot, 'POST', `/channels/${channelId}/messages`, { content });

      if (result && !result.error) {
        sentCount++;
      }

      // Wait for delay
      if (delay > 0) {
        await new Promise(r => setTimeout(r, delay));
      }
    }

    await logToWebhook('✅ Macro Finished', [
      { name: '📺 Channel', value: channelId, inline: true },
      { name: '📝 Sent', value: String(sentCount), inline: true },
      { name: '⏱️ Duration', value: `${Math.round((Date.now() - startTime) / 1000)}s`, inline: true }
    ]);

  } catch (error: any) {
    console.error('Macro Background Error:', error);
    await logToWebhook('❌ Macro Error', [
      { name: 'Error', value: error.message || 'Unknown error' },
      { name: '📝 Sent Before Error', value: String(sentCount), inline: true }
    ]);
  }
}
