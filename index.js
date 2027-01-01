// ==================== STAR MANAGER — ЧАТ-МЕНЕДЖЕР (v1.0) ====================
// ЧАСТЬ 1/4 — конфиг, БД, утилиты, уровни доступа

const { VK, Keyboard } = require('vk-io');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

console.log("ВЕРСИЯ NODE.JS:", process.version);

// Токен оставляем твой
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

// ==================== ИНИЦИАЛИЗАЦИЯ БД ====================
async function initDB() {
    // Пользователи
    await dbRun(`CREATE TABLE IF NOT EXISTS users (
        user_id TEXT PRIMARY KEY,
        reg_date TEXT,
        stats_msgs INTEGER DEFAULT 0
    )`);

    // Сообщения в беседах (для /top в беседе)
    await dbRun(`CREATE TABLE IF NOT EXISTS chat_messages (
        peer_id TEXT,
        user_id TEXT,
        count INTEGER DEFAULT 0,
        PRIMARY KEY (peer_id, user_id)
    )`);

    // Баны в беседе
    await dbRun(`CREATE TABLE IF NOT EXISTS chat_bans (
        user_id TEXT,
        peer_id TEXT,
        reason TEXT,
        until INTEGER DEFAULT 0,
        PRIMARY KEY (user_id, peer_id)
    )`);

    // Глобальные баны
    await dbRun(`CREATE TABLE IF NOT EXISTS global_bans (
        user_id TEXT PRIMARY KEY,
        reason TEXT,
        until INTEGER DEFAULT 0
    )`);

    // Муты в беседе
    await dbRun(`CREATE TABLE IF NOT EXISTS mutes (
        user_id TEXT,
        peer_id TEXT,
        mute_until INTEGER,
        reason TEXT,
        PRIMARY KEY (user_id, peer_id)
    )`);

    // Глобальные муты
    await dbRun(`CREATE TABLE IF NOT EXISTS global_mutes (
        user_id TEXT PRIMARY KEY,
        mute_until INTEGER,
        reason TEXT
    )`);

    // Варны
    await dbRun(`CREATE TABLE IF NOT EXISTS warns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        peer_id TEXT,
        admin_id TEXT,
        reason TEXT,
        created_at INTEGER,
        active INTEGER DEFAULT 1
    )`);

    // Жалобы (/report)
    await dbRun(`CREATE TABLE IF NOT EXISTS reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reporter_id TEXT,
        chat_id TEXT,
        text TEXT,
        status TEXT DEFAULT 'pending',
        created_at INTEGER
    )`);

    // Уровни прав (0..7, premium=8)
    // peer_id = 'global' для глобальных прав
    await dbRun(`CREATE TABLE IF NOT EXISTS staff (
        user_id TEXT,
        peer_id TEXT,
        level INTEGER DEFAULT 0,
        PRIMARY KEY (user_id, peer_id)
    )`);

    // Никнеймы
    await dbRun(`CREATE TABLE IF NOT EXISTS nicknames (
        user_id TEXT,
        peer_id TEXT,
        nick TEXT,
        PRIMARY KEY (user_id, peer_id)
    )`);

    // Настройки беседы (правила и т.д.)
    await dbRun(`CREATE TABLE IF NOT EXISTS settings (
        peer_id TEXT PRIMARY KEY,
        rules TEXT
    )`);

    // Метаданные (последние сообщения дропов/логов и т.п.)
    await dbRun(`CREATE TABLE IF NOT EXISTS meta (
        k TEXT PRIMARY KEY,
        v TEXT
    )`);

    console.log("БД chat.db ГОТОВА");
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

function parseDuration(str) {
    // 15m, 2h, 3d, 30m, 1d
    if (!str) return 0;
    const m = String(str).toLowerCase().match(/^(\d+)([mhd])$/);
    if (!m) return 0;
    const val = parseInt(m[1]);
    const unit = m[2];
    if (unit === 'm') return val * 60 * 1000;
    if (unit === 'h') return val * 60 * 60 * 1000;
    if (unit === 'd') return val * 24 * 60 * 60 * 1000;
    return 0;
}

// ==================== УРОВНИ ДОСТУПА ====================
// 0 - Пользователь
// 1 - Следующий (младший модератор)
// 2 - Модератор
// 3 - Старший модератор (админ беседы VK автоматически = 3)
// 4 - Администратор
// 5 - Спец администратор
// 6 - Руководитель
// 7 - Владелец (ADMIN_ID = 7 глобально)
// 8 - Premium

const LEVEL_NAMES = {
    0: 'Пользователь',
    1: 'Следующий',
    2: 'Модератор',
    3: 'Старший модератор',
    4: 'Администратор',
    5: 'Спец администратор',
    6: 'Руководитель',
    7: 'Владелец',
    8: 'Premium'
};

async function getUserLevel(userId, peerId, isVkAdmin = false) {
    const uid = String(userId);
    if (Number(userId) === ADMIN_ID) return 7;

    // глобальный уровень
    const gRow = await dbGet("SELECT level FROM staff WHERE user_id = ? AND peer_id = 'global'", [uid]);
    const gLvl = gRow ? Number(gRow.level) : 0;

    // уровень в беседе
    let lLvl = 0;
    if (peerId) {
        const lRow = await dbGet("SELECT level FROM staff WHERE user_id = ? AND peer_id = ?", [uid, String(peerId)]);
        lLvl = lRow ? Number(lRow.level) : 0;
    }

    let lvl = Math.max(gLvl, lLvl);

    // Если пользователь — админ/владелец беседы VK, даём минимум 3 (если не установлен выше)
    if (isVkAdmin && lvl < 3) lvl = 3;

    return lvl;
}

// Быстрая проверка: является ли пользователь админом беседы VK
async function isVkChatAdmin(userId, peerId) {
    try {
        const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
        const m = members.items.find(x => x.member_id == userId);
        return !!(m && (m.is_admin || m.is_owner));
    } catch (e) { return false; }
}

// Проверка прав: минимальный уровень
async function hasLevel(userId, peerId, minLevel) {
    const isVkAdm = await isVkChatAdmin(userId, peerId);
    const lvl = await getUserLevel(userId, peerId, isVkAdm);
    return lvl >= minLevel ? lvl : 0;
}

console.log("ЧАСТЬ 1 ЗАГРУЖЕНА");
// ==================== STAR MANAGER — ЧАСТЬ 2/4 (HELP + БАЗОВЫЕ КОМАНДЫ) ====================

// ==================== ТЕКСТЫ /HELP (КАК НА СКРИНШОТАХ) ====================
const HELP_PAGES = {
    0: `⭐ Команды пользователя

/id - Краткая информация пользователя.
/stats - Статистика пользователя.
/top - Топ активных пользователей.
/q - Выйти из беседы.
/premium - Информация о Premium.
/bonus - Ежедневный бонус.
/transfer - Передать монетки другому пользователю.
/duel - Дуэль с пользователями.
/cmd - Изменения названия команд.
/chatid - Узнать ID беседы.
/chats - Топ чатов.
/guess - Угадать число.
/rep - Изменить репутацию пользователя.
/report (в личные сообщения) - Обратится в поддержку.
/rps - Игра камень, ножницы, бумага.
/shop - Магазин обмена Star-монеток.
/rules - Правила беседы.`,

    1: `⭐ Команды следующего

/kick - Исключить пользователя.
/mute - Заблокировать чат пользователю.
/warn - Выдать предупреждение пользователю.
/punish - Меню быстрых действий с пользователем.
/clear - Очистить сообщение.
/staff - Список администраторов беседы.
/olist - пользователи онлайн.
/getnick - Узнать пользователя по никнейму.
/snick - Установить никнейм.
/rnick - Удалить никнейм.
/nlist - Список пользователей с никнеймами.
/check - История наказаний пользователя.
/scan - Сканировать ссылки на наличие вирусов.
/invited - Количество приглашенных участников.
/gnick - Просмотреть никнейм пользователя.`,

    2: `⭐ Команды модератора

/unmute - Снять блокировку чата.
/unwarn - Снять предупреждение.
/mutelist - Список пользователей с блокировкой чата.
/warnlist - Список пользователей с предупреждениями.
/setaccess - Выдать уровень прав пользователю.
/delaccess - Снять уровень прав пользователю.`,

    3: `⭐ Команды старшего модератора

/ban - Заблокировать пользователя.
/unban - Разблокировать пользователя.
/kickmenu - Меню исключения пользователей.
/banlist - Список заблокированных пользователей.
/timeout [срок] - Режим тишины, можно на время (/timeout 15м).
/zov - Вызвать всех участников беседы.
/inactive - Исключить неактивных пользователей.
/logs - Просмотреть логи пользователя.`,

    4: `⭐ Команды администратора

/gkick - Глобально исключить пользователя.
/gban - Глобально заблокировать пользователя.
/gunban - Глобально разблокировать пользователя.
/gmute - Глобально ограничить чат пользователя.
/gunmute - Глобально снять ограничение чата пользователю.
/gwarn - Глобально выдать варн пользователю.
/gunwarn - Глобально снять варн пользователю.
/gsnick - Глобально установить никнейм пользователю.
/grnick - Глобально удалить никнейм пользователю.
/gzov - Глобально вызвать всех участников беседы.`,

    5: `⭐ Команды спец администратора

/skick - Исключить пользователя в группе бесед.
/sban - Заблокировать пользователя в группе бесед.
/sunban - Разблокировать пользователя в группе бесед.
/ssnick - Установить никнейм пользователю в группе бесед.
/srnick - Удалить никнейм пользователю в группе бесед,
/szov - Вызвать участников в группе бесед.
/chat - Информация о чате.
/antitag - Запретить упоминание пользователя.
/pin [срок] - Закрепить сообщение навсегда или на время (30м, 2ч, 3д).
/unpin - Открепить сообщение.`,

    6: `⭐ Команды руководителя

/demote - Расформировать беседу.
/gsetaccess - Выдать уровень прав пользователю глобально.
/resetnick - удалить ники всех пользователей беседы.
/resetaccess - удалить уровень прав всем пользователям беседы.
/gdelaccess - Снять уровень прав пользователю глобально.
/ssetaccess - Выдать уровень прав пользователю в группе бесед.
/sdelaccess - Снять уровень прав пользователю в группе бесед.
/notif - Настройка напоминаний в беседе.
/purge - очищает беседу от ненужной информации.
/rename - Изменить название беседы.
/setrules - Установить правила беседы (ответом на сообщение).
/delrules - Удалить правила беседы.
/raid - Борьба со сливом беседы или массовыми приглашениями участников.`,

    7: `⭐ Команды владельца

/createlevel - Создать пользовательский уровень прав
/levelmenu - Пользовательские уровни прав
/setlevel - Выдать пользовательский уровень прав
/dellevel - Снять пользовательский уровень прав
/mygroups - Список созданных групп.
/creategroup - Создать группу бесед.
/delgroup - Удалить группу бесед.
/async - Привязать беседу к глобальным беседам.
/bind - Привязать беседу к группе бесед.
/unbind - Отвязать беседу из группы бесед.
/delasync - Отвязать беседу от глобальных бесед.
/filter - Настройки фильтра слов.
/filteradd - Добавить слово в фильтр.
/filterdel - Удалить слово из фильтра.
/listasync - Список глобальных бесед
/giveowner - Передать права владельца.
/settings - Настройки беседы.
/import - Импортировать настройки из других бесед.
/bindlist - Список привязанных к указанной группе бесед.`,

    8: `⭐ Команды Premium

/premium - Информация о Premium.
/bonus - Ежедневный бонус.
/transfer - Передать монетки другому пользователю.`
};

// ==================== КЛАВИАТУРА /HELP (КНОПКИ УРОВНЕЙ) ====================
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

// ==================== ОБРАБОТЧИК СООБЩЕНИЙ ====================
const messageNewHandler = async (message) => {
    if (message.isOutbox || message.senderId < 0) return;

    try {
        const userId = message.senderId;
        const peerId = message.peerId;
        const isLs = (peerId === userId);
        const isChat = !isLs;

        const text = message.text ? message.text.trim() : '';
        if (!text.startsWith('/')) {
            // Считаем сообщения в беседе (для /top)
            if (isChat) {
                const ex = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
                if (ex) await dbRun("UPDATE chat_messages SET count = count + 1 WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
                else await dbRun("INSERT INTO chat_messages (peer_id, user_id, count) VALUES (?, ?, 1)", [String(peerId), String(userId)]);

                const u = await dbGet("SELECT user_id FROM users WHERE user_id = ?", [String(userId)]);
                if (u) await dbRun("UPDATE users SET stats_msgs = stats_msgs + 1 WHERE user_id = ?", [String(userId)]);
                else await dbRun("INSERT INTO users (user_id, reg_date, stats_msgs) VALUES (?, ?, 1)", [String(userId), new Date().toLocaleDateString('ru-RU')]);
            }
            return;
        }

        const cleanText = text.replace(/^\//, '').trim().toLowerCase();
        const parts = cleanText.split(/\s+/);
        const cmd = parts[0];

        // ===== /help =====
        if (cmd === 'help' || cmd === 'start') {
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
                const r = await resolveUserFromText(parts.slice(1).join(' '));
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
            return await message.reply(`🆔 ID этой беседы: ${peerId}`, { disable_mentions: 1 });
        }

        // ===== /stats =====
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
            if (banned) {
                banStr = banned.until === 0 ? 'Навсегда' : `До ${new Date(banned.until).toLocaleString('ru-RU')}`;
            }
            let muteStr = 'Нет';
            if (muted && muted.mute_until > Date.now()) {
                muteStr = `До ${new Date(muted.mute_until).toLocaleString('ru-RU')} (${formatTimeLeft(muted.mute_until - Date.now())})`;
            }

            return await message.reply({
                message: `📊 Статистика\n👤 ${await getFullName(targetId)}\n\n💬 Сообщений в беседе: ${chatCnt ? chatCnt.count : 0}\n🌍 Всего сообщений: ${u ? (u.stats_msgs || 0) : 0}\n⚠️ Варнов: ${warns ? warns.c : 0}/2\n🚫 Бан: ${banStr}\n🔇 Мут: ${muteStr}`,
                disable_mentions: 1
            });
        }

        // ===== /top =====
        if (cmd === 'top') {
            if (isChat) {
                const rows = await dbAll(
                    "SELECT user_id, count FROM chat_messages WHERE peer_id = ? ORDER BY count DESC LIMIT 10",
                    [String(peerId)]
                );
                if (rows.length === 0) return await message.reply("📊 Топ беседы пуст.", { disable_mentions: 1 });

                const emojis = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];
                let out = `🏆 ТОП 10 АКТИВНЫХ В БЕСЕДЕ\n\n`;
                for (let i = 0; i < rows.length; i++) {
                    out += `${emojis[i]} ${await getFullName(rows[i].user_id)} — ${rows[i].count} сообщ.\n`;
                }
                return await message.reply(out, { disable_mentions: 1 });
            } else {
                const rows = await dbAll("SELECT user_id, stats_msgs FROM users ORDER BY stats_msgs DESC LIMIT 10");
                if (rows.length === 0) return await message.reply("📊 Глобальный топ пуст.", { disable_mentions: 1 });

                const emojis = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];
                let out = `🏆 ГЛОБАЛЬНЫЙ ТОП 10\n\n`;
                for (let i = 0; i < rows.length; i++) {
                    out += `${emojis[i]} ${await getFullName(rows[i].user_id)} — ${rows[i].stats_msgs} сообщ.\n`;
                }
                return await message.reply(out, { disable_mentions: 1 });
            }
        }

        // ===== /rules =====
        if (cmd === 'rules') {
            if (!isChat) return await message.reply("❌ Команда только для беседы.", { disable_mentions: 1 });
            const s = await dbGet("SELECT rules FROM settings WHERE peer_id = ?", [String(peerId)]);
            if (!s || !s.rules) return await message.reply("📜 Правила беседы не установлены.", { disable_mentions: 1 });
            return await message.reply(`📜 ПРАВИЛА БЕСЕДЫ\n\n${s.rules}`, { disable_mentions: 1 });
        }

        // ===== /report =====
        if (cmd === 'report') {
            const reasonText = parts.slice(1).join(' ').trim();
            if (!reasonText) return await message.reply("❌ Формат: /report [текст жалобы]\nПример: /report Нарушение правил беседы", { disable_mentions: 1 });

            const pr = await dbGet("SELECT id FROM reports WHERE reporter_id = ? AND status = 'pending'", [String(userId)]);
            if (pr) return await message.reply("❌ У вас уже есть активный репорт. Ожидайте ответа.", { disable_mentions: 1 });

            const r = await dbRun(
                "INSERT INTO reports (reporter_id, chat_id, text, status, created_at) VALUES (?, ?, ?, 'pending', ?)",
                [String(userId), String(peerId), reasonText, Date.now()]
            );

            try {
                const kb = Keyboard.builder().inline()
                    .callbackButton({ label: '✍️ Ответить', payload: { cmd: 'report_reply', id: String(r.lastID) }, color: Keyboard.PRIMARY_COLOR })
                    .callbackButton({ label: '🚫 Спам', payload: { cmd: 'report_spam', id: String(r.lastID) }, color: Keyboard.NEGATIVE_COLOR });

                await vk.api.messages.send({
                    peer_id: ADMIN_ID,
                    message: `📩 НОВЫЙ РЕПОРТ #${r.lastID}\nОт: ${await getFullName(userId)}\nЧат: ${peerId}\n\n${reasonText}`,
                    keyboard: kb.toString(),
                    random_id: 0
                });
            } catch (e) {}

            return await message.reply(`✅ Репорт #${r.lastID} отправлен администрации.`, { disable_mentions: 1 });
        }

        // ===== /staff =====
        if (cmd === 'staff') {
            if (!isChat) return await message.reply("❌ Только в беседе.", { disable_mentions: 1 });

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

            return await message.reply(out, { disable_mentions: 1 });
        }

        // ===== /clear =====
        if (cmd === 'clear') {
            if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение, которое нужно очистить.", { disable_mentions: 1 });
            const lvl = await hasLevel(userId, peerId, 1);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 1+).", { disable_mentions: 1 });

            try {
                await vk.api.messages.delete({ peer_id: peerId, cmids: [message.replyMessage.conversationMessageId], delete_for_all: 1 });
            } catch (e) {
                try { await vk.api.messages.delete({ message_ids: [message.replyMessage.id], delete_for_all: 1 }); } catch (e2) {}
            }
            return;
        }

        // Остальные команды обрабатываются в Части 3/4 (модерация + warn + ban)

    } catch (e) {
        console.error("Ошибка messageNewHandler:", e);
    }
};

