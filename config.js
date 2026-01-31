import { fileURLToPath } from 'url';
import path, { join, dirname, extname } from 'path';
import fs, { watchFile, unwatchFile, existsSync, mkdirSync, writeFileSync } from 'fs';

import chalk from 'chalk';
import axios from 'axios';
import * as cheerio from 'cheerio';
import translate from '@vitalets/google-translate-api';

/* ================== تحديد البوت الحالي ================== */
const BOT_ROOT = process.cwd(); // src أو src2
const BOT_NAME = path.basename(BOT_ROOT);
/* ======================================================== */

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/* ================== OWNERS ================== */
global.owner = [
  ['201145624848', 'Sayed Hamdye', true],
  ['994405853491', 'Support Business', true],
  ['201151094460', 'My Test Number', true],
  ['201128787013', 'dev flex', true],
  ['201140960792', ' flex', true]
];

global.prems = [];
global.mods = [];

/* ================== BASIC INFO ================== */
global.wm = `Mummy - Bot (${BOT_NAME})`;

/* ================== PATHS (ذكي) ================== */
global.dirBot = {
  dir: BOT_ROOT,
  session: join(BOT_ROOT, 'session'),
  subscriber: join(BOT_ROOT, 'subscriber'),
  plugins: join(BOT_ROOT, 'plugins'),
  tmp: join(BOT_ROOT, 'tmp'),
  database: join(BOT_ROOT, 'database.json')
};

/* ================== AUTH (تقدر تفرّق لو حابب) ================== */
global.authBot = {
  code: BOT_NAME === "src2" ? "WABOTV02" : "WABOTV02",
  number: BOT_NAME === "src2" ? "3584573995740" : "966557365457",
  isQr: false,
  isPairing: true,
  token: "7563592438:AAFTCA64p9Q3bVqi-OqhwY1akofONacSQSE"
};

/* ================== BOT INFO ================== */
global.waBot = {
  name: `© Mummy - Bot (${BOT_NAME})`,
  version: "2.0.0",
  prefix: [".", "/", "!"],
  icon: "https://files.catbox.moe/ywt5ys.jpg",
  background: "https://files.catbox.moe/l03oui.jpg",

  media: {
    img: [
      "https://files.catbox.moe/mm84d0.jpg",
      "https://files.catbox.moe/hm0l6b.jpg"
    ],
    vid: ["https://files.catbox.moe/2jbcd2.mp4"],
    ads: [
      "https://files.catbox.moe/8wud6b.jpg",
      "https://files.catbox.moe/ipui61.jpg",
      "https://files.catbox.moe/oph85o.jpg"
    ]
  },

  sticker: {
    author: "Centre The End",
    pick: "Mummy - Bot",
    emoji: "👾"
  },

  support: {
    channel: {
      id: "120363415488591554@newsletter",
      url: "https://whatsapp.com/channel/0029Vb5u2oNJ3juwGBYtXF1G",
      name: "⊶ 𝐂𝐄𝐍𝐓𝐑𝐄 - 𝐓𝐇𝐄 𝐄𝐍𝐃 ⊷"
    }
  }
};

/* ================== TIME UTILS ================== */
global.timeNow = (locale = "ar-EG") =>
  new Date().toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: true
  });

global.timeNowSimple = () =>
  new Date().toISOString().replace('T', ' ').substring(0, 19);

/* ================== FS UTILS ================== */
global.getPathType = (p) => (extname(p) ? "file" : "directory");

global.checkPath = (p, create = false) => {
  const type = global.getPathType(p);
  if (existsSync(p)) return { exists: true, created: false, type };
  if (!create) return { exists: false, created: false, type };

  if (type === "file") {
    const dir = dirname(p);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(p, "");
  } else {
    mkdirSync(p, { recursive: true });
  }

  return { exists: true, created: true, type };
};

global.initBotDirs = () => {
  Object.entries(global.dirBot).forEach(([name, p]) => {
    if (name === "dir" || name === "database") return;
    const { exists, created, type } = global.checkPath(p, true);

    const icon = type === "file"
      ? chalk.cyanBright("<F>")
      : chalk.magentaBright("<D>");

    const status = created
      ? chalk.greenBright("✓ Created")
      : chalk.blueBright("✓ Ready");

    console.log(`${icon} ${chalk.yellowBright(name)} → ${status}`);
  });
};

/* ================== GLOBAL LIBS ================== */
global.axios = axios;
global.cheerio = cheerio;
global.translate = translate;

/* ================== HOT RELOAD ================== */
const file = fileURLToPath(import.meta.url);
watchFile(file, () => {
  unwatchFile(file);
  console.log(chalk.cyanBright(`♻ config.js reloaded for ${BOT_NAME}`));
  import(`${file}?update=${Date.now()}`);
});
