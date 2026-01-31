import "../config.js";

import fs, { readdirSync, statSync, unlinkSync, existsSync, readFileSync, watch, watchFile, unwatchFile, mkdirSync, writeFileSync } from 'fs';
import path, { join, dirname, extname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

import qrcode from 'qrcode';
import qrcodeTerminal from 'qrcode-terminal';
import pino from 'pino';
import chalk from 'chalk';

import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node'; 

import { platform } from 'process';
import { createRequire } from 'module';
import { spawn } from "child_process";
import syntaxerror from "syntax-error";

import { makeWABot } from './lib/socket.js';
import { cleanCaching, formatTime, wait } from './lib/utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

import {
  delay,
  DisconnectReason, 
  useMultiFileAuthState, 
  fetchLatestBaileysVersion, 
  makeCacheableSignalKeyStore, 
  Browsers 
} from '@whiskeysockets/baileys';

let status = "close";
let isInit = false;
let isProgressing = false;
let isRegistered = false;
let qrGenerated = false;
let pairingCode = null;
let pairingTimeout = null;
let socketCreds = null;
let connectionOptions = null;
let cleanCacheInterval = null;
let saveDbInterval = null;
let reconnectAttempts = 0;
let reconnectTimer = null;
let isLoggedOut = false;

const MAX_RECONNECT_ATTEMPTS = 5;
const RECONNECT_BASE_DELAY_MS = 2000;
const RECONNECT_MAX_DELAY_MS = 30000;

let authPath = global.dirBot.session;
let defaultNumber = global.authBot.number;
let defaultCode = global.authBot.code;
let mode = global.authBot.isPairing ? "code" : "qr";

let handler = await import("./handler.js");

global.plugins = {};

global.prefix = new RegExp(
  "^[" +
    ("*/i!#$%+£¢€¥^°=¶∆×÷π√✓©®:;?&.\\-.@").replace(
      /[|\\{}()[\]^$+*?.\-\^]/g,
      "\\$&",
    ) +
    "]",
);

let groupSyncInterval = null;

async function main() {
   try {
     
     cleanCaching();
     global.initBotDirs();
     await setupDatabase();
     
     await startAuthentication();
     
   } catch (error) {
        console.log(chalk.red('✗ Starting Bot failed:'), error.message);
        console.log(error)
   }
}

async function getBaileysData() {
    const { state, saveCreds } = await useMultiFileAuthState(authPath);
    const { version, isLatest } = await fetchLatestBaileysVersion();
    return { state, saveCreds, version };
}

async function startAuthentication() {
    try {
        
        const { state, saveCreds, version } = await getBaileysData();
        
        isRegistered = state.creds.registered;
        socketCreds = saveCreds;
        
        const socketConfig = {
            version,
            logger: pino({ level: 'silent' }),
            browser: mode === 'qr' ? Browsers.windows('Chrome') : ['Ubuntu', 'Chrome', '20.0.04'],
            auth: {
                creds: state.creds,
                keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "fatal" }).child({ level: "fatal" })),
            },
            
            // 🔧 الإعدادات المهمة لحل مشكلة المجموعات
            printQRInTerminal: false,
            markOnlineOnConnect: true,
            syncFullHistory: false, // ⭐ تعطيل سحب التاريخ الكامل
            fetchHistoryBatchSize: 1, // ⭐ تخفيض حجم الدفعة
            downloadHistory: { 
                download: false // ⭐ أهم إعداد - تعطيل تحميل التاريخ
            },
            
            // إعدادات الاتصال
            connectTimeoutMs: 60000,
            keepAliveIntervalMs: 8000, // إشارات حية كل 8 ثواني
            maxRetries: 10,
            retryDelayMs: 1500,
            
            // إعدادات البفرة
            maxCachedMessages: 100,
            shouldIgnoreJid: (jid) => false,
            
            // إعدادات الأداء
            generateHighQualityLinkPreview: true,
            defaultQueryTimeoutMs: 60000,
            fireInitQueries: true,
            emitOwnEvents: true,
            
            transactionOpts: {
                maxCommitRetries: 10,
                delayBetweenTriesMs: 3000
            },
            
            // إعدادات إعادة المحاولة
            msgRetryCounterCache: {
                maxSize: 1000,
                maxAge: 30000
            }
        };
        
        global.conn = makeWABot(socketConfig);
        
        connectionOptions = socketConfig;
        
        isInit = true;
        
        await setupPlugin();
        await setupHandler(true);
        await setupTools();
        
        if (mode === 'code') {
             if (defaultNumber && !isRegistered) {
                 wait(200);
                 await displayPairingCode(defaultNumber);
             }
        }
        
    } catch (error) {
        console.log(chalk.red('✗ Authentication failed:'), error.message);
        console.log(error)
    }
}

