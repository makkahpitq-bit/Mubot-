// ==================== CHAT MANAGER v3.0 ====================
// Часть 1/4 — конфиг, БД, утилиты

const { VK, Keyboard } = require('vk-io');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

console.log("NODE:", process.version);

const TOKEN = "vk1.a.AP1n2HYshIvxjIs4zgHk-8D9YhA5TfocGLGiegFtOPtiBsDsxtU2RY_4muinefxI4qPxKyUB-WaLyKE1BrqAYzPWmxWEBPCvmEoF4AESV9yVn1QOr_OglVaHUxk9ndwasEkxw7lZhl2POVPxMwY20-YsY1OKffhMa62Wn-lv-BoGsG9YmZE6CisTD2_AdJ4FniwDIIQsLajcxjzxW2U3S8YdITWeuQ2GKNmb1657HM0";
const GROUP_ID = 243089386;
const ADMIN_ID = 200005093141;

const vk = new VK({ token: TOKEN, apiVersion: '5.199', pollingGroupId: GROUP_ID });

const DATA_DIR = './data';
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
const db = new sqlite3.Database(path.join(DATA_DIR, 'chat.db'));

const dbRun = (q, p = []) => new Promise((res, rej) => db.run(q, p, function(e) { e ? rej(e) : res(this); }));
const dbGet = (q, p = []) => new Promise((res, rej) => db.get(q, p, (e, r) => e ? rej(e) : res(r)));
const dbAll = (q, p = []) => new Promise((res, rej) => db.all(q, p, (e, r) => e ? rej(e) : res(r)));

const userNameCache = new Map();
const userFullCache = new Map();
const reportReplyStates = new Map();

// ==================== БД ====================
async function initDB() {
    await dbRun(`CREATE TABLE IF NOT EXISTS users (
        user_id TEXT PRIMARY KEY,
        reg_date TEXT,
        balance INTEGER DEFAULT 0,
        reputation INTEGER DEFAULT 0,
        xp INTEGER DEFAULT 0,
        streak INTEGER DEFAULT 0,
        last_bonus INTEGER DEFAULT 0,
        premium_until INTEGER DEFAULT 0
    )`);
    await dbRun(`CREATE TABLE IF NOT EXISTS chat_messages (peer_id TEXT, user_id TEXT, count INTEGER DEFAULT 0, PRIMARY KEY (peer_id, user_id))`);
    await dbRun(`CREATE TABLE IF NOT EXISTS chat_bans (user_id TEXT, peer_id TEXT, reason TEXT, until INTEGER DEFAULT 0, cmd_msg_id INTEGER DEFAULT 0, cmd_cmid INTEGER DEFAULT 0, bot_msg_id INTEGER DEFAULT 0, PRIMARY KEY (user_id, peer_id))`);
    await dbRun(`CREATE TABLE IF NOT EXISTS mutes (user_id TEXT, peer_id TEXT, mute_until INTEGER, reason TEXT, PRIMARY KEY (user_id, peer_id))`);
    await dbRun(`CREATE TABLE IF NOT EXISTS warns (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, peer_id TEXT, admin_id TEXT, reason TEXT, created_at INTEGER, active INTEGER DEFAULT 1, cmd_msg_id INTEGER DEFAULT 0, cmd_cmid INTEGER DEFAULT 0, bot_msg_id INTEGER DEFAULT 0)`);
    await dbRun(`CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, reporter_id TEXT, text TEXT, status TEXT DEFAULT 'pending', created_at INTEGER, answer TEXT)`);
    await dbRun(`CREATE TABLE IF NOT EXISTS report_spam (user_id TEXT PRIMARY KEY, count INTEGER DEFAULT 0)`);
    await dbRun(`CREATE TABLE IF NOT EXISTS staff (user_id TEXT, peer_id TEXT, level INTEGER DEFAULT 0, PRIMARY KEY (user_id, peer_id))`);
    await dbRun(`CREATE TABLE IF NOT EXISTS settings (peer_id TEXT PRIMARY KEY, rules TEXT)`);
    await dbRun(`CREATE TABLE IF NOT EXISTS cmd_aliases (user_id TEXT, peer_id TEXT, cmd TEXT, alias TEXT, PRIMARY KEY (user_id, peer_id, cmd))`);
    await dbRun(`CREATE TABLE IF NOT EXISTS duels (id INTEGER PRIMARY KEY AUTOINCREMENT, creator_id TEXT, peer_id TEXT, bet INTEGER, created_at INTEGER, status TEXT DEFAULT 'active', opponent_id TEXT, winner_id TEXT, msg_id INTEGER DEFAULT 0, cmid INTEGER DEFAULT 0)`);
    await dbRun(`CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`);

    // Миграции
    try { await dbRun(`ALTER TABLE users ADD COLUMN balance INTEGER DEFAULT 0`); } catch(e) {}
    try { await dbRun(`ALTER TABLE users ADD COLUMN reputation INTEGER DEFAULT 0`); } catch(e) {}
    try { await dbRun(`ALTER TABLE users ADD COLUMN xp INTEGER DEFAULT 0`); } catch(e) {}
    try { await dbRun(`ALTER TABLE users ADD COLUMN streak INTEGER DEFAULT 0`); } catch(e) {}
    try { await dbRun(`ALTER TABLE users ADD COLUMN last_bonus INTEGER DEFAULT 0`); } catch(e) {}
    try { await dbRun(`ALTER TABLE users ADD COLUMN premium_until INTEGER DEFAULT 0`); } catch(e) {}

    await dbRun(`UPDATE reports SET status = 'closed' WHERE status = 'pending' AND created_at < ?`, [Date.now() - 86400000]);
    console.log("БД chat.db ГОТОВА (v3.0)");
}
initDB();

// ==================== УТИЛИТЫ ====================
async function getFullName(userId) {
    const uid = Number(userId);
    if (uid < 0) return `[club${Math.abs(uid)}|Сообщество]`;
    if (userNameCache.has(String(userId))) {
        const c = userNameCache.get(String(userId));
        if (Date.now() - c.time < 3600000) return c.name;
    }
    try {
        const [u] = await vk.api.users.get({ user_ids: userId });
        const name = `[id${userId}|${u.first_name} ${u.last_name || ''}]`;
        userNameCache.set(String(userId), { name, time: Date.now() });
        return name;
    } catch { return `[id${userId}|Игрок]`; }
}

// Кликабельный синий ник без @ (для шаблонов /bonus, /transfer, /duel, /rep)
function clickable(userId, name) {
    return `[id${userId}|${name}]`;
}

async function getShortName(userId) {
    if (userFullCache.has(String(userId))) {
        const c = userFullCache.get(String(userId));
        if (Date.now() - c.time < 3600000) return c.name;
    }
    try {
        const [u] = await vk.api.users.get({ user_ids: userId });
        const name = `${u.first_name} ${u.last_name || ''}`.trim();
        userFullCache.set(String(userId), { name, time: Date.now() });
        return name;
    } catch { return 'Игрок'; }
}

function formatMSK(ts) {
    const d = new Date(Number(ts));
    try {
        const parts = new Intl.DateTimeFormat('ru-RU', {
            timeZone: 'Europe/Moscow',
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit'
        }).formatToParts(d);
        const g = (t) => parts.find(p => p.type === t)?.value || '';
        return `${g('day')}.${g('month')}.${g('year')} ${g('hour')}:${g('minute')}`;
    } catch { return d.toLocaleString('ru-RU'); }
}

function formatTimeLeft(ms) {
    if (ms < 0) ms = 0;
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor((s%3600)/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
}

function banTimeStr(until) {
    if (!until || until === 0) return "навсегда";
    const left = until - Date.now();
    if (left <= 0) return "навсегда";
    return `на ${Math.ceil(left / 86400000)} дн.`;
}

function parseDuration(str) {
    if (!str) return 0;
    const m = String(str).toLowerCase().match(/^(\d+)([mhdмчд])$/);
    if (!m) return 0;
    const val = parseInt(m[1]), u = m[2];
    if (u === 'm' || u === 'м') return val * 60000;
    if (u === 'h' || u === 'ч') return val * 3600000;
    if (u === 'd' || u === 'д') return val * 86400000;
    return 0;
}

async function getUser(userId) {
    let u = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(userId)]);
    if (!u) {
        await dbRun("INSERT INTO users (user_id, reg_date) VALUES (?, ?)", [String(userId), Date.now()]);
        u = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(userId)]);
    }
    return u;
}

async function addBalance(userId, amount) {
    const u = await getUser(userId);
    const nb = Math.max(0, Number(u.balance || 0) + Number(amount));
    await dbRun("UPDATE users SET balance = ? WHERE user_id = ?", [nb, String(userId)]);
    return nb;
}

async function getBalance(userId) {
    const u = await getUser(userId);
    return Number(u.balance || 0);
}

async function addReputation(userId, amount) {
    const u = await getUser(userId);
    const nr = Number(u.reputation || 0) + Number(amount);
    await dbRun("UPDATE users SET reputation = ? WHERE user_id = ?", [nr, String(userId)]);
    return nr;
}

async function getReputation(userId) {
    const u = await getUser(userId);
    return Number(u.reputation || 0);
}

async function isPremium(userId) {
    const u = await getUser(userId);
    return Number(u.premium_until || 0) > Date.now();
}