// Вспомогательная функция: найти юзера по @нику / ссылке / id
async function resolveUserFromText(str) {
    if (!str) return null;
    const im = str.match(/\[id(\d+)\|/i);
    if (im) return parseInt(im[1]);
    const mm = str.match(/@([a-zA-Z0-9._]+)/i);
    if (mm) {
        try {
            const r = await vk.api.utils.resolveScreenName({ screen_name: mm[1] });
            if (r.type === 'user') return r.object_id;
        } catch (e) {}
    }
    const idMatch = str.match(/\b(\d{5,})\b/);
    if (idMatch) return parseInt(idMatch[1]);
    return null;
}

console.log("ЧАСТЬ 2 ЗАГРУЖЕНА");
// ==================== STAR MANAGER — ЧАСТЬ 3/4 (МОДЕРАЦИЯ + WARN) ====================

function banTimeStr(until) {
    if (!until || until === 0) return "навсегда";
    const left = until - Date.now();
    if (left <= 0) return "навсегда";
    return `на ${Math.ceil(left / 86400000)} дн.`;
}

async function resolveTarget(message, parts, skipWords = 1) {
    if (message.hasReplyMessage) return message.replyMessage.senderId;
    const rest = parts.slice(skipWords).join(' ').trim();
    if (!rest) return null;

    // [id123|Name]
    let m = rest.match(/\[id(\d+)\|/i);
    if (m) return parseInt(m[1]);

    // @id123
    m = rest.match(/@id(\d+)/i);
    if (m) return parseInt(m[1]);

    // @username
    m = rest.match(/@([a-zA-Z0-9._]+)/i);
    if (m) {
        try {
            const r = await vk.api.utils.resolveScreenName({ screen_name: m[1] });
            if (r && r.type === 'user') return r.object_id;
        } catch(e) {}
    }

    // просто число
    m = rest.match(/\b(\d{5,})\b/);
    if (m) return parseInt(m[1]);

    return null;
}

async function getActiveWarnCount(userId, peerId) {
    const r = await dbGet("SELECT COUNT(*) as c FROM warns WHERE user_id = ? AND peer_id = ? AND active = 1", [String(userId), String(peerId)]);
    return r ? r.c : 0;
}

const moderationHandler = async (message) => {
    if (message.isOutbox || message.senderId < 0) return;
    const text = message.text ? message.text.trim() : '';
    if (!text.startsWith('/')) return;

    const userId = message.senderId;
    const peerId = message.peerId;
    const isLs = (peerId === userId);
    const isChat = !isLs;

    const cleanText = text.replace(/^\//, '').trim().toLowerCase();
    const parts = cleanText.split(/\s+/);
    const cmd = parts[0];

    const replyP = { disable_mentions: 1 };

    try {
        // ===== /kick =====
        if (cmd === 'kick') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 1);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 1+).", replyP);

            const targetId = await resolveTarget(message, parts, 1);
            if (!targetId) return await message.reply("❌ Укажите пользователя: /kick @user [причина] или ответом.", replyP);
            if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя кикнуть владельца.", replyP);
            if (targetId < 0) return await message.reply("❌ Нельзя кикнуть сообщество/бота.", replyP);

            const targetLvl = await getUserLevel(targetId, peerId, false);
            if (targetLvl >= lvl) return await message.reply("❌ Нельзя кикнуть пользователя с равным или высшим уровнем.", replyP);

            let reason = parts.slice(1).join(' ').replace(/@\S+|\[id\d+\|[^\]]+\]|@id\d+/g, '').trim() || "Причина не указана";

            let kicked = false;
            for (let i = 0; i < 5; i++) {
                try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); kicked = true; break; }
                catch (e) { await new Promise(r => setTimeout(r, 700)); }
            }
            if (!kicked) return await message.reply("❌ Не удалось исключить пользователя.", replyP);

            return await message.reply(`🚫 Игрок ${await getFullName(targetId)} исключён из беседы.\nПричина: ${reason}`, replyP);
        }

        // ===== /ban =====
        if (cmd === 'ban') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 3);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

            const targetId = await resolveTarget(message, parts, 1);
            if (!targetId) return await message.reply("❌ Укажите пользователя: /ban @user [дней] [причина] или ответом.", replyP);
            if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя забанить владельца.", replyP);
            if (targetId < 0) return await message.reply("❌ Нельзя забанить сообщество/бота.", replyP);

            const targetLvl = await getUserLevel(targetId, peerId, false);
            if (targetLvl >= lvl) return await message.reply("❌ Нельзя забанить пользователя с равным или высшим уровнем.", replyP);

            let days = 0;
            let reasonArr = parts.slice(1);
            // убираем тег
            const rawReason = reasonArr.join(' ').replace(/@\S+|\[id\d+\|[^\]]+\]|@id\d+/g, '').trim();
            const rParts = rawReason.split(/\s+/).filter(Boolean);
            if (rParts.length > 0 && /^\d+$/.test(rParts[0])) {
                days = parseInt(rParts.shift());
            }
            const reason = rParts.join(' ').trim() || "Причина не указана";
            const until = days > 0 ? Date.now() + days * 86400000 : 0;

            await dbRun("REPLACE INTO chat_bans (user_id, peer_id, reason, until) VALUES (?, ?, ?, ?)", [String(targetId), String(peerId), reason, until]);

            for (let i = 0; i < 5; i++) {
                try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); break; }
                catch (e) { await new Promise(r => setTimeout(r, 800)); }
            }

            const daysStr = days > 0 ? `на ${days} дн.` : "навсегда";
            return await message.reply(`🚫 Игрок ${await getFullName(targetId)} забанен ${daysStr}.\nПричина: ${reason}`, replyP);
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

            let mins = 60;
            let rawReason = parts.slice(1).join(' ').replace(/@\S+|\[id\d+\|[^\]]+\]|@id\d+/g, '').trim();
            let rParts = rawReason.split(/\s+/).filter(Boolean);
            if (rParts.length > 0 && /^\d+$/.test(rParts[0])) {
                mins = parseInt(rParts.shift());
            }
            const reason = rParts.join(' ').trim() || "Причина не указана";
            const muteUntil = Date.now() + mins * 60000;

            await dbRun("REPLACE INTO mutes (user_id, peer_id, mute_until, reason) VALUES (?, ?, ?, ?)", [String(targetId), String(peerId), muteUntil, reason]);

            try {
                await vk.api.messages.changeConversationMemberRestrictions({
                    group_id: GROUP_ID,
                    peer_id: peerId,
                    member_id: targetId,
                    action: 'ro',
                    for: mins * 60
                });
            } catch(e) {}

            return await message.reply(`🔇 Игрок ${await getFullName(targetId)} замучен на ${mins} мин.\nПричина: ${reason}`, replyP);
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

        // ===== /warn =====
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

            let reason = parts.slice(1).join(' ').replace(/@\S+|\[id\d+\|[^\]]+\]|@id\d+/g, '').trim() || "Причина не указана";

            const w = await dbRun("INSERT INTO warns (user_id, peer_id, admin_id, reason, created_at, active) VALUES (?, ?, ?, ?, ?, 1)",
                [String(targetId), String(peerId), String(userId), reason, Date.now()]);
            const warnId = w.lastID;
            const warnCount = await getActiveWarnCount(targetId, peerId);

            const adminName = await getFullName(userId);
            const targetName = await getFullName(targetId);

            const kb = Keyboard.builder().inline()
                .callbackButton({ label: 'Снять варн', payload: { cmd: 'warn_remove', warn_id: String(warnId), user_id: String(targetId) }, color: Keyboard.SECONDARY_COLOR }).row()
                .callbackButton({ label: 'Очистить', payload: { cmd: 'clear_msg' }, color: Keyboard.POSITIVE_COLOR });

            const warnMsg = `💬 Пользователь ${adminName} выдал варн пользователю - ${targetName} по причине: ${reason}\n\n⚠️ Предупреждение: ${warnCount}/2`;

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

            try { await vk.api.messages.send(sendParams); } catch (e) { await message.reply(warnMsg, replyP); }

            // При 2-м варне — авто-исключение
            if (warnCount >= 2) {
                for (let i = 0; i < 5; i++) {
                    try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); break; }
                    catch (e) { await new Promise(r => setTimeout(r, 700)); }
                }
                try {
                    await vk.api.messages.send({
                        peer_id: peerId,
                        message: `🚫 Игрок ${targetName} исключён из беседы (2/2 предупреждения).\nПричина: ${reason}`,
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
            return await message.reply(`✅ Снят 1 варн с ${await getFullName(targetId)}. Осталось: ${cnt}/2`, replyP);
        }

        // ===== /warnlist =====
        if (cmd === 'warnlist') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 2);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 2+).", replyP);

            const rows = await dbAll("SELECT user_id, COUNT(*) as c FROM warns WHERE peer_id = ? AND active = 1 GROUP BY user_id ORDER BY c DESC", [String(peerId)]);
            if (rows.length === 0) return await message.reply("✅ Нет пользователей с предупреждениями.", replyP);

            let out = `⚠️ СПИСОК ПРЕДУПРЕЖДЕНИЙ\n\n`;
            for (const r of rows) out += `• ${await getFullName(r.user_id)} — ${r.c}/2\n`;
            return await message.reply(out, replyP);
        }

        // ===== /banlist =====
        if (cmd === 'banlist') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 3);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

            const rows = await dbAll("SELECT user_id, reason, until FROM chat_bans WHERE peer_id = ?", [String(peerId)]);
            if (rows.length === 0) return await message.reply("✅ Бан-лист беседы пуст.", replyP);

            let out = `🚫 БАН-ЛИСТ БЕСЕДЫ\n\n`;
            for (const r of rows) out += `• ${await getFullName(r.user_id)} — ${banTimeStr(r.until)} (${r.reason || "без причины"})\n`;
            return await message.reply(out, replyP);
        }

        // ===== /mutelist =====
        if (cmd === 'mutelist') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 2);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 2+).", replyP);

            const rows = await dbAll("SELECT user_id, mute_until, reason FROM mutes WHERE peer_id = ? AND mute_until > ?", [String(peerId), Date.now()]);
            if (rows.length === 0) return await message.reply("✅ Нет замученных пользователей.", replyP);

            let out = `🔇 СПИСОК МУТОВ\n\n`;
            for (const r of rows) out += `• ${await getFullName(r.user_id)} — до ${new Date(r.mute_until).toLocaleString('ru-RU')} (${formatTimeLeft(r.mute_until - Date.now())})\n`;
            return await message.reply(out, replyP);
        }

        // ===== /setaccess =====
        if (cmd === 'setaccess') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 4);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 4+).", replyP);

            const targetId = await resolveTarget(message, parts, 1);
            if (!targetId) return await message.reply("❌ Формат: /setaccess @user [0-7].", replyP);

            // ищем число уровня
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

        // ===== /timeout =====
        if (cmd === 'timeout') {
            if (!isChat) return await message.reply("❌ Только в беседе.", replyP);
            const lvl = await hasLevel(userId, peerId, 3);
            if (!lvl) return await message.reply("❌ Недостаточно прав (нужен уровень 3+).", replyP);

            const dur = parseDuration(parts[1]);
            if (!dur) return await message.reply("❌ Формат: /timeout [15m | 2h | 3d].", replyP);

            const until = Date.now() + dur;
            await dbRun("REPLACE INTO meta (k, v) VALUES (?, ?)", [`timeout_${peerId}`, String(until)]);
            return await message.reply(`⏳ Режим тишины включён до ${new Date(until).toLocaleString('ru-RU')}.`, replyP);
        }

        // ===== /logs =====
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
            out += `🚫 Бан: ${ban ? `${banTimeStr(ban.until)} (${ban.reason})` : 'нет'}\n`;
            out += `🔇 Мут: ${mute && mute.mute_until > Date.now() ? `до ${new Date(mute.mute_until).toLocaleString('ru-RU')}` : 'нет'}\n\n`;
            out += `⚠️ Варны (${warns.length}):\n`;
            for (const w of warns) {
                out += `• ${new Date(w.created_at).toLocaleString('ru-RU')} — ${w.reason} ${w.active ? '🟢' : '⚪'}\n`;
            }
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

    } catch (e) {
        console.error("Moderation handler error:", e);
    }
};

