import moment from 'moment-timezone'; // استيراد moment-timezone

import pkg from '@whiskeysockets/baileys';

const { generateWAMessageFromContent, proto, prepareWAMessageMedia } = pkg;

import { exec } from 'child_process';

import speed from 'performance-now';

// تعريف الدالة ucapan

function ucapan() {

  const time = moment.tz('Africa/Cairo').hour();

  let res = 'لا تنسي صلاتك';

  if (time >= 1 && time < 5) {

    res = 'لا تنسي صلاة الفجر';

  } else if (time >= 5 && time < 9) {

    res = 'لا تنسي صلاة الصبح';

  } else if (time >= 9 && time < 13) {

    res = 'لا تنسي صلاة الظهر';

  } else if (time >= 13 && time < 16) {

    res = 'لا تنسي صلاة العصر';

  } else if (time >= 16 && time < 19) {

    res = 'لا تنسي صلاة المغرب';

  } else if (time >= 19 && time < 21) {

    res = 'لا تنسي صلاة العشاء';

  } else {

    res = 'لا تنسي قيام الليل';

  }

  return res;

}

// تعريف الدالة clockString

function clockString(ms) {

  let h = Math.floor(ms / 3600000);

  let m = Math.floor(ms % 3600000 / 60000);

  let s = Math.floor(ms % 60000 / 1000);

  return [h, m, s].map(v => v.toString().padStart(2, '0')).join(':');

}

const images = [

  'https://i.postimg.cc/hj2Jy9Wc/Ramadan-Kareem-under-a-starry-sky.png',

  'https://i.postimg.cc/hj2Jy9Wc/Ramadan-Kareem-under-a-starry-sky.png'

];

const randomImage = images[Math.floor(Math.random() * images.length)];

const handler = async (m, { conn, usedPrefix, usedPrefix: _p, __dirname, text, isPrems }) => {



  await conn.sendMessage(m.chat, { react: { text: '📂', key: m.key } });

  try {

    // حساب البينج

   

    // تحضير الصورة العشوائية

    const messa = await prepareWAMessageMedia({ image: { url: randomImage } }, { upload: conn.waUploadToServer });

    // استخدام الدالة ucapan

    const greeting = ucapan();

    // إرسال الرسالة التفاعلية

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

*Name🏹:*

*Country🇺🇳:*

*[My-information🤖]*

*NAME🤖: ramadan-bot*

*Make by✨: Team-s*

*[Rules before use the Bot😊]*

*Don't spam❌*

*Dont  swearing❌// لا تسب*`,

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

                          },

                          

                          
                        ]

                      }

                    ]

                  }),

                  messageParamsJson: ''

                },

            

                {

                  name: "quick_reply",

                  buttonParamsJson: JSON.stringify({

                    display_text: "SOON",

                    id: ""

                  })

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

  } catch (error) {

    console.error('حدث خطأ أثناء إرسال الرسالة:', error);

    m.reply('❌ حدث خطأ أثناء إرسال الرسالة. يرجى المحاولة مرة أخرى لاحقًا.');

  }

};

handler.help = ['info'];

handler.tags = ['main'];

handler.command = /^(اوامر|menu|ألاوامر|أوامر|الاوامر|القائمه|القائمة)$/i

export default handler;