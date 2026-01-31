import { chickRole, addRole, removeRole, msg } from '../lib/system.js';

const roles = ["owner", "prem", "mod"];
const cmds = ["add", "del"];

const handler = async (m, { text, conn, command, usedPrefix }) => {
  const getTargetUser = () => {
    let target = text.trim();
    
    if (m.quoted) {
      if (m.quoted.sender) {
        target = m.quoted.sender;
      } else if (m.quoted.fromMe) {
        target = conn.user.id.split(':')[0] + '@s.whatsapp.net';
      }
    }
    
    if (m.mentionedJid && m.mentionedJid.length > 0) {
      target = m.mentionedJid[0];
    }
    
    if (!target.includes('@s.whatsapp.net') && target.match(/\d+/)) {
      target = target.replace(/\D/g, '') + '@s.whatsapp.net';
    }
    
    return target;
  };

  if (!text) {
    const usage = `Usage: ${usedPrefix}${command} <command> <role> <user> [duration/status]
    
Commands:
• ${usedPrefix}${command} add <role> <user> [duration/status]
• ${usedPrefix}${command} del <role> <user>

Roles:
• owner - Bot owner
• prem - Premium user
• mod - Moderator

Duration formats for premium:
• true (lifetime)
• 30 (30 days)
• [months, days, hours, minutes]
• {m: 1, d: 15, h: 6} (1 month, 15 days, 6 hours)

Status for owner/mod: true or false

Examples:
${usedPrefix}${command} add owner 1234567890 true
${usedPrefix}${command} add prem @user 30
${usedPrefix}${command} add mod quotedMessage false
${usedPrefix}${command} del owner 1234567890`;
    
    return conn.reply(m.chat, usage, m);
  }

  const args = text.trim().split(' ');
  const cmd = args[0].toLowerCase();
  const role = args[1]?.toLowerCase();
  const userInput = args[2];
  
  if (!cmds.includes(cmd)) {
    return conn.reply(m.chat, `Invalid command. Available commands: ${cmds.join(', ')}`, m);
  }
  
  if (!roles.includes(role)) {
    return conn.reply(m.chat, `Invalid role. Available roles: ${roles.join(', ')}`, m);
  }
  
  if (!userInput && !m.quoted && !m.mentionedJid) {
    return conn.reply(m.chat, `Please specify a user by:
• Mentioning (@user)
• Quoting their message
• Providing their number`, m);
  }
  
  const targetUser = getTargetUser();
  
  if (!targetUser.includes('@s.whatsapp.net')) {
    return conn.reply(m.chat, `Invalid user format. Please provide a valid WhatsApp number.`, m);
  }
  
  try {
    const userInfo = await conn.fetchStatus(targetUser).catch(() => null);
    const userName = userInfo?.status || targetUser.split('@')[0];
    
    if (cmd === 'add') {
      let result;
      const durationInput = args.slice(3).join(' ');
      
      switch (role) {
        case 'owner':
          const ownerStatus = durationInput.toLowerCase() === 'false' ? false : true;
          result = addRole.owner(targetUser, userName, ownerStatus);
          return conn.reply(m.chat, `Added owner role for ${userName}\nStatus: ${result ? 'Active' : 'Inactive'}`, m);
          
        case 'prem':
          let premDuration;
          
          if (!durationInput) {
            premDuration = 30;
          } else if (durationInput.toLowerCase() === 'true') {
            premDuration = true;
          } else if (!isNaN(durationInput)) {
            premDuration = parseInt(durationInput);
          } else if (durationInput.startsWith('[') && durationInput.endsWith(']')) {
            try {
              premDuration = JSON.parse(durationInput);
            } catch {
              premDuration = 30;
            }
          } else if (durationInput.startsWith('{') && durationInput.endsWith('}')) {
            try {
              premDuration = JSON.parse(durationInput);
            } catch {
              premDuration = 30;
            }
          } else {
            premDuration = 30;
          }
          
          result = addRole.prem(targetUser, userName, premDuration);
          
          let premExpiry;
          if (result === true) {
            premExpiry = 'Lifetime';
          } else if (typeof result === 'number') {
            const days = Math.ceil((result - Date.now()) / (1000 * 60 * 60 * 24));
            premExpiry = `${days} days`;
          } else {
            premExpiry = '30 days';
          }
          
          return conn.reply(m.chat, `Added premium role for ${userName}\nExpiry: ${premExpiry}`, m);
          
        case 'mod':
          const modStatus = durationInput.toLowerCase() === 'false' ? false : true;
          result = addRole.mod(targetUser, userName, modStatus);
          return conn.reply(m.chat, `Added moderator role for ${userName}\nStatus: ${result ? 'Active' : 'Inactive'}`, m);
      }
    }
    
    if (cmd === 'del') {
      let result;
      switch (role) {
        case 'owner':
          result = removeRole.owner(targetUser);
          break;
        case 'prem':
          result = removeRole.prem(targetUser);
          break;
        case 'mod':
          result = removeRole.mod(targetUser);
          break;
      }
      
      if (result) {
        return conn.reply(m.chat, `Removed ${role} role from ${userName}`, m);
      } else {
        return conn.reply(m.chat, `${userName} does not have the ${role} role`, m);
      }
    }
  } catch (error) {
    return conn.reply(m.chat, `Error processing request: ${error.message}`, m);
  }
};

handler.command = ["role"];
handler.owner = true;
export default handler;