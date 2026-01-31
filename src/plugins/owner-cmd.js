import fs from 'fs';
import path from 'path';

// استخدام المسار اللي معرّف في config.js (الأفضل والأكثر توافقاً)
const pluginDir = global.dirBot?.plugins || path.join(process.cwd(), 'plugins');

const cmds = ["add", "del", "get", "prv", "all"];

const fuckRepley = {
  key: {
    remoteJid: 'status@broadcast',
    participant: '0@s.whatsapp.net'
  },
  message: {
    documentMessage: {
      title: 'C M D - C O D E R'
    }
  }
};

let filesPlugin = [];

try {
  if (fs.existsSync(pluginDir)) {
    filesPlugin = fs.readdirSync(pluginDir).filter((file) => file.endsWith('.js'));
  } else {
    console.error(`مجلد الـ plugins غير موجود: ${pluginDir}`);
  }
} catch (err) {
  console.error('خطأ أثناء قراءة مجلد الـ plugins:', err.message);
}

const searchContent = (conte) => {
  const matchedFiles = [];
  filesPlugin.forEach((file) => {
    try {
      const fullPath = path.join(pluginDir, file);
      const content = fs.readFileSync(fullPath, 'utf8');
      if (content.includes(conte)) {
        matchedFiles.push(file.replace('.js', ''));
      }
    } catch (err) {
      console.error(`خطأ في قراءة الملف ${file}:`, err.message);
    }
  });
  return matchedFiles;
};