vk.updates.on('message_new', moderationHandler);

console.log("ЧАСТЬ 3 ЗАГРУЖЕНА");
// ==================== STAR MANAGER — ЧАСТЬ 4/4 (КНОПКИ, АВТО-КИК, ЗАПУСК) ====================

const banNotifyCache = new Map();
const reportReplyStates = new Map(); // для ответа на /report
const reportSpamWarns = new Map();   // предупреждения спамерам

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
        const isLs = (peerId === userId);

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

        // ===== Снять варн (кнопка под сообщением варна) =====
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
                    message: `✅ Варн снят пользователю ${await getFullName(targetId)}\nОсталось предупреждений: ${cnt}/2`,
                    keyboard: Keyboard.builder().toString(),
                    conversation_message_id: context.conversationMessageId
                });
            } catch (e) {}
            return;
        }

        // ===== Очистить сообщение варна =====
        if (payload.cmd === 'clear_msg') {
            const lvl = await hasLevel(userId, peerId, 1);
            if (!lvl) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно прав (нужен уровень 1+)' });

            try {
                await vk.api.messages.delete({
                    peer_id: peerId,
                    cmids: [context.conversationMessageId],
                    delete_for_all: 1
                });
            } catch (e) {}
            await safeAnswer({});
            return;
        }

        // ===== Репорт: Ответить =====
        if (payload.cmd === 'report_reply') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец' });

            const rid = parseInt(payload.id);
            const rep = await dbGet("SELECT * FROM reports WHERE id = ?", [rid]);
            if (!rep) return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт не найден' });
            if (rep.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт уже закрыт' });

            reportReplyStates.set(userId, rid);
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

        if (payload.cmd === 'none') return await safeAnswer({});
        await safeAnswer({});

    } catch (e) {
        console.error("message_event error:", e);
        await safeAnswer({ type: 'show_snackbar', text: '⚠️ Ошибка' });
    }
});

