import pkg from '@whiskeysockets/baileys'
const {
  generateWAMessageFromContent,
  prepareWAMessageMedia,
  proto
} = pkg

// =====================
// إعدادات الصورة
// =====================
const images = [
  'https://i.postimg.cc/hj2Jy9Wc/Ramadan-Kareem-under-a-starry-sky.png'
]
const randomImage = images[Math.floor(Math.random() * images.length)]

// =====================
// الأمر
// =====================
const handler = async (m, { conn }) => {
  try {
    // تحضير الصورة
    const media = await prepareWAMessageMedia(
      { image: { url: randomImage } },
      { upload: conn.waUploadToServer || conn.uploadToServer }
    )

    // إنشاء الرسالة التفاعلية
    const msg = generateWAMessageFromContent(
      m.chat,
      {
        viewOnceMessage: {
          message: {
            interactiveMessage: proto.Message.InteractiveMessage.create({

              // ===== HEADER =====
              header: proto.Message.InteractiveMessage.Header.create({
                title: 'RAMADAN-BOT 🤖',
                hasMediaAttachment: true,
                imageMessage: media.imageMessage
              }),

              // ===== BODY =====
              body: proto.Message.InteractiveMessage.Body.create({
                text:
`✨ أهلاً بك في Ramadan Bot ✨

📌 اختر من القائمة بالأسفل
🕌 أوامر دينية – أذكار – قرآن`
              }),

              // ===== FOOTER =====
              footer: proto.Message.InteractiveMessage.Footer.create({
                text: 'Ramadan Bot • Team-S'
              }),

              // ===== BUTTONS =====
              nativeFlowMessage:
                proto.Message.InteractiveMessage.NativeFlowMessage.create({
                  buttons: [
                    {
                      name: 'single_select',
                      buttonParamsJson: JSON.stringify({
                        title: '📂 قائمة الأوامر',
                        sections: [
                          {
                            title: '🕌 القسم الديني',
                            rows: [
                              {
                                title: '📿 أذكار',
                                description: 'أذكار الصباح والمساء',
                                id: '.اذكار'
                              },
                              {
                                title: '📖 قرآن',
                                description: 'آيات عشوائية',
                                id: '.قران'
                              }
                            ]
                          }
                        ]
                      })
                    },
                    {
                      name: 'quick_reply',
                      buttonParamsJson: JSON.stringify({
                        display_text: '👋 المطور',
                        id: '.المطور'
                      })
                    }
                  ]
                })
            })
          }
        }
      },
      { userJid: conn.user.id }
    )

    // إرسال الرسالة
    await conn.relayMessage(m.chat, msg.message, {
      messageId: msg.key.id
    })

  } catch (err) {
    console.error('MENU ERROR:', err)
    await conn.sendMessage(m.chat, { text: '❌ حدث خطأ أثناء عرض القائمة' })
  }
}

// =====================
// إعدادات الأمر
// =====================
handler.help = ['menu']
handler.tags = ['main']
handler.command = /^(menu|القائمة|اوامر|أوامر)$/i

export default handler