async function connectionUpdate(update) {
    const { qr, connection, lastDisconnect, isNewLogin } = update;
    
    status = connection;
    
    if (qr) {
        if (mode === 'qr' && !isRegistered) {
            displayQR(qr);
        }
    }
    
    if (connection === 'connecting') {
        if (!isProgressing) {
            console.log(chalk.blue('  ⎗ Connecting to WhatsApp servers...'));
            isProgressing = true;
        }
    }
    
    if (connection === 'open') {
        clearPairingTimeout();
        resetReconnectState();
        
        console.log(chalk.blue('  ⏦ Connecting to ') + chalk.green(conn.user.name ? conn.user.name : conn.user.jid));
        console.log(chalk.green('  ✓ Bot is now online and ready'));
        
        // ⭐ تحديث المجموعات فور الاتصال
        try {
            await syncAllGroups();
            console.log(chalk.cyan(`  ↻ Initial group sync completed`));
        } catch (error) {
            console.log(chalk.yellow('  ⚠ Initial group sync failed:'), error.message);
        }
        
        isInit = true;
        if (!global.db || !global.db.data) await global.loadDatabase();
        
        // ⭐ بدء التحديث الدوري للمجموعات
        startPeriodicGroupSync();
        
        await setupConnectionListeners();
    }
    
    if (connection === 'close') {
        // ⭐ إيقاف التحديث الدوري
        if (groupSyncInterval) {
            clearInterval(groupSyncInterval);
            groupSyncInterval = null;
        }

        stopConnectionIntervals();
        
        await handleConnectionClose(lastDisconnect);
    }
}

// ⭐ دالة جديدة لمزامنة جميع المجموعات
async function syncAllGroups() {
    if (!global.conn || !global.conn.insertAllGroup) return;
    
    try {
        await global.conn.insertAllGroup();
        return true;
    } catch (error) {
        console.error('Group sync error:', error);
        return false;
    }
}

// ⭐ دالة للتحديث الدوري للمجموعات
function startPeriodicGroupSync() {
    if (groupSyncInterval) {
        clearInterval(groupSyncInterval);
    }
    
    // تحديث كل 3 دقائق
    groupSyncInterval = setInterval(async () => {
        try {
            if (global.conn && global.conn.insertAllGroup) {
                await global.conn.insertAllGroup();
                console.log(chalk.gray('  ↻ Background group sync'));
            }
        } catch (error) {
            // تجاهل الأخطاء في التحديث الخلفي
        }
    }, 3 * 60 * 1000); // 3 دقائق
}

function displayQR(qr) {
    if (!qrGenerated) {
        console.log(chalk.yellow('  ⌸ Generating QR Code...'));
        qrGenerated = true;
    } else {
        console.log(chalk.yellow('  ⌸ New QR Code Generated:'));
    }
    
    qrcodeTerminal.generate(qr, { small: true }, (qrcode) => {
        
        console.log();
        console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
        console.log(chalk.cyan('⎘ Scan This QR Code'));
        console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
        console.log("\n" + qrcode + "\n");
        console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
        console.log(chalk.yellow('⎅ Scan the QR code above with WhatsApp'));
        console.log(chalk.yellow('⚠ QR Code will expire in 60 seconds'));
        console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
        console.log();
    });
}

