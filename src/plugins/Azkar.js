

import pkg from '@whiskeysockets/baileys';

const { generateWAMessageFromContent, proto, prepareWAMessageMedia } = pkg;












const handler = async (m, { conn, usedPrefix, usedPrefix: _p, __dirname, text, isPrems }) => {





  try {

    // حساب البينج

   

    // تحضير الصورة العشوائية

    const messa = await prepareWAMessageMedia({ image: { url: 'https://i.postimg.cc/5yXkn3cv/adhkar-alsbah-walmsaʾ.jpg' } }, { upload: conn.waUploadToServer });

    // استخدام الدالة ucapan



    // إرسال الرسالة التفاعلية

    await conn.relayMessage(m.chat, {

      viewOnceMessage: {

        message: {

          interactiveMessage: {

            header: { title: `RAMADAN-BOT🤖` },

            body: {

              text: `*اذكار الصباح والمساء*`,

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

                  name: "cta_url",

                  buttonParamsJson: JSON.stringify({

                    display_text: "Ramadan-Bot Channel ",

                    url: "https://whatsapp.com/channel/0029VaiUhw5BFLgV89U3rT18",

                    merchant_url: "https://whatsapp.com/channel/0029VaiUhw5BFLgV89U3rT18"

                  })

                },

         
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

handler.command = /^(اذكار)$/i

export default handler;