// ==================== ПРАВА ====================
const LEVEL_NAMES = { 0:'Пользователь',1:'Следующий',2:'Модератор',3:'Старший модератор',4:'Администратор',5:'Спец администратор',6:'Руководитель',7:'Владелец',8:'Premium' };

async function isVkChatAdmin(userId, peerId) {
    try {
        const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
        const m = members.items.find(x => x.member_id == userId);
        return !!(m && (m.is_admin || m.is_owner));
    } catch { return false; }
}

async function getUserLevel(userId, peerId, isVkAdmin = false) {
    if (Number(userId) === ADMIN_ID) return 7;
    const uid = String(userId);
    const gRow = await dbGet("SELECT level FROM staff WHERE user_id = ? AND peer_id = 'global'", [uid]);
    const gLvl = gRow ? Number(gRow.level) : 0;
    let lLvl = 0;
    if (peerId) {
        const lRow = await dbGet("SELECT level FROM staff WHERE user_id = ? AND peer_id = ?", [uid, String(peerId)]);
        lLvl = lRow ? Number(lRow.level) : 0;
    }
    let lvl = Math.max(gLvl, lLvl);
    if (isVkAdmin && lvl < 3) lvl = 3;
    return lvl;
}

async function hasLevel(userId, peerId, minLevel) {
    const vkAdm = await isVkChatAdmin(userId, peerId);
    const lvl = await getUserLevel(userId, peerId, vkAdm);
    return lvl >= minLevel ? lvl : 0;
}

async function getActiveWarnCount(userId, peerId) {
    const r = await dbGet("SELECT COUNT(*) as c FROM warns WHERE user_id = ? AND peer_id = ? AND active = 1", [String(userId), String(peerId)]);
    return r ? r.c : 0;
}

async function resolveTarget(message, parts, skipWords = 1) {
    if (message.hasReplyMessage) return message.replyMessage.senderId;
    const rest = parts.slice(skipWords).join(' ').trim();
    if (!rest) return null;
    let m = rest.match(/\[id(\d+)\|/i); if (m) return parseInt(m[1]);
    m = rest.match(/@id(\d+)/i); if (m) return parseInt(m[1]);
    m = rest.match(/@([a-zA-Z0-9._]+)/i);
    if (m) { try { const r = await vk.api.utils.resolveScreenName({ screen_name: m[1] }); if (r && r.type === 'user') return r.object_id; } catch {} }
    m = rest.match(/\b(\d{5,})\b/); if (m) return parseInt(m[1]);
    return null;
}

// ==================== HELP (без ссылки внизу) ====================
const HELP_PAGES = {
    0: `⭐ Команды пользователя\n\n/id - Информация о пользователе.\n/stats - Статистика пользователя.\n/top - Топ активных пользователей.\n/q - Выйти из беседы.\n/premium - Информация о Premium.\n/bonus - Ежедневный бонус.\n/transfer - Передать монетки другому пользователю.\n/duel - Дуэль с пользователями.\n/cmd - Изменение названий команд.\n/chatid - Узнать ID беседы.\n/guess - Угадать число.\n/rep - Изменить репутацию пользователя.\n/report (в лс) - Обратиться в поддержку.\n/rules - Правила беседы.`,
    1: `⭐ Команды следующего\n\n/kick - Исключить пользователя.\n/mute - Заблокировать чат пользователю.\n/warn - Выдать предупреждение пользователю.\n/clear - Очистить сообщение.\n/staff - Список администраторов беседы.`,
    2: `⭐ Команды модератора\n\n/unmute - Снять блокировку чата.\n/unwarn - Снять предупреждение.\n/mutelist - Список пользователей с блокировкой чата.\n/warnlist - Список пользователей с предупреждениями.\n/setaccess - Выдать уровень прав пользователю.\n/delaccess - Снять уровень прав пользователю.`,
    3: `⭐ Команды старшего модератора\n\n/ban - Заблокировать пользователя.\n/unban - Разблокировать пользователя.\n/banlist - Список заблокированных пользователей.\n/timeout [срок] - Режим тишины, можно на время (/timeout 15м).\n/zov - Вызвать всех участников беседы.\n/logs - Просмотреть логи пользователя.`,
    4: `⭐ Команды администратора\n\n/gban - Глобально заблокировать пользователя.\n/gunban - Глобально разблокировать пользователя.\n/gmute - Глобально ограничить чат.\n/gunmute - Глобально снять ограничение.`,
    5: `⭐ Команды спец администратора\n\n/pin [срок] - Закрепить сообщение.\n/unpin - Открепить сообщение.`,
    6: `⭐ Команды руководителя\n\n/rename - Изменить название беседы.\n/setrules - Установить правила беседы.\n/delrules - Удалить правила беседы.`,
    7: `⭐ Команды владельца\n\n/createlevel - Создать пользовательский уровень прав.\n/setlevel - Выдать пользовательский уровень прав.\n/dellevel - Снять пользовательский уровень прав.`,
    8: `⭐ Команды Premium\n\n/premium - Информация о Premium.\n/bonus - Ежедневный бонус.\n/transfer - Передать монетки без комиссии.`
};

function buildHelpKb(active = 0) {
    const kb = Keyboard.builder().inline();
    for (let i = 0; i <= 7; i++) {
        kb.callbackButton({
            label: `Уровень ${i}`,
            payload: { cmd: 'help_level', level: String(i) },
            color: Number(active) === i ? Keyboard.POSITIVE_COLOR : Keyboard.SECONDARY_COLOR
        });
        if (i % 2 === 1) kb.row();
    }
    kb.callbackButton({
        label: 'Premium',
        payload: { cmd: 'help_level', level: '8' },
        color: Number(active) === 8 ? Keyboard.POSITIVE_COLOR : Keyboard.SECONDARY_COLOR
    });
    return kb.toString();
}

console.log("ЧАСТЬ 1 ЗАГРУЖЕНА");
// ==================== CHAT MANAGER v3.0 — ЧАСТЬ 2/4 ====================
// Пользовательские команды

const replyP = { disable_mentions: 1 };

// ===== /id =====
async function cmdId(message, userId, parts) {
    let targetId = userId;
    if (message.hasReplyMessage) targetId = message.replyMessage.senderId;
    else if (parts[1]) {
        const r = await resolveTarget(message, parts, 1);
        if (r) targetId = r;
    }

    const u = await getUser(targetId);
    const shortName = await getShortName(targetId);
    const regDate = u.reg_date ? formatMSK(u.reg_date).split(' ')[0] : '—';

    const txt =
`📇 Информация о ${clickable(targetId, shortName)}

🔗 Ваша ссылка: vk.com/id${targetId}
🆔 Ваш ид: ${targetId}
📅 Дата. Регистрация в боте: ${regDate}`;

    return await message.reply(txt, replyP);
}

// ===== /stats (в разработке) =====
async function cmdStats(message) {
    return await message.reply(`⚙️ Данная команда находится в этапе разработки.`, replyP);
}

// ===== /top =====
async function cmdTop(message, peerId, isChat) {
    const emojis = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];

    if (isChat) {
        const rows = await dbAll(
            "SELECT user_id, count FROM chat_messages WHERE peer_id = ? ORDER BY count DESC LIMIT 10",
            [String(peerId)]
        );
        if (rows.length === 0) return await message.reply("📊 Топ беседы пока пуст.", replyP);

        let out = `🏆 ТОП 10 АКТИВНЫХ В БЕСЕДЕ\n\n`;
        for (let i = 0; i < rows.length; i++) {
            out += `${emojis[i]} ${await getFullName(rows[i].user_id)} — ${rows[i].count} сообщ.\n`;
        }
        return await message.reply(out, replyP);
    } else {
        const rows = await dbAll("SELECT user_id, xp FROM users ORDER BY xp DESC LIMIT 10");
        if (rows.length === 0) return await message.reply("📊 Глобальный топ пока пуст.", replyP);

        let out = `🏆 ГЛОБАЛЬНЫЙ ТОП 10\n\n`;
        for (let i = 0; i < rows.length; i++) {
            out += `${emojis[i]} ${await getFullName(rows[i].user_id)} — ${rows[i].xp} XP\n`;
        }
        return await message.reply(out, replyP);
    }
}

// ===== /chatid =====
async function cmdChatId(message, peerId) {
    return await message.reply(`📌 ID беседы: ${peerId}`, replyP);
}

// ===== /q — выход с подтверждением =====
async function cmdQ(message, userId, peerId, isChat) {
    if (!isChat) return await message.reply("❌ Команда работает только в беседе.", replyP);

    const shortName = await getShortName(userId);
    const kb = Keyboard.builder().inline()
        .callbackButton({
            label: 'Да',
            payload: { cmd: 'q_leave', user_id: String(userId) },
            color: Keyboard.POSITIVE_COLOR
        });

    return await message.reply(
        `❓ Вы уверены что хотите выйти с беседы?\n\n👤 ${clickable(userId, shortName)}`,
        { keyboard: kb.toString(), disable_mentions: 1 }
    );
}

// ===== /premium (в разработке) =====
async function cmdPremium(message) {
    return await message.reply(`⚙️ Данная команда находится в этапе разработки.`, replyP);
}

