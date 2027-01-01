// ==================== STAR MANAGER — ЧАТ-МЕНЕДЖЕР (v1.3) ====================
// ЧАСТЬ 1/3 — конфиг, БД, утилиты, права, HELP-тексты

const { VK, Keyboard } = require('vk-io');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

console.log("ВЕРСИЯ NODE.JS:", process.version);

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
const reportReplyStates = new Map();
const reportSpamWarns = new Map();
const banNotifyCache = new Map();

// ==================== БД ====================
async function initDB() {
    await dbRun(`CREATE TABLE IF NOT EXISTS users (user_id TEXT PRIMARY KEY, reg_date TEXT, stats_msgs INTEGER DEFAULT 0)`);
    await dbRun(`CREATE TABLE IF NOT EXISTS chat_messages (peer_id TEXT, user_id TEXT, count INTEGER DEFAULT 0, PRIMARY KEY (peer_id, user_id))`);
    await dbRun(`CREATE TABLE IF NOT EXISTS chat_bans (user_id TEXT, peer_id TEXT, reason TEXT, until INTEGER DEFAULT 0, cmd_msg_id INTEGER DEFAULT 0, cmd_cmid INTEGER DEFAULT 0, bot_msg_id INTEGER DEFAULT 0, PRIMARY KEY (user_id, peer_id))`);
    await dbRun(`CREATE TABLE IF NOT EXISTS mutes (user_id TEXT, peer_id TEXT, mute_until INTEGER, reason TEXT, PRIMARY KEY (user_id, peer_id))`);
    await dbRun(`CREATE TABLE IF NOT EXISTS warns (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, peer_id TEXT, admin_id TEXT, reason TEXT, created_at INTEGER, active INTEGER DEFAULT 1, cmd_msg_id INTEGER DEFAULT 0, cmd_cmid INTEGER DEFAULT 0, bot_msg_id INTEGER DEFAULT 0)`);
    await dbRun(`CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, reporter_id TEXT, chat_id TEXT, text TEXT, status TEXT DEFAULT 'pending', created_at INTEGER)`);
    await dbRun(`CREATE TABLE IF NOT EXISTS staff (user_id TEXT, peer_id TEXT, level INTEGER DEFAULT 0, PRIMARY KEY (user_id, peer_id))`);
    await dbRun(`CREATE TABLE IF NOT EXISTS settings (peer_id TEXT PRIMARY KEY, rules TEXT)`);
    await dbRun(`CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`);

    try { await dbRun(`ALTER TABLE chat_bans ADD COLUMN cmd_cmid INTEGER DEFAULT 0`); } catch(e) {}
    try { await dbRun(`ALTER TABLE chat_bans ADD COLUMN cmd_msg_id INTEGER DEFAULT 0`); } catch(e) {}
    try { await dbRun(`ALTER TABLE chat_bans ADD COLUMN bot_msg_id INTEGER DEFAULT 0`); } catch(e) {}
    try { await dbRun(`ALTER TABLE warns ADD COLUMN cmd_cmid INTEGER DEFAULT 0`); } catch(e) {}
    try { await dbRun(`ALTER TABLE warns ADD COLUMN cmd_msg_id INTEGER DEFAULT 0`); } catch(e) {}
    try { await dbRun(`ALTER TABLE warns ADD COLUMN bot_msg_id INTEGER DEFAULT 0`); } catch(e) {}

    await dbRun(`UPDATE reports SET status = 'closed' WHERE status = 'pending' AND created_at < ?`, [Date.now() - 86400000]);

    console.log("БД chat.db ГОТОВА (v1.3)");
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

function formatTimeLeft(ms) {
    if (ms < 0) ms = 0;
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor((s%3600)/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
}

// ФИКС: время по МСК (Europe/Moscow), независимо от TZ сервера
function formatMSK(ts) {
    const d = new Date(Number(ts));
    try {
        const parts = new Intl.DateTimeFormat('ru-RU', {
            timeZone: 'Europe/Moscow',
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit'
        }).formatToParts(d);
        const get = (t) => parts.find(p => p.type === t)?.value || '';
        return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}:${get('minute')}`;
    } catch (e) {
        return d.toLocaleString('ru-RU');
    }
}

function parseDuration(str) {
    if (!str) return 0;
    const m = String(str).toLowerCase().match(/^(\d+)([mhdмчд])$/);
    if (!m) return 0;
    const val = parseInt(m[1]);
    const unit = m[2];
    if (unit === 'm' || unit === 'м') return val * 60 * 1000;
    if (unit === 'h' || unit === 'ч') return val * 60 * 60 * 1000;
    if (unit === 'd' || unit === 'д') return val * 24 * 60 * 60 * 1000;
    return 0;
}

function banTimeStr(until) {
    if (!until || until === 0) return "навсегда";
    const left = until - Date.now();
    if (left <= 0) return "навсегда";
    return `на ${Math.ceil(left / 86400000)} дн.`;
}

// ==================== ПРАВА ====================
const LEVEL_NAMES = {
    0: 'Пользователь', 1: 'Следующий', 2: 'Модератор',
    3: 'Старший модератор', 4: 'Администратор', 5: 'Спец администратор',
    6: 'Руководитель', 7: 'Владелец', 8: 'Premium'
};

async function isVkChatAdmin(userId, peerId) {
    try {
        const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
        const m = members.items.find(x => x.member_id == userId);
        return !!(m && (m.is_admin || m.is_owner));
    } catch (e) { return false; }
}

async function getUserLevel(userId, peerId, isVkAdmin = false) {
    const uid = String(userId);
    if (Number(userId) === ADMIN_ID) return 7;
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
    const isVkAdm = await isVkChatAdmin(userId, peerId);
    const lvl = await getUserLevel(userId, peerId, isVkAdm);
    return lvl >= minLevel ? lvl : 0;
}

// ==================== HELP ТЕКСТЫ (КАК НА СКРИНАХ, БЕЗ ССЫЛКИ) ====================
const HELP_PAGES = {
    0: `⭐ Команды пользователя\n\n/id - Краткая информация пользователя.\n/stats - Статистика пользователя.\n/top - Топ активных пользователей.\n/q - Выйти из беседы.\n/premium - Информация о Premium.\n/bonus - Ежедневный бонус.\n/transfer - Передать монетки другому пользователю.\n/duel - Дуэль с пользователями.\n/cmd - Изменения названия команд.\n/chatid - Узнать ID беседы.\n/chats - Топ чатов.\n/guess - Угадать число.\n/rep - Изменить репутацию пользователя.\n/report (в личные сообщения) - Обратится в поддержку.\n/rps - Игра камень, ножницы, бумага.\n/shop - Магазин обмена Star-монеток.\n/rules - Правила беседы.`,
    1: `⭐ Команды следующего\n\n/kick - Исключить пользователя.\n/mute - Заблокировать чат пользователю.\n/warn - Выдать предупреждение пользователю.\n/punish - Меню быстрых действий с пользователем.\n/clear - Очистить сообщение.\n/staff - Список администраторов беседы.\n/olist - пользователи онлайн.\n/getnick - Узнать пользователя по никнейму.\n/snick - Установить никнейм.\n/rnick - Удалить никнейм.\n/nlist - Список пользователей с никнеймами.\n/check - История наказаний пользователя.\n/scan - Сканировать ссылки на наличие вирусов.\n/invited - Количество приглашенных участников.\n/gnick - Просмотреть никнейм пользователя.`,
    2: `⭐ Команды модератора\n\n/unmute - Снять блокировку чата.\n/unwarn - Снять предупреждение.\n/mutelist - Список пользователей с блокировкой чата.\n/warnlist - Список пользователей с предупреждениями.\n/setaccess - Выдать уровень прав пользователю.\n/delaccess - Снять уровень прав пользователю.`,
    3: `⭐ Команды старшего модератора\n\n/ban - Заблокировать пользователя.\n/unban - Разблокировать пользователя.\n/kickmenu - Меню исключения пользователей.\n/banlist - Список заблокированных пользователей.\n/timeout [срок] - Режим тишины, можно на время (/timeout 15м).\n/zov - Вызвать всех участников беседы.\n/inactive - Исключить неактивных пользователей.\n/logs - Просмотреть логи пользователя.`,
    4: `⭐ Команды администратора\n\n/gkick - Глобально исключить пользователя.\n/gban - Глобально заблокировать пользователя.\n/gunban - Глобально разблокировать пользователя.\n/gmute - Глобально ограничить чат пользователя.\n/gunmute - Глобально снять ограничение чата пользователю.\n/gwarn - Глобально выдать варн пользователю.\n/gunwarn - Глобально снять варн пользователю.\n/gsnick - Глобально установить никнейм пользователю.\n/grnick - Глобально удалить никнейм пользователю.\n/gzov - Глобально вызвать всех участников беседы.`,
    5: `⭐ Команды спец администратора\n\n/skick - Исключить пользователя в группе бесед.\n/sban - Заблокировать пользователя в группе бесед.\n/sunban - Разблокировать пользователя в группе бесед.\n/ssnick - Установить никнейм пользователю в группе бесед.\n/srnick - Удалить никнейм пользователю в группе бесед,\n/szov - Вызвать участников в группе бесед.\n/chat - Информация о чате.\n/antitag - Запретить упоминание пользователя.\n/pin [срок] - Закрепить сообщение навсегда или на время (30м, 2ч, 3д).\n/unpin - Открепить сообщение.`,
    6: `⭐ Команды руководителя\n\n/demote - Расформировать беседу.\n/gsetaccess - Выдать уровень прав пользователю глобально.\n/resetnick - удалить ники всех пользователей беседы.\n/resetaccess - удалить уровень прав всем пользователям беседы.\n/gdelaccess - Снять уровень прав пользователю глобально.\n/ssetaccess - Выдать уровень прав пользователю в группе бесед.\n/sdelaccess - Снять уровень прав пользователю в группе бесед.\n/notif - Настройка напоминаний в беседе.\n/purge - очищает беседу от ненужной информации.\n/rename - Изменить название беседы.\n/setrules - Установить правила беседы (ответом на сообщение).\n/delrules - Удалить правила беседы.\n/raid - Борьба со сливом беседы или массовыми приглашениями участников.`,
    7: `⭐ Команды владельца\n\n/createlevel - Создать пользовательский уровень прав\n/levelmenu - Пользовательские уровни прав\n/setlevel - Выдать пользовательский уровень прав\n/dellevel - Снять пользовательский уровень прав\n/mygroups - Список созданных групп.\n/creategroup - Создать группу бесед.\n/delgroup - Удалить группу бесед.\n/async - Привязать беседу к глобальным беседам.\n/bind - Привязать беседу к группе бесед.\n/unbind - Отвязать беседу из группы бесед.\n/delasync - Отвязать беседу от глобальных бесед.\n/filter - Настройки фильтра слов.\n/filteradd - Добавить слово в фильтр.\n/filterdel - Удалить слово из фильтра.\n/listasync - Список глобальных бесед\n/giveowner - Передать права владельца.\n/settings - Настройки беседы.\n/import - Импортировать настройки из других бесед.\n/bindlist - Список привязанных к указанной группе бесед.`,
    8: `⭐ Команды Premium\n\n/premium - Информация о Premium.\n/bonus - Ежедневный бонус.\n/transfer - Передать монетки другому пользователю.`
};

function buildHelpKeyboard(activeLevel = 0) {
    const kb = Keyboard.builder().inline();
    for (let i = 0; i <= 7; i++) {
        kb.callbackButton({
            label: `Уровень ${i}`,
            payload: { cmd: 'help_level', level: String(i) },
            color: Number(activeLevel) === i ? Keyboard.POSITIVE_COLOR : Keyboard.SECONDARY_COLOR
        });
        if (i % 2 === 1) kb.row();
    }
    kb.callbackButton({
        label: 'Premium',
        payload: { cmd: 'help_level', level: '8' },
        color: Number(activeLevel) === 8 ? Keyboard.POSITIVE_COLOR : Keyboard.SECONDARY_COLOR
    });
    return kb.toString();
}

console.log("ЧАСТЬ 1 ЗАГРУЖЕНА");
// ==================== STAR MANAGER — ЧАСТЬ 2/3 (mainHandler) ====================

// ---- Алиасы русских команд ----
const CMD_ALIASES = {
    'хелп': 'help', 'помощь': 'help', 'команды': 'help', 'начать': 'help',
    'ид': 'id', 'чатид': 'chatid', 'статистика': 'stats', 'статы': 'stats',
    'топ': 'top', 'правила': 'rules', 'репорт': 'report', 'жалоба': 'report',
    'стафф': 'staff', 'персонал': 'staff', 'очистить': 'clear',
    'кик': 'kick', 'бан': 'ban', 'разбан': 'unban', 'мут': 'mute', 'размут': 'unmute',
    'варн': 'warn', 'пред': 'warn', 'снятьварн': 'unwarn', 'снятьпред': 'unwarn',
    'варнлист': 'warnlist', 'банлист': 'banlist', 'мутлист': 'mutelist',
    'выдатьправа': 'setaccess', 'снятьправа': 'delaccess',
    'таймаут': 'timeout', 'логи': 'logs', 'зов': 'zov',
    'закрепить': 'pin', 'открепить': 'unpin', 'переименовать': 'rename',
    'правилабеседы': 'setrules', 'удалитьправила': 'delrules'
};

// ---- Безопасное удаление сообщения ----
async function deleteChatMessage(peerId, message) {
    let deleted = false;
    if (message.conversationMessageId) {
        try {
            await vk.api.messages.delete({ peer_id: peerId, cmids: [message.conversationMessageId], delete_for_all: 1 });
            deleted = true;
        } catch (e) {}
    }
    if (!deleted && message.id) {
        try {
            await vk.api.messages.delete({ message_ids: [message.id], delete_for_all: 1 });
            deleted = true;
        } catch (e) {}
    }
    if (!deleted) {
        console.log(`[DELETE FAIL] peer=${peerId} cmid=${message.conversationMessageId} id=${message.id}`);
    }
    return deleted;
}

async function resolveTarget(message, parts, skipWords = 1) {
    if (message.hasReplyMessage) return message.replyMessage.senderId;
    const rest = parts.slice(skipWords).join(' ').trim();
    if (!rest) return null;

    let m = rest.match(/\[id(\d+)\|/i);
    if (m) return parseInt(m[1]);

    m = rest.match(/@id(\d+)/i);
    if (m) return parseInt(m[1]);

    m = rest.match(/@([a-zA-Z0-9._]+)/i);
    if (m) {
        try {
            const r = await vk.api.utils.resolveScreenName({ screen_name: m[1] });
            if (r && r.type === 'user') return r.object_id;
        } catch(e) {}
    }

    m = rest.match(/\b(\d{5,})\b/);
    if (m) return parseInt(m[1]);

    return null;
}

async function getActiveWarnCount(userId, peerId) {
    const r = await dbGet(
        "SELECT COUNT(*) as c FROM warns WHERE user_id = ? AND peer_id = ? AND active = 1",
        [String(userId), String(peerId)]
    );
    return r ? r.c : 0;
}

// ==================== ГЛАВНЫЙ ОБРАБОТЧИК ====================
const mainHandler = async (message) => {
    if (message.isOutbox || message.senderId < 0) return;

    const userId = message.senderId;
    const peerId = message.peerId;
    const isLs = (peerId === userId);
    const isChat = !isLs;
    const text = message.text ? message.text.trim() : '';

    try {
        // ---- Проверка бана в беседе ----
        if (isChat && userId !== ADMIN_ID) {
            const ban = await dbGet("SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
            if (ban) {
                if (ban.until !== 0 && Date.now() > ban.until) {
                    await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
                } else {
                    for (let i = 0; i < 5; i++) {
                        try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: userId, group_id: GROUP_ID }); break; }
                        catch (e) { await new Promise(r => setTimeout(r, 500)); }
                    }
                    return;
                }
            }
        }

        // ---- Проверка мута: удаляем сообщения ----
        if (isChat && userId !== ADMIN_ID) {
            const mute = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
            if (mute) {
                if (Date.now() < mute.mute_until) {
                    await deleteChatMessage(peerId, message);
                    return;
                } else {
                    await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
                }
            }
        }

        // ---- Проверка таймаута (режим тишины) ----
        if (isChat && userId !== ADMIN_ID) {
            const toRow = await dbGet("SELECT v FROM meta WHERE k = ?", [`timeout_${peerId}`]);
            if (toRow && Number(toRow.v) > Date.now()) {
                const lvl = await getUserLevel(userId, peerId, false);
                if (lvl < 3) {
                    await deleteChatMessage(peerId, message);
                    return;
                }
            }
        }

        // ---- Счётчик сообщений ----
        if (isChat) {
            const ex = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            if (ex) await dbRun("UPDATE chat_messages SET count = count + 1 WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            else await dbRun("INSERT INTO chat_messages (peer_id, user_id, count) VALUES (?, ?, 1)", [String(peerId), String(userId)]);

            const u = await dbGet("SELECT user_id FROM users WHERE user_id = ?", [String(userId)]);
            if (u) await dbRun("UPDATE users SET stats_msgs = stats_msgs + 1 WHERE user_id = ?", [String(userId)]);
            else await dbRun("INSERT INTO users (user_id, reg_date, stats_msgs) VALUES (?, ?, 1)", [String(userId), new Date().toLocaleDateString('ru-RU')]);
        }

        // ---- Если не команда — выходим ----
        if (!text.startsWith('/')) return;

        const cleanText = text.replace(/^\//, '').trim().toLowerCase();
        const parts = cleanText.split(/\s+/);
        let cmd = parts[0];

        if (CMD_ALIASES[cmd]) cmd = CMD_ALIASES[cmd];

        const replyP = { disable_mentions: 1 };

        // ===== /help =====
        if (cmd === 'help') {
            const kb = buildHelpKeyboard(0);
            return await message.reply({
                message: HELP_PAGES[0],
                keyboard: kb,
                disable_mentions: 1
            });
        }

        // ===== /id =====
        if (cmd === 'id') {
            let targetId = userId;
            if (message.hasReplyMessage) targetId = message.replyMessage.senderId;
            else if (parts[1]) {
                const r = await resolveTarget(message, parts, 1);
                if (r) targetId = r;
            }

            const u = await dbGet("SELECT reg_date, stats_msgs FROM users WHERE user_id = ?", [String(targetId)]);
            const reg = u ? (u.reg_date || '—') : '—';
            const msgs = u ? (u.stats_msgs || 0) : 0;

            return await message.reply({
                message: `👤 Информация о пользователе\n\n${await getFullName(targetId)}\n🆔 ID: ${targetId}\n📅 Регистрация: ${reg}\n💬 Сообщений: ${msgs}`,
                disable_mentions: 1
            });
        }

        // ===== /chatid =====
        if (cmd === 'chatid') {
            return await message.reply(`🆔 ID этой беседы: ${peerId}`, replyP);
        }

        // ===== /stats (варны X/3, время МСК) =====
        if (cmd === 'stats') {
            let targetId = userId;
            if (message.hasReplyMessage) targetId = message.replyMessage.senderId;

            const chatCnt = isChat
                ? await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(targetId)])
                : null;

            const u = await dbGet("SELECT stats_msgs FROM users WHERE user_id = ?", [String(targetId)]);
            const warns = await dbGet("SELECT COUNT(*) as c FROM warns WHERE user_id = ? AND peer_id = ? AND active = 1", [String(targetId), String(peerId)]);
            const banned = await dbGet("SELECT until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
            const muted = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);

            let banStr = 'Нет';
            if (banned) banStr = banned.until === 0 ? 'Навсегда' : `До ${formatMSK(banned.until)} (МСК)`;

            let muteStr = 'Нет';
            if (muted && muted.mute_until > Date.now()) {
                muteStr = `До ${formatMSK(muted.mute_until)} (МСК) | ${formatTimeLeft(muted.mute_until - Date.now())}`;
            }

            return await message.reply({
                message: `📊 Статистика\n👤 ${await getFullName(targetId)}\n\n💬 Сообщений в беседе: ${chatCnt ? chatCnt.count : 0}\n🌍 Всего сообщений: ${u ? (u.stats_msgs || 0) : 0}\n⚠️ Варнов: ${warns ? warns.c : 0}/3\n🚫 Бан: ${banStr}\n🔇 Мут: ${muteStr}`,
                disable_mentions: 1
            });
        }

        // ===== /top =====
        if (cmd === 'top') {
            const emojis = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];

            if (isChat) {
                const rows = await dbAll(
                    "SELECT user_id, count FROM chat_messages WHERE peer_id = ? ORDER BY count DESC LIMIT 10",
                    [String(peerId)]
                );
                if (rows.length === 0) return await message.reply("📊 Топ беседы пуст.", replyP);

                let out = `🏆 ТОП 10 АКТИВНЫХ В БЕСЕДЕ\n\n`;
                for (let i = 0; i < rows.length; i++) {
                    out += `${emojis[i]} ${await getFullName(rows[i].user_id)} — ${rows[i].count} сообщ.\n`;
                }
                return await message.reply(out, replyP);
            } else {
                const rows = await dbAll("SELECT user_id, stats_msgs FROM users ORDER BY stats_msgs DESC LIMIT 10");
                if (rows.length === 0) return await message.reply("📊 Глобальный топ пуст.", replyP);

                let out = `🏆 ГЛОБАЛЬНЫЙ ТОП 10\n\n`;
                for (let i = 0; i < rows.length; i++) {
                    out += `${emojis[i]} ${await getFullName(rows[i].user_id)} — ${rows[i].stats_msgs} сообщ.\n`;
                }
                return await message.reply(out, replyP);
            }
        }

        // ===== /rules =====
        if (cmd === 'rules') {
            if (!isChat) return await message.reply("❌ Команда только для беседы.", replyP);
            const s = await dbGet("SELECT rules FROM settings WHERE peer_id = ?", [String(peerId)]);
            if (!s || !s.rules) return await message.reply("📜 Правила беседы не установлены.", replyP);
            return await message.reply(`📜 ПРАВИЛА БЕСЕДЫ\n\n${s.rules}`, replyP);
        }

        // ===== /report (ФИКС) =====
        if (cmd === 'report') {
            const reasonText = parts.slice(1).join(' ').trim();
            if (!reasonText) return await message.reply("❌ Формат: /report [текст жалобы]\nПример: /report Нарушение правил", replyP);

            await dbRun("UPDATE reports SET status = 'closed' WHERE status = 'pending' AND created_at < ?", [Date.now() - 86400000]);

            const pr = await dbGet("SELECT id FROM reports WHERE reporter_id = ? AND status = 'pending'", [String(userId)]);
            if (pr) return await message.reply("❌ У вас уже есть активный репорт. Ожидайте ответа.", replyP);

            const r = await dbRun(
                "INSERT INTO reports (reporter_id, chat_id, text, status, created_at) VALUES (?, ?, ?, 'pending', ?)",
                [String(userId), String(peerId), reasonText, Date.now()]
            );
            const repId = r.lastID;

            try {
                const kb = Keyboard.builder().inline()
                    .callbackButton({ label: '✍️ Ответить', payload: { cmd: 'report_reply', id: String(repId) }, color: Keyboard.PRIMARY_COLOR })
                    .callbackButton({ label: '🚫 Спам', payload: { cmd: 'report_spam', id: String(repId) }, color: Keyboard.NEGATIVE_COLOR })
                    .callbackButton({ label: '✅ Закрыть', payload: { cmd: 'report_close', id: String(repId) }, color: Keyboard.POSITIVE_COLOR });

                await vk.api.messages.send({
                    peer_id: ADMIN_ID,
                    message: `📩 НОВЫЙ РЕПОРТ #${repId}\nОт: ${await getFullName(userId)}\nЧат: ${peerId}\nВремя: ${formatMSK(Date.now())} (МСК)\n\n${reasonText}`,
                    keyboard: kb.toString(),
                    random_id: 0
                });
                return await message.reply(`✅ Репорт #${repId} отправлен администрации.`, replyP);
            } catch (e) {
                console.error("[REPORT SEND ERROR]", e);
                await dbRun("DELETE FROM reports WHERE id = ?", [repId]);
                return await message.reply("❌ Не удалось отправить репорт. Попробуйте позже.", replyP);
            }
        }

        // ===== /staff =====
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
                for (const s of staffRows) {
                    out += `• ${await getFullName(s.user_id)} — ${LEVEL_NAMES[s.level] || `Уровень ${s.level}`}\n`;
                }
            }

            return await message.reply(out, replyP);
        }

        // ===== /clear =====
        if (cmd === 'clear') {
            if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение, которое нужно очистить.", replyP);
            const lvl = await hasLevel(userId, peerId, 1);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 1+).", replyP);

            try {
                await vk.api.messages.delete({ peer_id: peerId, cmids: [message.replyMessage.conversationMessageId], delete_for_all: 1 });
            } catch (e) {
                try { await vk.api.messages.delete({ message_ids: [message.replyMessage.id], delete_for_all: 1 }); } catch (e2) {}
            }
            return;
        }

        // ===== /kick =====
        if (cmd === 'kick') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 1);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 1+).", replyP);

            const targetId = await resolveTarget(message, parts, 1);
            if (!targetId) return await message.reply("❌ Укажите пользователя: /kick @user [причина].", replyP);
            if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя кикнуть владельца.", replyP);
            if (targetId < 0) return await message.reply("❌ Нельзя кикнуть сообщество/бота.", replyP);

            const targetLvl = await getUserLevel(targetId, peerId, false);
            if (targetLvl >= lvl) return await message.reply("❌ Нельзя кикнуть пользователя с равным или высшим уровнем.", replyP);

            const reason = parts.slice(1).join(' ').replace(/@\S+|\[id\d+\|[^\]]+\]|@id\d+/g, '').trim() || "Причина не указана";

            let kicked = false;
            for (let i = 0; i < 5; i++) {
                try {
                    await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID });
                    kicked = true; break;
                } catch (e) { await new Promise(r => setTimeout(r, 700)); }
            }
            if (!kicked) return await message.reply("❌ Не удалось исключить (проверьте, что бот — админ беседы).", replyP);

            return await message.reply(`🚫 Игрок ${await getFullName(targetId)} исключён из беседы.\nПричина: ${reason}`, replyP);
        }

        // ===== /ban =====
        if (cmd === 'ban') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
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

            let kicked = false;
            for (let i = 0; i < 5; i++) {
                try {
                    await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID });
                    kicked = true; break;
                } catch (e) { await new Promise(r => setTimeout(r, 800)); }
            }

            const daysStr = days > 0 ? `на ${days} дн.` : "навсегда";

            const kb = Keyboard.builder().inline()
                .callbackButton({ label: '🔓 Разбанить', payload: { cmd: 'ban_unban', user_id: String(targetId) }, color: Keyboard.POSITIVE_COLOR })
                .callbackButton({ label: '🗑 Очистить', payload: { cmd: 'ban_clear', user_id: String(targetId), cmd_msg_id: String(message.id || 0), cmd_cmid: String(message.conversationMessageId || 0) }, color: Keyboard.NEGATIVE_COLOR });

            let botMsgId = 0;
            try {
                const sendRes = await vk.api.messages.send({
                    peer_id: peerId,
                    message: `🚫 Игрок ${await getFullName(targetId)} забанен ${daysStr}.\nПричина: ${reason}${kicked ? '' : '\n\n⚠️ Не удалось исключить (проверьте права бота)'}`,
                    keyboard: kb.toString(),
                    random_id: 0,
                    disable_mentions: 1
                });
                botMsgId = Array.isArray(sendRes) ? sendRes[0] : (sendRes && sendRes.id ? sendRes.id : 0);
            } catch (e) {}

            if (botMsgId) {
                await dbRun("UPDATE chat_bans SET bot_msg_id = ? WHERE user_id = ? AND peer_id = ?", [String(botMsgId), String(targetId), String(peerId)]);
            }
            return;
        }

        // ===== /unban =====
        if (cmd === 'unban') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 3);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

            const targetId = await resolveTarget(message, parts, 1);
            if (!targetId) return await message.reply("❌ Укажите пользователя: /unban @user.", replyP);

            const b = await dbGet("SELECT user_id FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
            if (!b) return await message.reply("❌ Пользователь не в бан-листе беседы.", replyP);

            await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
            return await message.reply(`✅ Игрок ${await getFullName(targetId)} разбанен в беседе.`, replyP);
        }

        // ===== /mute =====
        if (cmd === 'mute') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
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

            await dbRun(
                "REPLACE INTO mutes (user_id, peer_id, mute_until, reason) VALUES (?, ?, ?, ?)",
                [String(targetId), String(peerId), muteUntil, reason]
            );

            try {
                await vk.api.messages.changeConversationMemberRestrictions({
                    group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'ro', for: mins * 60
                });
            } catch(e) {}

            return await message.reply(`🔇 Игрок ${await getFullName(targetId)} замучен на ${mins} мин.\nДо: ${formatMSK(muteUntil)} (МСК)\nПричина: ${reason}`, replyP);
        }

        // ===== /unmute =====
        if (cmd === 'unmute') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 2);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 2+).", replyP);

            const targetId = await resolveTarget(message, parts, 1);
            if (!targetId) return await message.reply("❌ Укажите пользователя: /unmute @user.", replyP);

            const m = await dbGet("SELECT user_id FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
            if (!m) return await message.reply("❌ У пользователя нет мута в этой беседе.", replyP);

            await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
            try {
                await vk.api.messages.changeConversationMemberRestrictions({
                    group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'none', for: 0
                });
            } catch(e) {}

            return await message.reply(`✅ С ${await getFullName(targetId)} снят мут.`, replyP);
        }

        // ===== /warn (ФИКС: X/3, авто-кик на 3-м) =====
        if (cmd === 'warn') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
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
                .callbackButton({ label: '🗑 Очистить', payload: { cmd: 'warn_clear', warn_id: String(warnId), user_id: String(targetId), cmd_msg_id: String(message.id || 0), cmd_cmid: String(message.conversationMessageId || 0) }, color: Keyboard.POSITIVE_COLOR });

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
                botMsgId = Array.isArray(sendRes) ? sendRes[0] : (sendRes && sendRes.id ? sendRes.id : 0);
            } catch (e) {
                try { await message.reply(warnMsg, replyP); } catch(e2) {}
            }

            if (botMsgId) {
                await dbRun("UPDATE warns SET bot_msg_id = ? WHERE id = ?", [String(botMsgId), warnId]);
            }

            // Авто-кик на 3/3
            if (warnCount >= 3) {
                for (let i = 0; i < 5; i++) {
                    try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); break; }
                    catch (e) { await new Promise(r => setTimeout(r, 700)); }
                }
                try {
                    await vk.api.messages.send({
                        peer_id: peerId,
                        message: `🚫 Игрок ${targetName} исключён из беседы (3/3 предупреждения).\nПричина: ${reason}`,
                        random_id: 0, disable_mentions: 1
                    });
                } catch(e) {}
            }

            return;
        }

        // ===== /unwarn =====
        if (cmd === 'unwarn') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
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

        // ===== /warnlist (X/3) =====
        if (cmd === 'warnlist') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 2);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 2+).", replyP);

            const rows = await dbAll("SELECT user_id, COUNT(*) as c FROM warns WHERE peer_id = ? AND active = 1 GROUP BY user_id ORDER BY c DESC", [String(peerId)]);
            if (rows.length === 0) return await message.reply("✅ Нет пользователей с предупреждениями.", replyP);

            let out = `⚠️ СПИСОК ПРЕДУПРЕЖДЕНИЙ\n\n`;
            for (const r of rows) out += `• ${await getFullName(r.user_id)} — ${r.c}/3\n`;
            return await message.reply(out, replyP);
        }

        // ===== /mutelist (ВРЕМЯ ПО МСК) =====
        if (cmd === 'mutelist') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 2);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 2+).", replyP);

            const rows = await dbAll("SELECT user_id, mute_until, reason FROM mutes WHERE peer_id = ? AND mute_until > ?", [String(peerId), Date.now()]);
            if (rows.length === 0) return await message.reply("✅ Нет замученных пользователей.", replyP);

            let out = `🔇 СПИСОК МУТОВ\n\n`;
            for (const r of rows) {
                out += `• ${await getFullName(r.user_id)} — до ${formatMSK(r.mute_until)} (МСК) | осталось ${formatTimeLeft(r.mute_until - Date.now())}\n`;
            }
            return await message.reply(out, replyP);
        }

        // ===== /banlist (ВРЕМЯ ПО МСК) =====
        if (cmd === 'banlist') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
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

        // ===== /setaccess =====
        if (cmd === 'setaccess') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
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

        // ===== /delaccess =====
        if (cmd === 'delaccess') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 4);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 4+).", replyP);

            const targetId = await resolveTarget(message, parts, 1);
            if (!targetId) return await message.reply("❌ Формат: /delaccess @user.", replyP);

            await dbRun("DELETE FROM staff WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
            return await message.reply(`✅ С ${await getFullName(targetId)} снят уровень доступа.`, replyP);
        }

        // ===== /timeout =====
        if (cmd === 'timeout') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 3);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

            const dur = parseDuration(parts[1]);
            if (!dur) return await message.reply("❌ Формат: /timeout [15m | 2h | 3d].", replyP);

            const until = Date.now() + dur;
            await dbRun("REPLACE INTO meta (k, v) VALUES (?, ?)", [`timeout_${peerId}`, String(until)]);
            return await message.reply(`⏳ Режим тишины включён до ${formatMSK(until)} (МСК).`, replyP);
        }

        // ===== /logs (ВРЕМЯ ПО МСК) =====
        if (cmd === 'logs') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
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

        // ===== /zov =====
        if (cmd === 'zov') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 3);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

            try {
                const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
                const tags = members.items.filter(m => m.member_id > 0).slice(0, 90).map(m => `@id${m.member_id}`).join(' ');
                await vk.api.messages.send({ peer_id: peerId, message: `📢 Внимание!\n${tags}`, random_id: 0 });
            } catch (e) { await message.reply("❌ Не удалось вызвать участников.", replyP); }
            return;
        }

        // ===== /pin =====
        if (cmd === 'pin') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 5);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 5+).", replyP);
            if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение, которое нужно закрепить.", replyP);

            try {
                await vk.api.messages.pin({ peer_id: peerId, conversation_message_id: message.replyMessage.conversationMessageId });
                return await message.reply("📌 Сообщение закреплено.", replyP);
            } catch (e) { return await message.reply("❌ Не удалось закрепить.", replyP); }
        }

        // ===== /unpin =====
        if (cmd === 'unpin') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 5);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 5+).", replyP);

            try {
                await vk.api.messages.unpin({ peer_id: peerId });
                return await message.reply("📌 Сообщение откреплено.", replyP);
            } catch (e) { return await message.reply("❌ Не удалось открепить.", replyP); }
        }

        // ===== /rename =====
        if (cmd === 'rename') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 6);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 6+).", replyP);

            const title = parts.slice(1).join(' ').trim();
            if (!title) return await message.reply("❌ Формат: /rename [новое название].", replyP);

            try {
                await vk.api.messages.editChat({ chat_id: peerId - 2000000000, title });
                return await message.reply(`✅ Название беседы изменено.`, replyP);
            } catch (e) { return await message.reply("❌ Не удалось изменить название.", replyP); }
        }

        // ===== /setrules =====
        if (cmd === 'setrules') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 6);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 6+).", replyP);

            let rules = parts.slice(1).join(' ').trim();
            if (message.hasReplyMessage && message.replyMessage.text) rules = message.replyMessage.text.trim();
            if (!rules) return await message.reply("❌ Укажите текст правил или ответьте на сообщение с правилами.", replyP);

            await dbRun("REPLACE INTO settings (peer_id, rules) VALUES (?, ?)", [String(peerId), rules]);
            return await message.reply("✅ Правила беседы установлены. Проверить: /rules", replyP);
        }

        // ===== /delrules =====
        if (cmd === 'delrules') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 6);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 6+).", replyP);

            await dbRun("DELETE FROM settings WHERE peer_id = ?", [String(peerId)]);
            return await message.reply("✅ Правила беседы удалены.", replyP);
        }

    } catch (e) {
        console.error("mainHandler error:", e);
    }
};

