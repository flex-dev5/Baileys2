import fs from 'fs';
import path from 'path';


export const getRandomArray = (array) => {
    return array[Math.floor(Math.random() * array.length)];
};

export const validateUrl = (url) => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
};

export const cleanCaching = () => {
    const sessionDir = global.dirBot?.session;
    const tmpDir = global.dirBot?.tmp;
    
    if (!sessionDir || !tmpDir) return;
    
    let cleanedCount = 0;
    const currentTime = Date.now();
    const fiveMinutes = 5 * 60 * 1000;
    
    [sessionDir, tmpDir].forEach(dir => {
        if (fs.existsSync(dir)) {
            try {
                const files = fs.readdirSync(dir);
                files.forEach(file => {
                    const filePath = path.join(dir, file);
                    try {
                        const stats = fs.statSync(filePath);
                        if (file !== 'creds.json' && stats.isFile()) {
                            const fileAge = currentTime - stats.mtimeMs;
                            if (fileAge >= fiveMinutes) {
                                fs.unlinkSync(filePath);
                                cleanedCount++;
                            }
                        }
                    } catch (e) {}
                });
            } catch (e) {}
        }
    });
    
    if (cleanedCount > 0) {
        console.log(`⇌ Cleaned ${cleanedCount} cache files`);
    }
};

export const wait = (ms) => {
    return new Promise(resolve => setTimeout(resolve, ms));
};

export const formatNumber = (number) => {
    if (number >= 1000000) {
       return (number / 1000000).toFixed(1) + "M";
    } else if (number >= 1000) {
       return (number / 1000).toFixed(1) + "K";
    } else {
       return number.toString();
    }
};

export const formatSize = (bytes) => {
    if (bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + " " + units[i];
};

export const formatTime = (ms) => {
    const seconds = Math.floor(ms / 1000);
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (secs > 0) parts.push(`${secs}s`);
    
    return parts.join(' ') || '0s';
};