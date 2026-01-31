import fetch from 'node-fetch';

export const addRole = {
    owner: (userId, name, status = true) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        const index = global.owner.findIndex(owner => owner[0] === jid);
        if (index !== -1) {
            global.owner.splice(index, 1);
        }
        global.owner.push([jid, name, status]);
        return status;
    },
    
    prem: (userId, name, duration) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        const index = global.prems.findIndex(prem => prem[0] === jid);
        if (index !== -1) {
            global.prems.splice(index, 1);
        }
        
        let expiryDate;
        const startDate = Date.now();
        
        if (duration === true) {
            expiryDate = true;
        } else if (typeof duration === 'number') {
            expiryDate = startDate + (duration * 24 * 60 * 60 * 1000);
        } else if (Array.isArray(duration)) {
            let totalDays = 0;
            if (duration.length >= 1) totalDays += duration[0] * 30;
            if (duration.length >= 2) totalDays += duration[1];
            if (duration.length >= 3) totalDays += duration[2] / 24;
            if (duration.length >= 4) totalDays += duration[3] / (24 * 60);
            expiryDate = startDate + (totalDays * 24 * 60 * 60 * 1000);
        } else if (typeof duration === 'object' && duration !== null) {
            const months = duration.m || 0;
            const days = duration.d || 0;
            const hours = duration.h || 0;
            const minutes = duration.mm || duration.minutes || 0;
            const seconds = duration.s || duration.seconds || 0;
            
            const totalMilliseconds = 
                (months * 30 * 24 * 60 * 60 * 1000) +
                (days * 24 * 60 * 60 * 1000) +
                (hours * 60 * 60 * 1000) +
                (minutes * 60 * 1000) +
                (seconds * 1000);
            
            expiryDate = startDate + totalMilliseconds;
        } else {
            expiryDate = startDate + (30 * 24 * 60 * 60 * 1000);
        }
        
        global.prems.push([jid, name, expiryDate]);
        return expiryDate;
    },
    
    mod: (userId, name, status = true) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        const index = global.mods.findIndex(mod => mod[0] === jid);
        if (index !== -1) {
            global.mods.splice(index, 1);
        }
        global.mods.push([jid, name, status]);
        return status;
    }
};

export const removeRole = {
    owner: (userId) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        const index = global.owner.findIndex(owner => owner[0] === jid);
        if (index !== -1) {
            global.owner.splice(index, 1);
            return true;
        }
        return false;
    },
    
    prem: (userId) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        const index = global.prems.findIndex(prem => prem[0] === jid);
        if (index !== -1) {
            global.prems.splice(index, 1);
            return true;
        }
        return false;
    },
    
    mod: (userId) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        const index = global.mods.findIndex(mod => mod[0] === jid);
        if (index !== -1) {
            global.mods.splice(index, 1);
            return true;
        }
        return false;
    }
};

export const chickRole = {
    isOwner: (userId, isActive = true) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        if (isActive) {
            return global.owner.some(owner => owner[0] === jid && owner[2] === true);
        } else {
            return global.owner.some(owner => owner[0] === jid);
        }
    },
    
    isPrem: (userId, isActive = true) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        
        if (isActive) {
            return global.prems.some(prem => {
                if (prem[0] !== jid) return false;
                
                if (prem[2] === true) return true;
                
                if (prem[2] && typeof prem[2] === 'number') {
                    return prem[2] > Date.now();
                }
                
                return false;
            });
        } else {
            return global.prems.some(prem => prem[0] === jid);
        }
    },
    
    isMod: (userId, isActive = true) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        if (isActive) {
            return global.mods.some(mod => mod[0] === jid && mod[2] === true);
        } else {
            return global.mods.some(mod => mod[0] === jid);
        }
    },
    
    getAllRoles: (userId) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        return {
            isOwner: chickRole.isOwner(userId, false),
            isOwnerActive: chickRole.isOwner(userId, true),
            isPrem: chickRole.isPrem(userId, false),
            isPremActive: chickRole.isPrem(userId, true),
            isMod: chickRole.isMod(userId, false),
            isModActive: chickRole.isMod(userId, true)
        };
    },
    
    getPremInfo: (userId) => {
        const jid = userId.includes("@") ? userId.split("@")[0] : userId;
        const prem = global.prems.find(p => p[0] === jid);
        if (!prem) return null;
        
        const info = {
            name: prem[1],
            expiry: prem[2],
            isLifetime: prem[2] === true,
            isActive: false,
            remainingTime: 0
        };
        
        if (prem[2] === true) {
            info.isActive = true;
        } else if (typeof prem[2] === 'number') {
            const now = Date.now();
            info.isActive = prem[2] > now;
            info.remainingTime = prem[2] - now;
        }
        
        return info;
    }
};

