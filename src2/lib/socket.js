import fs from 'fs';
import util from 'util';
import path from 'path';
import chalk from 'chalk';
import crypto from 'crypto';
import fetch from 'node-fetch';
import fileType from 'file-type';
import FormData from 'form-data';
import moment from 'moment-timezone';
//const translateModule = await import('@vitalets/google-translate-api');
//import PhoneNumber from 'awesome-phonenumber';

import { format } from 'util';
import { fileURLToPath } from 'url';
// الطريقة المفضلة والأكيدة (ES Modules)


import {
   proto,
   delay,
   jidDecode,
   areJidsSameUser,
   jidNormalizedUser,
   useMultiFileAuthState,
   WAMessageStubType,
   extractMessageContent,
   prepareWAMessageMedia,
   getAggregateVotesInPollMessage,
   downloadContentFromMessage,
   generateForwardMessageContent,
   generateWAMessageFromContent,
   generateWAMessage,
   makeWASocket   // ← أضف ده (لاحظ: WASocket مش Socket)
} from '@whiskeysockets/baileys';

const __dirname = path.dirname(fileURLToPath(import.meta.url));



export function makeWABot(connectionOptions, options = {}) {
  const conn = makeWASocket(connectionOptions);
  
  Object.defineProperties(conn, {
    waitEvent: {
      value(eventName, is = () => true, maxTries = 25, timeout = 60000) {
        return new Promise((resolve, reject) => {
          let tries = 0;
          let timeoutId;
          
          const cleanup = () => {
            conn.ev.off(eventName, listener);
            if (timeoutId) clearTimeout(timeoutId);
          };

          const listener = (...args) => {
            if (++tries > maxTries) {
              cleanup();
              reject(new Error(`Max tries reached (${maxTries})`));
              return;
            }
            
            try {
              if (is(...args)) {
                cleanup();
                resolve(args.length <= 1 ? args[0] : args);
              }
            } catch (error) {
              cleanup();
              reject(error);
            }
          };

          if (timeout > 0) {
            timeoutId = setTimeout(() => {
              cleanup();
              reject(new Error(`Timeout after ${timeout}ms`));
            }, timeout);
          }

          conn.ev.on(eventName, listener);
        });
      },
      enumerable: true,
    },
    
    getFile: {
      async value(PATH, saveToFile = false) {
        let res; let filename;
        
        const data = Buffer.isBuffer(PATH) ? PATH : 
        PATH instanceof ArrayBuffer ? PATH.toBuffer() : 
        /^data:.*?\/.*?;base64,/i.test(PATH) ? Buffer.from(PATH.split`,`[1], 'base64') : 
        /^https?:\/\//.test(PATH) ? await (res = await fetch(PATH)).buffer() : 
        fs.existsSync(PATH) ? (filename = PATH, fs.readFileSync(PATH)) : 
        typeof PATH === 'string' ? PATH : 
        Buffer.alloc(0);
        
        if (!Buffer.isBuffer(data)) throw new TypeError('Result is not a buffer');
        const type = await fileTypeFromBuffer(data) || {
          mime: 'application/octet-stream',
          ext: '.bin',
        };
        if (data && saveToFile && !filename) (filename = path.join(global.dirBot.tmp, 'tmpFile_' + new Date * 1 + '.' + type.ext), await fs.promises.writeFile(filename, data));
        return {
          res,
          filename,
          ...type,
          data,
          deleteFile() {
            return filename && fs.promises.unlink(filename);
          },
        };
      },
      enumerable: true,
    },
    
    chats: {
      value: {...(options.chats || {})},
      writable: true,
    },
    
    insertAllGroup: {
      async value() {
        const groups = await conn.groupFetchAllParticipating().catch((_) => null) || {};
        conn.chats = conn.chats || {};
        conn.chats.group = conn.chats.group || {};
        
        for (const group in groups) {
          conn.chats.group[group] = {
            ...(conn.chats.group[group] || {}),
            id: group,
            subject: groups[group].subject,
            desc: groups[group].desc,
            createAt: new Date(groups[group].creation * 1000 || Date.now()).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            members: groups[group].size,
            metadata: groups[group]
          };
        }
        return conn.chats;
      },
    },
    
    processMessageStubType: {
      async value(m) {
        if (!m.messageStubType) return;
        
        const chat = conn.decodeJid(m.key.remoteJid || m.message?.senderKeyDistributionMessage?.groupId || '');
        if (!chat || chat === 'status@broadcast') return;
        const emitGroupUpdate = (update) => {
          conn.ev.emit('groups.update', [{id: chat, ...update}]);
        };
        
        switch (m.messageStubType) {
          case WAMessageStubType.REVOKE:
          case WAMessageStubType.GROUP_CHANGE_INVITE_LINK:
            emitGroupUpdate({revoke: m.messageStubParameters[0]});
            break;
          case WAMessageStubType.GROUP_CHANGE_ICON:
            emitGroupUpdate({icon: m.messageStubParameters[0]});
            break;
          default: {
            console.log({
              messageStubType: m.messageStubType,
              messageStubParameters: m.messageStubParameters,
              type: WAMessageStubType[m.messageStubType],
            });
            break;
          }
        }
        
        const isGroup = chat.endsWith('@g.us');
        if (!isGroup) return;
        
        let chats = conn.chats.group[chat];
        if (!chats) chats = conn.chats.group[chat] = {id: chat};
        
        const metadata = await conn.groupMetadata(chat).catch((_) => null);
        if (!metadata) return;
        
        chats.subject = metadata.subject;
        chats.desc = metadata.desc,
        chats.createAt = new Date(metadata.creation * 1000 || Date.now()).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
        chats.members = metadata.size;
        chats.metadata = metadata;
      },
    },
    
    loadMessage: {
      value(messageID) {
        return Object.entries(conn.chats)
            .filter(([_, {messages}]) => typeof messages === 'object')
            .find(([_, {messages}]) => Object.entries(messages)
                .find(([k, v]) => (k === messageID || v.key?.id === messageID)))
            ?.[1].messages?.[messageID];
      },
      enumerable: true,
    },
    
    pushMessage: {
      async value(m) {
        if (!m) return;
        if (!Array.isArray(m)) m = [m];
        for (const message of m) {
          try {
            // if (!(message instanceof proto.WebMessageInfo)) continue
            if (!message) continue;
            if (message.messageStubType && message.messageStubType != WAMessageStubType.CIPHERTEXT) conn.processMessageStubType(message).catch(console.error);
            const _mtype = Object.keys(message.message || {});
            
            const mtype = (!['senderKeyDistributionMessage', 'messageContextInfo'].includes(_mtype[0]) && _mtype[0]) ||
                            (_mtype.length >= 3 && _mtype[1] !== 'messageContextInfo' && _mtype[1]) ||
                            _mtype[_mtype.length - 1];
            
            const chat = conn.decodeJid(message.key.remoteJid || message.message?.senderKeyDistributionMessage?.groupId || '');
            
            if (message.message?.[mtype]?.contextInfo?.quotedMessage) {
              const context = message.message[mtype].contextInfo;
              let participant = conn.decodeJid(context.participant);
              const remoteJid = conn.decodeJid(context.remoteJid || participant);
              const quoted = message.message[mtype].contextInfo.quotedMessage;
              if ((remoteJid && remoteJid !== 'status@broadcast') && quoted) {
                let qMtype = Object.keys(quoted)[0];
                if (qMtype == 'conversation') {
                  quoted.extendedTextMessage = {text: quoted[qMtype]};
                  delete quoted.conversation;
                  qMtype = 'extendedTextMessage';
                }
                if (!quoted[qMtype].contextInfo) quoted[qMtype].contextInfo = {};
                quoted[qMtype].contextInfo.mentionedJid = context.mentionedJid || quoted[qMtype].contextInfo.mentionedJid || [];
                const isGroup = remoteJid.endsWith('g.us');
                if (isGroup && !participant) participant = remoteJid;
                const qM = {
                  key: {
                    remoteJid,
                    fromMe: areJidsSameUser(conn.user.jid, remoteJid),
                    id: context.stanzaId,
                    participant,
                  },
                  message: JSON.parse(JSON.stringify(quoted)),
                  ...(isGroup ? {participant} : {}),
                };
                let qChats = conn.chats[participant];
                if (!qChats) qChats = conn.chats[participant] = {id: participant, isChats: !isGroup};
                if (!qChats.messages) qChats.messages = {};
                if (!qChats.messages[context.stanzaId] && !qM.key.fromMe) qChats.messages[context.stanzaId] = qM;
                let qChatsMessages;
                if ((qChatsMessages = Object.entries(qChats.messages)).length > 40) qChats.messages = Object.fromEntries(qChatsMessages.slice(30, qChatsMessages.length)); 
              }
            }
            if (!chat || chat === 'status@broadcast') continue;
            const isGroup = message.isGroup || chat?.remoteJid?.endsWith('@g.us') || false;
            let chats = conn.chats.group[chat];
            if (!chats) {
              if (isGroup) await conn.insertAllGroup().catch(console.error);
              chats = conn.chats.group[chat] = {id: chat, ...(conn.chats.group[chat] || {})};
            }
            let metadata; let sender;
            if (isGroup) {
              if (!chats.subject || !chats.metadata) {
                metadata = await conn.groupMetadata(chat).catch((_) => ({})) || {};
                if (!chats.subject) chats.subject = metadata.subject || '';
                if (!chats.metadata) chats.metadata = metadata;
              }
              sender = conn.decodeJid(message.key?.fromMe && conn.user.id || message.participant || message.key?.participant || chat || '');
              if (sender !== chat) {
                let chats = conn.chats[sender];
                if (!chats) chats = conn.chats[sender] = {id: sender};
                if (!chats.name) chats.name = message.pushName || chats.name || '';
              }
            } else if (!chats.name) chats.name = message.pushName || chats.name || '';
            if (['senderKeyDistributionMessage', 'messageContextInfo'].includes(mtype)) continue;
            chats.isChats = true;
            if (!chats.messages) chats.messages = {};
            const fromMe = message.key.fromMe || areJidsSameUser(sender || chat, conn.user.id);
            if (!['protocolMessage'].includes(mtype) && !fromMe && message.messageStubType != WAMessageStubType.CIPHERTEXT && message.message) {
              delete message.message.messageContextInfo;
              delete message.message.senderKeyDistributionMessage;
              chats.messages[message.key.id] = JSON.parse(JSON.stringify(message, null, 2));
              let chatsMessages;
              if ((chatsMessages = Object.entries(chats.messages)).length > 40) chats.messages = Object.fromEntries(chatsMessages.slice(30, chatsMessages.length));
            }
          } catch (e) {
            console.error(e);
          }
        }
      },
    },
    
    decodeJid: {
      value(jid) {
        if (!jid || typeof jid !== 'string') return (!nullish(jid) && jid) || null;
        return jidNormalizedUser(jid);
      },
      enumerable: true,
    },
    
    decodeJid2: {
      value(jid) {
        if (!jid || typeof jid !== 'string') return (!nullish(jid) && jid) || null;
        return jidDecode(jid);
      },
      enumerable: true,
    },
    
    decodeJid3: {
      async value(jid) {
        if (!jid) return jid;
        if (/:\d+@/gi.test(jid)) {
          let decode = jidDecode(jid) || {};
          return (
            (decode.user && decode.server && decode.user + "@" + decode.server) ||
            jid
          );
        } else return jid;
      },
      enumerable: true,
    },
    
    getTranslate: {
  async value(text = '', lang = 'ar') {
    try {
      //const translate = translateModule.default || translateModule;
      let result = await translate(text, { to: lang, autoCorrect: true });
      return result.text;
    } catch (e) {
      try {
        const response = await fetch(
          `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${lang}&dt=t&q=${encodeURIComponent(text)}`
        );
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        return data[0]?.[0]?.[0] || text;
        
      } catch (err) {
        try {
          const libretranslate = await fetch('https://libretranslate.com/translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              q: text,
              source: 'auto',
              target: lang,
              format: 'text'
            })
          });
          
          const data = await libretranslate.json();
          return data.translatedText || text;
          
        } catch (finalErr) {
          return text;
        }
      }
    }
  },
  enumerable: true,
},
    
    toUrl: {
      get() {
         return {
            catbox: async function(buffer) {
              const { ext, mime: fileMime } = await fileType.fileTypeFromBuffer?.(buffer) || await fileType.fromBuffer?.(buffer);
              const form = new FormData();
              form.append('fileToUpload', buffer, `file.${ext}`);
              form.append('reqtype', 'fileupload');
              
              try {
                 const response = await fetch('https://catbox.moe/user/api.php', {
                   method: 'POST',
                   body: form,
                 });
                 const url = await response.text();
                 
                 if (url.startsWith('https://')) {
                   return url;
                 } else {
                   return "File upload failed: " + url;
                 }
              } catch (e) {
                 return "Error Uploading: " + e.message;
              }
            }
         };
      },
      enumerable: true,
    },
    
    sendFile: {
      async value(jid, path, filename = '', caption = '', quoted, ptt = false, options = {}) {
        const type = await conn.getFile(path, true);
        let {res, data: file, filename: pathFile} = type;
        if (res && res.status !== 200 || file.length <= 65536) {
          try {
            throw {json: JSON.parse(file.toString())};
          } catch (e) {
            if (e.json) throw e.json;
          }
        }
        
        const opt = {};
        if (quoted) opt.quoted = quoted;
        if (!type) options.asDocument = true;
        let mtype = ''; 
        let mimetype = options.mimetype || type.mime; 
        let convert;
        if (/webp/.test(type.mime) || (/image/.test(type.mime) && options.asSticker)) mtype = 'sticker';
        else if (/image/.test(type.mime) || (/webp/.test(type.mime) && options.asImage)) mtype = 'image';
        else if (/video/.test(type.mime)) mtype = 'video';
        else if (/audio/.test(type.mime)) {
          (
            convert = await toAudio(file, type.ext),
            file = convert.data,
            pathFile = convert.filename,
            mtype = 'audio',
            mimetype = options.mimetype || 'audio/mpeg; codecs=opus'
          );
        } else mtype = 'document';
        if (options.asDocument) mtype = 'document';

        delete options.asSticker;
        delete options.asLocation;
        delete options.asVideo;
        delete options.asDocument;
        delete options.asImage;

        const message = {
          ...options,
          caption,
          ptt,
          [mtype]: {url: pathFile},
          mimetype,
          fileName: filename || pathFile.split('/').pop(),
        };
        
        let m;
        try {
          m = await conn.sendMessage(jid, message, {...opt, ...options});
        } catch (e) {
          console.error(e);
          m = null;
        } finally {
          if (!m) m = await conn.sendMessage(jid, {...message, [mtype]: file}, {...opt, ...options});
          file = null; 
          return m;
        }
      },
      enumerable: true,
    },
    
    sendContact: {
        async value(chatId, contactData, quotedMessage, options) {
          if (!Array.isArray(contactData[0]) && typeof contactData[0] === 'string') {
            contactData = [contactData];
          }

          const contacts = [];
          
          for (let contactItem of contactData) {
            let phoneNumber, contactName, organization, title, email, url, address, note, birthday, nickname, photoUrl, categories;
            
            if (contactItem.length === 2) {
              [phoneNumber, contactName] = contactItem;
            } else if (contactItem.length >= 3) {
              [
                phoneNumber, 
                contactName, 
                organization, 
                title, 
                email, 
                url, 
                address, 
                note, 
                birthday, 
                nickname, 
                photoUrl, 
                categories
              ] = contactItem;
            } else {
              continue;
            }
      
            phoneNumber = String(phoneNumber).replace(/[^0-9]/g, '');
            if (!phoneNumber) continue;
      
            const normalizedJid = phoneNumber + '@s.whatsapp.net';
      
            let businessProfile = {};
            if (!note && !organization) {
              businessProfile = await conn.getBusinessProfile(normalizedJid).catch(() => null) || {};
            }
      
            const chatName = conn.chats[normalizedJid]?.vname || 
                      conn.getName(normalizedJid) || 
                      contactName;
            
            const vcardSections = [];
            
            const nameParts = contactName.split(' ');
            const lastName = nameParts.length > 1 ? nameParts.pop() : '';
            const firstName = nameParts.join(' ');
            const nameSection = `N:${lastName};${firstName};;;`;
            const fullNameSection = `FN:${contactName.replace(/\n/g, '\\n')}`;
      
            vcardSections.push(nameSection, fullNameSection);
      
            if (nickname) {
              vcardSections.push(`NICKNAME:${nickname.replace(/\n/g, '\\n')}`);
            }
      
            const formattedPhoneNumber = '+' + phoneNumber;
            vcardSections.push(`TEL;type=CELL;type=VOICE;type=pref;waid=${phoneNumber}:${formattedPhoneNumber}`);
      
            if (email) {
              const emails = Array.isArray(email) ? email : [email];
              emails.forEach(email => {
                vcardSections.push(`EMAIL;type=INTERNET;type=WORK:${email}`);
              });
            }
      
            if (title) {
              vcardSections.push(`TITLE:${title.replace(/\n/g, '\\n')}`);
            }
      
            if (organization) {
              const orgs = Array.isArray(organization) ? organization : [organization];
              orgs.forEach((org, index) => {
                const prefix = index === 0 ? 'ORG' : 'X-ORG';
                vcardSections.push(`${prefix}:${org.replace(/\n/g, '\\n')}`);
              });
            }
      
            if (address) {
              const addresses = Array.isArray(address) ? address : [address];
              addresses.forEach(addr => {
                vcardSections.push(`ADR;type=WORK;type=pref:;;${addr.replace(/\n/g, '\\n')};;;`);
              });
            }
      
            if (url) {
              const urls = Array.isArray(url) ? url : [url];
              urls.forEach((urlItem, index) => {
                const prefix = index === 0 ? 'URL;type=WORK' : 'URL';
                vcardSections.push(`${prefix}:${urlItem}`);
              });
            }
      
            if (note) {
              vcardSections.push(`NOTE:${note.replace(/\n/g, '\\n')}`);
            }
      
            if (birthday) {
              const formattedDate = birthday.replace(/[^0-9-]/g, '');
              if (formattedDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
                vcardSections.push(`BDAY:${formattedDate}`);
              } else if (formattedDate.match(/^--\d{2}-\d{2}$/)) {
                vcardSections.push(`BDAY:${formattedDate}`);
              }
            }
      
            if (photoUrl && photoUrl.startsWith('http')) {
              vcardSections.push(`PHOTO;VALUE=URL:${photoUrl}`);
            }
      
            if (categories) {
              const cats = Array.isArray(categories) ? categories : [categories];
              vcardSections.push(`CATEGORIES:${cats.join(',').replace(/\n/g, '\\n')}`);
            }
      
            if (!note && !organization && businessProfile.description) {
              vcardSections.push(`X-WA-BIZ-NAME:${chatName.replace(/\n/, '\\n')}`);
              vcardSections.push(`X-WA-BIZ-DESCRIPTION:${businessProfile.description.replace(/\n/g, '\\n')}`);
            }
      
            vcardSections.push(`X-ABUID:${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
      
            const vcard = `
BEGIN:VCARD
VERSION:3.0
${vcardSections.join('\n')}
END:VCARD
            `.trim();
      
            contacts.push({
              vcard,
              displayName: contactName,
              phoneNumber: '+' + phoneNumber
            });
          }
    
          const displayName = contacts.length >= 2 ? 
            `${contacts.length} kontak` : 
            contacts[0]?.displayName || null;
    
          const messageOptions = {
            ...options,
            contacts: {
              ...options,
              displayName,
              contacts,
            },
          };
    
          return await conn.sendMessage(chatId, messageOptions, {
            quoted: quotedMessage,
            ...options
          });
      },
      enumerable: true,
    },
    
    
    sendGroupV4Invite: {
      async value(jid, participant, inviteCode, inviteExpiration, groupName = 'unknown subject', caption = 'Invitation to join my WhatsApp group', jpegThumbnail, options = {}) {
      
        const msg = proto.Message.fromObject({
          groupInviteMessage: proto.GroupInviteMessage.fromObject({
            inviteCode,
            inviteExpiration: parseInt(inviteExpiration) || + new Date(new Date + (3 * 86400000)),
            groupJid: jid,
            groupName: (groupName ? groupName : await conn.getName(jid)) || null,
            jpegThumbnail: Buffer.isBuffer(jpegThumbnail) ? jpegThumbnail : null,
            caption,
          }),
        });
        const message = generateWAMessageFromContent(participant, msg, options);
        await conn.relayMessage(participant, message.message, {messageId: message.key.id, additionalAttributes: {...options}});
        return message;
      },
      enumerable: true,
    },
    serializeM: {
      value(m) {
        return useWaProtocol(conn, m);
      },
    },
    
    downloadM: {
      async value(m, type, saveToFile) {
        let filename;
        if (!m || !(m.url || m.directPath)) return Buffer.alloc(0);
        const stream = await downloadContentFromMessage(m, type);
        let buffer = Buffer.from([]);
        for await (const chunk of stream) {
          buffer = Buffer.concat([buffer, chunk]);
        }
        if (saveToFile) ({filename} = await conn.getFile(buffer, true));
        return saveToFile && fs.existsSync(filename) ? filename : buffer;
      },
      enumerable: true,
    },
    copyNForward: {
      async value(jid, message, forwardingScore = true, options = {}) {
        let vtype;
        if (options.readViewOnce && message.message.viewOnceMessage?.message) {
          vtype = Object.keys(message.message.viewOnceMessage.message)[0];
          delete message.message.viewOnceMessage.message[vtype].viewOnce;
          message.message = proto.Message.fromObject(
              JSON.parse(JSON.stringify(message.message.viewOnceMessage.message)),
          );
          message.message[vtype].contextInfo = message.message.viewOnceMessage.contextInfo;
        }
        const mtype = Object.keys(message.message)[0];
        let m = generateForwardMessageContent(message, !!forwardingScore);
        const ctype = Object.keys(m)[0];
        if (forwardingScore && typeof forwardingScore === 'number' && forwardingScore > 1) m[ctype].contextInfo.forwardingScore += forwardingScore;
        m[ctype].contextInfo = {
          ...(message.message[mtype].contextInfo || {}),
          ...(m[ctype].contextInfo || {}),
        };
        m = generateWAMessageFromContent(jid, m, {
          ...options,
          userJid: conn.user.jid,
        });
        await conn.relayMessage(jid, m.message, {messageId: m.key.id, additionalAttributes: {...options}});
        return m;
      },
      enumerable: true,
    },
    cMod: {
      value(jid, message, text = '', sender = conn.user.jid, options = {}) {
        if (options.mentions && !Array.isArray(options.mentions)) options.mentions = [options.mentions];
        const copy = message.toJSON();
        delete copy.message.messageContextInfo;
        delete copy.message.senderKeyDistributionMessage;
        const mtype = Object.keys(copy.message)[0];
        const msg = copy.message;
        const content = msg[mtype];
        if (typeof content === 'string') msg[mtype] = text || content;
        else if (content.caption) content.caption = text || content.caption;
        else if (content.text) content.text = text || content.text;
        if (typeof content !== 'string') {
          msg[mtype] = {...content, ...options};
          msg[mtype].contextInfo = {
            ...(content.contextInfo || {}),
            mentionedJid: options.mentions || content.contextInfo?.mentionedJid || [],
          };
        }
        if (copy.participant) sender = copy.participant = sender || copy.participant;
        else if (copy.key.participant) sender = copy.key.participant = sender || copy.key.participant;
        if (copy.key.remoteJid.includes('@s.whatsapp.net')) sender = sender || copy.key.remoteJid;
        else if (copy.key.remoteJid.includes('@broadcast')) sender = sender || copy.key.remoteJid;
        copy.key.remoteJid = jid;
        copy.key.fromMe = areJidsSameUser(sender, conn.user.id) || false;
        return proto.WebMessageInfo.fromObject(copy);
      },
      enumerable: true,
    },
    getName: {
      value(jid = '', withoutContact = false) {
        jid = conn.decodeJid(jid);
        const isGroup = jid.endsWith('@g.us');
        withoutContact = conn.withoutContact || withoutContact;
        let v;
        if (isGroup) {
          return new Promise(async (resolve) => {
            v = conn.chats[jid] || {};
            if (!(v.name || v.subject)) v = await conn.groupMetadata(jid).catch((_) => null) || {};
            resolve(v.name || v.subject);
          });
        } else {
          v = jid === '0@s.whatsapp.net' ? {
            jid,
            vname: 'WhatsApp',
          } : areJidsSameUser(jid, conn.user.id) ?
                    conn.user :
                    (conn.chats[jid] || {});
        }
        return (withoutContact ? '' : v.name) || v.subject || v.vname || v.notify || v.verifiedName;
      },
      enumerable: true,
    },
    parseMention: {
      value(text = '') {
        return [...text.matchAll(/@([0-9]{5,16}|0)/g)].map((v) => v[1] + '@s.whatsapp.net');
      },
      enumerable: true,
    },
    reply: {
      async value(jid, text = '', quoted, options) {
        if (Buffer.isBuffer(text)) {
          return conn.sendFile(jid, text, 'file', '', quoted, false, options);
        } else {
          const messageOptions = { ...options, text };
          return conn.sendMessage(jid, messageOptions, { quoted, ...options });
        }
      },
      enumerable: true,
    },
    fakeReply: {
      value(jid, text = '', fakeJid = this.user.jid, fakeText = '', fakeGroupJid, options) {
        return conn.reply(jid, text, {key: {fromMe: areJidsSameUser(fakeJid, conn.user.id), participant: fakeJid, ...(fakeGroupJid ? {remoteJid: fakeGroupJid} : {})}, message: {conversation: fakeText}, ...options});
      },
      enumerable: true,
    },
    
    ...(typeof conn.chatRead !== 'function' ? {
    
      chatRead: {
        value(jid, participant = conn.user.jid, messageID) {
          return conn.sendReadReceipt(jid, participant, [messageID]);
        },
        enumerable: true,
      },
    
    } : {}),
    ...(typeof conn.setStatus !== 'function' ? {
    
      setStatus: {
        value(status) {
          return conn.query({
            tag: 'iq',
            attrs: {
              to: S_WHATSAPP_NET,
              type: 'set',
              xmlns: 'status',
            },
            content: [
              {
                tag: 'status',
                attrs: {},
                content: Buffer.from(status, 'utf-8'),
              },
            ],
          });
        },
        enumerable: true,
      },
      
    } : {}),
    ...(typeof conn.setStory !== 'function' ? {
      setStory: {
        async value(content, options = {}) {
            const { type = 'text', caption = '' } = options;
            
            let storyContent;
            const contentData = [];

            if (type === 'text') {
                storyContent = Buffer.from(content, 'utf-8');
                contentData.push({
                    tag: 'story',
                    attrs: { type: 'text' },
                    content: storyContent
                });
            } 
            else if (type === 'image' || type === 'video' || type === 'document') {
                let mediaData;
                
                if (typeof content === 'string' && (content.startsWith('http') || content.startsWith('https'))) {
                    const response = await fetch(content);
                    const arrayBuffer = await response.arrayBuffer();
                    mediaData = Buffer.from(arrayBuffer);
                } 
                else if (content.url) {
                    const response = await fetch(content.url);
                    const arrayBuffer = await response.arrayBuffer();
                    mediaData = Buffer.from(arrayBuffer);
                } 
                else if (Buffer.isBuffer(content)) {
                    mediaData = content;
                } 
                else {
                    mediaData = Buffer.from(content);
                }

                contentData.push({
                    tag: 'story',
                    attrs: { 
                        type,
                        ...(caption && { caption })
                    },
                    content: mediaData
                });
            }

            return conn.query({
                tag: 'iq',
                attrs: {
                    to: S_WHATSAPP_NET,
                    type: 'set',
                    xmlns: 'story',
                },
                content: contentData
            });
        },
        enumerable: true,
        configurable: true,
        writable: true
      },
    } : {}),
    
    
    logger: {
      get() {
        return {
          info(...args) {
            console.log(
            chalk.green.bold(' [INFO] : '),
            chalk.cyan.bold(format(...args))
            )
          },
          error(...args) {
            console.log(
            chalk.red.bold(' [ERROR] : '),
            chalk.redBright.bold(format(...args))
            )
          },
          warn(...args) {
            console.log(
            chalk.yellow.bold(' [WARNING] : '),
            chalk.yellowBright.bold(format(...args))
            )
          },
          trace(...args) {
            console.log(
            chalk.gray.bold(' [TRACE] : '),
            chalk.gray(format(...args))
            )
          },
          debug(...args) {
            console.log(
            chalk.blue.bold(' [DEBUG] : '),
            chalk.white.bold(format(...args))
            )
          }
        }
      },
    enumerable: true
    }
    
  });
  
  if (conn.user?.id) {
    conn.user.jid = conn.decodeJid(conn.user.id);
  }
  
  return conn;
};

/*

*/

export function useWaMessage(conn, m) {
   if (!m || !m.key) return m;
   
   const MediaType = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage'];
   
   Object.defineProperties(m, {
     
     id: {
       get() {
         return m.key?.id || '';
       },
       configurable: true,
       enumerable: true
     },
     
     fromMe: {
       get() {
         return m.key?.fromMe;
       },
       configurable: true,
       enumerable: true
     },
     
     name: {
       get() {
         return m?.pushName;
       },
       configurable: true,
       enumerable: true
     },
     
     chat: {
       get() {
         return m.key?.remoteJidAlt || m.key?.remoteJid;
       },
       configurable: true,
       enumerable: true
     },
     
     sender: {
       get() {
         if (m.key.fromMe) return conn.user?.jid || '';
         return m.key?.participantAlt || m.key?.remoteJidAlt || m.key?.remoteJid || m.key?.participant || m.chat;
       },
       configurable: true,
       enumerable: true
     },
     
     isBaileys: {
       get() {
         return m.id?.startsWith('3EB0') || false;
       },
       configurable: true,
       enumerable: true
     },
     
     isGroup: {
       get() {
         return m.chat?.endsWith('@g.us');
       },
       configurable: true,
       enumerable: true
     },
     
     isPrivate: {
       get() {
         return m.chat?.endsWith('@s.whatsapp.net');
       },
       configurable: true,
       enumerable: true
     },
     
     isChannel: {
       get() {
         return m.chat?.endsWith('@newsletter');
       },
       configurable: true,
       enumerable: true
     },
     
     isStory: {
       get() {
         return m.chat === 'status@broadcast';
       },
       configurable: true,
       enumerable: true
     },
     
     mtype: {
       get() {
         if (!m.message) return null;
         const type = Object.keys(m.message);
         return (!['senderKeyDistributionMessage', 'messageContextInfo'].includes(type[0]) && type[0]) || (type.length >= 3 && type[1] !== 'messageContextInfo' && type[1]) || type[type.length - 1];
       },
       configurable: true,
       enumerable: true
     },
     
     msg: {
       get() {
         if (!m.message) return null;
         return m.message[m.mtype];
       },
       configurable: true,
       enumerable: true
     },
     
     mediaMessage: {
       get() {
         if (!m.message) return null;
         const Message = ((m.msg?.url || m.msg?.directPath) ? {...m.message} : extractMessageContent(m.message)) || null;
         if (!Message) return null;
         const mtype = Object.keys(Message)[0];
         return MediaType.includes(mtype) ? Message : null;
       },
       configurable: true,
       enumerable: true
     },
     
     mediaType: {
       get() {
         let message;
         if (!(message = m.mediaMessage)) return null;
         return Object.keys(message)[0];
       },
       configurable: true,
       enumerable: true
     },
     
     _text: {
       value: null,
       writable: true,
       configurable: true
     },
     
     text: {
       get() {
         const msg = m.msg;
         const text = (
           typeof msg === 'string' 
           ? msg 
           : msg?.text) || 
           msg?.caption || 
           msg?.contentText || 
           msg?.selectedId || 
           msg?.nativeFlowResponseMessage || 
         '';
         return typeof m._text === 'string' 
         ? m._text 
         : '' ||
         (typeof text === 'string' 
         ? text 
         : (
            text?.selectedDisplayText ||
            text?.hydratedTemplate?.hydratedContentText ||
            JSON.parse(text?.paramsJson)?.id ||
            text
         )) || '';
       },
       set(str) {
         return m._text = str;
       },
       enumerable: true,
       configurable: true
     },
     
     quoted: {
       get() {
         const self = m;
         const msg = self.msg;
         const contextInfo = msg?.contextInfo;
         const quoted = contextInfo?.quotedMessage;
         if (!msg || !contextInfo || !quoted) return null;
         
         const type = Object.keys(quoted)[0];
         const q = quoted[type];
         const text = (
           typeof q === 'string' 
           ? q 
           : q.text
         ) ||
         q?.caption ||
         q?.contentText ||
         q?.selectedId ||
         q?.nativeFlowResponseMessage ||
         '';
         
         const defaultData = JSON.parse(JSON.stringify(typeof q === 'string' ? {text: q} : q));
         
         const getQuotedData = () => {
           
           if (typeof q === 'string') {
             return { 
               key: {
                id: contextInfo.stanzaId,
                remoteJid: contextInfo.remoteJid || self.chat,
                participant: contextInfo.participant,
                fromMe: contextInfo.participant ? areJidsSameUser(contextInfo.participant, self.conn?.user?.jid) : false
               },
               message: self.message,
               text: q
             };
           }
           
           
           const data = JSON.parse(JSON.stringify(q));
           if (!data.id && contextInfo.stanzaId) {
              data.id = contextInfo.stanzaId;
           }
           
           if (!data.key) {
              data.key = {
                id: contextInfo.stanzaId,
                remoteJid: contextInfo.remoteJid || self.chat,
                participant: contextInfo.participant,
                fromMe: contextInfo.participant ? areJidsSameUser(contextInfo.participant, self.conn?.user?.id) : false
              }
           }
           
           return data;
         }
         
         const quotedData = getQuotedData();
         
         return Object.defineProperties(quotedData, {
           
           id: {
             get() {
                return contextInfo.stanzaId;
             },
             configurable: true,
             enumerable: true
           },
           
           fromMe: {
             get() {
                return areJidsSameUser(this.sender, self.conn?.user.jid);
             },
             configurable: true,
             enumerable: true
           },
           
           isBaileys: {
             get() {
                return this.id?.startsWith('3EB0') || false;
             },
             configurable: true,
             enumerable: true
           },
           
           chat: {
             get() {
                return contextInfo.remoteJid || self.chat;
             },
             configurable: true,
             enumerable: true
           },
           
           sender: {
             get() {
                let jid = contextInfo.participant || contextInfo.remoteJid || this.chat;
                if (jid?.endsWith('@lid') && this.isGroup) {
                  try {
                    const groupMeta = self.conn?.chats?.group?.[this.chat]?.metadata;
                    
                    if (groupMeta) {
                      const p = groupMeta.participants.find(u => u.id === jid);
                      if (p) jid = p.phoneNumber;
                    }
                    return jid;
                  } catch (e) { }
                }
                return jid;
             },
             configurable: true,
             enumerable: true
           },
           
           text: {
             get() {
                return text || this.caption || this.contentText || this.selectedDisplayText || '';
             },
             configurable: true,
             enumerable: true
           },
           
           msg: {
             get() {
               if (!this.message) return null;
               return this.message[this.mtype];
             },
             configurable: true,
             enumerable: true
           },
           
           mtype: {
             get() {
               return type;
             },
             configurable: true,
             enumerable: true
           },
           
           mediaMessage: {
             get() {
               const Message = ((q.url || q.directPath) ? {...quoted} : extractMessageContent(quoted)) || null;
               if (!Message) return null;
               const mtype = Object.keys(Message)[0];
               return MediaType.includes(mtype) ? Message : null;
             },
             configurable: true,
             enumerable: true
           },
           
           mediaType: {
             get() {
               let message;
               if (!(message = this.mediaMessage)) return null;
               return Object.keys(message)[0];
             },
             configurable: true,
             enumerable: true
           },
           
           isGroup: {
             get() {
               return this.chat?.endsWith('@g.us');
             },
             configurable: true,
             enumerable: true
           },
           
           isPrivate: {
             get() {
               return this.chat?.endsWith('@s.whatsapp.net');
             },
             configurable: true,
             enumerable: true
           },
           
           isChannel: {
             get() {
               return this.chat?.endsWith('@newsletter');
             },
             configurable: true,
             enumerable: true
           },
           
           name: {
             get() {
               return self.name || '';
             },
             configurable: true,
             enumerable: true
           },
           
           download: {
             value(saveToFile = false, options = {}) {
               const mtype = this.mediaType;
               return self.conn?.downloadM(this.mediaMessage[mtype], mtype.replace(/message/i, ''), saveToFile); 
             },
             configurable: true,
             enumerable: true
           },
           
           reply: {
             value(text, options = {}) {
               return self.conn?.sendMessage(this.chat, {
                 text: text,
                 quoted: this
               }, options);
             },
             configurable: true,
             enumerable: true
           },
           
           react: {
             value(text) {
               return self.conn?.sendMessage(this.chat, { 
                 react: { 
                   text: text, 
                   key: this.key 
                 } 
               });
             },
             configurable: true,
             enumerable: true
           },
           
           delete: {
             value() {
               return self.conn?.sendMessage(this.chat, { 
                 delete: this.key 
               });
             },
             configurable: true,
             enumerable: true
           },
           
           forward: {
             value(to, options = {}) {
               return self.conn?.forwardMessage(to, this, options);
             },
             configurable: true,
             enumerable: true
           },
           
           copy: {
             value(to, options = {}) {
               return self.conn?.copyNForward(to, this, options);
             },
             configurable: true,
             enumerable: true
           },
           
           pin: {
             value(action = true, duration = 0) {
               const jid = this.isGroup ? this.chat : this.sender;
               return self.conn.sendMessage(this.chat, { 
                 pin: { 
                   id: this.id, 
                   remoteJid: jid 
                 }, 
                 type: action ? 1 : 2, 
                 time: duration 
               });
             },
             configurable: true,
             enumerable: true
           },
           
           unpin: {
             value() {
               return this.pin(false);
             },
             configurable: true,
             enumerable: true
           },
           
           edit: {
             value(newText, options = {}) {
               return self.conn?.sendMessage(this.chat, {
                 text: newText,
                 edit: this.key
               }, options);
             },
             configurable: true,
             enumerable: true
           },
           
           
           getQuotedObj: {
             value() {
               const quotedMsg = this.msg?.contextInfo?.quotedMessage;
               if (!quotedMsg) return null;
               const quotedType = Object.keys(quotedMsg)[0];
               const quotedData = quotedMsg[quotedType];
               
               const obj = {
                 key: {
                   id: this.msg?.contextInfo?.stanzaId,
                   remoteJid: this.chat,
                   participant: this.msg?.contextInfo?.participant,
                   fromMe: false
                 },
                 message: quotedMsg,
                 mtype: quotedType,
                 text: typeof quotedData === 'string' ? quotedData : quotedData?.text || quotedData?.caption || ''
               };
               
               return useWaMessage(self.conn, obj);
             },
             configurable: true,
             enumerable: true
           },
           
         });
       },
       enumerable: true,
       configurable: true
     },
     
     conn: {
       value: conn,
       writable: false,
       configurable: true
     },
     
     delete: {
       value() {
         return m.conn?.sendMessage(this.chat, {delete: this.key});
       },
       configurable: true,
       enumerable: true
     },
     
     react: {
       value(text) {
          return m.conn?.sendMessage(m.chat, { react: { text, key: m.key } });
       },
       configurable: true,
       enumerable: true
     },
     
     pin: {
       value(action = true, duration = 0) {
         const jid = m.isGroup ? m.chat : m.sender;
         return m.conn.sendMessage(m.chat, { pin: { id: m.id, remoteJid: jid }, type: action ? 1 : 2, time: duration });
       },
       configurable: true,
       enumerable: true
     },
     
     unpin: {
       value() {
         return m.pin(false);
       },
       configurable: true,
       enumerable: true
     },
     
     edit: {
       value(newText, msgKey, chatId, options) {
         return m.conn?.sendMessage(chatId ? chatId : m.chat, {
            text: newText,
            edit: msgKey? msgKey : m.key
         });
       },
       configurable: true,
       enumerable: true
     },
     
   });
   
   return m;
}


/*

*/

export function useWaProto() {
  Buffer.prototype.toArrayBuffer = function() {
    return this.buffer.slice(this.byteOffset, this.byteOffset + this.byteLength);
  };

  ArrayBuffer.prototype.toBuffer = function() {
    return Buffer.from(this);
  };

  const getFileTypeProto = async function() {
    return fileTypeFromBuffer(this);
  };
  Uint8Array.prototype.getFileType = 
  ArrayBuffer.prototype.getFileType = 
  Buffer.prototype.getFileType = getFileTypeProto;

  String.prototype.capitalize = function() {
    return this.charAt(0).toUpperCase() + this.slice(1);
  };

  String.prototype.capitalizeV2 = function() {
    return this.replace(/\b\w/g, char => char.toUpperCase());
  };

  String.prototype.decodeJid = function() {
    if (/:\d+@/.test(this)) {
      const decode = jidDecode(this) || {};
      return (decode.user && decode.server ? `${decode.user}@${decode.server}` : this).trim();
    }
    return this.trim();
  };

  Number.prototype.toTimeString = function() {
    const totalSeconds = Math.floor(this / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    
    const parts = [];
    if (days) parts.push(`${days} day${days > 1 ? 's' : ''}`);
    if (hours) parts.push(`${hours} hour${hours > 1 ? 's' : ''}`);
    if (minutes) parts.push(`${minutes} minute${minutes > 1 ? 's' : ''}`);
    if (seconds || !parts.length) parts.push(`${seconds} second${seconds !== 1 ? 's' : ''}`);
    
    return parts.join(' ');
  };

  const proto = { getRandom };
  String.prototype.getRandom = 
  Number.prototype.getRandom = 
  Array.prototype.getRandom = proto.getRandom;
};


/*

*/

export async function printMessage(conn, m) {
  
  const senderId = m.sender;
  const chatId = m.chat;
  
  const isGroup = m.isGroup || false;
  const isPrivate = m.isPrivate || false;
  const isChannel = m.isChannel || false;
  const isBaileys = m.isBaileys || false;
  const fromMe = m.fromMe || false;
  
  const senderName = m.name || m.pushName || 'Unknown';
  const chatName = isPrivate ? senderName : await conn.getName(m.chat) || 'Unknown';
  
  const senderNumber = (senderId || '').replace(/@s\.whatsapp\.net|@lid/g, '');
  
  
  const messageType = m.mtype || 'text';
  const messageTime = new Date(m.messageTimestamp * 1000 || Date.now()).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
  
  const textContent = m.text || '';
  const textPreview = textContent.length > 100 ? textContent.substring(0, 100) + '...' : textContent;
  const hasMedia = m.mediaMessage ? true : false;
  const mediaType = m.mediaType || 'NONE';
  
  let chatType = 'Unknown';
  if (isGroup) chatType = 'Group';
  else if (isPrivate) chatType = 'Private';
  else if (isChannel) chatType = 'Channel';
  
  const actionType = fromMe ? 'Outgoing message' : 'Incoming message';
  
  console.log(`
  ${chalk.cyan('╭────────────────···')} ${chalk.cyan('<')} ${chalk.blue(actionType)} ${chalk.cyan('>')} ${chalk.white('▸')}
  ${chalk.cyan('│')}${chalk.white('▸')} ${chalk.cyan('From:')} ${chalk.green(senderName ? senderName : senderNumber)}
  ${chalk.cyan('│')}${chalk.white('▸')} ${chalk.cyan('In:')} ${chalk.green(chatName)}
  ${chalk.cyan('│')}${chalk.white('▸')} ${chalk.cyan('Type:')} ${chalk.green(chatType)}
  ${chalk.cyan('├────────────────···')}
  ${chalk.cyan('│')}${chalk.white('▸')} ${chalk.cyan('SenderId:')} ${chalk.green(senderId)}
  ${chalk.cyan('│')}${chalk.white('▸')} ${chalk.cyan('ChatId:')} ${chalk.green(chatId)}
  ${chalk.cyan('│')}${chalk.white('▸')} ${chalk.cyan('MessageType:')} ${chalk.green(messageType)}
  ${chalk.cyan('│')}${chalk.white('▸')} ${chalk.cyan('MessageTime:')} ${chalk.green(messageTime)}
  ${chalk.cyan('│')}${chalk.white('▸')} ${chalk.cyan('MessageFromBot:')} ${fromMe ? chalk.green('Yes') : chalk.red('No')}
  ${chalk.cyan('│')}${chalk.white('▸')} ${chalk.cyan('MessageFromBaileys:')} ${isBaileys ? chalk.green('Yes') : chalk.red('No')}
  ${chalk.cyan('╰────────────────···')}${chalk.white('▸ ')}
  ${chalk.gray('▰ Message: ')}
  ${chalk.white(textPreview)}
  `);
  
  return true;
}

/*

*/


function nullish(args) {
return !(args !== null && args !== undefined)
}

function isNumber() {
const int = parseInt(this)
return typeof int === 'number' && !isNaN(int)
}

function toSHA256(str) {
return crypto.createHash('sha256').update(str).digest('hex')
}

function getRandom() {
if (Array.isArray(this) || this instanceof String) return this[Math.floor(Math.random() * this.length)]
return Math.floor(Math.random() * this)
}

function randomBytes(size) {
  const buffer = new Uint8Array(size);
  crypto.getRandomValues(buffer);
  return buffer;
}

function getHex(q) {
    const clean = BigInt(q);
    const big = clean.toString(16).toUpperCase();
    return "0x" + big;
}

function getDecimal(q) {
    const clean = q.replace(/^0x/i, '');
    const big = BigInt("0x" + clean);
    return big.toString();
}

function convertChar(input) {
    if (typeof input === 'string') {
        if (input.includes('String.fromCharCode(')) {
            const match = input.match(/String\.fromCharCode\(([^)]+)\)/);
            if (match) {
                const codes = match[1].split(',').map(num => parseInt(num.trim()));
                return String.fromCharCode(...codes);
            }
        }
        if (/^\d+(,\s*\d+)*$/.test(input)) {
            const codes = input.split(',').map(num => parseInt(num.trim()));
            return String.fromCharCode(...codes);
        }
        return Array.from(input).map(c => c.charCodeAt(0));
    }
    if (Array.isArray(input)) {
        return String.fromCharCode(...input);
    }
    return input;
}