// ===== /bonus =====
async function cmdBonus(message, userId) {
    const u = await getUser(userId);
    const now = Date.now();
    const DAY = 86400000;

    const last = Number(u.last_bonus || 0);
    let streak = Number(u.streak || 0);
    let xp = Number(u.xp || 0);
    const premium = Number(u.premium_until || 0) > now;

    // Кулдаун: раз в 24ч
    if (last > 0 && (now - last) < DAY) {
        const left = DAY - (now - last);
        return await message.reply(`⏳ Бонус уже получен. Следующий через ${formatTimeLeft(left)}.`, replyP);
    }

    // Логика серии
    if (last === 0) {
        // первый раз
        streak = 1;
    } else {
        const diffDays = Math.floor((now - last) / DAY);
        if (diffDays <= 1) {
            // получил вовремя (в течение суток-двух)
            streak += 1;
        } else {
            // пропустил N дней → минус N-1 к серии
            const missed = diffDays - 1;
            streak = Math.max(1, streak - missed);
        }
    }

    // Опыт по серии: 50 * streak
    let addXp = streak * 50;
    if (premium) addXp += 50;

    // Ограничение (в ТЗ упоминается до 2500 XP)
    if (addXp > 2500) addXp = 2500;

    xp += addXp;

    await dbRun("UPDATE users SET streak = ?, xp = ?, last_bonus = ? WHERE user_id = ?",
        [streak, xp, now, String(userId)]);

    const nextXp = Math.min(2500, addXp + 50);
    const maxXp = 3000;
    const shortName = await getShortName(userId);

    const txt =
`🎁 ${clickable(userId, shortName)} получил ежедневный бонус опыта — ${addXp}.
🔥 Серия: ${streak} ${streak === 1 ? 'день' : (streak < 5 ? 'дня' : 'дней')} подряд! Следующий бонус - ${nextXp} из ${maxXp} XP.
✨ Премиум-пользователи получают до 2500 XP и бонус +50 в день. (/premium)`;

    return await message.reply(txt, replyP);
}

// ===== /transfer =====
async function cmdTransfer(message, userId, parts) {
    // Просто /transfer — инструкция
    if (parts.length < 3) {
        return await message.reply(
`🔔 Для передачи монеток другому пользователю, нужно написать /transfer @VK сумма. При переводе взимается комиссия 5% для обычных пользователей. (пример: /transfer @andrey_mala 100)`,
            replyP
        );
    }

    // аргументы: сумма, цель (может быть reply)
    const amountRaw = parts[parts.length - 1];
    const amount = parseInt(amountRaw);

    if (isNaN(amount)) {
        return await message.reply(
`🔔 Для передачи монеток другому пользователю, нужно написать /transfer @VK сумма. При переводе взимается комиссия 5% для обычных пользователей. (пример: /transfer @andrey_mala 100)`,
            replyP
        );
    }

    if (amount < 50 || amount > 1000) {
        return await message.reply(`🚫 Минимальная сумма для перевода от 50 до 1000.`, replyP);
    }

    const targetId = await resolveTarget(message, parts.slice(0, parts.length - 1), 1);
    if (!targetId) return await message.reply(`❌ Укажите пользователя (ответом или @ником).`, replyP);
    if (targetId === userId) return await message.reply(`❌ Нельзя перевести самому себе.`, replyP);

    const bal = await getBalance(userId);
    if (bal < amount) return await message.reply(`❌ Недостаточно монеток. Ваш баланс: ${bal}.`, replyP);

    const senderPremium = await isPremium(userId);
    const fee = senderPremium ? 0 : Math.floor(amount * 0.05);
    const toGive = amount - fee;

    await addBalance(userId, -amount);
    await addBalance(targetId, toGive);

    const sName = await getShortName(userId);
    const tName = await getShortName(targetId);

    const txt =
`🔥 Пользователь ${clickable(userId, sName)} передал ${amount} монеток пользователю ${clickable(targetId, tName)}.`;

    return await message.reply(txt, replyP);
}

// ===== /rep =====
async function cmdRep(message, userId, parts) {
    const sign = parts[1];
    if (sign !== '+' && sign !== '-') {
        return await message.reply(
`🔔 Для изменения репутации используйте /rep + или /rep -, указав пользователя. Пример: /rep + @andrey_mala`,
            replyP
        );
    }

    const targetId = await resolveTarget(message, parts, 2);
    if (!targetId) return await message.reply(`❌ Укажите пользователя.`, replyP);
    if (targetId === userId) return await message.reply(`❌ Нельзя изменить репутацию самому себе.`, replyP);

    const delta = sign === '+' ? 1 : -1;
    await addReputation(targetId, delta);
    const newRep = await getReputation(targetId);

    const sName = await getShortName(userId);
    const tName = await getShortName(targetId);

    if (delta > 0) {
        return await message.reply(
            `🟢 ${clickable(userId, sName)} повысил репутацию пользователя ${clickable(targetId, tName)}, теперь у него ${newRep > 0 ? '+' : ''}${newRep} (#${targetId})`,
            replyP
        );
    } else {
        return await message.reply(
            `🔴 ${clickable(userId, sName)} понизил репутацию пользователя ${clickable(targetId, tName)}, теперь у него ${newRep} (#${targetId})`,
            replyP
        );
    }
}

// ===== /guess =====
async function cmdGuess(message, userId, parts) {
    // Просто /guess
    if (parts.length < 3) {
        return await message.reply(
`🔔 Вы можете угадать число, загаданное от 1 до 5 и получить x2.5 монеток. Для этого напишите: /guess монетки ЧИСЛО (пример: /guess 100 4).`,
            replyP
        );
    }

    const bet = parseInt(parts[1]);
    const guess = parseInt(parts[2]);

    if (isNaN(bet) || bet < 100 || bet > 500) {
        return await message.reply(`🚫 Минимальная сумма для игры от 100 до 500 монеток.`, replyP);
    }
    if (isNaN(guess) || guess < 1 || guess > 5) {
        return await message.reply(`❌ Число должно быть от 1 до 5.`, replyP);
    }

    const bal = await getBalance(userId);
    if (bal < bet) return await message.reply(`❌ Недостаточно монеток. Ваш баланс: ${bal}.`, replyP);

    await addBalance(userId, -bet);

    const secret = Math.floor(Math.random() * 5) + 1;

    if (guess === secret) {
        const prize = Math.floor(bet * 2.5);
        await addBalance(userId, prize);
        return await message.reply(
`🎉 Вы угадали загаданное число ( ${secret} ) и получили ${prize} монеток (x2.5)!`,
            replyP
        );
    } else {
        return await message.reply(
`💣 Вы не смогли угадать загаданное число ( ${secret} ) и потеряли ${bet} монеток.`,
            replyP
        );
    }
}

console.log("ЧАСТЬ 2 ЗАГРУЖЕНА");
// ==================== CHAT MANAGER v3.0 — ЧАСТЬ 3/4 ====================

// ==================== /DUEL ====================
async function cmdDuel(message, userId, peerId, parts) {
    if (parts.length < 2) {
        return await message.reply(
`🔔 Чтобы вызвать участника на дуэль напишите /duel монетки(10-500). (пример: /duel 50)`,
            replyP
        );
    }

    const bet = parseInt(parts[1]);
    if (isNaN(bet) || bet < 10 || bet > 500) {
        return await message.reply(`🚫 Минимальная сумма для ставка с 10 монеток до 500`, replyP);
    }

    const bal = await getBalance(userId);
    if (bal < bet) {
        return await message.reply(`❌ Недостаточно монеток. Ваш баланс: ${bal}.`, replyP);
    }

    const sName = await getShortName(userId);

    const r = await dbRun(
        "INSERT INTO duels (creator_id, peer_id, bet, created_at, status) VALUES (?, ?, ?, ?, 'active')",
        [String(userId), String(peerId), bet, Date.now()]
    );
    const duelId = r.lastID;

    const kb = Keyboard.builder().inline()
        .callbackButton({
            label: 'Сразиться',
            payload: { cmd: 'duel_join', duel_id: String(duelId) },
            color: Keyboard.PRIMARY_COLOR
        });

    const txt =
`⚔️ Дуэль на монеты!
👤 Создатель: ${clickable(userId, sName)}
💰 Ставка: ${bet} монет

🪙 Приз: ${bet} монет победителю
⚡ Нажмите "Сразиться", чтобы сразиться!!`;

    let msgId = 0, cmid = 0;
    try {
        const res = await vk.api.messages.send({
            peer_id: peerId,
            message: txt,
            keyboard: kb.toString(),
            random_id: 0,
            disable_mentions: 1
        });
        msgId = Array.isArray(res) ? Number(res[0]) : (typeof res === 'number' ? res : (res?.id || 0));
    } catch (e) {}

    return;
}