async function displayPairingCode(phoneNumber) {
    
    pairingTimeout = setTimeout(async () => {
    
      let code = await conn.requestPairingCode(phoneNumber, defaultCode);
      code = code?.match(/.{1,4}/g)?.join('-') || code;
    
      pairingCode = code;
      
      console.log();
      console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
      console.log(chalk.cyan('⎘ Pairing Code Required'));
      console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
      console.log(chalk.green.bold(`⌗ Code: ${code}`));
      console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
      console.log(chalk.yellow('✍ Use this code in WhatsApp > Linked Devices'));
      console.log(chalk.yellow(`⚠ Waiting for pairing... (Timeout: ${formatTime("10000")})`));
      console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
      console.log();
    
    }, 10000);
}

function clearPairingTimeout() {
    if (pairingTimeout) {
        clearTimeout(pairingTimeout);
        pairingTimeout = null;
    }
}

async function restartAuthentication() {
    qrGenerated = false;
    pairingCode = null;
    clearPairingTimeout();
    
    // ⭐ إيقاف التحديث الدوري
    if (groupSyncInterval) {
        clearInterval(groupSyncInterval);
        groupSyncInterval = null;
    }

    stopConnectionIntervals();
    
    await global.reloadHandler(true).catch(console.error);
}

async function handleConnectionClose(lastDisconnect) {
    const statusCode = lastDisconnect?.error?.output?.statusCode || 
                      lastDisconnect?.error?.output?.payload?.statusCode;
    
    if (statusCode == DisconnectReason.badSession) {
      console.log();
      console.log(chalk.yellow('  ⎋ Connection closed. Reason: ') + chalk.red('Bad session. Deleting session files...'));
      resetReconnectState();
      await handleLoggedOut();
      return;
    }
    
    if (statusCode == DisconnectReason.loggedOut) {
      console.log();
      console.log(chalk.yellow('  ⎋ Connection closed. Reason: ') + chalk.red('Logged out from WhatsApp'));
      resetReconnectState();
      await handleLoggedOut();
      return;
    }
    
    if (statusCode == DisconnectReason.timedOut) {
      console.log();
      console.log(chalk.yellow('  ⎋ Connection closed. Reason: ') + chalk.yellow('Connection timeout'));
      scheduleReconnect('Connection timeout');
      return;
    }
    
    if (statusCode == DisconnectReason.connectionLost) {
      console.log(chalk.yellow('  ⎋ Connection closed. Reason: ') + chalk.yellow('Connection lost'));
      scheduleReconnect('Connection lost');
      return;
    }
    
    if (statusCode == DisconnectReason.connectionClosed) {
      console.log(chalk.yellow('  ⎋ Connection closed. Reason: ') + chalk.yellow('Connection closed'));
      scheduleReconnect('Connection closed');
      return;
    }
    
    if (statusCode == DisconnectReason.restartRequired) {
      console.log(chalk.yellow('  ⎋ Connection closed. Reason: ') + chalk.yellow('Restart required'));
      scheduleReconnect('Restart required');
      return;
    }

    scheduleReconnect('Unknown disconnect reason');
}

function resetReconnectState() {
    reconnectAttempts = 0;
    isLoggedOut = false;
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }
}

async function handleLoggedOut() {
    if (isLoggedOut) return;
    isLoggedOut = true;
    await deleteSessionFiles({ restart: false });
    await startAuthentication();
}

function scheduleReconnect(reason) {
    if (reconnectTimer) return;
    if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
        console.log(chalk.red(`  ✗ Max reconnect attempts reached (${MAX_RECONNECT_ATTEMPTS}). Please restart manually.`));
        return;
    }
    reconnectAttempts += 1;
    const delayMs = Math.min(RECONNECT_BASE_DELAY_MS * (2 ** (reconnectAttempts - 1)), RECONNECT_MAX_DELAY_MS);
    console.log(chalk.yellow(`  ↻ Reconnecting in ${Math.round(delayMs / 1000)}s... (${reason})`));
    reconnectTimer = setTimeout(async () => {
        reconnectTimer = null;
        await restartAuthentication();
    }, delayMs);
}

