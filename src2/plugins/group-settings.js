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
      'detect - Detect new members (true/false)',
      'welcome - Welcome message (true/false)',
      'mute - Mute group (true/false)',
      'antiFake - Anti fake accounts (true/false)',
      'antiLink - Anti links (true/false)',
      'antiSpam - Anti spam (true/false)',
      'antiBadword - Anti bad words (true/false)',
      'autoDownload - Auto download media (true/false)',
      'autoLevel - Auto level system (true/false)',
      'onlyCreator - Only creator commands (true/false)',
      'onlyAdmin - Only admin commands (true/false)',
      'maxWiring - Max wiring attempts (number)',
      'muteDuration - Mute duration in minutes (number)'
    ];

    const usage = `Usage: ${usedPrefix}${command} <setting> <value>

Available settings:
${settingsList.map(s => `• ${s}`).join('\n')}

Examples:
${usedPrefix}${command} welcome true
${usedPrefix}${command} muteDuration 60
${usedPrefix}${command} antiLink false
${usedPrefix}${command} maxWiring 5`;
    
    return conn.reply(m.chat, usage, m);
  }

  const args = text.trim().split(' ');
  const setting = args[0].toLowerCase();
  const value = args.slice(1).join(' ');

  if (!value) {
    return conn.reply(m.chat, `Please provide a value for setting: ${setting}`, m);
  }

  if (!db.chats.group[m.chat]) {
    const groupData = {
      name: await conn.getName(m.chat) || "",
      description: await conn.getDescription(m.chat) || "",
      url: await conn.getInviteCode(m.chat).catch(() => "") || "",
      detect: false,
      welcome: false,
      mute: false,
      muteAt: 0,
      banned: false,
      bannedAt: 0,
      antiFake: false,
      antiLink: false,
      antiSpam: false,
      antiBadword: false,
      autoDownload: false,
      autoLevel: false,
      onlyCreator: false,
      onlyAdmin: false,
      joinAt: Date.now(),
      expiredAt: 0,
      settings: {
        maxWiring: 3,
        muteDuration: 60
      },
      stats: {
        totalMessages: 0,
        totalCommands: 0,
        lastActivity: Date.now()
      },
      member: {}
    };
    db.chats.group[m.chat] = groupData;
  }

  const groupData = db.chats.group[m.chat];
  const parsedValue = getSettingValue(value);
  let response = '';

  switch (setting) {
    case 'detect':
      groupData.detect = parsedValue;
      response = `Detect new members: ${parsedValue}`;
      break;
      
    case 'welcome':
      groupData.welcome = parsedValue;
      response = `Welcome message: ${parsedValue}`;
      break;
      
    case 'mute':
      groupData.mute = parsedValue;
      response = `Group mute: ${parsedValue}`;
      break;
      
    case 'antifake':
      groupData.antiFake = parsedValue;
      response = `Anti fake accounts: ${parsedValue}`;
      break;
      
    case 'antilink':
      groupData.antiLink = parsedValue;
      response = `Anti links: ${parsedValue}`;
      break;
      
    case 'antispam':
      groupData.antiSpam = parsedValue;
      response = `Anti spam: ${parsedValue}`;
      break;
      
    case 'antibadword':
      groupData.antiBadword = parsedValue;
      response = `Anti bad words: ${parsedValue}`;
      break;
      
    case 'autodownload':
      groupData.autoDownload = parsedValue;
      response = `Auto download media: ${parsedValue}`;
      break;
      
    case 'autolevel':
      groupData.autoLevel = parsedValue;
      response = `Auto level system: ${parsedValue}`;
      break;
      
    case 'onlycreator':
      groupData.onlyCreator = parsedValue;
      response = `Only creator commands: ${parsedValue}`;
      break;
      
    case 'onlyadmin':
      groupData.onlyAdmin = parsedValue;
      response = `Only admin commands: ${parsedValue}`;
      break;
      
    case 'maxwiring':
      if (typeof parsedValue !== 'number' || parsedValue < 1) {
        return conn.reply(m.chat, 'maxWiring must be a number greater than 0', m);
      }
      groupData.settings.maxWiring = parsedValue;
      response = `Max wiring attempts: ${parsedValue}`;
      break;
      
    case 'muteduration':
      if (typeof parsedValue !== 'number' || parsedValue < 1) {
        return conn.reply(m.chat, 'muteDuration must be a number greater than 0', m);
      }
      groupData.settings.muteDuration = parsedValue;
      response = `Mute duration: ${parsedValue} minutes`;
      break;
      
    case 'name':
      groupData.name = value;
      response = `Group name updated: ${value}`;
      break;
      
    case 'description':
      groupData.description = value;
      response = `Group description updated`;
      break;
      
    default:
      return conn.reply(m.chat, `Invalid setting: ${setting}`, m);
  }

  db.chats.group[m.chat] = groupData;
  return conn.reply(m.chat, `Setting updated successfully\n${response}`, m);
};

handler.command = ["groupset", "gset"];
handler.admin = true;
handler.group = true;
export default handler;