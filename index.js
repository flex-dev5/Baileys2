// ❌ شيل السطر ده نهائيًا
// import "./src/config.js";

import os from "os";
import fs, { watchFile, unwatchFile } from 'fs';
import path, { join, dirname } from 'path';
import { createRequire } from "module";
import { fileURLToPath } from "url";
import { spawn } from "child_process";
import { createInterface } from "readline";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import chalk from "chalk";

import { cleanCaching } from './src/lib/utils.js';

global.isSystemActive = false;

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const pkg = require(join(__dirname, "package.json"));

/* ========= المسارات ========= */
const BOT1_DIR = join(__dirname, "src");
const BOT2_DIR = join(__dirname, "src2");

const BOT1_ENTRY = join(BOT1_DIR, "main.js");
const BOT2_ENTRY = join(BOT2_DIR, "main.js");

let childProcess1 = null;
let childProcess2 = null;
/* ============================ */

global.opts = yargs(hideBin(process.argv))
  .option("test", {
    type: "boolean",
    default: false
  })
  .exitProcess(false)
  .parse();

const rl = createInterface({
  input: process.stdin,
  output: process.stdout
});

global.rl = rl;

/* ========= قتل النظام ========= */
function killServer() {
  console.log(`▷ ${chalk.redBright("Killing server...")}`);

  childProcess1?.kill("SIGKILL");
  childProcess2?.kill("SIGKILL");

  childProcess1 = null;
  childProcess2 = null;

  rl.close();
  setTimeout(() => process.exit(0), 100);
}
/* ============================ */

function startBot1() {
  if (!childProcess1) {
    childProcess1 = spawn(process.argv[0], [BOT1_ENTRY], {
      cwd: BOT1_DIR,
      stdio: ["inherit", "inherit", "inherit", "ipc"]
    });
    console.log(chalk.cyan("Bot 1 started"));
    childProcess1.on("exit", () => {
      console.log(chalk.red("Bot 1 stopped"));
      childProcess1 = null;
    });
  } else console.log(chalk.gray("Bot 1 is already running"));
}

function startBot2() {
  if (!childProcess2) {
    childProcess2 = spawn(process.argv[0], [BOT2_ENTRY], {
      cwd: BOT2_DIR,
      stdio: ["inherit", "inherit", "inherit", "ipc"]
    });
    console.log(chalk.cyan("Bot 2 started"));
    childProcess2.on("exit", () => {
      console.log(chalk.red("Bot 2 stopped"));
      childProcess2 = null;
    });
  } else console.log(chalk.gray("Bot 2 is already running"));
}

function startBot() {
  startBot1();
  startBot2();
  global.isSystemActive = !!childProcess1 || !!childProcess2;

  console.log();
  console.log(`▷ ${chalk.greenBright(`Welcome to ${pkg.name} v${pkg.version}`)}`);
  console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
  console.log(`▷ ${chalk.gray('Use "start 1", "start 2", "stop 1", "stop 2" to control individual bots')}`);
  console.log(`▷ ${chalk.gray('─────────────────────────────────────────')}`);
  console.log();
}

function stopBot() {
  childProcess1?.kill("SIGKILL");
  childProcess2?.kill("SIGKILL");

  childProcess1 = null;
  childProcess2 = null;

  global.isSystemActive = false;
  console.log(`▷ ${chalk.redBright("All bots stopped")}`);
}

function stopSingleBot(botNumber) {
  if (botNumber === 1) {
    if (childProcess1) {
      childProcess1.kill("SIGKILL");
      console.log(chalk.red("Bot 1 stopped"));
      childProcess1 = null;
    } else console.log(chalk.gray("Bot 1 is not running"));
  } else if (botNumber === 2) {
    if (childProcess2) {
      childProcess2.kill("SIGKILL");
      console.log(chalk.red("Bot 2 stopped"));
      childProcess2 = null;
    } else console.log(chalk.gray("Bot 2 is not running"));
  } else {
    console.log(chalk.gray("Invalid bot number. Use 1 or 2"));
  }
}

function restartBot() {
  console.log(`▷ ${chalk.yellowBright("Restarting App...")}`);
  stopBot();
  setTimeout(startBot, 300);
}

/* ========= أوامر الكونسول ========= */
if (!global.opts.test) {
  rl.on("line", (input) => {
    const cmd = input.trim().toLowerCase();
    const args = cmd.split(" ");

    switch (args[0]) {
      case "start":
        if (args[1] === "1") startBot1();
        else if (args[1] === "2") startBot2();
        else startBot();
        break;

      case "stop":
        if (args[1] === "1") stopSingleBot(1);
        else if (args[1] === "2") stopSingleBot(2);
        else stopBot();
        break;

      case "restart":
        restartBot();
        break;

      case "kill":
      case "exit":
        killServer();
        break;

      case "clean":
        cleanCaching();
        break;

      default:
        childProcess1?.send(input);
        childProcess2?.send(input);
    }
  });
}
/* ================================ */

startBot();

/* ========= Hot Reload ========= */
const file = fileURLToPath(import.meta.url);
watchFile(file, () => {
  unwatchFile(file);
  console.log(chalk.yellow("index.js updated, restarting..."));
  restartBot();
});
