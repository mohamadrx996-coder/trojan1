// Discord Request Helper using fetch (Vercel compatible)
export async function discordRequest(
  token: string,
  isBot: boolean,
  method: string,
  endpoint: string,
  data?: any,
  retryCount = 0,
  speedSettings?: any
): Promise<any> {
  let cleanToken = token.trim();
  if (isBot && !cleanToken.startsWith('Bot ')) {
    cleanToken = `Bot ${cleanToken}`;
  } else if (!isBot && cleanToken.startsWith('Bot ')) {
    cleanToken = cleanToken.replace(/^Bot\s+/i, '');
  }

  const baseUrl = 'https://discord.com/api/v10';
  const url = `${baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  
  const ua = isBot
    ? 'DiscordBot (https://github.com/discordapp/discord-api-docs, 1.0)'
    : `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${Math.floor(Math.random() * 10) + 115}.0.0.0 Safari/537.36`;

  const timeout = speedSettings?.timeout || (method === 'GET' ? (isBot ? 5000 : 15000) : (isBot ? 1500 : 5000));
  const maxRetries = speedSettings?.retries !== undefined ? speedSettings.retries : (isBot ? 20 : 5);

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(url, {
      method,
      headers: {
        'Authorization': cleanToken,
        'Content-Type': 'application/json',
        'User-Agent': ua
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    // Handle rate limiting
    if (response.status === 429 && retryCount < maxRetries) {
      const responseData = await response.json().catch(() => ({}));
      const waitTime = (responseData.retry_after || (isBot ? 0.001 : 0.1)) * 1000;
      await new Promise(r => setTimeout(r, waitTime));
      return discordRequest(token, isBot, method, endpoint, data, retryCount + 1, speedSettings);
    }

    // Parse response
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return await response.json();
    }
    
    return { success: response.ok, status: response.status };

  } catch (error: any) {
    // Retry on network errors
    if (retryCount < maxRetries && (error.name === 'AbortError' || error.code === 'ECONNRESET')) {
      await new Promise(r => setTimeout(r, 100));
      return discordRequest(token, isBot, method, endpoint, data, retryCount + 1, speedSettings);
    }
    
    // Return empty object instead of throwing to prevent crashes
    console.error('Discord Request Error:', error.message);
    return { error: true, message: error.message };
  }
}

// Concurrency Limiter
export async function limitConcurrency(
  tasks: (() => Promise<any>)[],
  threads: number,
  mode: string = 'INSTANT',
  burstSize: number = 0,
  burstDelay: number = 0,
  staggerDelay: number = 0
): Promise<any[]> {
  if (mode === 'INSTANT') {
    if (staggerDelay > 0) {
      const results: any[] = [];
      for (const task of tasks) {
        results.push(task());
        await new Promise(r => setTimeout(r, staggerDelay));
      }
      return Promise.all(results);
    }
    return Promise.all(tasks.map(task => task()));
  }

  // Batch mode with thread limiting
  const results: any[] = [];
  const executing: Promise<any>[] = [];
  let count = 0;

  for (const task of tasks) {
    const p = Promise.resolve().then(() => task());
    results.push(p);

    if (threads > 0) {
      const e: Promise<any> = p.then(() => {
        const index = executing.indexOf(e);
        if (index > -1) executing.splice(index, 1);
      });
      executing.push(e);
      
      if (executing.length >= threads) {
        await Promise.race(executing);
      }
    }

    count++;
    if (burstSize > 0 && count % burstSize === 0 && burstDelay > 0) {
      await new Promise(r => setTimeout(r, burstDelay));
    } else if (staggerDelay > 0) {
      await new Promise(r => setTimeout(r, staggerDelay));
    }
  }
  
  return Promise.all(results);
}