console.log("ЧАСТЬ 2 ЗАГРУЖЕНА");
// ==================== STAR MANAGER — ЧАСТЬ 3/3 (ФИНАЛ) ====================

// Надёжное удаление пары сообщений (команда + ответ бота)
async function deletePair(peerId, cmdMsgId, cmdCmid, botMsgId, botCmid) {
    const msgIds = [];
    if (cmdMsgId && Number(cmdMsgId) > 0) msgIds.push(Number(cmdMsgId));
    if (botMsgId && Number(botMsgId) > 0) msgIds.push(Number(botMsgId));

    const cmids = [];
    if (cmdCmid && Number(cmdCmid) > 0) cmids.push(Number(cmdCmid));
    if (botCmid && Number(botCmid) > 0) cmids.push(Number(botCmid));

    let ok = false;

    if (msgIds.length > 0) {
        try {
            await vk.api.messages.delete({ message_ids: msgIds, delete_for_all: 1 });
            ok = true;
        } catch (e) {}
    }

    if (!ok && cmids.length > 0) {
        try {
            await vk.api.messages.delete({ peer_id: peerId, cmids, delete_for_all: 1 });
            ok = true;
        } catch (e) {}
    }

    if (!ok) {
        for (const id of msgIds) {
            try { await vk.api.messages.delete({ message_ids: [id], delete_for_all: 1 }); } catch (e) {}
        }
        for (const cid of cmids) {
            try { await vk.api.messages.delete({ peer_id: peerId, cmids: [cid], delete_for_all: 1 }); } catch (e) {}
        }
    }

    return ok;
}

