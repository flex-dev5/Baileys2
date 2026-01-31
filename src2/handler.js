import fs, { readdirSync, statSync, unlinkSync, existsSync, readFileSync, watch, watchFile, unwatchFile, mkdirSync, writeFileSync } from 'fs';
import path, { join, dirname, extname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

import chalk from 'chalk';

import { useWaMessage, printMessage } from './lib/socket.js';
 import { chickRole, msg, getLevel, msgPermission, metadataUser } from './lib/system.js';
 import { cleanCaching, formatTime, wait } from './lib/utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



export async function onMessageUpdate(update) {
    if (!update) return;
    const conn = this;
    conn.uptime = conn.uptime || Date.now();
    conn.formatTime = formatTime;
    
    await conn.insertAllGroup();
    let m = update.messages[update.messages.length - 1];
    if (!m) return;

    if (global.db.data == null) await global.loadDatabase();

    let user, chatGroup, chatPrivate, chatChannel, settings, member;
    let participants, memberUser, memberBot, isCreator, isAdmin, isBotAdmin;
    let userMetadata, groupMetadata, channelMetadata;

    const settingData = {
        name: conn.user.name || conn.user.jid,
        onlyMe: false,
        onlyOwner: false,
        onlyPrivate: false,
        onlyGroup: false,
        autoRead: true,
        autoReply: false,
        autoReact: false,
        autoLevel: true,
        autoDownload: false,
        autoNotification: false,
        antiCall: false,
        antiPrivate: false,
        antiGroup: false,
        antiSpam: true,
        linked: false,
        blacklist: {},
        stats: {
            totalUsers: Object.keys(global.db.data.users || {}).length,
            totalGroups: Object.keys(global.db.data.chats?.group || {}).length,
            totalMessages: 0,
            totalCommands: 0
        },
        upTime: {
            connect: process.uptime(),
            online: Date.now() - process.uptime(),
            action: Date.now()
        }
    };

    const userData = (name = "Unknown", role = "user", metadata = {}) => ({
        name,
        exp: 0,
        level: 1,
        limit: 10,
        coins: 0,
        lastClaim: Date.now(),
        registered: false,
        banned: false,
        warn: 0,
        premium: false,
        premiumExpire: 0,
        role,
        stats: {
            totalMessages: 0,
            totalCommands: 0,
            lastActivity: Date.now()
        },
        language: metadata.languageCode || "ar",
        metadata
    });

    const memberData = (name = "", isAdmin = false, isCreator = false) => ({
        name,
        exp: 0,
        level: 1,
        joinAt: Date.now(),
        lastSeen: Date.now(),
        isAdmin,
        isCreator,
        warn: 0,
        muted: false,
        muteExpire: 0,
        stats: {
            messages: 0,
            commands: 0,
            lastActivity: Date.now()
        }
    });

    const groupData = (name = "Unknown", description = "Unknown", url = "Unknown") => ({
        name,
        description,
        url,
        detect: false,
        welcome: false,
        mute: false,
        muteAt: 0,
        banned: false,
        bannedAt: 0,
        antiFake: false,
        antiLink: false,
        antiSpam: true,
        antiBadword: false,
        autoDownload: false,
        autoLevel: true,
        onlyCreator: false,
        onlyAdmin: false,
        joinAt: Date.now(),
        expiredAt: 0,
        settings: {
            maxWarning: 3,
            muteDuration: 60
        },
        stats: {
            totalMessages: 0,
            totalCommands: 0,
            lastActivity: Date.now()
        },
        member: {}
    });

    const privateData = (name = "Unknown") => ({
        name,
        url: "",
        registered: false,
        premium: false,
        premiumExpire: 0,
        lastContact: Date.now(),
        stats: {
            totalMessages: 0,
            totalCommands: 0,
            lastActivity: Date.now()
        }
    });

    const channelData = (name = "Unknown", description = "Unknown", url = "Unknown", metadata = {}) => ({
        name,
        description,
        url,
        followers: metadata.thread_metadata?.subscribers_count || 0,
        views: 0,
        isSubscribed: false,
        subscriptionDate: 0,
        stats: {
            totalMessages: 0,
            totalCommands: 0,
            lastActivity: Date.now()
        }
    });

    try {
        m = useWaMessage(conn, m) || m;
        if (!m) return;
        
        m.exp = 0;
        m.limit = 0;
        m.coins = 0;

        const isUser = m.sender.endsWith('s.whatsapp.net');
        const isGroup = m.isGroup;
        const isPrivate = m.isPrivate;
        const isChannel = m.isChannel;

        const isOwner = chickRole.isOwner(m.sender);
        const isPrem = chickRole.isPrem(m.sender);
        const isMode = chickRole.isMod(m.sender);
        const role = isOwner ? "owner" : isPrem ? "premium" : isMode ? "mode" : "user";
        
        const userPremInfo = chickRole.getPremInfo(m.sender);
        const premExpiry = (userPremInfo && userPremInfo.expiry !== true && typeof userPremInfo.expiry === 'number') 
            ? userPremInfo.expiry 
            : (isPrem ? 9999999999999 : 0);

        const now = Date.now();
        const today = new Date(now).toDateString();

        const initializeDatabase = () => {
            if (!global.db.data.users) global.db.data.users = {};
            if (!global.db.data.settings) global.db.data.settings = {};
            if (!global.db.data.chats) global.db.data.chats = { group: {}, private: {}, channel: {} };
            
            global.db.data.chats.group = global.db.data.chats.group || {};
            global.db.data.chats.private = global.db.data.chats.private || {};
            global.db.data.chats.channel = global.db.data.chats.channel || {};
            
            settings = global.db.data.settings[conn.user.jid];
            if (typeof settings !== 'object') {
                global.db.data.settings[conn.user.jid] = settingData;
                settings = global.db.data.settings[conn.user.jid];
            }
        };

        const fetchMetadata = async () => {
            const metadata = {};
            
            if (isUser) {
                try {
                    metadata.user = await metadataUser(m.sender).catch(() => ({}));
                } catch {
                    metadata.user = {};
                }
            }
            
            if (isGroup) {
                try {
                    metadata.group = conn.chats?.group?.[m.chat]?.metadata || 
                                     await conn.groupMetadata(m.chat).catch(() => ({}));
                } catch {
                    metadata.group = {};
                }
            }
            
            if (isChannel) {
                try {
                    metadata.channel = await conn.newsletterMetadata('jid', m.chat).catch(() => ({}));
                } catch {
                    metadata.channel = {};
                }
            }
            
            return metadata;
        };

        const processUserData = () => {
            if (!isUser) return;
            
            initializeDatabase();
            
            const cachedUser = global.db.data.users[m.sender];
            
            if (!cachedUser || typeof cachedUser !== 'object') {
                global.db.data.users[m.sender] = userData(
                    m.name || "Unknown",
                    role,
                    userMetadata
                );
                user = global.db.data.users[m.sender];
                user.registered = isOwner || isPrem || isMode;
                user.premium = isOwner || isPrem || isMode;
                user.premiumExpire = premExpiry;
            } else {
                user = cachedUser;
                
                const lastClaimDate = user.lastClaim ? new Date(user.lastClaim).toDateString() : null;
                if (lastClaimDate !== today) {
                    user.limit = 10;
                    user.lastClaim = now;
                }
                
                if (!user.language) user.language = userMetadata.languageCode || "ar";
                if (!user.metadata) user.metadata = userMetadata;
                
                user.lastActivity = now;
            }
        };

        const processGroupData = async () => {
            if (!isGroup) return;
            
            initializeDatabase();
            
            chatGroup = global.db.data.chats.group[m.chat];
            
            if (!chatGroup || typeof chatGroup !== 'object') {
                global.db.data.chats.group[m.chat] = groupData(
                    groupMetadata.subject || "Unknown",
                    groupMetadata.desc || "Unknown",
                    groupMetadata.inviteCode ? `https://chat.whatsapp.com/${groupMetadata.inviteCode}` : "Unknown"
                );
                chatGroup = global.db.data.chats.group[m.chat];
            }
            
            if (chatGroup.expiredAt && chatGroup.expiredAt > 0 && now > chatGroup.expiredAt) {
                await conn.sendMessage(m.chat, { text: "Group subscription expired. Leaving now." });
                await conn.groupLeave(m.chat);
                delete global.db.data.chats.group[m.chat];
                return false;
            }
            
            participants = groupMetadata.participants || [];
            memberUser = participants.find(u => u.phoneNumber === m.sender) || {};
            memberBot = participants.find(u => u.phoneNumber === conn.user.jid) || {};
            isCreator = memberUser?.admin === 'superadmin';
            isAdmin = isCreator || memberUser?.admin === 'admin';
            isBotAdmin = memberBot?.admin === 'superadmin' || memberBot?.admin === 'admin';
            
            if (!chatGroup.member[m.sender] && isUser) {
                chatGroup.member[m.sender] = memberData(
                    m.name || "",
                    isAdmin,
                    isCreator
                );
            }
            
            member = chatGroup.member[m.sender];
            if (!member.name) member.name = m.name || "";
            member.isCreator = isCreator;
            member.isAdmin = isAdmin;
            member.lastSeen = now;
            member.stats.lastActivity = now;
            if (!member.language) member.language = userMetadata.languageCode || "ar";
            if (!member.metadata) member.metadata = userMetadata;
            
            chatGroup.stats.lastActivity = now;
            return true;
        };

        const processPrivateData = () => {
            if (!isPrivate) return;
            
            initializeDatabase();
            
            chatPrivate = global.db.data.chats.private[m.chat];
            
            if (!chatPrivate || typeof chatPrivate !== 'object') {
                global.db.data.chats.private[m.chat] = privateData(m.name || "Unknown");
                chatPrivate = global.db.data.chats.private[m.chat];
            }
            
            chatPrivate.url = `https://wa.me/${m.chat.split("@")[0]}`;
            chatPrivate.lastContact = now;
            chatPrivate.stats.lastActivity = now;
        };

        const processChannelData = () => {
            if (!isChannel) return;
            
            initializeDatabase();
            
            chatChannel = global.db.data.chats.channel[m.chat];
            
            if (!chatChannel || typeof chatChannel !== 'object') {
                const threadMeta = channelMetadata.thread_metadata || {};
                global.db.data.chats.channel[m.chat] = channelData(
                    threadMeta.name?.text || "Unknown",
                    threadMeta.description?.text || "Unknown",
                    threadMeta.invite ? `https://whatsapp.com/channel/${threadMeta.invite}` : "Unknown",
                    channelMetadata
                );
                chatChannel = global.db.data.chats.channel[m.chat];
            }
            
            chatChannel.stats.lastActivity = now;
        };

        const metadata = await fetchMetadata();
        userMetadata = metadata.user || {};
        groupMetadata = metadata.group || {};
        channelMetadata = metadata.channel || {};

        processUserData();
        const groupActive = isGroup ? await processGroupData() : false;
        processPrivateData();
        processChannelData();
        
        if (isGroup && !groupActive) return;
        if (m.isBaileys && m?.sender === conn?.user?.jid) return;
        
        conn.db = global.db.data;
        
        const pluginDir = global.dirBot.plugins;
        const prefixPattern = conn.prefix || '‎\\/!.|•√§∆%✓&\\?';
        const prefixRegex = new RegExp('^[' + prefixPattern.replace(/[|\\{}()[\]^$+*?.\-\^]/g, '\\$&') + ']');
        
        m.exp += Math.ceil(Math.random() * 10);
        
        const commandProcessors = {
            before: async (plugin, m, metadata) => {
                if (typeof plugin.before !== 'function') return false;
                return await plugin.before.call(conn, m, metadata);
            },
            
            all: async (plugin, m, metadata) => {
                if (typeof plugin.all !== 'function') return;
                try {
                    await plugin.all.call(conn, m, metadata);
                } catch (error) {
                    console.error("Error in plugin.all:", error);
                }
            },
            
            command: async (plugin, m, metadata, usedPrefix, noPrefix, command, args, text) => {
                try {
                    await plugin.call(conn, m, metadata);
                } catch (error) {
                    console.error("Error in plugin.command:", error);
                }
            }
        };

        const permissionChecks = {
            isSpamBlocked: () => {
                if (!settings?.antiSpam) return false;
                const spamKey = `${m.sender}:${m.command}`;
                const spamTime = global.spamCache = global.spamCache || {};
                if (spamTime[spamKey] && now - spamTime[spamKey] < 3000) {
                    return true;
                }
                spamTime[spamKey] = now;
                return false;
            },
            
            checkPermissions: async (plugin, notifi) => {
                if (plugin.owner && !isOwner) {
                    await notifi('owner', m, conn);
                    return false;
                }
                if (plugin.mods && !isMode && !isOwner) {
                    await notifi('mods', m, conn);
                    return false;
                }
                if (plugin.premium && !isPrem && !isOwner && !isMode) {
                    await notifi('premium', m, conn);
                    return false;
                }
                if (plugin.group && !isGroup) {
                    await notifi('group', m, conn);
                    return false;
                }
                if (plugin.private && !isPrivate) {
                    await notifi('private', m, conn);
                    return false;
                }
                if (plugin.admin && !isAdmin && !isOwner && !isMode) {
                    await notifi('admin', m, conn);
                    return false;
                }
                if (plugin.botAdmin && !isBotAdmin) {
                    await notifi('botAdmin', m, conn);
                    return false;
                }
          /*      if (plugin.unreg && user && !user.registered &&!isOwner) {
                    await notifi('unreg', m, conn);
                    return false;
                } */
                return true
            }, 
            
            checkUserStatus: async (notifi) => {
                if (!isOwner && !isPrem && !isMode) {
                    if (user && !user.registered) {
                        const lastWelcome = user.lastWelcome ? new Date(user.lastWelcome).toDateString() : null;
                        if (lastWelcome !== today) {
                            await conn.sendMessage(m.chat, { 
                                text: msg.private.welcome
                                    .replace('@version', '1.0')
                                    .replace('@prefix', global.prefix) 
                            }, { quoted: m });
                            user.lastWelcome = now;
                        }
                        await notifi('unreg', m, conn);
                        return false;
                    }
                    
                    if (user && user.banned) {
                        await notifi('banreg', m, conn);
                        return false;
                    }
                    
                    if (user && user.limit <= 0) {
                        await notifi('limit', m, conn);
                        return false;
                    }
                }
                return true;
            },
            
            checkLimit: (plugin, notifi) => {
                const pluginCost = plugin.limit || 0;
                if (pluginCost > 0 && user && user.limit >= pluginCost && !isOwner && !isPrem && !isMode) {
                    user.limit -= pluginCost;
                    m.limit = -pluginCost;
                    return true;
                } else if (pluginCost > 0 && user && user.limit < pluginCost && !isOwner && !isPrem && !isMode) {
                    notifi('limit', m, conn);
                    return false;
                }
                return true;
            }
        };

        const updateDatabaseStats = () => {
            if (user) {
                user.exp += m.exp;
                if (m.limit > 0) user.limit += m.limit;
                if (m.coins > 0) user.coins += m.coins;
                
                if (user.premiumExpire && user.premiumExpire < now) {
                    user.premium = false;
                    user.role = "user";
                }
                
                const oldLevel = user.level;
                const levelInfo = getLevel(user.exp);
                user.level = levelInfo.level;
                
                if (user.level > oldLevel) {
                    conn.sendMessage(
                        m.chat,
                        { 
                            text: msg.level.up
                                .replace('@level', user.level)
                                .replace('@levelName', levelInfo.name) 
                        },
                        { quoted: m }
                    ).catch(() => {});
                }
                
                user.stats.totalMessages++;
                if (m.command) user.stats.totalCommands++;
            }
            
            if (member && chatGroup) {
                member.exp += m.exp;
                const memberLevelInfo = getLevel(member.exp);
                member.level = memberLevelInfo.level;
                member.stats.messages++;
                if (m.command) member.stats.commands++;
            }
            
            if (chatGroup) {
                chatGroup.stats.totalMessages++;
                if (m.command) chatGroup.stats.totalCommands++;
            }
            
            if (isPrivate && chatPrivate) {
                chatPrivate.stats.totalMessages++;
                if (m.command) chatPrivate.stats.totalCommands++;
            }
            
            if (isChannel && chatChannel) {
                chatChannel.stats.totalMessages++;
                if (m.command) chatChannel.stats.totalCommands++;
            }
            
            if (settings) {
                settings.stats.totalMessages++;
                if (m.command) settings.stats.totalCommands++;
                
                settings.stats.totalUsers = Object.keys(global.db.data.users || {}).length;
                settings.stats.totalGroups = Object.keys(global.db.data.chats?.group || {}).length;
            }
        };

        for (let pluginName in global.plugins) {
            const plugin = global.plugins[pluginName];
            if (!plugin || plugin.disabled) continue;
            
            const pluginPath = join(pluginDir, pluginName);
            const _prefix = plugin.customPrefix || prefixRegex;
            const match = _prefix.exec(m.text);
            
            if (!match) {
                const allMetadata = {
                    text: m.text,
                    match: [match, _prefix],
                    conn,
                    participants,
                    groupMetadata,
                    user: memberUser,
                    bot: memberBot,
                    db: global.db.data,
                    isOwner,
                    isPrem,
                    isMode,
                    isCreator,
                    isAdmin,
                    isBotAdmin,
                    update,
                    chatUpdate: update,
                    pluginDir,
                    pluginPath
                };
                
                await commandProcessors.all(plugin, m, allMetadata);
                continue;
            }
            
            if (await commandProcessors.before(plugin, m, {
                text: m.text,
                match: [match, _prefix],
                conn,
                participants,
                groupMetadata,
                user: memberUser,
                bot: memberBot,
                db: global.db.data,
                isOwner,
                isPrem,
                isMode,
                isCreator,
                isAdmin,
                isBotAdmin,
                update,
                chatUpdate: update,
                pluginDir,
                pluginPath
            })) {
                continue;
            }
            
            if (typeof plugin !== 'function') continue;
            
            const usedPrefix = match[0];
            const noPrefix = m.text.replace(usedPrefix, '');
            const [command, ...args] = noPrefix.trim().split(/\s+/).filter(v => v);
            const text = args.join(' ');
            const cmd = (command || '').toLowerCase();
            
            const isAccept = plugin.command instanceof RegExp
                ? plugin.command.test(cmd)
                : Array.isArray(plugin.command)
                ? plugin.command.some(cmdPattern => 
                    cmdPattern instanceof RegExp 
                        ? cmdPattern.test(cmd)
                        : cmdPattern === cmd
                )
                : typeof plugin.command === 'string'
                ? plugin.command === cmd
                : false;
            
            if (!isAccept) continue;
            
            m.plugin = pluginName;
            m.command = noPrefix || cmd;
            
            const notifi = plugin.notifi || global.notification;
            
            if (permissionChecks.isSpamBlocked()) {
                await conn.sendMessage(m.chat, { 
                    text: "Anti-spam: Please wait before sending another command." 
                }, { quoted: m });
                break;
            }
            
            if (!await permissionChecks.checkUserStatus(notifi)) break;
            if (!await permissionChecks.checkPermissions(plugin, notifi)) break;
            if (!permissionChecks.checkLimit(plugin, notifi)) break;
            
            const cmdMetadata = {
                text,
                match: [match, _prefix],
                args,
                _args: args,
                usedPrefix,
                noPrefix,
                command: cmd,
                conn,
                participants,
                groupMetadata,
                user: memberUser,
                bot: memberBot,
                db: global.db.data,
                isOwner,
                isPrem,
                isMode,
                isCreator,
                isAdmin,
                isBotAdmin,
                update,
                chatUpdate: update,
                pluginDir,
                pluginPath
            };
            
            try {
                await commandProcessors.command(plugin, m, cmdMetadata, usedPrefix, noPrefix, cmd, args, text);
                
                if (typeof plugin.after === 'function') {
                    await plugin.after.call(conn, m, cmdMetadata);
                }
                
            } catch (error) {
                console.error(`Error executing plugin ${pluginName}:`, error);
            } finally {
                updateDatabaseStats();
            }
            
            break;
        }

    } catch (error) {
        console.error("Error in onMessageUpdate:", error);
    } finally {
        if (settings?.autoRead) {
            await conn.readMessages([m.key]).catch(() => {});
        }
        if (!settings?.onlyMe) {
            await printMessage(conn, m);
        }
    }
}

export async function onMembersUpdate(update) {
      try {
        
      } catch (error) {
        console.error(chalk.red('▷ Error in onMembersUpdate:'), error.message);
      }
}

export async function onGroupUpdate(update) {
      try {
        
      } catch (error) {
        console.error(chalk.red('▷ Error in onGroupUpdate:'), error.message);
      }
}

export async function onDeleteUpdate(update) {
      try {
        
      } catch (error) {
        console.error(chalk.red('▷ Error in onDeleteUpdate:'), error.message);
      }
}

export async function onCallUpdate(update) {
      try {
        
      } catch (error) {
        console.error(chalk.red('▷ Error in onCallUpdate:'), error.message);
      }
}


global.notification = async (type, m, conn) => {
   const msg = msgPermission(type);
   
   const language = global.db.data.users[m.sender].language || "ar";
   const rowMsg = await conn.getTranslate(msg, language) || msg;
   
   return await conn.sendMessage(
     m.chat,
     { text: rowMsg },
     { quoted: m }
   );
}


let file = fileURLToPath(import.meta.url);
watchFile(file, async () => {
    unwatchFile(file);
    console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
    console.log(chalk.cyan.bold('⇌ Updating handler.js Please wait a moment!'));
    console.log(chalk.yellowBright(`⇌ Updated 'handler.js' at ${global.timeNowSimple()}`));
    console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
   await global.reloadHandler(true).catch(console.error);
});