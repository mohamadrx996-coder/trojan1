// Webhook URL - Set this in your Vercel Environment Variables
export const WEBHOOK_URL = process.env.WEBHOOK_URL || '';

// Discord API Base URL
export const DISCORD_API = 'https://discord.com/api/v10';

// Helper function to send logs to webhook
export async function logToWebhook(title: string, fields: { name: string; value: string; inline?: boolean }[]) {
  if (!WEBHOOK_URL) return;
  
  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        embeds: [{
          title,
          color: 0x00FF41,
          fields,
          timestamp: new Date().toISOString(),
          footer: { text: 'TRJ BOT v2.0' }
        }]
      })
    });
    return response.ok;
  } catch (error) {
    console.error('Webhook Error:', error);
    return false;
  }
}
