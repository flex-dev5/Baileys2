import cp, {exec as _exec} from 'child_process';
import {promisify} from 'util';

const exec = promisify(_exec).bind(cp);
const handler = async (m, {conn, isOwner, command, text, usedPrefix, args}) => {

  if (!text) {
    return conn.reply(m.chat, "Please enter the required command after the `$` symbol.", m);
  }

  conn.reply(m.chat, "Executing the command... Please wait.", m);
  let o;
  try {
    o = await exec(command.trimStart() + ' ' + text.trimEnd());
  } catch (e) {
    o = e;
  } finally {
    const {stdout, stderr} = o;
    if (stdout.trim()) conn.reply(m.chat, stdout, m);
    if (stderr.trim()) conn.reply(m.chat, stderr, m);
  }
};
handler.customPrefix = /^[$]/;
handler.command = new RegExp;
handler.owner = true;
export default handler;