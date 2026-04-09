'use client';

import { useState, useEffect, useCallback } from 'react';
import { 
  Shield, Zap, Layers, UserPlus, RefreshCw, Terminal, Settings, LogOut, Server, Menu, X
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type Section = 'VERIFY' | 'QUICK_NUKE' | 'COPY_SERVER' | 'SNIPER' | 'LEVELING' | 'MACRO' | 'SPEED';

interface DiscordUser {
  id: string;
  username: string;
  discriminator: string;
  avatar: string;
}

interface Guild {
  id: string;
  name: string;
  icon: string;
  owner: boolean;
  permissions: string;
}

export default function Home() {
  // Auth states
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [serverStatus, setServerStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [isBot, setIsBot] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<DiscordUser | null>(null);
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [selectedGuild, setSelectedGuild] = useState<Guild | null>(null);
  const [channels, setChannels] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState<Section>('QUICK_NUKE');
  const [logs, setLogs] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);

  // Speed settings
  const [speedSettings, setSpeedSettings] = useState({
    threads: 100,
    timeout: 1500,
    retries: 20,
    retryDelay: 0,
    mode: 'INSTANT' as 'BATCH' | 'INSTANT',
    burstSize: 50,
    burstDelay: 100,
    staggerDelay: 0
  });

  const [nukeSpeedSettings, setNukeSpeedSettings] = useState({
    threads: 200,
    timeout: 1000,
    retries: 30,
    retryDelay: 0,
    mode: 'INSTANT' as 'BATCH' | 'INSTANT',
    burstSize: 100,
    burstDelay: 50,
    staggerDelay: 0
  });

  // Nuker states
  const [newServerName, setNewServerName] = useState('NUKED BY TROJAN');
  const [nukeMessage, setNukeMessage] = useState('@everyone **NUKED BY TROJAN CONTROL v2.0**');
  const [nukeChannelCount, setNukeChannelCount] = useState(50);
  const [firstChannelName, setFirstChannelName] = useState('hello-trojan-was-here');
  const [nukeChannelNames, setNukeChannelNames] = useState('By-trojan, nuked, rip, ez');
  const [nukeSpamCount, setNukeSpamCount] = useState(10);
  const [nukeToggles, setNukeToggles] = useState({
    deleteChannels: true,
    deleteRoles: true,
    deleteEmojis: true,
    banMembers: false,
    kickMembers: false,
    createChannels: true,
    createRoles: true,
    spamChannels: true,
    adminEveryone: true,
    changeIdentity: true
  });

  // Copy states
  const [copySourceId, setCopySourceId] = useState('');
  const [copyTargetId, setCopyTargetId] = useState('');
  const [copyOptions, setCopyOptions] = useState({ roles: true, channels: true, settings: true });

  // Leveling states
  const [levelingChannelId, setLevelingChannelId] = useState('');
  const [levelingActive, setLevelingActive] = useState(false);
  const [levelingInterval, setLevelingInterval] = useState(4);

  // Sniper states
  const [sniperUsernames, setSniperUsernames] = useState('');
  const [sniperResults, setSniperResults] = useState<any[]>([]);

  // Macro states
  const [macroChannelId, setMacroChannelId] = useState('');
  const [macroMessage, setMacroMessage] = useState('TRJ BOT ON TOP');
  const [macroCount, setMacroCount] = useState(0);
  const [macroDuration, setMacroDuration] = useState(60);
  const [macroDelay, setMacroDelay] = useState(1);

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/health');
        if (res.ok) setServerStatus('online');
        else setServerStatus('offline');
      } catch {
        setServerStatus('offline');
      }
    };
    checkStatus();
  }, []);

  const addLog = useCallback((msg: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev].slice(0, 50));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedToken = token.trim();
    if (!trimmedToken || trimmedToken.length < 20) {
      setLoginError('Token is too short');
      return;
    }

    setIsLoading(true);
    setLoginError(null);

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: trimmedToken, isBot })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setUser(data.user);
      setGuilds(Array.isArray(data.guilds) ? data.guilds : []);
      setIsLoggedIn(true);
      addLog(`Logged in as ${data.user?.username}`);
    } catch (err: any) {
      setLoginError(err.message);
      addLog(`Login failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshGuilds = async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, isBot })
      });
      const data = await res.json();
      if (data.guilds) {
        setGuilds(Array.isArray(data.guilds) ? data.guilds : []);
        addLog('Server list refreshed.');
      }
    } catch (err) {
      addLog('Failed to refresh servers.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuildSelect = async (guild: Guild) => {
    setSelectedGuild(guild);
    setChannels([]);
    setRoles([]);
    try {
      const [channelsRes, rolesRes] = await Promise.all([
        fetch('/api/guild/channels', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, isBot, guildId: guild.id })
        }),
        fetch('/api/guild/roles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, isBot, guildId: guild.id })
        })
      ]);
      const channelsData = await channelsRes.json();
      const rolesData = await rolesRes.json();
      if (Array.isArray(channelsData)) setChannels(channelsData);
      if (Array.isArray(rolesData)) setRoles(rolesData);
    } catch (err) {
      console.error('Failed to fetch guild data', err);
    }
    setSidebarOpen(false);
  };

  const handleNuke = async () => {
    if (!selectedGuild) return;
    setIsLoading(true);
    addLog('🚀 Initiating Nuke Protocol...');
    try {
      const res = await fetch('/api/nuke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          isBot,
          guildId: selectedGuild.id,
          options: {
            newName: newServerName,
            message: nukeMessage,
            channelCount: nukeChannelCount,
            firstChannelName,
            channelNames: nukeChannelNames.split(',').map(s => s.trim()).filter(s => s),
            spamCount: nukeSpamCount,
            existingChannels: channels,
            existingRoles: roles,
            toggles: nukeToggles
          },
          speedSettings: nukeSpeedSettings
        })
      });
      const result = await res.json();
      if (result.success) {
        addLog('✅ Nuke deployed successfully!');
      } else {
        throw new Error(result.error);
      }
    } catch (err: any) {
      addLog(`❌ Nuke failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!copySourceId || !copyTargetId) {
      addLog('Error: Source and Target IDs required');
      return;
    }
    setIsLoading(true);
    addLog('📋 Starting server copy...');
    try {
      const res = await fetch('/api/copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, isBot, sourceId: copySourceId, targetId: copyTargetId, options: copyOptions, speedSettings })
      });
      const data = await res.json();
      if (data.success) {
        addLog('✅ Copy initiated!');
      } else {
        throw new Error(data.error);
      }
    } catch (err: any) {
      addLog(`❌ Copy failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSniper = async () => {
    const usernames = sniperUsernames.split('\n').map(u => u.trim()).filter(u => u);
    if (usernames.length === 0) {
      addLog('Error: No usernames to check');
      return;
    }
    setIsLoading(true);
    addLog(`🎯 Checking ${usernames.length} usernames...`);
    try {
      const res = await fetch('/api/sniper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, usernames })
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        setSniperResults(data);
        addLog('✅ Sniper completed!');
      } else {
        throw new Error(data.error);
      }
    } catch (err: any) {
      addLog(`❌ Sniper failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const generateUsernames = (type: '3L' | '4L' | 'RANDOM') => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789._';
    let newNames = '';
    for (let i = 0; i < 20; i++) {
      let name = '';
      const length = type === '3L' ? 3 : type === '4L' ? 4 : Math.floor(Math.random() * 5) + 3;
      for (let j = 0; j < length; j++) {
        name += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      newNames += name + '\n';
    }
    setSniperUsernames(newNames.trim());
    addLog(`✨ Generated 20 ${type} usernames.`);
  };

  const handleMacro = async () => {
    if (!macroChannelId) {
      addLog('Error: Channel ID required');
      return;
    }
    setIsLoading(true);
    addLog('⚡ Starting Macro...');
    try {
      const res = await fetch('/api/macro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token, isBot, channelId: macroChannelId, message: macroMessage,
          count: macroCount, duration: macroDuration, delay: macroDelay * 1000
        })
      });
      const data = await res.json();
      if (data.success) addLog('✅ Macro started!');
      else throw new Error(data.error);
    } catch (err: any) {
      addLog(`❌ Macro failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Leveling effect
  useEffect(() => {
    let interval: any;
    if (levelingActive && levelingChannelId) {
      addLog(`📈 Leveling started (${levelingInterval}s interval)...`);
      interval = setInterval(async () => {
        try {
          await fetch('/api/action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              token, isBot, guildId: selectedGuild?.id, type: 'SPAM',
              data: { message: 'Leveling...', count: 1, isRandom: true, targetChannelId: levelingChannelId },
              speedSettings: { ...speedSettings, threads: 1 }
            })
          });
        } catch (e) { /* ignore */ }
      }, levelingInterval * 1000);
    }
    return () => clearInterval(interval);
  }, [levelingActive, levelingChannelId, levelingInterval]);

  // Login Screen
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#0A0A0A]">
        <div className="w-full max-w-md matrix-card">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-[#00FF41]/10 rounded-full flex items-center justify-center mb-4 border border-[#00FF41]">
              <Shield className="w-8 h-8 text-[#00FF41]" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tighter text-[#00FF41]">TRJ BOT v2.0</h1>
            <div className="flex items-center gap-2 text-[10px] text-[#00FF41]/50 uppercase tracking-widest mt-2">
              <span className={cn('w-1.5 h-1.5 rounded-full', serverStatus === 'online' ? 'bg-[#00FF41] animate-pulse' : 'bg-red-500')} />
              {serverStatus === 'online' ? 'System Online' : 'System Offline'}
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="flex gap-2 p-1 bg-[#0A0A0A] border border-[#00FF41]/30 rounded">
              <button type="button" onClick={() => setIsBot(true)}
                className={cn('flex-1 py-2 text-xs font-bold transition-all', isBot ? 'bg-[#00FF41] text-[#0A0A0A]' : 'text-[#00FF41] hover:bg-[#00FF41]/10')}>
                BOT TOKEN
              </button>
              <button type="button" onClick={() => setIsBot(false)}
                className={cn('flex-1 py-2 text-xs font-bold transition-all', !isBot ? 'bg-[#00FF41] text-[#0A0A0A]' : 'text-[#00FF41] hover:bg-[#00FF41]/10')}>
                USER TOKEN
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-[10px] uppercase tracking-widest text-[#00FF41]/70">Access Token</label>
                <button type="button" onClick={() => setShowToken(!showToken)}
                  className="text-[10px] text-[#00FF41]/50 hover:text-[#00FF41] uppercase">
                  {showToken ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                type={showToken ? 'text' : 'password'}
                value={token}
                onChange={(e) => { setToken(e.target.value); setLoginError(null); }}
                placeholder="MTA..."
                className={cn('matrix-input', loginError && 'border-red-500 text-red-500')}
              />
              {loginError && (
                <div className="text-[10px] text-red-500 uppercase font-bold">{loginError}</div>
              )}
            </div>

            <button type="submit" disabled={isLoading} className="matrix-button w-full py-3">
              {isLoading ? 'AUTHENTICATING...' : 'AUTHENTICATE'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#00FF41]/10 text-[10px] text-[#00FF41]/30 text-center uppercase tracking-widest">
            v2.0.0 | Next.js 14
          </div>
        </div>
      </div>
    );
  }

  // Main Dashboard
  return (
    <div className="min-h-screen flex flex-col bg-[#0A0A0A]">
      {/* Header */}
      <header className="h-14 md:h-16 border-b border-[#00FF41]/20 flex items-center justify-between px-4 md:px-6 bg-[#1A1A1A]/30 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="md:hidden p-2 hover:bg-[#00FF41]/10 text-[#00FF41] rounded">
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <Shield className="w-5 h-5 md:w-6 md:h-6 text-[#00FF41]" />
          <div>
            <h2 className="text-xs md:text-sm font-bold tracking-tighter">TRJ BOT v2.0</h2>
            <div className="hidden md:flex items-center gap-2 text-[10px] text-[#00FF41]/50">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00FF41] animate-pulse" />
              SYSTEM ONLINE: {user?.username}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-6">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="hidden md:block text-right">
              <div className="text-[10px] text-[#00FF41]/50 uppercase">Active Server</div>
              <div className="text-xs font-bold truncate max-w-[120px]">{selectedGuild?.name || 'NONE'}</div>
            </div>
            <div className="w-7 h-7 md:w-8 md:h-8 rounded border border-[#00FF41]/30 bg-[#1A1A1A] flex items-center justify-center overflow-hidden">
              {selectedGuild?.icon ? (
                <img src={`https://cdn.discordapp.com/icons/${selectedGuild?.id}/${selectedGuild?.icon}.png`} alt="" className="w-full h-full object-cover" />
              ) : (
                <Server className="w-3 h-3 md:w-4 md:h-4 text-[#00FF41]/30" />
              )}
            </div>
          </div>
          <button onClick={() => setLogsOpen(!logsOpen)} className="md:hidden p-2 hover:bg-[#00FF41]/10 text-[#00FF41] rounded">
            <Terminal className="w-5 h-5" />
          </button>
          <button onClick={() => setIsLoggedIn(false)} className="p-2 hover:bg-[#00FF41]/10 text-[#00FF41] rounded">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className={cn(
          'fixed md:relative inset-y-0 left-0 z-40 w-64 border-r border-[#00FF41]/10 flex flex-col bg-[#1A1A1A]/95 md:bg-[#1A1A1A]/20 transition-transform duration-300',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        )} style={{ top: '56px' }}>
          <div className="p-4">
            <div className="text-[10px] text-[#00FF41]/30 uppercase tracking-widest mb-4">Navigation</div>
            <nav className="space-y-1">
              {[
                { id: 'VERIFY', icon: Shield, label: 'Verify Token' },
                { id: 'QUICK_NUKE', icon: Zap, label: 'Quick Nuker' },
                { id: 'COPY_SERVER', icon: Layers, label: 'Copy Server' },
                { id: 'SNIPER', icon: UserPlus, label: 'User Sniper' },
                { id: 'LEVELING', icon: RefreshCw, label: 'Leveling' },
                { id: 'MACRO', icon: Terminal, label: 'Macro' },
                { id: 'SPEED', icon: Settings, label: 'Speed Settings' },
              ].map((item) => (
                <button key={item.id} onClick={() => { setActiveSection(item.id as Section); setSidebarOpen(false); }}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2 text-xs font-bold transition-all uppercase tracking-wider',
                    activeSection === item.id ? 'bg-[#00FF41] text-[#0A0A0A]' : 'text-[#00FF41]/70 hover:bg-[#00FF41]/10 hover:text-[#00FF41]'
                  )}>
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="mt-auto p-4 border-t border-[#00FF41]/10">
            <div className="flex items-center justify-between mb-4">
              <div className="text-[10px] text-[#00FF41]/30 uppercase tracking-widest">Server List</div>
              <button onClick={refreshGuilds} disabled={isLoading}
                className="p-1 hover:bg-[#00FF41]/10 text-[#00FF41]/50 hover:text-[#00FF41] rounded">
                <RefreshCw className={cn('w-3 h-3', isLoading && 'animate-spin')} />
              </button>
            </div>
            <div className="space-y-1 max-h-48 md:max-h-64 overflow-y-auto pr-2">
              {guilds.length === 0 ? (
                <div className="text-[10px] text-[#00FF41]/20 italic text-center py-4">No servers found.</div>
              ) : guilds.map((guild) => (
                <button key={guild.id} onClick={() => handleGuildSelect(guild)}
                  className={cn(
                    'w-full flex items-center gap-2 px-2 py-1.5 text-[10px] transition-all text-left',
                    selectedGuild?.id === guild.id ? 'bg-[#00FF41]/20 text-[#00FF41] border-l-2 border-[#00FF41]' : 'text-[#00FF41]/50 hover:bg-[#00FF41]/5 hover:text-[#00FF41]'
                  )}>
                  <div className="w-4 h-4 rounded-sm bg-[#1A1A1A] flex-shrink-0 flex items-center justify-center overflow-hidden border border-[#00FF41]/20">
                    {guild.icon ? (
                      <img src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png`} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Server className="w-2 h-2" />
                    )}
                  </div>
                  <span className="truncate">{guild.name}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 relative">
          {!selectedGuild && activeSection !== 'SNIPER' && activeSection !== 'VERIFY' && (
            <div className="absolute inset-0 bg-[#0A0A0A]/80 backdrop-blur-sm z-10 flex items-center justify-center">
              <div className="text-center p-4">
                <Shield className="w-12 h-12 text-[#00FF41] mx-auto mb-4 animate-bounce" />
                <h3 className="text-lg md:text-xl font-bold uppercase tracking-widest">Select a Server</h3>
                <p className="text-[#00FF41]/50 text-xs mt-2">Choose from sidebar</p>
              </div>
            </div>
          )}

          <div className="max-w-4xl mx-auto space-y-6">
            {/* Section Header */}
            <div className="flex items-center justify-between border-b border-[#00FF41]/20 pb-4">
              <h1 className="text-xl md:text-2xl font-bold tracking-tighter uppercase">{activeSection.replace('_', ' ')}</h1>
              <div className="px-3 py-1 bg-[#00FF41]/10 border border-[#00FF41]/30 text-[10px] font-bold">READY</div>
            </div>

            {/* VERIFY Section */}
            {activeSection === 'VERIFY' && (
              <div className="matrix-card flex flex-col items-center justify-center py-12">
                <Shield className="w-16 h-16 text-[#00FF41] mb-4 animate-pulse" />
                <h3 className="text-lg font-bold uppercase tracking-widest mb-2">Token Verification</h3>
                <p className="text-[#00FF41]/50 text-xs mb-8">Token is valid and verified.</p>
                {user && (
                  <div className="p-4 border border-[#00FF41]/30 bg-[#00FF41]/5 rounded w-full max-w-md">
                    <div className="flex items-center gap-4">
                      <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`}
                        className="w-12 h-12 rounded-full border border-[#00FF41]" alt="" />
                      <div>
                        <div className="text-sm font-bold text-[#00FF41]">{user.username}#{user.discriminator}</div>
                        <div className="text-[10px] text-[#00FF41]/50 uppercase">ID: {user.id}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* QUICK_NUKE Section */}
            {activeSection === 'QUICK_NUKE' && (
              <div className="matrix-card border-red-500/50 bg-red-500/5 space-y-6">
                <div className="flex items-center gap-4">
                  <Zap className="w-8 h-8 text-red-500" />
                  <div>
                    <h3 className="text-lg font-bold text-red-500 uppercase">Nuker Control Suite</h3>
                    <p className="text-xs text-red-500/70">Server destruction protocol</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">New Server Name</label>
                    <input type="text" value={newServerName} onChange={(e) => setNewServerName(e.target.value)} className="matrix-input text-xs" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Channel Count</label>
                    <input type="number" value={nukeChannelCount} onChange={(e) => setNukeChannelCount(parseInt(e.target.value))} className="matrix-input text-xs" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">First Channel Name</label>
                    <input type="text" value={firstChannelName} onChange={(e) => setFirstChannelName(e.target.value)} className="matrix-input text-xs" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Spam Count</label>
                    <input type="number" value={nukeSpamCount} onChange={(e) => setNukeSpamCount(parseInt(e.target.value))} className="matrix-input text-xs" />
                  </div>
                  <div className="md:col-span-2 space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Spam Message</label>
                    <textarea value={nukeMessage} onChange={(e) => setNukeMessage(e.target.value)} className="matrix-input text-xs h-20 resize-none" />
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {Object.entries(nukeToggles).map(([key, value]) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer p-2 border border-[#00FF41]/20 rounded hover:border-[#00FF41]">
                      <input type="checkbox" checked={value} onChange={(e) => setNukeToggles(prev => ({ ...prev, [key]: e.target.checked }))} className="accent-[#00FF41]" />
                      <span className="text-[10px] uppercase truncate">{key.replace(/([A-Z])/g, ' $1')}</span>
                    </label>
                  ))}
                </div>

                <button onClick={handleNuke} disabled={isLoading}
                  className="w-full py-4 bg-red-500 text-white font-bold uppercase tracking-widest hover:bg-red-600 transition-all disabled:opacity-50">
                  {isLoading ? 'EXECUTING...' : 'INITIATE NUKE'}
                </button>
              </div>
            )}

            {/* COPY_SERVER Section */}
            {activeSection === 'COPY_SERVER' && (
              <div className="matrix-card space-y-6">
                <div className="flex items-center gap-4">
                  <Layers className="w-6 h-6 text-[#00FF41]" />
                  <h3 className="text-lg font-bold uppercase">Server Copy Module</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Source Server ID</label>
                    <input type="text" value={copySourceId} onChange={(e) => setCopySourceId(e.target.value)}
                      className="matrix-input text-xs" placeholder="Copy FROM" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Target Server ID</label>
                    <input type="text" value={copyTargetId} onChange={(e) => setCopyTargetId(e.target.value)}
                      className="matrix-input text-xs" placeholder="Copy TO" />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4">
                  {['roles', 'channels', 'settings'].map(opt => (
                    <label key={opt} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={(copyOptions as any)[opt]}
                        onChange={(e) => setCopyOptions(prev => ({ ...prev, [opt]: e.target.checked }))}
                        className="accent-[#00FF41] w-4 h-4" />
                      <span className="text-xs uppercase">{opt}</span>
                    </label>
                  ))}
                </div>

                <button onClick={handleCopy} disabled={isLoading} className="matrix-button w-full py-3">
                  {isLoading ? 'COPYING...' : 'START CLONING'}
                </button>
              </div>
            )}

            {/* SNIPER Section */}
            {activeSection === 'SNIPER' && (
              <div className="matrix-card space-y-6">
                <div className="flex items-center gap-4">
                  <UserPlus className="w-6 h-6 text-[#00FF41]" />
                  <h3 className="text-lg font-bold uppercase">Username Sniper</h3>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] uppercase text-[#00FF41]/70">Usernames</label>
                      <div className="flex gap-1">
                        <button onClick={() => generateUsernames('3L')} className="text-[8px] bg-[#00FF41]/10 px-2 py-1 border border-[#00FF41]/30 rounded">3L</button>
                        <button onClick={() => generateUsernames('4L')} className="text-[8px] bg-[#00FF41]/10 px-2 py-1 border border-[#00FF41]/30 rounded">4L</button>
                        <button onClick={() => generateUsernames('RANDOM')} className="text-[8px] bg-[#00FF41]/10 px-2 py-1 border border-[#00FF41]/30 rounded">RAND</button>
                      </div>
                    </div>
                    <textarea value={sniperUsernames} onChange={(e) => setSniperUsernames(e.target.value)}
                      className="matrix-input h-48 text-xs font-mono resize-none" placeholder="One per line..." />
                    <button onClick={handleSniper} disabled={isLoading} className="matrix-button w-full py-2">
                      {isLoading ? 'CHECKING...' : 'START SNIPER'}
                    </button>
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Results</label>
                    <div className="matrix-input h-[280px] overflow-y-auto p-3 space-y-1 text-[10px]">
                      {sniperResults.length === 0 ? (
                        <div className="text-[#00FF41]/20 italic text-center py-16">No results yet</div>
                      ) : sniperResults.map((res, i) => (
                        <div key={i} className="flex justify-between items-center border-b border-[#00FF41]/10 pb-1">
                          <span className="text-[#00FF41]/80">{res.username}</span>
                          <span className={cn(
                            'px-2 py-0.5 rounded text-[9px] font-bold uppercase',
                            res.status === 'available' ? 'bg-[#00FF41] text-[#0A0A0A]' : 'text-red-500 border border-red-500/30'
                          )}>{res.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* LEVELING Section */}
            {activeSection === 'LEVELING' && (
              <div className="matrix-card space-y-6">
                <div className="flex items-center gap-4">
                  <RefreshCw className="w-6 h-6 text-[#00FF41]" />
                  <h3 className="text-lg font-bold uppercase">Auto Leveling</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Channel ID</label>
                    <input type="text" value={levelingChannelId} onChange={(e) => setLevelingChannelId(e.target.value)}
                      className="matrix-input text-xs" placeholder="Target channel" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Interval (Seconds)</label>
                    <input type="number" value={levelingInterval} onChange={(e) => setLevelingInterval(parseInt(e.target.value) || 1)}
                      className="matrix-input text-xs" min="1" />
                  </div>
                </div>

                <button onClick={() => setLevelingActive(!levelingActive)}
                  className={cn('matrix-button w-full py-4 text-sm font-bold', levelingActive && 'bg-red-500 border-red-500 text-white')}>
                  {levelingActive ? 'STOP LEVELING' : 'START LEVELING'}
                </button>
              </div>
            )}

            {/* MACRO Section */}
            {activeSection === 'MACRO' && (
              <div className="matrix-card space-y-6">
                <div className="flex items-center gap-4">
                  <Terminal className="w-6 h-6 text-[#00FF41]" />
                  <h3 className="text-lg font-bold uppercase">Macro Spam</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Channel ID</label>
                    <input type="text" value={macroChannelId} onChange={(e) => setMacroChannelId(e.target.value)}
                      className="matrix-input text-xs" placeholder="Target channel" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Message</label>
                    <textarea value={macroMessage} onChange={(e) => setMacroMessage(e.target.value)}
                      className="matrix-input h-20 text-xs resize-none" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Duration (0=∞)</label>
                    <input type="number" value={macroDuration} onChange={(e) => setMacroDuration(parseInt(e.target.value) || 0)}
                      className="matrix-input text-xs" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase text-[#00FF41]/70">Delay (Seconds)</label>
                    <input type="number" step="0.5" value={macroDelay} onChange={(e) => setMacroDelay(parseFloat(e.target.value) || 0)}
                      className="matrix-input text-xs" />
                  </div>
                </div>

                <button onClick={handleMacro} disabled={isLoading} className="matrix-button w-full py-3">
                  {isLoading ? 'SPAMMING...' : 'START MACRO'}
                </button>
              </div>
            )}

            {/* SPEED Section */}
            {activeSection === 'SPEED' && (
              <div className="matrix-card space-y-6">
                <div className="flex items-center gap-4">
                  <Settings className="w-6 h-6 text-[#00FF41]" />
                  <h3 className="text-lg font-bold uppercase">Speed Configuration</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase text-[#00FF41]/70">Mode</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => setSpeedSettings(prev => ({ ...prev, mode: 'BATCH' }))}
                          className={cn('py-2 text-xs border', speedSettings.mode === 'BATCH' ? 'bg-[#00FF41] text-[#0A0A0A] border-[#00FF41]' : 'border-[#00FF41]/30')}>
                          Batch
                        </button>
                        <button onClick={() => setSpeedSettings(prev => ({ ...prev, mode: 'INSTANT' }))}
                          className={cn('py-2 text-xs border', speedSettings.mode === 'INSTANT' ? 'bg-[#00FF41] text-[#0A0A0A] border-[#00FF41]' : 'border-[#00FF41]/30')}>
                          Instant
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <label className="text-[10px] uppercase text-[#00FF41]/70">Threads</label>
                        <span className="text-xs text-[#00FF41]">{speedSettings.threads}</span>
                      </div>
                      <input type="range" min="1" max="500" value={speedSettings.threads}
                        onChange={(e) => setSpeedSettings(prev => ({ ...prev, threads: parseInt(e.target.value) }))}
                        className="w-full accent-[#00FF41]" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <label className="text-[10px] uppercase text-[#00FF41]/70">Timeout (ms)</label>
                        <span className="text-xs text-[#00FF41]">{speedSettings.timeout}ms</span>
                      </div>
                      <input type="range" min="100" max="10000" step="100" value={speedSettings.timeout}
                        onChange={(e) => setSpeedSettings(prev => ({ ...prev, timeout: parseInt(e.target.value) }))}
                        className="w-full accent-[#00FF41]" />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <label className="text-[10px] uppercase text-[#00FF41]/70">Retries</label>
                        <span className="text-xs text-[#00FF41]">{speedSettings.retries}</span>
                      </div>
                      <input type="range" min="0" max="50" value={speedSettings.retries}
                        onChange={(e) => setSpeedSettings(prev => ({ ...prev, retries: parseInt(e.target.value) }))}
                        className="w-full accent-[#00FF41]" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <label className="text-[10px] uppercase text-[#00FF41]/70">Retry Delay (ms)</label>
                        <span className="text-xs text-[#00FF41]">{speedSettings.retryDelay}ms</span>
                      </div>
                      <input type="range" min="0" max="2000" step="10" value={speedSettings.retryDelay}
                        onChange={(e) => setSpeedSettings(prev => ({ ...prev, retryDelay: parseInt(e.target.value) }))}
                        className="w-full accent-[#00FF41]" />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Logs Sidebar */}
        <aside className={cn(
          'fixed md:relative inset-y-0 right-0 z-40 w-72 md:w-80 border-l border-[#00FF41]/10 flex flex-col bg-[#1A1A1A]/95 md:bg-[#1A1A1A]/30 transition-transform duration-300',
          logsOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'
        )} style={{ top: '56px' }}>
          <div className="p-4 border-b border-[#00FF41]/10 flex items-center justify-between">
            <div className="text-[10px] text-[#00FF41]/30 uppercase tracking-widest">Console</div>
            <button onClick={() => setLogsOpen(false)} className="md:hidden text-[#00FF41]/50">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 font-mono text-[10px] space-y-1">
            {logs.length === 0 && <div className="text-[#00FF41]/20 italic">Waiting...</div>}
            {logs.map((log, i) => (
              <div key={i} className={cn(
                'break-words',
                log.includes('failed') || log.includes('Error') ? 'text-red-500' :
                log.includes('SUCCESS') || log.includes('✅') ? 'text-[#00FF41] font-bold' : 'text-[#00FF41]/70'
              )}>{log}</div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
