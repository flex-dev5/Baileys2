
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url'; 
import { dirname } from 'path';
import { exec } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const handler = async (m, { conn }) => {
    try {
        const botFolderPath = global.dirBot.dir;
        const zipFilePath = path.join(global.dirBot.dir, '/script.zip');

        let initialMessage = await conn.sendMessage(m.chat, { text: "```Reading bot files...```" }, { quoted: m });
        console.log(`Reading files from: ${botFolderPath}`);
        
        const files = fs.readdirSync(botFolderPath);
        
        if (files.length === 0) {
            console.log("No files to zip.");
            await conn.sendMessage(m.chat, { text: "```No files found to compress.```", edit: initialMessage.key }, { quoted: m });
            return;
        }

        console.log(`Found ${files.length} files/folders. Proceeding to zip...`);
        let zippingMessage = await conn.sendMessage(m.chat, { text: `\`\`\`Found ${files.length} files/folders. Creating ZIP file...\`\`\``, edit: initialMessage.key }, { quoted: m });

        const zipCommand = `zip -r "${zipFilePath}" . -x ".npm/*" "node_modules/*" ".cache/*" ".git/*"`;
        console.log(`Executing command: ${zipCommand}`);
        let processingMessage = await conn.sendMessage(m.chat, { text: "```Compressing files...```", edit: zippingMessage.key }, { quoted: m });

        exec(zipCommand, { cwd: botFolderPath }, async (error, stdout, stderr) => {
            if (error) {
                console.error(`Error creating zip: ${error.message}`);
                await conn.sendMessage(m.chat, { text: `\`\`\`Error while creating ZIP file: ${error.message}\`\`\``, edit: processingMessage.key }, { quoted: m });
                return;
            }
            if (stderr) {
                console.error(`stderr: ${stderr}`);
                await conn.sendMessage(m.chat, { text: `\`\`\`Warning: ${stderr}\`\`\``, edit: processingMessage.key }, { quoted: m });
                return;
            }

            console.log(`stdout: ${stdout}`);
            console.log(`Zip file created at: ${zipFilePath}`);

            if (!fs.existsSync(zipFilePath)) {
                console.error("ZIP file not created.");
                await conn.sendMessage(m.chat, { text: "```ZIP file was not created.```", edit: processingMessage.key }, { quoted: m });
                return;
            }

            console.log(`Sending ZIP file to chat...`);
            let sendingMessage = await conn.sendMessage(m.chat, { text: "```ZIP file created successfully. Sending now...```", edit: processingMessage.key }, { quoted: m });
            await conn.sendMessage(m.chat, {
                document: fs.readFileSync(zipFilePath),
                mimetype: 'application/zip',
                fileName: 'script.zip'
            }, { quoted: m });

            fs.unlink(zipFilePath, async (err) => {
                if (err) {
                    console.error(`Error deleting zip file: ${err.message}`);
                    return;
                }
                console.log(`Zip file deleted: ${zipFilePath}`);
                let deleteingMessage = await conn.sendMessage(m.chat, { text: "```Download Script Bot successfully.```", edit: sendingMessage.key }, { quoted: m });
            });
        });

    } catch (err) {
        console.error(`Failed to process bot files: ${err.message}`);
        await conn.sendMessage(m.chat, { text: `\`\`\`Failed to process bot files: ${err.message}\`\`\``, edit: initialMessage.key }, { quoted: m });
    }
};

handler.command = ["script"];
handler.owner = true;

export default handler;