async function deleteSessionFiles({ restart = true } = {}) {
    try {
        const sessionDir = authPath;
        
        if (existsSync(sessionDir)) {
            const files = readdirSync(sessionDir);
            files.forEach(file => {
                if (file.endsWith('.json')) {
                    unlinkSync(join(sessionDir, file));
                }
            });
            console.log(chalk.yellow('  ⚠ Session files deleted. Restarting...'));
        }
        
    } catch (error) {
        console.log(chalk.red('  ✗ Error deleting session files:'), error.message);
    }
    
    // ⭐ إيقاف التحديث الدوري
    if (groupSyncInterval) {
        clearInterval(groupSyncInterval);
        groupSyncInterval = null;
    }

    stopConnectionIntervals();

    if (restart) {
        await global.reloadHandler(true).catch(console.error);
    }
}

async function setupDatabase() {
    const defaultData = {
        users: {},
        chats: {},
        settings: {},
        msgs: {},
        error: {}
    };
    
    const db = new Low(new JSONFile(global.dirBot.database), defaultData);
    global.db = db;
    
    global.loadDatabase = async function loadDatabase() {
        if (global.db.READ) {
            return new Promise((resolve, reject) => {
                let intervalId;
                let attempts = 0;
                const maxAttempts = 30;
                
                intervalId = setInterval(() => {
                    attempts++;
                    if (!global.db.READ) {
                        clearInterval(intervalId);
                        if (global.db.data !== null) {
                            resolve(global.db.data);
                        } else {
                            reject(new Error('Failed to load database'));
                        }
                    } else if (attempts >= maxAttempts) {
                        clearInterval(intervalId);
                        reject(new Error('Database load timeout'));
                    }
                }, 1000);
            });
        }
        
        if (global.db.data !== null) return global.db.data;
        
        global.db.READ = true;
        try {
            await global.db.read();
            global.db.data = {
                ...defaultData,
                ...(global.db.data || {})
            };
            return global.db.data;
        } catch (error) {
            console.error('Error loading database:', error);
            throw error;
        } finally {
            global.db.READ = null;
        }
    }
    
    global.reloadDatabase = async function() {
        global.db.data = null;
        return await global.loadDatabase();
    }
    
    global.saveDatabase = async function() {
        if (global.db.data) {
            await global.db.write();
        }
    }
    
    await global.loadDatabase();
}

async function setupHandler(rest) {
    
    if (!global.conn) {
        console.log(chalk.yellow('  ⚠ Connection not initialized yet, skipping handler setup'));
        return false;
    }
    
    try {
      const Handler = await import(`./handler.js?update=${Date.now()}`).catch( console.error );
      if (Object.keys(Handler || {}).length) handler = Handler;
    } catch (e) {
      console.error(e);
    }
    
    if (rest) {
      const oldChats = global.conn.chats;
      try {
        if (global.conn && global.conn.ws) global.conn.ws.close();
      } catch { }
      
      global.conn.ev.removeAllListeners();
      
      global.conn = makeWABot(connectionOptions, { chats: oldChats });
      
      isInit = true;
    }
    
    if (!isInit) {
      global.conn.ev.off("messages.upsert", conn.onMessageUpdate);
      global.conn.ev.off("groups.update", conn.onGroupUpdate);
      global.conn.ev.off("group-participants.update", conn.onMembersUpdate);
      global.conn.ev.off("message.delete", conn.onDeleteUpdate);
      global.conn.ev.off("call", conn.onCallUpdate);
      
      global.conn.ev.off("connection.update", conn.connectionUpdate);
      global.conn.ev.off("creds.update", conn.credsUpdate);
    }
    
    global.conn.onMessageUpdate = handler.onMessageUpdate.bind(global.conn);
    global.conn.onGroupUpdate = handler.onGroupUpdate.bind(global.conn);
    global.conn.onMembersUpdate = handler.onMembersUpdate.bind(global.conn);
    global.conn.onDeleteUpdate = handler.onDeleteUpdate.bind(global.conn);
    global.conn.onCallUpdate = handler.onCallUpdate.bind(global.conn);
    
    global.conn.connectionUpdate = connectionUpdate.bind(global.conn);
    global.conn.credsUpdate = socketCreds.bind(global.conn, true);
    
    global.conn.ev.on("messages.upsert", conn.onMessageUpdate);
    global.conn.ev.on("groups.update", conn.onGroupUpdate);
    global.conn.ev.on("group-participants.update", conn.onMembersUpdate);
    global.conn.ev.on("message.delete", conn.onDeleteUpdate);
    global.conn.ev.on("call", conn.onCallUpdate);
    
    global.conn.ev.on("connection.update", conn.connectionUpdate);
    global.conn.ev.on("creds.update", conn.credsUpdate);
    
    isInit = false;
    
    return true;
}