export const levels = [
        { level: 1, name: "Slave", expRequired: 0 },
        { level: 2, name: "Worker", expRequired: 100 },
        { level: 3, name: "Farmer", expRequired: 250 },
        { level: 4, name: "Scribe", expRequired: 500 },
        { level: 5, name: "Artisan", expRequired: 750 },
        { level: 6, name: "Merchant", expRequired: 1000 },
        { level: 7, name: "Soldier", expRequired: 1500 },
        { level: 8, name: "Guardian", expRequired: 2000 },
        { level: 9, name: "Commander", expRequired: 3000 },
        { level: 10, name: "Noble", expRequired: 4000 },
        { level: 11, name: "Priest", expRequired: 5000 },
        { level: 12, name: "High Priest", expRequired: 6000 },
        { level: 13, name: "Vizier", expRequired: 7500 },
        { level: 14, name: "Royal Scribe", expRequired: 9000 },
        { level: 15, name: "Treasurer", expRequired: 11000 },
        { level: 16, name: "Chancellor", expRequired: 13000 },
        { level: 17, name: "Royal Guard", expRequired: 15000 },
        { level: 18, name: "General", expRequired: 18000 },
        { level: 19, name: "Royal Architect", expRequired: 21000 },
        { level: 20, name: "Royal Physician", expRequired: 25000 },
        { level: 21, name: "High Judge", expRequired: 30000 },
        { level: 22, name: "Overseer", expRequired: 35000 },
        { level: 23, name: "Royal Steward", expRequired: 40000 },
        { level: 24, name: "Royal Herald", expRequired: 45000 },
        { level: 25, name: "Royal Advisor", expRequired: 50000 },
        { level: 26, name: "Keeper of Secrets", expRequired: 60000 },
        { level: 27, name: "Master of Rituals", expRequired: 70000 },
        { level: 28, name: "Guardian of Tombs", expRequired: 80000 },
        { level: 29, name: "Protector of Pharaoh", expRequired: 90000 },
        { level: 30, name: "Royal Consort", expRequired: 100000 },
        { level: 31, name: "Prince", expRequired: 120000 },
        { level: 32, name: "Princess", expRequired: 140000 },
        { level: 33, name: "Royal Son", expRequired: 160000 },
        { level: 34, name: "Royal Daughter", expRequired: 180000 },
        { level: 35, name: "Heir Apparent", expRequired: 200000 },
        { level: 36, name: "Crown Prince", expRequired: 230000 },
        { level: 37, name: "Royal Heir", expRequired: 260000 },
        { level: 38, name: "Successor", expRequired: 300000 },
        { level: 39, name: "Regent", expRequired: 350000 },
        { level: 40, name: "Co-Regent", expRequired: 400000 },
        { level: 41, name: "Viceroy", expRequired: 450000 },
        { level: 42, name: "Governor of Thebes", expRequired: 500000 },
        { level: 43, name: "Governor of Memphis", expRequired: 550000 },
        { level: 44, name: "Governor of Alexandria", expRequired: 600000 },
        { level: 45, name: "High Governor", expRequired: 650000 },
        { level: 46, name: "Royal Governor", expRequired: 700000 },
        { level: 47, name: "Imperial Governor", expRequired: 750000 },
        { level: 48, name: "Viceroy of Nubia", expRequired: 800000 },
        { level: 49, name: "Viceroy of Kush", expRequired: 850000 },
        { level: 50, name: "Lord of Upper Egypt", expRequired: 900000 },
        { level: 51, name: "Lord of Lower Egypt", expRequired: 950000 },
        { level: 52, name: "Master of the Nile", expRequired: 1000000 },
        { level: 53, name: "Keeper of the Delta", expRequired: 1100000 },
        { level: 54, name: "Guardian of the Oasis", expRequired: 1200000 },
        { level: 55, name: "Protector of the Desert", expRequired: 1300000 },
        { level: 56, name: "Watcher of the Pyramids", expRequired: 1400000 },
        { level: 57, name: "Keeper of the Sphinx", expRequired: 1500000 },
        { level: 58, name: "Guardian of the Obelisks", expRequired: 1600000 },
        { level: 59, name: "Master of Hieroglyphs", expRequired: 1700000 },
        { level: 60, name: "Keeper of the Scrolls", expRequired: 1800000 },
        { level: 61, name: "Guardian of the Library", expRequired: 1900000 },
        { level: 62, name: "Master of Astronomy", expRequired: 2000000 },
        { level: 63, name: "Keeper of the Stars", expRequired: 2200000 },
        { level: 64, name: "Master of Mathematics", expRequired: 2400000 },
        { level: 65, name: "Keeper of Geometry", expRequired: 2600000 },
        { level: 66, name: "Master of Medicine", expRequired: 2800000 },
        { level: 67, name: "Keeper of Remedies", expRequired: 3000000 },
        { level: 68, name: "Master of Architecture", expRequired: 3300000 },
        { level: 69, name: "Builder of Pyramids", expRequired: 3600000 },
        { level: 70, name: "Architect of Temples", expRequired: 4000000 },
        { level: 71, name: "Master of Engineering", expRequired: 4500000 },
        { level: 72, name: "Builder of Monuments", expRequired: 5000000 },
        { level: 73, name: "Master of Strategy", expRequired: 5500000 },
        { level: 74, name: "Commander of Armies", expRequired: 6000000 },
        { level: 75, name: "Conqueror of Lands", expRequired: 6500000 },
        { level: 76, name: "Unifier of Egypt", expRequired: 7000000 },
        { level: 77, name: "Expander of Empire", expRequired: 7500000 },
        { level: 78, name: "Defender of Borders", expRequired: 8000000 },
        { level: 79, name: "Protector of Kingdom", expRequired: 8500000 },
        { level: 80, name: "Guardian of Dynasty", expRequired: 9000000 },
        { level: 81, name: "Keeper of Lineage", expRequired: 9500000 },
        { level: 82, name: "Preserver of Heritage", expRequired: 10000000 },
        { level: 83, name: "Master of Diplomacy", expRequired: 11000000 },
        { level: 84, name: "Negotiator of Treaties", expRequired: 12000000 },
        { level: 85, name: "Ambassador of Egypt", expRequired: 13000000 },
        { level: 86, name: "Representative of Pharaoh", expRequired: 14000000 },
        { level: 87, name: "Voice of the Kingdom", expRequired: 15000000 },
        { level: 88, name: "Speaker for the Throne", expRequired: 16000000 },
        { level: 89, name: "Royal Spokesperson", expRequired: 17000000 },
        { level: 90, name: "Herald of the Gods", expRequired: 18000000 },
        { level: 91, name: "Prophet of Ra", expRequired: 19000000 },
        { level: 92, name: "Oracle of Osiris", expRequired: 20000000 },
        { level: 93, name: "Priest of Amun", expRequired: 22000000 },
        { level: 94, name: "Servant of Horus", expRequired: 24000000 },
        { level: 95, name: "Disciple of Thoth", expRequired: 26000000 },
        { level: 96, name: "Chosen of Isis", expRequired: 28000000 },
        { level: 97, name: "Beloved of Bastet", expRequired: 30000000 },
        { level: 98, name: "Living God", expRequired: 35000000 },
        { level: 99, name: "Divine Being", expRequired: 40000000 },
        { level: 100, name: "Pharaoh", expRequired: 50000000 }
];