// ==================== /CMD (АССОЦИАЦИИ) ====================
async function cmdCmd(message, userId, peerId, parts) {
    const cmdName = parts[1] ? parts[1].toLowerCase() : null;
    const alias = parts[2] ? parts[2].toLowerCase().replace(/^\//, '') : null;

    // Просто /cmd
    if (!cmdName) {
        const kb = Keyboard.builder().inline()
            .callbackButton({
                label: 'Мои ассоциации',
                payload: { cmd: 'cmd_my_aliases', author: String(userId) },
                color: Keyboard.SECONDARY_COLOR
            });

        return await message.reply(
`🔔 Здесь вы сможете устанавливать свои собственные ассоциации для команд. Чтобы установить новую ассоциацию напишите /cmd команда новое_название. (Пример: /cmd help помощь)

💬 Ниже вы сможете найти список всех измененных команд. На одну команду можно устанавливать только одну ассоциацию.

❗ Чтобы удалить ассоциацию для команды, достаточно написать /cmd команда, тем самым вы удалите её. (Пример: /cmd help)`,
            { keyboard: kb.toString(), disable_mentions: 1 }
        );
    }

    // Удаление ассоциации: /cmd help
    if (!alias) {
        await dbRun("DELETE FROM cmd_aliases WHERE user_id = ? AND peer_id = ? AND cmd = ?",
            [String(userId), String(peerId), cmdName]);
        return await message.reply(`✅ Ассоциация для команды /${cmdName} удалена.`, replyP);
    }

    // Установка ассоциации: /cmd help помощь
    const existing = await dbAll("SELECT cmd FROM cmd_aliases WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
    if (existing.length >= 10 && !existing.find(x => x.cmd === cmdName)) {
        return await message.reply(`❌ Максимум 10 ассоциаций. Удалите одну через /cmd <команда>.`, replyP);
    }

    await dbRun("REPLACE INTO cmd_aliases (user_id, peer_id, cmd, alias) VALUES (?, ?, ?, ?)",
        [String(userId), String(peerId), cmdName, alias]);

    return await message.reply(`✅ Команда /${cmdName} теперь работает как /${alias}`, replyP);
}

async function handleCmdAliases(message, userId, peerId, cmdWord) {
    // Проверяем ассоциацию: пользователь ввёл /мойалиас -> ищем alias = мойалиас
    const row = await dbGet(
        "SELECT cmd FROM cmd_aliases WHERE user_id = ? AND peer_id = ? AND alias = ?",
        [String(userId), String(peerId), cmdWord]
    );
    return row ? row.cmd : null;
}

// ==================== /REPORT (ТОЛЬКО В ЛС) ====================
async function cmdReport(message, userId, peerId, isLs, parts) {
    if (!isLs) {
        return await message.reply(`❌ Команда /report работает только в личных сообщениях бота.`, replyP);
    }

    const text = parts.slice(1).join(' ').trim();
    if (!text) {
        return await message.reply(`📩 Формат: /report [текст жалобы]\nПример: /report Админ выдал неверный бан`, replyP);
    }

    await dbRun("UPDATE reports SET status = 'closed' WHERE status = 'pending' AND created_at < ?", [Date.now() - 86400000]);

    const pr = await dbGet("SELECT id FROM reports WHERE reporter_id = ? AND status = 'pending'", [String(userId)]);
    if (pr) {
        return await message.reply(`❌ У вас уже есть активный репорт на рассмотрение.`, replyP);
    }

    const r = await dbRun(
        "INSERT INTO reports (reporter_id, text, status, created_at) VALUES (?, ?, 'pending', ?)",
        [String(userId), text, Date.now()]
    );
    const repId = r.lastID;

    const kb = Keyboard.builder().inline()
        .callbackButton({ label: '✍️ Ответить', payload: { cmd: 'report_reply', id: String(repId) }, color: Keyboard.PRIMARY_COLOR })
        .callbackButton({ label: '🚫 Спам', payload: { cmd: 'report_spam', id: String(repId) }, color: Keyboard.NEGATIVE_COLOR });

    try {
        await vk.api.messages.send({
            peer_id: ADMIN_ID,
            message: `📩 НОВЫЙ РЕПОРТ #${repId}\nОт: ${await getFullName(userId)}\nВремя: ${formatMSK(Date.now())} (МСК)\n\n${text}`,
            keyboard: kb.toString(),
            random_id: 0
        });
        return await message.reply(`✅ Репорт #${repId} отправлен администрации.`, replyP);
    } catch (e) {
        await dbRun("DELETE FROM reports WHERE id = ?", [repId]);
        return await message.reply(`❌ Не удалось отправить репорт.`, replyP);
    }
}

// ==================== МОДЕРАЦИЯ ====================
async function deleteSafe(peerId, message) {
    if (!message) return;
    let ok = false;
    if (message.conversationMessageId) {
        try { await vk.api.messages.delete({ peer_id: peerId, cmids: [message.conversationMessageId], delete_for_all: 1 }); ok = true; } catch(e) {}
    }
    if (!ok && message.id) {
        try { await vk.api.messages.delete({ message_ids: [message.id], delete_for_all: 1 }); ok = true; } catch(e) {}
    }
    return ok;
}

async function deletePair(peerId, cmdMsgId, cmdCmid, botMsgId, botCmid) {
    const ids = [Number(cmdMsgId||0), Number(botMsgId||0)].filter(x => x > 0);
    const cmids = [Number(cmdCmid||0), Number(botCmid||0)].filter(x => x > 0);
    let ok = false;
    if (ids.length) { try { await vk.api.messages.delete({ message_ids: ids, delete_for_all: 1 }); ok = true; } catch(e) {} }
    if (!ok && cmids.length) { try { await vk.api.messages.delete({ peer_id: peerId, cmids, delete_for_all: 1 }); ok = true; } catch(e) {} }
    if (!ok) {
        for (const id of ids) { try { await vk.api.messages.delete({ message_ids: [id], delete_for_all: 1 }); } catch(e) {} }
        for (const c of cmids) { try { await vk.api.messages.delete({ peer_id: peerId, cmids: [c], delete_for_all: 1 }); } catch(e) {} }
    }
    return ok;
}

async function kickUser(peerId, targetId) {
    for (let i = 0; i < 5; i++) {
        try {
            await vk.api.messages.removeChatUser({
                chat_id: peerId - 2000000000,
                user_id: targetId
            });
            return true;
        } catch (e) {
            await new Promise(r => setTimeout(r, 600));
        }
    }
    return false;
}

async function cmdKick(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 1);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 1+).", replyP);

    const targetId = await resolveTarget(message, parts, 1);
    if (!targetId) return await message.reply("❌ Укажите пользователя: /kick @user [причина].", replyP);
    if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя кикнуть владельца.", replyP);
    if (targetId < 0) return await message.reply("❌ Нельзя кикнуть сообщество/бота.", replyP);

    const targetLvl = await getUserLevel(targetId, peerId, false);
    if (targetLvl >= lvl) return await message.reply("❌ Нельзя кикнуть пользователя с равным или высшим уровнем.", replyP);

    const reason = parts.slice(1).join(' ').replace(/@\S+|\[id\d+\|[^\]]+\]|@id\d+/g, '').trim() || "Причина не указана";
    const kicked = await kickUser(peerId, targetId);
    if (!kicked) return await message.reply("❌ Не удалось исключить (проверьте, что бот — админ беседы).", replyP);

    return await message.reply(`🚫 Игрок ${await getFullName(targetId)} исключён из беседы.\nПричина: ${reason}`, replyP);
}

async function cmdBan(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 3);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

    const targetId = await resolveTarget(message, parts, 1);
    if (!targetId) return await message.reply("❌ Укажите пользователя: /ban @user [дней] [причина].", replyP);
    if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя забанить владельца.", replyP);
    if (targetId < 0) return await message.reply("❌ Нельзя забанить сообщество/бота.", replyP);

    const targetLvl = await getUserLevel(targetId, peerId, false);
    if (targetLvl >= lvl) return await message.reply("❌ Нельзя забанить пользователя с равным или высшим уровнем.", replyP);

    const rawReason = parts.slice(1).join(' ').replace(/@\S+|\[id\d+\|[^\]]+\]|@id\d+/g, '').trim();
    const rParts = rawReason.split(/\s+/).filter(Boolean);
    let days = 0;
    if (rParts.length > 0 && /^\d+$/.test(rParts[0])) days = parseInt(rParts.shift());
    const reason = rParts.join(' ').trim() || "Причина не указана";
    const until = days > 0 ? Date.now() + days * 86400000 : 0;

    await dbRun(
        "REPLACE INTO chat_bans (user_id, peer_id, reason, until, cmd_msg_id, cmd_cmid, bot_msg_id) VALUES (?, ?, ?, ?, ?, ?, 0)",
        [String(targetId), String(peerId), reason, until, message.id || 0, message.conversationMessageId || 0]
    );

    const kicked = await kickUser(peerId, targetId);
    const daysStr = days > 0 ? `на ${days} дн.` : "навсегда";

    const kb = Keyboard.builder().inline()
        .callbackButton({ label: '🔓 Разбанить', payload: { cmd: 'ban_unban', user_id: String(targetId) }, color: Keyboard.POSITIVE_COLOR })
        .callbackButton({ label: '🗑 Очистить', payload: { cmd: 'ban_clear', user_id: String(targetId) }, color: Keyboard.NEGATIVE_COLOR });

    let botMsgId = 0;
    try {
        const sendRes = await vk.api.messages.send({
            peer_id: peerId,
            message: `🚫 Игрок ${await getFullName(targetId)} забанен ${daysStr}.\nПричина: ${reason}${kicked ? '' : '\n\n⚠️ Не удалось исключить (проверьте права бота)'}`,
            keyboard: kb.toString(),
            random_id: 0,
            disable_mentions: 1
        });
        botMsgId = Array.isArray(sendRes) ? Number(sendRes[0]) : (typeof sendRes === 'number' ? sendRes : (sendRes?.id || 0));
    } catch (e) {}

    if (botMsgId) {
        await dbRun("UPDATE chat_bans SET bot_msg_id = ? WHERE user_id = ? AND peer_id = ?", [String(botMsgId), String(targetId), String(peerId)]);
    }
}