async function setupPlugin() {
    const pluginFolder = global.dirBot.plugins;
    const pluginFilter = (filename) => /\.js$/.test(filename);

    async function filesInit() {
        for (const filename of readdirSync(pluginFolder).filter(pluginFilter)) {
            try {
                const file = join(pluginFolder, filename);
                const module = await import(file);
                global.plugins[filename] = module.default || module;
            } catch (e) {
                console.error(e);
                delete global.plugins[filename];
            }
        }
    }

    await filesInit()
        .then((_) => Object.keys(global.plugins))
        .catch(console.error);

    global.reload = async (_ev, filename) => {
        if (pluginFilter(filename)) {
            const dir = join(pluginFolder, filename);
            if (filename in global.plugins) {
                if (existsSync(dir)) console.log(chalk.blue('  ⇌ Updated plugin - ') + `'${filename}'`);
                else {
                    console.log(chalk.yellow('  ⚠ Deleted plugin - ') + `'${filename}'`);
                    return delete global.plugins[filename];
                }
            } else console.log(chalk.green('  ✓ New plugin - ') + `'${filename}'`);
            
            const err = syntaxerror(readFileSync(dir), filename, {
                sourceType: "module",
                allowAwaitOutsideFunction: true,
            });
            
            if (err) {
                console.log(chalk.red('  ✗ Syntax error while loading ') + `'${filename}'\n${err}`);
            } else {
                try {
                    const module = await import(`${dir}?update=${Date.now()}`);
                    global.plugins[filename] = module.default || module;
                } catch (e) {
                    console.log(chalk.red('  ✗ Error loading plugin ') + `'${filename}'\n${e}`);
                } finally {
                    global.plugins = Object.fromEntries(
                        Object.entries(global.plugins).sort(([a], [b]) => a.localeCompare(b))
                    );
                }
            }
        }
    };

    Object.freeze(global.reload);
    watch(pluginFolder, global.reload);
    
    return global.plugins;
}

async function setupTools() {
  
  const test = await Promise.all(
    [
      spawn("ffmpeg"),
      spawn("ffprobe"),
      spawn("ffmpeg", [
        "-hide_banner",
        "-loglevel",
        "error",
        "-filter_complex",
        "color",
        "-frames:v",
        "1",
        "-f",
        "webp",
        "-",
      ]),
      spawn("convert"),
      spawn("magick"),
      spawn("gm"),
      spawn("find", ["--version"]),
    ].map((p) => {
      return Promise.race([
        new Promise((resolve) => {
          p.on("close", (code) => {
            resolve(code !== 127);
          });
        }),
        new Promise((resolve) => {
          p.on("error", (_) => resolve(false));
        }),
      ]);
    }),
  );
  
  const [ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm, find] = test;
  
  global.tools = { ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm, find };
  
  Object.freeze(global.tools);
}

global.loadPlugin = setupPlugin;
global.reloadHandler = setupHandler;
global.loadTools = setupTools;

async function setupConnectionListeners() {
    if (!cleanCacheInterval) {
        cleanCacheInterval = setInterval(() => {
            cleanCaching();
        }, 180000);
    }

    if (!saveDbInterval) {
        saveDbInterval = setInterval(async () => {
            await global.saveDatabase();
        }, 30 * 1000);
    }
}

function stopConnectionIntervals() {
    if (cleanCacheInterval) {
        clearInterval(cleanCacheInterval);
        cleanCacheInterval = null;
    }

    if (saveDbInterval) {
        clearInterval(saveDbInterval);
        saveDbInterval = null;
    }
}

main();

const file = fileURLToPath(import.meta.url);
watchFile(file, async () => {
  unwatchFile(file);
  console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
  console.log(chalk.cyan.bold('⇌ Updating main.js Please wait a moment!'));
  console.log(chalk.yellowBright(`⇌ Updated 'main.js' at ${global.timeNowSimple()}`));
  console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
  
  await restartAuthentication();
});