// ==================== ВХОД ПОЛЬЗОВАТЕЛЯ (АВТО-КИК ЗА БАН) ====================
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

    // Если бота добавили в беседу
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

// ==================== УДАЛЕНИЕ СООБЩЕНИЙ ОТ ЗАМУЧЕННЫХ / ТАЙМАУТ / БАН ====================
vk.updates.on('message_new', async (context) => {
    if (context.isOutbox || context.senderId < 0) return;
    const userId = context.senderId;
    const peerId = context.peerId;
    if (peerId === userId) return; // только беседы
    if (userId === ADMIN_ID) return;

    // Проверка бана (на случай если проскочил)
    const ban = await dbGet("SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
    if (ban) {
        if (ban.until !== 0 && Date.now() > ban.until) {
            await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
        } else {
            for (let i = 0; i < 3; i++) {
                try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: userId, group_id: GROUP_ID }); break; }
                catch (e) { await new Promise(r => setTimeout(r, 500)); }
            }
            return;
        }
    }

    // Проверка мута
    const mute = await dbGet("SELECT mute_until, reason FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
    if (mute) {
        if (Date.now() < mute.mute_until) {
            try { await vk.api.messages.delete({ peer_id: peerId, cmids: [context.conversationMessageId], delete_for_all: 1 }); } catch (e) {}
            return;
        } else {
            await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
        }
    }

    // Проверка таймаута (режим тишины)
    const toRow = await dbGet("SELECT v FROM meta WHERE k = ?", [`timeout_${peerId}`]);
    if (toRow && Number(toRow.v) > Date.now()) {
        const lvl = await getUserLevel(userId, peerId, false);
        if (lvl < 3) {
            try { await vk.api.messages.delete({ peer_id: peerId, cmids: [context.conversationMessageId], delete_for_all: 1 }); } catch (e) {}
            return;
        }
    }
});