async function cmdUnban(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 3);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

    const targetId = await resolveTarget(message, parts, 1);
    if (!targetId) return await message.reply("❌ Укажите пользователя: /unban @user.", replyP);

    const b = await dbGet("SELECT user_id FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
    if (!b) return await message.reply("❌ Пользователь не в бан-листе беседы.", replyP);

    await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
    return await message.reply(`✅ Игрок ${await getFullName(targetId)} разбанен в беседе.`, replyP);
}

async function cmdMute(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 1);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 1+).", replyP);

    const targetId = await resolveTarget(message, parts, 1);
    if (!targetId) return await message.reply("❌ Укажите пользователя: /mute @user [мин] [причина].", replyP);
    if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя замутить владельца.", replyP);

    const targetLvl = await getUserLevel(targetId, peerId, false);
    if (targetLvl >= lvl) return await message.reply("❌ Нельзя замутить пользователя с равным или высшим уровнем.", replyP);

    const rawReason = parts.slice(1).join(' ').replace(/@\S+|\[id\d+\|[^\]]+\]|@id\d+/g, '').trim();
    const rParts = rawReason.split(/\s+/).filter(Boolean);
    let mins = 60;
    if (rParts.length > 0 && /^\d+$/.test(rParts[0])) mins = parseInt(rParts.shift());
    const reason = rParts.join(' ').trim() || "Причина не указана";
    const muteUntil = Date.now() + mins * 60000;

    await dbRun("REPLACE INTO mutes (user_id, peer_id, mute_until, reason) VALUES (?, ?, ?, ?)",
        [String(targetId), String(peerId), muteUntil, reason]);

    try {
        await vk.api.messages.changeConversationMemberRestrictions({
            group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'ro', for: mins * 60
        });
    } catch(e) {}

    return await message.reply(`🔇 Игрок ${await getFullName(targetId)} замучен на ${mins} мин.\nДо: ${formatMSK(muteUntil)} (МСК)\nПричина: ${reason}`, replyP);
}

async function cmdUnmute(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 2);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 2+).", replyP);

    const targetId = await resolveTarget(message, parts, 1);
    if (!targetId) return await message.reply("❌ Укажите пользователя: /unmute @user.", replyP);

    const m = await dbGet("SELECT user_id FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
    if (!m) return await message.reply("❌ У пользователя нет мута в этой беседе.", replyP);

    await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
    try { await vk.api.messages.changeConversationMemberRestrictions({ group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'none', for: 0 }); } catch(e) {}
    return await message.reply(`✅ С ${await getFullName(targetId)} снят мут.`, replyP);
}

async function cmdWarn(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 1);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 1+).", replyP);

    const targetId = await resolveTarget(message, parts, 1);
    if (!targetId) return await message.reply("❌ Укажите пользователя: /warn @user причина.", replyP);
    if (targetId === userId) return await message.reply("❌ Нельзя выдать варн себе.", replyP);
    if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя выдать варн владельцу.", replyP);

    const targetLvl = await getUserLevel(targetId, peerId, false);
    if (targetLvl >= lvl) return await message.reply("❌ Нельзя выдать варн пользователю с равным или высшим уровнем.", replyP);

    const reason = parts.slice(1).join(' ').replace(/@\S+|\[id\d+\|[^\]]+\]|@id\d+/g, '').trim() || "Причина не указана";

    const w = await dbRun(
        "INSERT INTO warns (user_id, peer_id, admin_id, reason, created_at, active, cmd_msg_id, cmd_cmid, bot_msg_id) VALUES (?, ?, ?, ?, ?, 1, ?, ?, 0)",
        [String(targetId), String(peerId), String(userId), reason, Date.now(), message.id || 0, message.conversationMessageId || 0]
    );
    const warnId = w.lastID;
    const warnCount = await getActiveWarnCount(targetId, peerId);

    const adminName = await getFullName(userId);
    const targetName = await getFullName(targetId);

    const kb = Keyboard.builder().inline()
        .callbackButton({ label: 'Снять варн', payload: { cmd: 'warn_remove', warn_id: String(warnId), user_id: String(targetId) }, color: Keyboard.SECONDARY_COLOR }).row()
        .callbackButton({ label: '🗑 Очистить', payload: { cmd: 'warn_clear', warn_id: String(warnId), user_id: String(targetId) }, color: Keyboard.POSITIVE_COLOR });

    const warnMsg = `💬 Пользователь ${adminName} выдал варн пользователю - ${targetName} по причине: ${reason}\n\n⚠️ Предупреждение: ${warnCount}/3`;

    const sendParams = {
        peer_id: peerId,
        message: warnMsg,
        keyboard: kb.toString(),
        random_id: 0,
        disable_mentions: 1
    };
    if (message.conversationMessageId) {
        sendParams.forward = JSON.stringify({
            peer_id: peerId,
            conversation_message_ids: [message.conversationMessageId],
            is_reply: true
        });
    }

    let botMsgId = 0;
    try {
        const sendRes = await vk.api.messages.send(sendParams);
        botMsgId = Array.isArray(sendRes) ? Number(sendRes[0]) : (typeof sendRes === 'number' ? sendRes : (sendRes?.id || 0));
    } catch (e) {
        try { await message.reply(warnMsg, replyP); } catch(e2) {}
    }

    if (botMsgId) await dbRun("UPDATE warns SET bot_msg_id = ? WHERE id = ?", [String(botMsgId), warnId]);

    if (warnCount >= 3) {
        await kickUser(peerId, targetId);
        try {
            await vk.api.messages.send({
                peer_id: peerId,
                message: `🚫 Игрок ${targetName} исключён из беседы (3/3 предупреждения).\nПричина: ${reason}`,
                random_id: 0, disable_mentions: 1
            });
        } catch(e) {}
    }
}

async function cmdUnwarn(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 2);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 2+).", replyP);

    const targetId = await resolveTarget(message, parts, 1);
    if (!targetId) return await message.reply("❌ Укажите пользователя: /unwarn @user.", replyP);

    const lastW = await dbGet("SELECT id FROM warns WHERE user_id = ? AND peer_id = ? AND active = 1 ORDER BY id DESC LIMIT 1", [String(targetId), String(peerId)]);
    if (!lastW) return await message.reply("❌ У пользователя нет активных варнов.", replyP);

    await dbRun("UPDATE warns SET active = 0 WHERE id = ?", [lastW.id]);
    const cnt = await getActiveWarnCount(targetId, peerId);
    return await message.reply(`✅ Снят 1 варн с ${await getFullName(targetId)}. Осталось: ${cnt}/3`, replyP);
}

async function cmdWarnList(message, userId, peerId) {
    const lvl = await hasLevel(userId, peerId, 2);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 2+).", replyP);

    const rows = await dbAll("SELECT user_id, COUNT(*) as c FROM warns WHERE peer_id = ? AND active = 1 GROUP BY user_id ORDER BY c DESC", [String(peerId)]);
    if (rows.length === 0) return await message.reply("✅ Нет пользователей с предупреждениями.", replyP);

    let out = `⚠️ СПИСОК ПРЕДУПРЕЖДЕНИЙ\n\n`;
    for (const r of rows) out += `• ${await getFullName(r.user_id)} — ${r.c}/3\n`;
    return await message.reply(out, replyP);
}

async function cmdMuteList(message, userId, peerId) {
    const lvl = await hasLevel(userId, peerId, 2);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 2+).", replyP);

    const rows = await dbAll("SELECT user_id, mute_until FROM mutes WHERE peer_id = ? AND mute_until > ?", [String(peerId), Date.now()]);
    if (rows.length === 0) return await message.reply("✅ Нет замученных пользователей.", replyP);

    let out = `🔇 СПИСОК МУТОВ\n\n`;
    for (const r of rows) out += `• ${await getFullName(r.user_id)} — до ${formatMSK(r.mute_until)} (МСК) | ${formatTimeLeft(r.mute_until - Date.now())}\n`;
    return await message.reply(out, replyP);
}

async function cmdBanList(message, userId, peerId) {
    const lvl = await hasLevel(userId, peerId, 3);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

    const rows = await dbAll("SELECT user_id, reason, until FROM chat_bans WHERE peer_id = ?", [String(peerId)]);
    if (rows.length === 0) return await message.reply("✅ Бан-лист беседы пуст.", replyP);

    let out = `🚫 БАН-ЛИСТ БЕСЕДЫ\n\n`;
    for (const r of rows) {
        const untilStr = (!r.until || r.until === 0) ? 'навсегда' : `до ${formatMSK(r.until)} (МСК)`;
        out += `• ${await getFullName(r.user_id)} — ${untilStr} (${r.reason || "без причины"})\n`;
    }
    return await message.reply(out, replyP);
}

async function cmdSetAccess(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 4);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 4+).", replyP);

    const targetId = await resolveTarget(message, parts, 1);
    if (!targetId) return await message.reply("❌ Формат: /setaccess @user [0-7].", replyP);

    const numMatch = parts.join(' ').match(/\b([0-8])\b/);
    if (!numMatch) return await message.reply("❌ Укажите уровень (0-7): /setaccess @user 3", replyP);
    const newLvl = parseInt(numMatch[1]);
    if (newLvl < 0 || newLvl > 7) return await message.reply("❌ Уровень от 0 до 7.", replyP);
    if (newLvl >= lvl && userId !== ADMIN_ID) return await message.reply("❌ Нельзя выдать уровень выше или равный своему.", replyP);

    await dbRun("REPLACE INTO staff (user_id, peer_id, level) VALUES (?, ?, ?)", [String(targetId), String(peerId), newLvl]);
    return await message.reply(`✅ ${await getFullName(targetId)} выдан уровень ${newLvl} (${LEVEL_NAMES[newLvl]}).`, replyP);
}