// ==================== ОБРАБОТКА КНОПОК ====================
vk.updates.on('message_event', async (context) => {
    let answered = false;
    const safeAnswer = async (params = {}) => {
        if (!answered) { answered = true; await context.answer(params).catch(() => {}); }
    };

    try {
        const payload = context.eventPayload;
        const userId = context.userId;
        const peerId = context.peerId;

        // ===== /help переключение уровней =====
        if (payload.cmd === 'help_level') {
            const lvl = String(payload.level || '0');
            const pageText = HELP_PAGES[lvl] || HELP_PAGES[0];
            const kb = buildHelpKeyboard(Number(lvl));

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

        // ===== Разбанить (кнопка на сообщении бана) =====
        if (payload.cmd === 'ban_unban') {
            const targetId = parseInt(payload.user_id);
            const lvl = await hasLevel(userId, peerId, 3);
            if (!lvl) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно прав (нужен уровень 3+)' });

            await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Игрок разбанен' });

            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: `✅ Игрок ${await getFullName(targetId)} разбанен в беседе.`,
                    keyboard: Keyboard.builder().toString(),
                    conversation_message_id: context.conversationMessageId,
                    disable_mentions: 1
                });
            } catch (e) {}
            return;
        }

        // ===== Очистить сообщения бана (команда /ban + ответ бота) =====
        if (payload.cmd === 'ban_clear') {
            const targetId = parseInt(payload.user_id);
            const lvl = await hasLevel(userId, peerId, 2);
            if (!lvl) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно прав (нужен уровень 2+)' });

            const b = await dbGet("SELECT cmd_msg_id, cmd_cmid, bot_msg_id FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);

            const cmdMsgId = b && b.cmd_msg_id ? b.cmd_msg_id : payload.cmd_msg_id;
            const cmdCmid = b && b.cmd_cmid ? b.cmd_cmid : payload.cmd_cmid;
            const botMsgId = b && b.bot_msg_id ? b.bot_msg_id : 0;
            const botCmid = context.conversationMessageId;

            await deletePair(peerId, cmdMsgId, cmdCmid, botMsgId, botCmid);
            await safeAnswer({ type: 'show_snackbar', text: '🗑 Сообщения очищены' });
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

        // ===== Очистить сообщения варна (команда /warn + ответ бота) =====
        if (payload.cmd === 'warn_clear') {
            const warnId = parseInt(payload.warn_id);
            const targetId = parseInt(payload.user_id);

            const lvl = await hasLevel(userId, peerId, 2);
            if (!lvl) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно прав (нужен уровень 2+)' });

            const w = await dbGet("SELECT cmd_msg_id, cmd_cmid, bot_msg_id FROM warns WHERE id = ?", [warnId]);

            // деактивируем варн
            await dbRun("UPDATE warns SET active = 0 WHERE id = ?", [warnId]);

            const cmdMsgId = w && w.cmd_msg_id ? w.cmd_msg_id : payload.cmd_msg_id;
            const cmdCmid = w && w.cmd_cmid ? w.cmd_cmid : payload.cmd_cmid;
            const botMsgId = w && w.bot_msg_id ? w.bot_msg_id : 0;
            const botCmid = context.conversationMessageId;

            await deletePair(peerId, cmdMsgId, cmdCmid, botMsgId, botCmid);
            await safeAnswer({ type: 'show_snackbar', text: '🗑 Варн и сообщения очищены' });
            return;
        }

        // ===== Репорт: Ответить =====
        if (payload.cmd === 'report_reply') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец' });

            const rid = parseInt(payload.id);
            const rep = await dbGet("SELECT * FROM reports WHERE id = ?", [rid]);
            if (!rep) return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт не найден' });
            if (rep.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт уже закрыт' });

            reportReplyStates.set(String(userId), rid);
            await safeAnswer({ type: 'show_snackbar', text: '✍️ Напишите ответ следующим сообщением' });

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
            if (rep.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт уже закрыт' });

            await dbRun("UPDATE reports SET status = 'spam' WHERE id = ?", [rid]);

            const cur = (reportSpamWarns.get(String(rep.reporter_id)) || 0) + 1;
            reportSpamWarns.set(String(rep.reporter_id), cur);

            await safeAnswer({ type: 'show_snackbar', text: '🚫 Репорт отклонён как спам' });

            try {
                await vk.api.messages.send({
                    peer_id: ADMIN_ID,
                    message: `🚫 Репорт #${rid} от ${await getFullName(rep.reporter_id)} отклонён как спам. Предупреждение: ${cur}/3.`,
                    random_id: 0
                });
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

        // ===== Репорт: Закрыть =====
        if (payload.cmd === 'report_close') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец' });

            const rid = parseInt(payload.id);
            const rep = await dbGet("SELECT * FROM reports WHERE id = ?", [rid]);
            if (!rep) return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт не найден' });
            if (rep.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт уже закрыт' });

            await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [rid]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Репорт закрыт' });

            try {
                await vk.api.messages.send({
                    peer_id: Number(rep.reporter_id),
                    message: `📩 Ваш репорт #${rid} закрыт администрацией.`,
                    random_id: 0
                });
            } catch (e) {}

            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: `✅ Репорт #${rid} закрыт.`,
                    keyboard: Keyboard.builder().toString(),
                    conversation_message_id: context.conversationMessageId
                });
            } catch (e) {}
            return;
        }

        if (payload.cmd === 'none') return await safeAnswer({});
        await safeAnswer({});

    } catch (e) {
        console.error("message_event error:", e);
        await safeAnswer({ type: 'show_snackbar', text: '⚠️ Ошибка' });
    }
});