// ==================== ОТВЕТ НА РЕПОРТ (ТЕКСТОВЫЙ ВВОД) ====================
vk.updates.on('message_new', async (context) => {
    if (context.isOutbox || context.senderId !== ADMIN_ID) return;
    if (!reportReplyStates.has(context.senderId)) return;

    const rid = reportReplyStates.get(context.senderId);
    reportReplyStates.delete(context.senderId);

    const rep = await dbGet("SELECT * FROM reports WHERE id = ?", [rid]);
    if (!rep) return await context.reply("❌ Репорт не найден.");

    const replyText = context.text || "Без ответа";
    await dbRun("UPDATE reports SET status = 'answered' WHERE id = ?", [rid]);

    try {
        await vk.api.messages.send({
            peer_id: Number(rep.reporter_id),
            message: `📩 Ответ администрации по вашему репорту #${rid}:\n\n${replyText}`,
            random_id: 0
        });
    } catch (e) {}

    return await context.reply(`✅ Ответ отправлен игроку ${await getFullName(rep.reporter_id)}.`);
});

// ==================== ПОДКЛЮЧЕНИЕ ОСНОВНЫХ ОБРАБОТЧИКОВ ====================
vk.updates.on('message_new', messageNewHandler);

console.log("ЧАСТЬ 4 ЗАГРУЖЕНА");

// ==================== ЗАПУСК ====================
console.log("=========================================");
console.log("⭐ ЗАПУСК STAR MANAGER — ЧАТ-МЕНЕДЖЕР...");
console.log("=========================================");

vk.updates.startPolling().then(() => {
    console.log("✅ БОТ ЗАПУЩЕН");
}).catch(err => {
    console.error("❌ ОШИБКА СТАРТА:", err);
});

// ==================== КОНЕЦ ФАЙЛА ====================