async function cmdDelAccess(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 4);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 4+).", replyP);

    const targetId = await resolveTarget(message, parts, 1);
    if (!targetId) return await message.reply("❌ Формат: /delaccess @user.", replyP);

    await dbRun("DELETE FROM staff WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
    return await message.reply(`✅ С ${await getFullName(targetId)} снят уровень доступа.`, replyP);
}

async function cmdTimeout(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 3);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

    const dur = parseDuration(parts[1]);
    if (!dur) return await message.reply("❌ Формат: /timeout [15m | 2h | 3d].", replyP);

    const until = Date.now() + dur;
    await dbRun("REPLACE INTO meta (k, v) VALUES (?, ?)", [`timeout_${peerId}`, String(until)]);
    return await message.reply(`⏳ Режим тишины включён до ${formatMSK(until)} (МСК).`, replyP);
}

async function cmdLogs(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 3);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

    const targetId = await resolveTarget(message, parts, 1);
    if (!targetId) return await message.reply("❌ Формат: /logs @user.", replyP);

    const warns = await dbAll("SELECT reason, created_at, active FROM warns WHERE user_id = ? AND peer_id = ? ORDER BY id DESC LIMIT 10", [String(targetId), String(peerId)]);
    const ban = await dbGet("SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
    const mute = await dbGet("SELECT reason, mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);

    let out = `📋 ЛОГИ: ${await getFullName(targetId)}\n\n`;
    out += `🚫 Бан: ${ban ? (ban.until === 0 ? 'навсегда' : `до ${formatMSK(ban.until)} (МСК)`) + ` (${ban.reason})` : 'нет'}\n`;
    out += `🔇 Мут: ${mute && mute.mute_until > Date.now() ? `до ${formatMSK(mute.mute_until)} (МСК)` : 'нет'}\n\n`;
    out += `⚠️ Варны (${warns.length}):\n`;
    for (const w of warns) out += `• ${formatMSK(w.created_at)} (МСК) — ${w.reason} ${w.active ? '🟢' : '⚪'}\n`;
    return await message.reply(out, replyP);
}

async function cmdZov(message, userId, peerId) {
    const lvl = await hasLevel(userId, peerId, 3);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

    try {
        const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
        const tags = members.items.filter(m => m.member_id > 0).slice(0, 90).map(m => `@id${m.member_id}`).join(' ');
        await vk.api.messages.send({ peer_id: peerId, message: `📢 Внимание!\n${tags}`, random_id: 0 });
    } catch (e) { await message.reply("❌ Не удалось вызвать участников.", replyP); }
}

async function cmdPin(message, userId, peerId, unpin = false) {
    const lvl = await hasLevel(userId, peerId, 5);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 5+).", replyP);

    if (unpin) {
        try { await vk.api.messages.unpin({ peer_id: peerId }); return await message.reply("📌 Сообщение откреплено.", replyP); }
        catch { return await message.reply("❌ Не удалось открепить.", replyP); }
    }

    if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение, которое нужно закрепить.", replyP);
    try {
        await vk.api.messages.pin({ peer_id: peerId, conversation_message_id: message.replyMessage.conversationMessageId });
        return await message.reply("📌 Сообщение закреплено.", replyP);
    } catch { return await message.reply("❌ Не удалось закрепить.", replyP); }
}

async function cmdRename(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 6);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 6+).", replyP);

    const title = parts.slice(1).join(' ').trim();
    if (!title) return await message.reply("❌ Формат: /rename [новое название].", replyP);

    try { await vk.api.messages.editChat({ chat_id: peerId - 2000000000, title }); return await message.reply(`✅ Название беседы изменено.`, replyP); }
    catch { return await message.reply("❌ Не удалось изменить название.", replyP); }
}

async function cmdSetRules(message, userId, peerId, parts) {
    const lvl = await hasLevel(userId, peerId, 6);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 6+).", replyP);

    let rules = parts.slice(1).join(' ').trim();
    if (message.hasReplyMessage && message.replyMessage.text) rules = message.replyMessage.text.trim();
    if (!rules) return await message.reply("❌ Укажите текст правил или ответьте на сообщение с правилами.", replyP);

    await dbRun("REPLACE INTO settings (peer_id, rules) VALUES (?, ?)", [String(peerId), rules]);
    return await message.reply("✅ Правила беседы установлены. Проверить: /rules", replyP);
}

async function cmdDelRules(message, userId, peerId) {
    const lvl = await hasLevel(userId, peerId, 6);
    if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 6+).", replyP);

    await dbRun("DELETE FROM settings WHERE peer_id = ?", [String(peerId)]);
    return await message.reply("✅ Правила беседы удалены.", replyP);
}

async function cmdRules(message, peerId, isChat) {
    if (!isChat) return await message.reply("❌ Команда только для беседы.", replyP);
    const s = await dbGet("SELECT rules FROM settings WHERE peer_id = ?", [String(peerId)]);
    if (!s || !s.rules) return await message.reply("📜 Правила беседы не установлены.", replyP);
    return await message.reply(`📜 ПРАВИЛА БЕСЕДЫ\n\n${s.rules}`, replyP);
}

console.log("ЧАСТЬ 3 ЗАГРУЖЕНА");
// ==================== CHAT MANAGER v3.0 — ЧАСТЬ 4/4 (ФИНАЛ) ====================