// ==================== ВХОД ПОЛЬЗОВАТЕЛЯ (АВТО-КИК ЗА БАН + ПРИВЕТСТВИЕ БОТА) ====================
vk.updates.on('chat_invite_user', async (context) => {
    if (context.memberId > 0) {
        const ban = await dbGet(
            "SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?",
            [String(context.memberId), String(context.peerId)]
        );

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
                        random_id: 0,
                        disable_mentions: 1
                    });
                } catch (e) {}

                for (let i = 0; i < 5; i++) {
                    await new Promise(r => setTimeout(r, 1000));
                    try {
                        await vk.api.messages.removeChatUser({
                            chat_id: context.peerId - 2000000000,
                            user_id: context.memberId,
                            group_id: GROUP_ID
                        });
                        break;
                    } catch (e) {}
                }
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
            ? "⭐ Привет! Я Star Manager — чат-менеджер.\nПрава администратора выданы.\nНапишите /help для списка команд."
            : "⭐ Привет! Я Star Manager — чат-менеджер.\nВыдайте мне права администратора, чтобы я мог модерировать беседу.\nНапишите /help для списка команд.";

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
});

// ==================== ОТВЕТ НА РЕПОРТ (ТЕКСТОВЫЙ ВВОД ОТ ВЛАДЕЛЬЦА) ====================
vk.updates.on('message_new', async (context) => {
    if (context.isOutbox) return;
    if (context.senderId !== ADMIN_ID) return;
    if (!reportReplyStates.has(String(context.senderId))) return;
    if (context.text && context.text.startsWith('/')) return;

    const rid = reportReplyStates.get(String(context.senderId));
    reportReplyStates.delete(String(context.senderId));

    const rep = await dbGet("SELECT * FROM reports WHERE id = ?", [rid]);
    if (!rep) return await context.reply("❌ Репорт не найден.");

    const replyText = context.text || "Без ответа";
    await dbRun("UPDATE reports SET status = 'answered' WHERE id = ?", [rid]);

    let sent = false;
    try {
        await vk.api.messages.send({
            peer_id: Number(rep.reporter_id),
            message: `📩 Ответ администрации по вашему репорту #${rid}:\n\n${replyText}`,
            random_id: 0
        });
        sent = true;
    } catch (e) { console.error("[REPORT REPLY SEND ERROR]", e); }

    if (sent) return await context.reply(`✅ Ответ отправлен игроку ${await getFullName(rep.reporter_id)}.`);
    return await context.reply(`❌ Не удалось отправить ответ игроку ${await getFullName(rep.reporter_id)} (возможно, закрыты ЛС).`);
});

