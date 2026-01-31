import moment from 'moment-timezone';
import pkg from '@whiskeysockets/baileys';
const { prepareWAMessageMedia } = pkg;

const images = [
  'https://i.postimg.cc/hj2Jy9Wc/Ramadan-Kareem-under-a-starry-sky.png',
  'https://i.postimg.cc/hj2Jy9Wc/Ramadan-Kareem-under-a-starry-sky.png'
];

function ucapan() {
  const time = moment.tz('Africa/Cairo').hour();
  let res = 'لا تنسي صلاتك';
  if (time >= 1 && time < 5) res = 'لا تنسي صلاة الفجر';
  else if (time >= 5 && time < 9) res = 'لا تنسي صلاة الصبح';
  else if (time >= 9 && time < 13) res = 'لا تنسي صلاة الظهر';
  else if (time >= 13 && time < 16) res = 'لا تنسي صلاة العصر';
  else if (time >= 16 && time < 19) res = 'لا تنسي صلاة المغرب';
  else if (time >= 19 && time < 21) res = 'لا تنسي صلاة العشاء';
  else res = 'لا تنسي قيام الليل';
  return res;
}

export default {
  async all(m, { conn, isCommand }) { // ⭐ إضافة isCommand هنا
    // ⭐ التحقق الأول: إذا كانت الرسالة أمر → توقف فوراً
    if (isCommand) return false;
    
    // تهيئة الإعدادات
    if (!global.db.data.settings) global.db.data.settings = {};
    if (!global.db.data.settings[conn.user.jid]) {
      global.db.data.settings[conn.user.jid] = { autoMenuPrivate: true };
    }

    const settings = global.db.data.settings[conn.user.jid];

    // لو الميزة مقفولة → وقف تمامًا
    if (!settings.autoMenuPrivate) return false;

    // شروط أساسية قوية جدًا
    if (!m.isPrivate) return false;                    // خاص فقط
    if (m.key.fromMe) return false;                    // أهم شرط: لو الرسالة من البوت نفسه → تجاهل تمامًا (يمنع الـ loop)
    if (m.fromMe) return false;                        // احتياطي

    // ⭐ تحقق أقوى للبريفيكس (بديل)
    const prefixPattern = conn.prefix || '‎\\/!.|•√§∆%✓&\\?';
    const prefixes = prefixPattern.replace(/[\[\]]/g, '').split('');
    
    // تحقق من جميع البريفيكسات
    const startsWithPrefix = prefixes.some(prefix => 
      m.text && m.text.trim().startsWith(prefix)
    );
    
    // إذا كانت الرسالة تبدأ بأي بريفيكس → توقف
    if (startsWithPrefix) {
      console.log("[AUTO-MENU] هذه رسالة أمر → تجاهل");
      return false;
    }

    // Cooldown قوي لكل شات (خاص) عشان يمنع التكرار حتى لو حصل glitch
    if (!global.autoMenuCooldown) global.autoMenuCooldown = {};
    const lastSent = global.autoMenuCooldown[m.chat] || 0;
    if (Date.now() - lastSent < 15000) return false;   // 15 ثانية بين كل إرسال في نفس الخاص

    // ⭐ تحقق إضافي: إذا كانت الرسالة فارغة أو قصيرة جداً
    if (!m.text || m.text.trim().length < 2) return false;
    
    // ⭐ تحقق: إذا كانت الرسالة روابط فقط
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    if (urlRegex.test(m.text) && m.text.trim().match(urlRegex).length > 0) {
      return false;
    }

    console.log("[AUTO-MENU] رسالة عادية في الخاص من مستخدم → إرسال القائمة لـ:", m.sender);

    try {
      await conn.sendMessage(m.chat, { react: { text: '📂', key: m.key } });

      const randomImage = images[Math.floor(Math.random() * images.length)];
      const messa = await prepareWAMessageMedia({ image: { url: randomImage } }, { upload: conn.waUploadToServer });

      await conn.relayMessage(m.chat, {
        viewOnceMessage: {
          message: {
            interactiveMessage: {
              header: { title: `RAMADAN-BOT🤖` },
              body: {
                text: `*Hello to Ramadan-Bot😊*
*[UR INFORMATION😌🫵]*
*XP🎴:*
*Role🃏:*
*Name🏹: ${m.pushName || 'غير معروف'}*
*Country🇺🇳:*
*[My-information🤖]*
*NAME🤖: ramadan-bot*
*Make by✨: Team-s*
*[Rules before use the Bot😊]*
*Don't spam❌*
*Dont swearing❌// لا تسب*`,
              },
              header: {
                hasMediaAttachment: true,
                imageMessage: messa.imageMessage
              },
              contextInfo: {
                mentionedJid: [m.sender],
                isForwarded: false,
              },
              nativeFlowMessage: {
                buttons: [
                  {
                    name: 'single_select',
                    buttonParamsJson: JSON.stringify({
                      title: 'RAMADAN LIST',
                      sections: [
                        {
                          title: 'Hello to ramadan bot world',
                          highlight_label: 'Take Ur Time😊',
                          rows: [
                            {
                              header: 'القسم الاول',
                              title: '『⛩️┃اسـ❄️ـتدعاء قـسـ📿ـم الدي🕌ـن┃⛩️』',
                              description: '『⛩️┃هنا حيث يوجد الكثير من الحسانات و الاذكار و القرأن و ما هو يساعد في الطريق الى الجنة 🕋┃⛩️』',
                              id: '.م1'
                            }
                          ]
                        }
                      ]
                    }),
                    messageParamsJson: ''
                  },
                  {
                    name: "quick_reply",
                    buttonParamsJson: JSON.stringify({ display_text: "SOON", id: "" })
                  },
                  {
                    name: "cta_url",
                    buttonParamsJson: JSON.stringify({
                      display_text: "SOON",
                      url: "https://wa.me/201151094460",
                      merchant_url: "https://wa.me/201151094460"
                    })
                  },
                  {
                    name: "cta_url",
                    buttonParamsJson: JSON.stringify({
                      display_text: "SOON",
                      url: "https://whatsapp.com/channel/0029VaiUhw5BFLgV89U3rT18",
                      merchant_url: "https://whatsapp.com/channel/0029VaiUhw5BFLgV89U3rT18"
                    })
                  },
                  {
                    name: "cta_url",
                    buttonParamsJson: JSON.stringify({
                      display_text: "SOON",
                      url: "https://chat.whatsapp.com/EorEp8p1KAMKDu6WFiM1n8",
                      merchant_url: "https://chat.whatsapp.com/EorEp8p1KAMKDu6WFiM1n8"
                    })
                  }
                ]
              }
            }
          }
        }
      }, {});

      // حفظ وقت الإرسال للـ cooldown
      global.autoMenuCooldown[m.chat] = Date.now();

      return true;

    } catch (error) {
      console.error('[AUTO-MENU ERROR]', error);
      global.autoMenuCooldown[m.chat] = Date.now();  // حتى لو خطأ، نحسب cooldown
      return true;
    }
  }
};