const handler = async (m, { text, db }) => {
  const q = m.quoted || m;
  const mime = q.mimetype || '';
  const textMessage = q.text || '';
  const args = text.trim().split(/\s+/);
  const cmd = args[0]?.toLowerCase();
  const query = args.slice(1);

  switch (cmd) {
    case cmds[0]: { // add
      const fileName = query[0];
      if (!fileName) {
        await conn.reply(m.chat, "```\nالاستخدام: cmd add <اسم_الملف> (مع اقتباس رسالة تحتوي نص أو ملف)\n```", fuckRepley);
        return;
      }

      const filePath = path.join(pluginDir, `${fileName}.js`);

      let contentToAdd = "";
      if (/^text\/plain/.test(mime) || /^application\/javascript/.test(mime)) {
        try {
          const buffer = await q.download();
          contentToAdd = buffer.toString('utf-8');
        } catch (err) {
          await conn.reply(m.chat, "```\nفشل تحميل الملف المقتبس.\n```", fuckRepley);
          return;
        }
      } else if (textMessage) {
        contentToAdd = textMessage;
      }

      if (!contentToAdd.trim()) {
        await conn.reply(m.chat, "```\nيجب اقتباس رسالة تحتوي على نص أو ملف.\n```", fuckRepley);
        return;
      }

      try {
        fs.writeFileSync(filePath, contentToAdd, 'utf8');
        await conn.reply(m.chat, `\`\`\`\nتم حفظ المحتوى بنجاح في ${fileName}.js\n\`\`\``, fuckRepley);
      } catch (err) {
        await conn.reply(m.chat, `\`\`\`\nفشل حفظ الملف: ${err.message}\n\`\`\``, fuckRepley);
      }
      break;
    }

    case cmds[1]: { // del
      const fileName = query[0];
      const lineNumber = parseInt(query[1], 10);

      if (!fileName) {
        await conn.reply(m.chat, "```\nالاستخدام: cmd del <اسم_الملف> [رقم السطر]\n```", fuckRepley);
        return;
      }

      const filePath = path.join(pluginDir, `${fileName}.js`);

      if (!fs.existsSync(filePath)) {
        await conn.reply(m.chat, "```\nالملف غير موجود.\n```", fuckRepley);
        return;
      }

      try {
        if (!isNaN(lineNumber) && lineNumber > 0) {
          const lines = fs.readFileSync(filePath, 'utf8').split('\n');
          if (lineNumber <= lines.length) {
            lines.splice(lineNumber - 1, 1);
            fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
            await conn.reply(m.chat, `\`\`\`\nتم حذف السطر ${lineNumber} من ${fileName}.js\n\`\`\``, fuckRepley);
          } else {
            await conn.reply(m.chat, "```\nرقم السطر غير صحيح.\n```", fuckRepley);
          }
        } else {
          fs.unlinkSync(filePath);
          await conn.reply(m.chat, `\`\`\`\nتم حذف الملف ${fileName}.js\n\`\`\``, fuckRepley);
        }
      } catch (err) {
        await conn.reply(m.chat, `\`\`\`\nخطأ أثناء الحذف: ${err.message}\n\`\`\``, fuckRepley);
      }
      break;
    }

    case cmds[2]: { // get
      const fileName = query[0];
      const lineNumber = parseInt(query[1], 10);

      if (!fileName) {
        await conn.reply(m.chat, "```\nالاستخدام: cmd get <اسم_الملف> [رقم السطر]\n```", fuckRepley);
        return;
      }

      const filePath = path.join(pluginDir, `${fileName}.js`);

      if (!fs.existsSync(filePath)) {
        await conn.reply(m.chat, "```\nالملف غير موجود.\n```", fuckRepley);
        return;
      }

      try {
        const lines = fs.readFileSync(filePath, 'utf8').split('\n');
        if (!isNaN(lineNumber) && lineNumber > 0) {
          if (lineNumber <= lines.length) {
            await m.reply(`\`\`\`\n${lines[lineNumber - 1]}\n\`\`\``);
          } else {
            await conn.reply(m.chat, "```\nرقم السطر غير صحيح.\n```", fuckRepley);
          }
        } else {
          const content = lines.join('\n');
          await conn.reply(
            m.chat,
            `\`\`\`\n${content}\n\`\`\`\n\n/*\nfile: ${fileName}.js\nby: Shawaza Coder\n*/`,
            fuckRepley
          );
        }
      } catch (err) {
        await conn.reply(m.chat, `\`\`\`\nخطأ أثناء القراءة: ${err.message}\n\`\`\``, fuckRepley);
      }
      break;
    }

    case cmds[3]: { // prv (preview / search)
      const word = query.join(' ');
      if (!word) {
        await conn.reply(m.chat, "```\nالاستخدام: cmd prv <كلمة_بحث>\n```", fuckRepley);
        return;
      }

      const matchedFiles = searchContent(word);
      await conn.reply(
        m.chat,
        matchedFiles.length
          ? `\n*الملفات التي تحتوي على* \`${word}\` :*\n\`\`\`\n${matchedFiles.map((f, i) => `> ${i + 1}. ${f}`).join('\n')}\n\`\`\``
          : "```\nلم يتم العثور على نتائج.\n```",
        fuckRepley
      );
      break;
    }

    case cmds[4]: { // all
      await conn.reply(
        m.chat,
        filesPlugin.length
          ? `\n*ملفات الـ plugins المتوفرة:*\n\`\`\`\n${filesPlugin.map((f, i) => `> ${i + 1}. ${f.replace('.js', '')}`).join('\n')}\n\`\`\``
          : "```\nلا توجد ملفات plugins.\n```",
        fuckRepley
      );
      break;
    }

    default:
      await conn.reply(
        m.chat,
        "\n*الأمر غير معروف.*\n```\nالأوامر المتاحة:\n" +
        "1. add <اسم_الملف>     (مع اقتباس نص/ملف)\n" +
        "2. del <اسم_الملف> [رقم_سطر]\n" +
        "3. get <اسم_الملف> [رقم_سطر]\n" +
        "4. prv <كلمة_بحث>\n" +
        "5. all\n```",
        fuckRepley
      );
  }
};

handler.command = /^(cmd)$/i;
handler.owner = true;

export default handler;