import fs from "fs";
import axios from "axios";

const handler = async (m, { conn }) => {
  try {
    const list = JSON.parse(
      await fs.promises.readFile("./JSONS/quran.json", "utf8")
    );

    if (!Array.isArray(list) || list.length === 0)
      throw new Error("EMPTY_LIST");

    // ✅ اختيار عنصر عشوائي
    const randomItem = list[Math.floor(Math.random() * list.length)];
    const randomUrl = typeof randomItem === "string" ? randomItem : randomItem.url;

    if (!randomUrl || !randomUrl.includes("tiktok.com"))
      throw new Error("INVALID_URL");

    // ✅ طلب TikWM API
    const api = `https://tikwm.com/api/?url=${encodeURIComponent(randomUrl)}`;
    const res = await axios.get(api, { timeout: 15000 });

    const videoUrl = res?.data?.data?.play;

    if (!videoUrl) throw new Error("NO_VIDEO");

    // ✅ إرسال الفيديو
    await conn.sendMessage(
      m.chat,
      {
        video: { url: videoUrl },
        mimetype: "video/mp4",
        caption: "📖 تدبروا 🌿"
      },
      { quoted: m }
    );

  } catch (e) {
    console.error("[QURAN]", e?.message || e);
    await conn.sendMessage(m.chat, {
      text: "❌ فشل تحميل الفيديو"
    });
  }
};

handler.command = ["قران", "quran"];
export default handler;