// ==================== ПОДКЛЮЧЕНИЕ ОСНОВНОГО ОБРАБОТЧИКА ====================
vk.updates.on('message_new', mainHandler);

// ==================== ПЕРИОДИЧЕСКАЯ ОЧИСТКА ПРОСРОЧЕННЫХ ====================
async function cleanupExpired() {
    try {
        const now = Date.now();
        await dbRun("DELETE FROM chat_bans WHERE until > 0 AND until < ?", [now]);
        await dbRun("DELETE FROM mutes WHERE mute_until < ?", [now]);
    } catch (e) {
        console.error('cleanupExpired error:', e);
    }
}
setInterval(cleanupExpired, 5 * 60 * 1000);

process.on('unhandledRejection', (err) => console.error('UNHANDLED REJECTION:', err));
process.on('uncaughtException', (err) => console.error('UNCAUGHT EXCEPTION:', err));

console.log("ЧАСТЬ 3 ЗАГРУЖЕНА");

// ==================== ЗАПУСК ====================
console.log("=========================================");
console.log("⭐ ЗАПУСК STAR MANAGER — ЧАТ-МЕНЕДЖЕР (v1.3)...");
console.log("=========================================");

vk.updates.startPolling().then(() => {
    console.log("✅ БОТ ЗАПУЩЕН");
}).catch(err => {
    console.error("❌ ОШИБКА СТАРТА:", err);
});

// ==================== КОНЕЦ ФАЙЛА ====================