export const getLevel = (exp) => {
            let currentLevel = levels[0];
            for (let i = levels.length - 1; i >= 0; i--) {
                if (exp >= levels[i].expRequired) {
                    currentLevel = levels[i];
                    break;
                }
            }
            return {
                level: currentLevel.level,
                name: currentLevel.name,
                expRequired: currentLevel.expRequired,
                remainingExp: Math.max(0, (levels.find(l => l.level === currentLevel.level + 1)?.expRequired || Infinity) - exp)
            };
};

export const msg = {
        wait: "Wait loading...",
        waiting: "Wait a minute...",
        done: "Operation completed successfully",
        error: "An error occurred, please try again",
        notFound: "No results found",
        invalid: "Invalid input or format",
        limit: "Usage limit reached",
        processing: "Processing your request",
        
        permission: {
            owner: "This command is only for the bot owner",
            mods: "This command is only for assistants",
            premium: "This command is only for premium users",
            group: "This command can only be used in groups",
            private: "This command can only be used in private chat",
            admin: "This command is only for group administrators",
            botAdmin: "Make me an administrator first",
            unreg: "This command is only for registered users",
            restrict: "Restricted mode is active, ask the developers to disable it",
            banreg: "You are banned from registration"
        },
        
        group: {
            welcome: "Welcome @user to @group\nYou are member number @memberCount\nPlease read the group rules",
            goodbye: "Goodbye @user\nWe hope to see you again soon",
            promote: "@user has been promoted to administrator",
            demote: "@user has been demoted from administrator",
            remove: "@user has been removed from the group",
            subjectChange: "Group name changed to @subject",
            descriptionChange: "Group description has been updated",
            settingsChange: "Group settings have been updated",
            newAdmin: "New administrator has been added",
            memberAdd: "New member has joined the group",
            memberLeave: "A member has left the group",
            linkRevoke: "Group invitation link has been revoked",
            iconChange: "Group icon has been updated"
        },
        
        private: {
            welcome: "Hello, I am Mummy Bot\nVersion: @version\nPrefix: @prefix\nType .help to see available commands",
            info: "Bot Name: @name\nVersion: @version\nOwner: @owner\nPremium Users: @premiumCount\nTotal Users: @totalUsers\nUptime: @uptime",
            help: "Available Commands:\n.help - Show this message\n.info - Bot information\n.level - Check your level\n.premium - Premium features\n.support - Support information",
            support: "Support Channel: @channel\nSupport Chat: @chat\nDeveloper: Centre The End",
            error: "An error occurred, please try again later or contact support"
        },
        
        level: {
            current: "Your current level: @level - @levelName\nExperience: @exp\nNext level in: @remainingExp exp",
            rank: "Level Ranking:\n1. @top1 - Level @level1\n2. @top2 - Level @level2\n3. @top3 - Level @level3",
            up: "Congratulations! You have leveled up to @level - @levelName"
        }
};



export const msgPermission = (permission) => {
            const permissions = msg.permission;
            return permissions[permission] || "You do not have permission to use this command";
};

export const metadataUser = async (number) => {
   let person = number;
   
   if (person.endsWith('@s.whatsapp.net')) {
     person = number.split("@")[0];
   }
   if (!person.startsWith('+')) {
     person = "+" + number;
   }
   
   const fileUrl = global.waBot.data.countryUrl;
   const defaultData = {
     name: 'Egypt',
     dialCode: '+20',
     emoji: '🇪🇬',
     code: 'EG',
     timezone: 'Africa/Cairo',
     language: 'Arabic',
     languageCode: 'ar'
   };
   
   try {
     const metadata = await (await fetch(fileUrl)).json();
     for (const key in metadata) {
       if (person.startsWith(metadata[key].dialCode)) {
          return metadata[key];
       }
     }
   } catch {
     return defaultData;
   }
};