// ==================== ГЛАВНЫЙ РОУТЕР ====================
const mainRouter = async (message) => {
    if (message.isOutbox || message.senderId < 0) return;

    const userId = message.senderId;
    const peerId = message.peerId;
    const isLs = (peerId === userId);
    const isChat = !isLs;
    const text = message.text ? message.text.trim() : '';

    try {
        // ---- Ответ владельца на репорт ----
        if (userId === ADMIN_ID && reportReplyStates.has(String(userId)) && text && !text.startsWith('/')) {
            const rid = reportReplyStates.get(String(userId));
            reportReplyStates.delete(String(userId));

            const rep = await dbGet("SELECT * FROM reports WHERE id = ?", [rid]);
            if (!rep) return await message.reply("❌ Репорт не найден.");

            await dbRun("UPDATE reports SET status = 'answered', answer = ? WHERE id = ?", [text, rid]);

            let sent = false;
            try {
                await vk.api.messages.send({
                    peer_id: Number(rep.reporter_id),
                    message: `📩 Вам ответил администратор бота.\n\n${text}`,
                    random_id: 0
                });
                sent = true;
            } catch (e) { console.error("[REPORT SEND]", e.message); }

            if (sent) return await message.reply(`✅ Ответ отправлен.`);
            return await message.reply(`❌ Не удалось отправить (закрыты ЛС).`);
        }

        // ---- Бан: кик при любом сообщении ----
        if (isChat && userId !== ADMIN_ID) {
            const ban = await dbGet("SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
            if (ban) {
                if (ban.until !== 0 && Date.now() > ban.until) {
                    await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
                } else {
                    await kickUser(peerId, userId);
                    return;
                }
            }
        }

        // ---- Мут: удаляем сообщения ----
        if (isChat && userId !== ADMIN_ID) {
            const mute = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
            if (mute) {
                if (Date.now() < mute.mute_until) {
                    await deleteSafe(peerId, message);
                    return;
                } else {
                    await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
                }
            }
        }

        // ---- Счётчик сообщений ----
        if (isChat) {
            const ex = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            if (ex) await dbRun("UPDATE chat_messages SET count = count + 1 WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            else await dbRun("INSERT INTO chat_messages (peer_id, user_id, count) VALUES (?, ?, 1)", [String(peerId), String(userId)]);
        }

        if (!text.startsWith('/')) return;

        let cleanText = text.replace(/^\//, '').trim().toLowerCase();
        let parts = cleanText.split(/\s+/);
        let cmd = parts[0];

        // ---- Ассоциация через /cmd ----
        if (isChat) {
            const mapped = await handleCmdAliases(message, userId, peerId, cmd);
            if (mapped) {
                cmd = mapped;
                parts = [cmd, ...parts.slice(1)];
            }
        }

        // ---- Русские алиасы ----
        const ALIASES = {
            'хелп': 'help', 'помощь': 'help', 'команды': 'help',
            'ид': 'id', 'чатид': 'chatid', 'статистика': 'stats',
            'топ': 'top', 'правила': 'rules',
            'репорт': 'report', 'реп': 'rep', 'бонус': 'bonus',
            'премиум': 'premium', 'перевод': 'transfer',
            'дуэль': 'duel', 'угадай': 'guess',
            'кик': 'kick', 'бан': 'ban', 'разбан': 'unban',
            'мут': 'mute', 'размут': 'unmute',
            'варн': 'warn', 'пред': 'warn', 'снятьварн': 'unwarn',
            'варнлист': 'warnlist', 'банлист': 'banlist', 'мутлист': 'mutelist',
            'выдатьправа': 'setaccess', 'снятьправа': 'delaccess',
            'таймаут': 'timeout', 'логи': 'logs', 'зов': 'zov',
            'закрепить': 'pin', 'открепить': 'unpin',
            'переименовать': 'rename',
            'правилабеседы': 'setrules', 'удалитьправила': 'delrules',
            'выйти': 'q', 'стафф': 'staff', 'очистить': 'clear', 'пинг': 'ping'
        };
        if (ALIASES[cmd]) cmd = ALIASES[cmd];

        // ===== РОУТИНГ =====
        if (cmd === 'help') return await message.reply(HELP_PAGES[0], { keyboard: buildHelpKb(0), disable_mentions: 1 });
        if (cmd === 'id') return await cmdId(message, userId, parts);
        if (cmd === 'stats') return await cmdStats(message);
        if (cmd === 'top') return await cmdTop(message, peerId, isChat);
        if (cmd === 'chatid') return await cmdChatId(message, peerId);
        if (cmd === 'q') return await cmdQ(message, userId, peerId, isChat);
        if (cmd === 'premium') return await cmdPremium(message);
        if (cmd === 'bonus') return await cmdBonus(message, userId);
        if (cmd === 'transfer') return await cmdTransfer(message, userId, parts);
        if (cmd === 'rep') return await cmdRep(message, userId, parts);
        if (cmd === 'guess') return await cmdGuess(message, userId, parts);
        if (cmd === 'duel') return await cmdDuel(message, userId, peerId, parts);
        if (cmd === 'cmd') return await cmdCmd(message, userId, peerId, parts);
        if (cmd === 'report') return await cmdReport(message, userId, peerId, isLs, parts);
        if (cmd === 'kick') return await cmdKick(message, userId, peerId, parts);
        if (cmd === 'ban') return await cmdBan(message, userId, peerId, parts);
        if (cmd === 'unban') return await cmdUnban(message, userId, peerId, parts);
        if (cmd === 'mute') return await cmdMute(message, userId, peerId, parts);
        if (cmd === 'unmute') return await cmdUnmute(message, userId, peerId, parts);
        if (cmd === 'warn') return await cmdWarn(message, userId, peerId, parts);
        if (cmd === 'unwarn') return await cmdUnwarn(message, userId, peerId, parts);
        if (cmd === 'warnlist') return await cmdWarnList(message, userId, peerId);
        if (cmd === 'mutelist') return await cmdMuteList(message, userId, peerId);
        if (cmd === 'banlist') return await cmdBanList(message, userId, peerId);
        if (cmd === 'setaccess') return await cmdSetAccess(message, userId, peerId, parts);
        if (cmd === 'delaccess') return await cmdDelAccess(message, userId, peerId, parts);
        if (cmd === 'timeout') return await cmdTimeout(message, userId, peerId, parts);
        if (cmd === 'logs') return await cmdLogs(message, userId, peerId, parts);
        if (cmd === 'zov') return await cmdZov(message, userId, peerId);
        if (cmd === 'pin') return await cmdPin(message, userId, peerId, false);
        if (cmd === 'unpin') return await cmdPin(message, userId, peerId, true);
        if (cmd === 'rename') return await cmdRename(message, userId, peerId, parts);
        if (cmd === 'setrules') return await cmdSetRules(message, userId, peerId, parts);
        if (cmd === 'delrules') return await cmdDelRules(message, userId, peerId);
        if (cmd === 'rules') return await cmdRules(message, peerId, isChat);

        if (cmd === 'staff') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const staffRows = await dbAll("SELECT user_id, level FROM staff WHERE peer_id = ? ORDER BY level DESC", [String(peerId)]);
            let out = `👑 АДМИНИСТРАЦИЯ БЕСЕДЫ\n\n`;
            try {
                const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
                const vkAdmins = members.items.filter(m => m.is_admin || m.is_owner).map(m => String(m.member_id));
                const allIds = [...new Set([...staffRows.map(s => s.user_id), ...vkAdmins])];
                for (const id of allIds) {
                    let lvl = 0;
                    const sr = staffRows.find(s => s.user_id === id);
                    if (sr) lvl = sr.level;
                    if (vkAdmins.includes(id) && lvl < 3) lvl = 3;
                    out += `• ${await getFullName(id)} — ${LEVEL_NAMES[lvl] || `Уровень ${lvl}`}\n`;
                }
            } catch (e) {
                for (const s of staffRows) out += `• ${await getFullName(s.user_id)} — ${LEVEL_NAMES[s.level] || `Уровень ${s.level}`}\n`;
            }
            return await message.reply(out, replyP);
        }

        if (cmd === 'clear') {
            if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение для очистки.", replyP);
            const lvl = await hasLevel(userId, peerId, 1);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 1+).", replyP);
            await deleteSafe(peerId, message.replyMessage);
            return;
        }

        if (cmd === 'ping') {
            const s = Date.now();
            try { await vk.api.users.get({ user_ids: userId }); } catch (e) {}
            return await message.reply(`🏓 Понг: ${Date.now() - s} мс`, replyP);
        }

    } catch (e) {
        console.error("mainRouter error:", e);
    }
};

// ==================== КНОПКИ ====================
vk.updates.on('message_event', async (context) => {
    let answered = false;
    const safeAnswer = async (params = {}) => {
        if (!answered) { answered = true; await context.answer(params).catch(() => {}); }
    };

    try {
        const payload = context.eventPayload;
        const userId = context.userId;
        const peerId = context.peerId;

        // ===== /help переключение =====
        if (payload.cmd === 'help_level') {
            const lvl = String(payload.level || '0');
            const pageText = HELP_PAGES[lvl] || HELP_PAGES[0];
            const kb = buildHelpKb(Number(lvl));
            await safeAnswer({});
            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: pageText,
                    keyboard: kb,
                    conversation_message_id: context.conversationMessageId,
                    disable_mentions: 1
                });
            } catch (e) {}
            return;
        }

        // ===== /q — подтверждение выхода =====
        if (payload.cmd === 'q_leave') {
            if (String(payload.user_id) !== String(userId)) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Это не ваша кнопка' });
            }
            const shortName = await getShortName(userId);
            await safeAnswer({ type: 'show_snackbar', text: '🚪 Выход...' });

            await kickUser(peerId, userId);

            try {
                await vk.api.messages.send({
                    peer_id: peerId,
                    message: `${clickable(userId, shortName)} покинул беседу.`,
                    random_id: 0, disable_mentions: 1
                });
            } catch (e) {}

            try {
                await vk.api.messages.delete({ peer_id: peerId, cmids: [context.conversationMessageId], delete_for_all: 1 });
            } catch (e) {}
            return;
        }

        // ===== /duel — «Сразиться» =====
        if (payload.cmd === 'duel_join') {
            const duelId = parseInt(payload.duel_id);
            const duel = await dbGet("SELECT * FROM duels WHERE id = ?", [duelId]);

            if (!duel || duel.status !== 'active') {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Дуэль уже завершена' });
            }
            if (String(userId) === String(duel.creator_id)) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Нельзя сразиться самому с собой' });
            }

            const bet = Number(duel.bet);
            const creatorBal = await getBalance(duel.creator_id);
            const challengerBal = await getBalance(userId);

            if (creatorBal < bet) {
                await dbRun("UPDATE duels SET status = 'cancelled' WHERE id = ?", [duelId]);
                return await safeAnswer({ type: 'show_snackbar', text: '❌ У создателя недостаточно монет' });
            }
            if (challengerBal < bet) {
                return await safeAnswer({ type: 'show_snackbar', text: `❌ Недостаточно монет (нужно ${bet})` });
            }

            // Определяем победителя
            const winnerId = Math.random() < 0.5 ? duel.creator_id : userId;
            const loserId = winnerId === duel.creator_id ? userId : duel.creator_id;

            // Приз = bet - 10% комиссии; проигравший теряет bet
            const prize = Math.floor(bet * 0.9);
            await addBalance(winnerId, prize);
            await addBalance(loserId, -bet);

            await dbRun("UPDATE duels SET status = 'finished', opponent_id = ?, winner_id = ? WHERE id = ?",
                [String(userId), String(winnerId), duelId]);

            const wName = await getShortName(winnerId);
            const lName = await getShortName(loserId);

            const txt =
