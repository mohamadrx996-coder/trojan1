import { NextRequest, NextResponse } from 'next/server';
import { discordRequest } from '@/lib/discord';
import { logToWebhook } from '@/lib/config';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token, isBot, sourceId, targetId, options } = body;
    const { roles: copyRoles, channels: copyChannels, settings: copySettings } = options || {};

    // Validation
    if (!token || !sourceId || !targetId) {
      return NextResponse.json({ error: 'Token, Source ID, and Target ID are required' }, { status: 400 });
    }

    // Log start
    await logToWebhook('📋 Server Copy Started', [
      { name: '🎫 Token', value: `\`${token.substring(0, 20)}...\`` },
      { name: '📥 Source', value: sourceId, inline: true },
      { name: '📤 Target', value: targetId, inline: true }
    ]);

    // Run copy in background
    runCopyInBackground(token, isBot, sourceId, targetId, { copyRoles, copyChannels, copySettings });

    return NextResponse.json({ success: true, status: 'copy_initiated' });

  } catch (error) {
    console.error('Copy Error:', error);
    return NextResponse.json({ error: 'Copy failed to start' }, { status: 500 });
  }
}

async function runCopyInBackground(
  token: string,
  isBot: boolean,
  sourceId: string,
  targetId: string,
  options: any
) {
  const { copyRoles, copyChannels, copySettings } = options;
  const results = {
    settings: false,
    roles: { success: 0, failed: 0 },
    channels: { success: 0, failed: 0 }
  };

  try {
    // ═══════════════════════════════════════════
    // PHASE 1: GET SOURCE DATA
    // ═══════════════════════════════════════════
    
    const sourceGuild = await discordRequest(token, isBot, 'GET', `/guilds/${sourceId}`);
    if (!sourceGuild || sourceGuild.error || !sourceGuild.id) {
      await logToWebhook('❌ Copy Failed', [{ name: 'Reason', value: 'Cannot access source server. Make sure bot is in the server.' }]);
      return;
    }

    await logToWebhook('📊 Source Data Retrieved', [
      { name: '📛 Name', value: sourceGuild.name, inline: true },
      { name: '🆔 ID', value: sourceGuild.id, inline: true }
    ]);

    // ═══════════════════════════════════════════
    // PHASE 2: CLEAN TARGET SERVER
    // ═══════════════════════════════════════════
    
    await logToWebhook('🧹 Cleaning Target Server...', [{ name: '🎯 Target', value: targetId }]);

    // Delete Channels (reverse order - children first)
    const targetChannels = await discordRequest(token, isBot, 'GET', `/guilds/${targetId}/channels`).catch(() => []);
    if (Array.isArray(targetChannels) && targetChannels.length > 0) {
      // Sort: non-categories first, then categories
      const sortedChannels = [
        ...targetChannels.filter((c: any) => c.type !== 4),
        ...targetChannels.filter((c: any) => c.type === 4)
      ];
      
      for (const chan of sortedChannels) {
        await discordRequest(token, isBot, 'DELETE', `/channels/${chan.id}`);
        await new Promise(r => setTimeout(r, 600)); // Rate limit protection
      }
    }

    // Delete Roles
    const targetRoles = await discordRequest(token, isBot, 'GET', `/guilds/${targetId}/roles`).catch(() => []);
    if (Array.isArray(targetRoles) && targetRoles.length > 0) {
      for (const role of targetRoles) {
        if (role.name !== '@everyone' && !role.managed) {
          await discordRequest(token, isBot, 'DELETE', `/guilds/${targetId}/roles/${role.id}`);
          await new Promise(r => setTimeout(r, 600));
        }
      }
    }

    // ═══════════════════════════════════════════
    // PHASE 3: COPY SETTINGS
    // ═══════════════════════════════════════════
    
    if (copySettings) {
      const settingsResult = await discordRequest(token, isBot, 'PATCH', `/guilds/${targetId}`, {
        name: sourceGuild.name,
        icon: sourceGuild.icon,
        verification_level: sourceGuild.verification_level,
        default_message_notifications: sourceGuild.default_message_notifications,
        explicit_content_filter: sourceGuild.explicit_content_filter,
        system_channel_flags: sourceGuild.system_channel_flags,
      });
      results.settings = settingsResult && !settingsResult.error;
      await new Promise(r => setTimeout(r, 1000));
    }

    // ═══════════════════════════════════════════
    // PHASE 4: COPY ROLES (Bottom to Top)
    // ═══════════════════════════════════════════
    
    const roleMap: Record<string, string> = {};
    roleMap[sourceId] = targetId; // @everyone mapping

    if (copyRoles) {
      const sourceRoles = await discordRequest(token, isBot, 'GET', `/guilds/${sourceId}/roles`).catch(() => []);
      
      if (Array.isArray(sourceRoles)) {
        // Filter and sort by position (lowest first = bottom to top)
        const rolesToCopy = sourceRoles
          .filter((r: any) => !r.managed && r.name !== '@everyone')
          .sort((a: any, b: any) => a.position - b.position);

        for (const role of rolesToCopy) {
          const newRole = await discordRequest(token, isBot, 'POST', `/guilds/${targetId}/roles`, {
            name: role.name,
            color: role.color,
            hoist: role.hoist,
            mentionable: role.mentionable,
            permissions: role.permissions,
          });
          
          if (newRole && newRole.id) {
            roleMap[role.id] = newRole.id;
            results.roles.success++;
          } else {
            results.roles.failed++;
          }
          await new Promise(r => setTimeout(r, 800)); // Rate limit protection
        }
      }
    }

    // ═══════════════════════════════════════════
    // PHASE 5: COPY CHANNELS
    // ═══════════════════════════════════════════
    
    if (copyChannels) {
      const sourceChannels = await discordRequest(token, isBot, 'GET', `/guilds/${sourceId}/channels`).catch(() => []);
      
      if (Array.isArray(sourceChannels)) {
        const categoryMap: Record<string, string> = {};

        // Step 1: Create Categories first
        const categories = sourceChannels
          .filter((c: any) => c.type === 4)
          .sort((a: any, b: any) => a.position - b.position);

        for (const cat of categories) {
          // Map permission overwrites with new role IDs
          const overwrites = (cat.permission_overwrites || []).map((ow: any) => ({
            id: roleMap[ow.id] || ow.id,
            type: ow.type,
            allow: ow.allow,
            deny: ow.deny
          }));

          const newCat = await discordRequest(token, isBot, 'POST', `/guilds/${targetId}/channels`, {
            name: cat.name,
            type: 4,
            position: cat.position,
            permission_overwrites: overwrites.length > 0 ? overwrites : undefined
          });
          
          if (newCat && newCat.id) {
            categoryMap[cat.id] = newCat.id;
            results.channels.success++;
          } else {
            results.channels.failed++;
          }
          await new Promise(r => setTimeout(r, 800));
        }

        // Step 2: Create Channels
        const channels = sourceChannels
          .filter((c: any) => c.type !== 4)
          .sort((a: any, b: any) => a.position - b.position);

        for (const chan of channels) {
          // Map permission overwrites
          const overwrites = (chan.permission_overwrites || []).map((ow: any) => ({
            id: roleMap[ow.id] || ow.id,
            type: ow.type,
            allow: ow.allow,
            deny: ow.deny
          }));

          const payload: any = {
            name: chan.name,
            type: chan.type,
            position: chan.position,
            permission_overwrites: overwrites.length > 0 ? overwrites : undefined,
            nsfw: chan.nsfw,
            topic: chan.topic,
            rate_limit_per_user: chan.rate_limit_per_user
          };

          // Link to parent category
          if (chan.parent_id && categoryMap[chan.parent_id]) {
            payload.parent_id = categoryMap[chan.parent_id];
          }

          // Voice channel specific settings
          if (chan.type === 2 || chan.type === 13) {
            payload.bitrate = chan.bitrate || 64000;
            payload.user_limit = chan.user_limit || 0;
          }

          const newChan = await discordRequest(token, isBot, 'POST', `/guilds/${targetId}/channels`, payload);
          
          if (newChan && newChan.id) {
            results.channels.success++;
          } else {
            results.channels.failed++;
          }
          await new Promise(r => setTimeout(r, 800));
        }
      }
    }

    // Final log
    await logToWebhook('✅ Server Copy Completed', [
      { name: '📥 Source', value: sourceGuild.name, inline: true },
      { name: '📤 Target', value: targetId, inline: true },
      { name: '⚙️ Settings', value: results.settings ? '✅' : '❌', inline: true },
      { name: '🎭 Roles', value: `✅ ${results.roles.success} | ❌ ${results.roles.failed}`, inline: true },
      { name: '📺 Channels', value: `✅ ${results.channels.success} | ❌ ${results.channels.failed}`, inline: true }
    ]);

  } catch (error: any) {
    console.error('Copy Background Error:', error);
    await logToWebhook('❌ Copy Error', [{ name: 'Error', value: error.message || 'Unknown error' }]);
  }
}
