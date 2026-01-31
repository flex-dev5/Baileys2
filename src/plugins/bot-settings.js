const handler = async (m, { text, conn, command, usedPrefix, db }) => {
  const getSettingValue = (input) => {
    input = input.toLowerCase();
    if (input === 'true' || input === '1' || input === 'on' || input === 'enable') return true;
    if (input === 'false' || input === '0' || input === 'off' || input === 'disable') return false;
    if (!isNaN(input)) return Number(input);
    return input;
  };

  if (!text) {
    const settingsList = [
      'name - Bot name (text)',
      'onlyMe - Only responds to me (true/false)',
      'onlyOwner - Only responds to owner (true/false)',
      'onlyPrivate - Only works in private chat (true/false)',
      'onlyGroup - Only works in groups (true/false)',
      'autoRead - Auto read messages (true/false)',
      'autoReply - Auto reply messages (true/false)',
      'autoReact - Auto react to messages (true/false)',
      'autoLevel - Auto level system (true/false)',
      'autoDownload - Auto download media (true/false)',
      'autoNotification - Auto send notifications (true/false)',
      'antiCall - Block incoming calls (true/false)',
      'antiPrivate - Block private messages (true/false)',
      'antiGroup - Block group messages (true/false)',
      'antiSpam - Anti spam system (true/false)',
      'linked - Linked devices status (true/false)',
      'autoMenuPrivate - Auto send menu in private chats (true/false)'
    ];
    const usage = `Usage: ${usedPrefix}${command} <setting> <value>
Available settings:
${settingsList.map(s => `• ${s}`).join('\n')}
Examples:
${usedPrefix}${command} name MyBot
${usedPrefix}${command} autoReply true
${usedPrefix}${command} onlyOwner false
${usedPrefix}${command} antiCall true
${usedPrefix}${command} autoMenuPrivate true`;
   
    return conn.reply(m.chat, usage, m);
  }

  const args = text.trim().split(' ');
  const setting = args[0].toLowerCase();
  const value = args.slice(1).join(' ');
  if (!value) {
    return conn.reply(m.chat, `Please provide a value for setting: ${setting}`, m);
  }

  if (!db.settings[conn.user.jid]) {
    const settingData = {
      name: conn.user.name || conn.user.jid,
      onlyMe: false,
      onlyOwner: false,
      onlyPrivate: false,
      onlyGroup: false,
      autoRead: false,
      autoReply: false,
      autoReact: false,
      autoLevel: false,
      autoDownload: false,
      autoNotification: false,
      antiCall: false,
      antiPrivate: false,
      antiGroup: false,
      antiSpam: false,
      linked: false,
      autoMenuPrivate: true,  // افتراضيًا مفعل
      blacklist: {},
      stats: {
        totalUsers: 0,
        totalGroups: 0,
        totalMessages: 0,
        totalCommands: 0
      },
      upTime: {
        connect: process.uptime(),
        online: Date.now() - process.uptime(),
        action: Date.now()
      }
    };
    db.settings[conn.user.jid] = settingData;
  }

  const botData = db.settings[conn.user.jid];
  const parsedValue = getSettingValue(value);
  let response = '';

  switch (setting) {
    case 'name':
      botData.name = value;
      response = `Bot name updated: ${value}`;
      break;
     
    case 'onlyme':
      botData.onlyMe = parsedValue;
      response = `Only responds to me: ${parsedValue}`;
      break;
     
    case 'onlyowner':
      botData.onlyOwner = parsedValue;
      response = `Only responds to owner: ${parsedValue}`;
      break;
     
    case 'onlyprivate':
      botData.onlyPrivate = parsedValue;
      response = `Only works in private chat: ${parsedValue}`;
      break;
     
    case 'onlygroup':
      botData.onlyGroup = parsedValue;
      response = `Only works in groups: ${parsedValue}`;
      break;
     
    case 'autoread':
      botData.autoRead = parsedValue;
      response = `Auto read messages: ${parsedValue}`;
      break;
     
    case 'autoreply':
    case 'autorepley':
      botData.autoReply = parsedValue;
      response = `Auto reply messages: ${parsedValue}`;
      break;
     
    case 'autoreact':
      botData.autoReact = parsedValue;
      response = `Auto react to messages: ${parsedValue}`;
      break;
     
    case 'autolevel':
      botData.autoLevel = parsedValue;
      response = `Auto level system: ${parsedValue}`;
      break;
     
    case 'autodownload':
      botData.autoDownload = parsedValue;
      response = `Auto download media: ${parsedValue}`;
      break;
     
    case 'autonotification':
      botData.autoNotification = parsedValue;
      response = `Auto send notifications: ${parsedValue}`;
      break;
     
    case 'anticall':
      botData.antiCall = parsedValue;
      response = `Block incoming calls: ${parsedValue}`;
      break;
     
    case 'antiprivate':
      botData.antiPrivate = parsedValue;
      response = `Block private messages: ${parsedValue}`;
      break;
     
    case 'antigroup':
      botData.antiGroup = parsedValue;
      response = `Block group messages: ${parsedValue}`;
      break;
     
    case 'antispam':
      botData.antiSpam = parsedValue;
      response = `Anti spam system: ${parsedValue}`;
      break;
     
    case 'linked':
      botData.linked = parsedValue;
      response = `Linked devices status: ${parsedValue}`;
      break;

    case 'automenuprivate':
      botData.autoMenuPrivate = parsedValue;
      response = `Auto send menu in private chats: ${parsedValue}`;
      break;
     
    default:
      return conn.reply(m.chat, `Invalid setting: ${setting}`, m);
  }

  db.settings[conn.user.jid] = botData;
  return conn.reply(m.chat, `Bot setting updated successfully\n${response}`, m);
};

handler.command = ["botset", "bset"];
handler.owner = true;
export default handler;