`⚔️ Дуэль завершена!
🏆 Победитель: ${clickable(winnerId, wName)}
❌ Проигравший: ${clickable(loserId, lName)}

💎 Победитель получает ${prize} монеток с дуэли с учётом комиссии 10%!`;

            await safeAnswer({ type: 'show_snackbar', text: String(winnerId) === String(userId) ? '🏆 Вы победили!' : '😢 Вы проиграли' });

            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: txt,
                    keyboard: Keyboard.builder().toString(),
                    conversation_message_id: context.conversationMessageId,
                    disable_mentions: 1
                });
            } catch (e) {}
            return;
        }

        // ===== /cmd — Мои ассоциации =====
        if (payload.cmd === 'cmd_my_aliases') {
            if (String(payload.author) !== String(userId)) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваши ассоциации' });
            }
            const rows = await dbAll("SELECT cmd, alias FROM cmd_aliases WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);

            let txt = `💬 Список изменённых команд.\n`;
            if (rows.length === 0) {
                txt += `\n📭 У вас пока нет ассоциаций.`;
            } else {
                txt += `🧬 Всего изменено: ${rows.length} команд\n\n`;
                for (let i = 0; i < rows.length; i++) {
                    txt += `[${i+1}] ${rows[i].cmd} - ${rows[i].alias}\n`;
                }
            }

            await safeAnswer({});
            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: txt,
                    keyboard: Keyboard.builder().toString(),
                    conversation_message_id: context.conversationMessageId,
                    disable_mentions: 1
                });
            } catch (e) {}
            return;
        }

        // ===== Репорт: Ответить =====
        if (payload.cmd === 'report_reply') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец' });

            const rid = parseInt(payload.id);
            const rep = await dbGet("SELECT * FROM reports WHERE id = ?", [rid]);
            if (!rep) return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт не найден' });
            if (rep.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт закрыт' });

            reportReplyStates.set(String(userId), rid);
            await safeAnswer({ type: 'show_snackbar', text: '✍️ Напишите ответ' });
            try {
                await vk.api.messages.send({
                    peer_id: peerId,
                    message: `✍️ Напишите ответ для игрока ${await getFullName(rep.reporter_id)} (репорт #${rid}):`,
                    random_id: 0
                });
            } catch (e) {}
            return;
        }

        // ===== Репорт: Спам =====
        if (payload.cmd === 'report_spam') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец' });

            const rid = parseInt(payload.id);
            const rep = await dbGet("SELECT * FROM reports WHERE id = ?", [rid]);
            if (!rep) return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт не найден' });
            if (rep.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт закрыт' });

            await dbRun("UPDATE reports SET status = 'spam' WHERE id = ?", [rid]);

            const sp = await dbGet("SELECT count FROM report_spam WHERE user_id = ?", [String(rep.reporter_id)]);
            const cnt = (sp ? sp.count : 0) + 1;
            await dbRun("REPLACE INTO report_spam (user_id, count) VALUES (?, ?)", [String(rep.reporter_id), cnt]);

            const spamText =
`❌ Ваш репорт отклонён как спам/флуд
Прошу вас в дальнейшем не флудить спамить с репортом при ${cnt}/3 спам вы рискуете получить блокировка бота.`;

            await safeAnswer({ type: 'show_snackbar', text: '🚫 Спам' });

            try {
                await vk.api.messages.send({
                    peer_id: ADMIN_ID,
                    message: `🚫 Репорт #${rid} от ${await getFullName(rep.reporter_id)} отклонён как спам. Предупреждение: ${cnt}/3.`,
                    random_id: 0
                });
            } catch (e) {}

            try {
                await vk.api.messages.send({ peer_id: Number(rep.reporter_id), message: spamText, random_id: 0 });
            } catch (e) {}

            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: `🚫 Репорт #${rid} отклонён как спам.`,
                    keyboard: Keyboard.builder().toString(),
                    conversation_message_id: context.conversationMessageId
                });
            } catch (e) {}
            return;
        }

        // ===== Разбанить =====
        if (payload.cmd === 'ban_unban') {
            const targetId = parseInt(payload.user_id);
            const lvl = await hasLevel(userId, peerId, 3);
            if (!lvl) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно прав (нужен уровень 3+)' });

            await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Разбанен' });

            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: `✅ Игрок ${await getFullName(targetId)} разбанен.`,
                    keyboard: Keyboard.builder().toString(),
                    conversation_message_id: context.conversationMessageId,
                    disable_mentions: 1
                });
            } catch (e) {}
            return;
        }

        // ===== Очистить бан =====
        if (payload.cmd === 'ban_clear') {
            const targetId = parseInt(payload.user_id);
            const lvl = await hasLevel(userId, peerId, 2);
            if (!lvl) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно прав (нужен уровень 2+)' });

            const b = await dbGet("SELECT cmd_msg_id, cmd_cmid, bot_msg_id FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
            await deletePair(peerId, b?.cmd_msg_id, b?.cmd_cmid, b?.bot_msg_id, context.conversationMessageId);
            await safeAnswer({ type: 'show_snackbar', text: '🗑 Очищено' });
            return;
        }

        // ===== Снять варн =====
        if (payload.cmd === 'warn_remove') {
            const warnId = parseInt(payload.warn_id);
            const targetId = parseInt(payload.user_id);
            const lvl = await hasLevel(userId, peerId, 2);
            if (!lvl) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно прав (нужен уровень 2+)' });

            const w = await dbGet("SELECT * FROM warns WHERE id = ? AND active = 1", [warnId]);
            if (!w) return await safeAnswer({ type: 'show_snackbar', text: '❌ Варн уже снят' });

            await dbRun("UPDATE warns SET active = 0 WHERE id = ?", [warnId]);
            const cnt = await getActiveWarnCount(targetId, peerId);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Варн снят' });

            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: `✅ Варн снят пользователю ${await getFullName(targetId)}\nОсталось предупреждений: ${cnt}/3`,
                    keyboard: Keyboard.builder().toString(),
                    conversation_message_id: context.conversationMessageId,
                    disable_mentions: 1
                });
            } catch (e) {}
            return;
        }

        // ===== Очистить варн =====
        if (payload.cmd === 'warn_clear') {
            const warnId = parseInt(payload.warn_id);
            const lvl = await hasLevel(userId, peerId, 2);
            if (!lvl) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно прав (нужен уровень 2+)' });

            const w = await dbGet("SELECT cmd_msg_id, cmd_cmid, bot_msg_id FROM warns WHERE id = ?", [warnId]);
            await dbRun("UPDATE warns SET active = 0 WHERE id = ?", [warnId]);
            await deletePair(peerId, w?.cmd_msg_id, w?.cmd_cmid, w?.bot_msg_id, context.conversationMessageId);
            await safeAnswer({ type: 'show_snackbar', text: '🗑 Очищено' });
            return;
        }

        if (payload.cmd === 'none') return await safeAnswer({});
        await safeAnswer({});

    } catch (e) {
        console.error("message_event error:", e);
        await safeAnswer({ type: 'show_snackbar', text: '⚠️ Ошибка' });
    }
});

// ==================== ВХОД ПОЛЬЗОВАТЕЛЯ (ФИКС: 2 события + автокик) ====================
async function handleInvite(context) {
    if (context.memberId > 0) {
        const ban = await dbGet("SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
        if (ban) {
            if (ban.until !== 0 && Date.now() > ban.until) {
                await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
            } else {
                const timeStr = banTimeStr(ban.until);
                const reasonStr = ban.reason || "Причина не указана";

                try {
                    await vk.api.messages.send({
                        peer_id: context.peerId,
                        message: `🚫 Игрок ${await getFullName(context.memberId)} исключён из беседы, так как имеет блокировку в беседе ${timeStr}.\nПричина: ${reasonStr}`,
                        random_id: 0, disable_mentions: 1
                    });
                } catch (e) {}

                await kickUser(context.peerId, context.memberId);
                return;
            }
        }
    }

    if (String(context.memberId) === String(-GROUP_ID)) {
        let isAdmin = false;
        try {
            const members = await vk.api.messages.getConversationMembers({ peer_id: context.peerId });
            const bot = members.items.find(m => m.member_id == -GROUP_ID || m.member_id == GROUP_ID);
            isAdmin = bot && bot.is_admin;
        } catch (e) {}

        const msg = isAdmin
            ? "⭐ Привет! Я Chat Manager — чат-менеджер.\nПрава администратора выданы.\nНапишите /help для списка команд."
            : "⭐ Привет! Я Chat Manager — чат-менеджер.\nВыдайте мне права администратора, чтобы я мог модерировать беседу.\nНапишите /help для списка команд.";

        try {
            await vk.api.messages.send({
                peer_id: context.peerId,
                message: msg,
                random_id: 0,
                group_id: GROUP_ID,
                disable_mentions: 1
            });
        } catch (e) {}
    }
}

vk.updates.on('chat_invite_user', handleInvite);
vk.updates.on('chat_invite_user_by_link', handleInvite);

// ==================== ПОДКЛЮЧЕНИЕ РОУТЕРА ====================
vk.updates.on('message_new', mainRouter);

// ==================== ПЕРИОДИЧЕСКАЯ ПРОВЕРКА БАНОВ ====================
async function enforceBans() {
    try {
        const bans = await dbAll("SELECT user_id, peer_id, until FROM chat_bans");
        for (const b of bans) {
            if (b.until !== 0 && Date.now() > b.until) {
                await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [b.user_id, b.peer_id]);
                continue;
            }
            try {
                const members = await vk.api.messages.getConversationMembers({ peer_id: Number(b.peer_id) });
                const still = members.items.find(m => m.member_id == b.user_id);
                if (still) {
                    await kickUser(Number(b.peer_id), Number(b.user_id));
                }
            } catch (e) {}
        }
    } catch (e) { console.error("enforceBans:", e); }
}

async function cleanupExpired() {
    try {
        const now = Date.now();
        await dbRun("DELETE FROM chat_bans WHERE until > 0 AND until < ?", [now]);
        await dbRun("DELETE FROM mutes WHERE mute_until < ?", [now]);
        await dbRun("UPDATE duels SET status = 'expired' WHERE status = 'active' AND created_at < ?", [now - 3600000]);
    } catch (e) {}
}

setInterval(() => {
    enforceBans().catch(() => {});
    cleanupExpired().catch(() => {});
}, 60000);

process.on('unhandledRejection', (err) => console.error('UNHANDLED:', err));
process.on('uncaughtException', (err) => console.error('UNCAUGHT:', err));

console.log("ЧАСТЬ 4 ЗАГРУЖЕНА");

// ==================== ЗАПУСК ====================
console.log("=========================================");
console.log("⭐ ЗАПУСК CHAT MANAGER v3.0...");
console.log("=========================================");

vk.updates.startPolling().then(() => {
    console.log("✅ БОТ ЗАПУЩЕН");
}).catch(err => {
    console.error("❌ ОШИБКА СТАРТА:", err);
});

// ==================== КОНЕЦ ФАЙЛА ====================
