import axios from "axios";

const handler = async (m, { conn }) => {
  try {
    // 📚 الأئمة
    const books = [
      { id: "bukhari", name: "صحيح البخاري" },
      { id: "muslim", name: "صحيح مسلم" },
      { id: "abu-daud", name: "سنن أبي داود" },
      { id: "tirmidzi", name: "سنن الترمذي" },
      { id: "nasai", name: "سنن النسائي" },
    ];

    const MAX = 300;

    // ✅ اختيار إمام عشوائي
    const book = books[Math.floor(Math.random() * books.length)];

    // ✅ اختيار رقم حديث عشوائي
    const number = Math.floor(Math.random() * MAX) + 1;

    // ✅ طلب الـ API
    const api = `https://api.hadith.gading.dev/books/${book.id}?range=${number}-${number}`;
    const res = await axios.get(api, { timeout: 15000 });

    const hadith = res?.data?.data?.hadiths?.[0];

    if (!hadith || !hadith.arab) throw new Error("NO_HADITH");

    // 🧼 تنظيف بسيط للنص
    const text =
      `📘 ${book.name}\n` +
      `📌 حديث رقم: ${hadith.number}\n\n` +
      `${hadith.arab}`;

    // ✅ إرسال الحديث
    await conn.sendMessage(
      m.chat,
      { text },
      { quoted: m }
    );

  } catch (e) {
    console.error("[HADITH]", e?.message || e);
    await conn.sendMessage(m.chat, {
      text: "❌ فشل جلب الحديث"
    });
  }
};

handler.command = ["حديث", "hadith"];
export default handler;
