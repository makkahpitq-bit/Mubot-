const { VK, Keyboard } = require('vk-io');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');
const Jimp = require('jimp');

console.log("=========================================");
console.log("ВЕРСИЯ NODE.JS:", process.version);
console.log("=========================================");

// ===== НАСТРОЙКИ =====
const TOKEN = "vk1.a.AP1n2HYshIvxjIs4zgHk-8D9YhA5TfocGLGiegFtOPtiBsDsxtU2RY_4muinefxI4qPxKyUB-WaLyKE1BrqAYzPWmxWEBPCvmEoF4AESV9yVn1QOr_OglVaHUxk9ndwasEkxw7lZhl2POVPxMwY20-YsY1OKffhMa62Wn-lv-BoGsG9YmZE6CisTD2_AdJ4FniwDIIQsLajcxjzxW2U3S8YdITWeuQ2GKNmb1657HM0";
const GROUP_ID = 243089386;
const ADMIN_ID = 200005093141;

const DEFAULT_PROFILE_PHOTO = 'https://sun9-40.userapi.com/s/v1/ig2/NjVI-oWypORWXWSX6D7p537O9zXty6K8h4nYerGEy0bZTHcpbvFY_V1nCbVaWBtfVcte4MHBhJWG5Cbb-b5KaM3o.jpg?quality=95&as=32x22,48x34,72x50,108x76,160x112,240x168,277x194&from=bu&cs=277x0';
const ROULETTE_PHOTOS = ['https://sun9-63.userapi.com/s/v1/ig2/to7LopyEWd8Z1KvH7SUG3N1JPeHQpK4NRx_h7wJHnKvpiFbzpGm7k6274tKqxtJkLpU035GKCJTtL9CnOtB5OcM9.jpg?quality=95&as=32x18,48x27,72x40,108x61,160x90,240x135,360x202,480x270,540x304,640x360,720x405,1080x607,1280x720,1440x810,2208x1242&from=bu&cs=2208x0'];

const vk = new VK({ token: TOKEN, apiVersion: '5.199', pollingGroupId: GROUP_ID });
const DATA_DIR = './data';
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
const DB_FILE = path.join(DATA_DIR, 'game.db');
const db = new sqlite3.Database(DB_FILE);

const dbRun = (query, params = []) => new Promise((res, rej) => db.run(query, params, function(e) { e ? rej(e) : res(this); }));
const dbGet = (query, params = []) => new Promise((res, rej) => db.get(query, params, (e, r) => e ? rej(e) : res(r)));
const dbAll = (query, params = []) => new Promise((res, rej) => db.all(query, params, (e, r) => e ? rej(e) : res(r)));

const gameCooldowns = new Map(); // ВОЗВРАЩЕНА ПЕРЕМЕННАЯ
const chsbNotifyCache = new Map(); // ВОЗВРАЩЕНА ПЕРЕМЕННАЯ
const adminStates = new Map(); 

// ===== ДАННЫЕ =====
const BIZ_DATA = {
    'шаурма': { name: '🌯 Шаурма', price: 500000, baseIncome: 2000 },
    'кафе': { name: '☕ Кафе', price: 1500000, baseIncome: 4000 },
    'game zone': { name: '🕹️ Отдел Game Zone', price: 5000000, baseIncome: 6000 },
    'казино': { name: '🎰 Казино', price: 15000000, baseIncome: 10000 },
    'пятерочка': { name: '🏪 24/7 Пятёрочка', price: 50000000, baseIncome: 15000 },
    'транспортная': { name: '🚚 Транспортная компания', price: 75000000, baseIncome: 25000 },
    'строительная': { name: '🏗️ Строительная компания', price: 100000000, baseIncome: 35000 },
    'азс': { name: '⛽ АЗС', price: 150000000, baseIncome: 50000 }
};

const CARS_DATA = {
    'м5 ф90': { name: 'BMW M5 F90', price: 15000000, sellPrice: 10000000 },
    'м5 ф10': { name: 'BMW M5 F10', price: 8000000, sellPrice: 5000000 },
    'м3': { name: 'BMW M3 G80', price: 12000000, sellPrice: 8000000 },
    'мерседес': { name: 'Mercedes-Benz E-Class', price: 10000000, sellPrice: 6000000 },
    'ауди': { name: 'Audi RS7', price: 18000000, sellPrice: 12000000 },
    'ламборгини': { name: 'Lamborghini Huracan', price: 35000000, sellPrice: 25000000 },
    'порше': { name: 'Porsche 911 Turbo', price: 28000000, sellPrice: 20000000 },
    'бугатти': { name: 'Bugatti Chiron', price: 100000000, sellPrice: 80000000 },
    'камри': { name: 'Toyota Camry', price: 5000000, sellPrice: 3000000 }
};

const PROPERTY_DATA = {
    'нижегородская': { name: 'Нижегородская', housePrice: 5000000, garagePrice: 1000000 },
    'рублевка': { name: 'Рублевка', housePrice: 25000000, garagePrice: 5000000 },
    'егоровка': { name: 'Егоровка', housePrice: 50000000, garagePrice: 10000000 },
    'гарель': { name: 'Гарель', housePrice: 100000000, garagePrice: 20000000 }
};

// ===== ИНИЦИАЛИЗАЦИЯ БД =====
async function initDB() {
    await dbRun("CREATE TABLE IF NOT EXISTS users (user_id TEXT PRIMARY KEY, balance INTEGER DEFAULT 1000, reputation INTEGER DEFAULT 0, xp INTEGER DEFAULT 0, level INTEGER DEFAULT 1, reg_date TEXT, duel_wins INTEGER DEFAULT 0, bonus_count INTEGER DEFAULT 0, premium_until INTEGER DEFAULT 0, org TEXT, country TEXT, cars TEXT DEFAULT '[]', reward_cars TEXT DEFAULT '[]', last_bonus_date TEXT, bonus_streak INTEGER DEFAULT 0, sim_card TEXT, winter_cases INTEGER DEFAULT 0, invites INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS active_duels (msg_id TEXT PRIMARY KEY, challenger TEXT, bet INTEGER, peer_id TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS promos (code TEXT PRIMARY KEY, amount INTEGER, limit_count INTEGER, used_by TEXT DEFAULT '')");
    await dbRun("CREATE TABLE IF NOT EXISTS blacklist (user_id TEXT PRIMARY KEY, reason TEXT, until INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS chat_bans (user_id TEXT, peer_id TEXT, reason TEXT, until INTEGER DEFAULT 0, PRIMARY KEY (user_id, peer_id))");
    await dbRun("CREATE TABLE IF NOT EXISTS mutes (user_id TEXT, peer_id TEXT, mute_until INTEGER, reason TEXT, PRIMARY KEY (user_id, peer_id))");
    await dbRun("CREATE TABLE IF NOT EXISTS frozen (user_id TEXT PRIMARY KEY)");
    await dbRun("CREATE TABLE IF NOT EXISTS chat_messages (peer_id TEXT, user_id TEXT, count INTEGER DEFAULT 0, PRIMARY KEY (peer_id, user_id))");
    await dbRun("CREATE TABLE IF NOT EXISTS businesses (user_id TEXT PRIMARY KEY, biz_name TEXT, level INTEGER DEFAULT 1, balance INTEGER DEFAULT 0, last_income INTEGER, last_withdraw INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS rep_limits (user_id TEXT, target_id TEXT, last_given INTEGER, PRIMARY KEY (user_id, target_id))");
    await dbRun("CREATE TABLE IF NOT EXISTS properties (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, location TEXT, tier INTEGER, owner_id TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS warnings (user_id TEXT PRIMARY KEY, count INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, reporter_id TEXT, text TEXT, status TEXT DEFAULT 'pending', chat_id TEXT, reply_text TEXT, rating INTEGER DEFAULT 0, rate_reason TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS complaints (id INTEGER PRIMARY KEY AUTOINCREMENT, reporter_id TEXT, target_id TEXT, reason TEXT, chat_id TEXT, msg_id INTEGER, content TEXT, status TEXT DEFAULT 'pending', reviewer_id TEXT, close_reason TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS winter_event (user_id TEXT PRIMARY KEY, reps_given INTEGER DEFAULT 0, game_score INTEGER DEFAULT 0, msgs_sent INTEGER DEFAULT 0, completed INTEGER DEFAULT 0, last_opened INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS staff (user_id TEXT PRIMARY KEY, role TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS special_cases (user_id TEXT PRIMARY KEY, count INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS orgs (name TEXT PRIMARY KEY, owner_id TEXT, max_slots INTEGER)");
    await dbRun("CREATE TABLE IF NOT EXISTS countries (name TEXT PRIMARY KEY, owner_id TEXT)");

    try { await dbRun("ALTER TABLE users ADD COLUMN reward_cars TEXT DEFAULT '[]'"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN invites INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE chat_bans ADD COLUMN until INTEGER DEFAULT 0"); } catch(e) {}

    await dbRun("INSERT OR IGNORE INTO countries (name) VALUES ('Россия')");
    await dbRun("INSERT OR IGNORE INTO countries (name) VALUES ('Чечня')");
    await dbRun("INSERT OR IGNORE INTO orgs (name, max_slots) VALUES ('ФСБ', 10)");
    await dbRun("INSERT OR IGNORE INTO orgs (name, max_slots) VALUES ('УМВД', 10)");
    await dbRun("INSERT OR IGNORE INTO orgs (name, max_slots) VALUES ('Армия', 5)");
    await dbRun("INSERT OR IGNORE INTO orgs (name, max_slots) VALUES ('Правительство', 3)");

    console.log("--- БАЗА ДАННЫХ ГОТОВА ---");
}
initDB();

// ===== ХЕЛПЕРЫ =====
function parseAmount(str) {
    if (!str) return 0;
    str = String(str).toLowerCase().replace(/\s/g, '');
    if (str.endsWith('всё') || str.endsWith('все') || str.endsWith('вб')) return 'ALL'; 
    let mult = 1;
    if (str.endsWith('кккк') || str.endsWith('kkkk')) { mult = 1000000000000; str = str.slice(0, -4); }
    else if (str.endsWith('ккк') || str.endsWith('kkk')) { mult = 1000000000; str = str.slice(0, -3); }
    else if (str.endsWith('кк') || str.endsWith('kk')) { mult = 1000000; str = str.slice(0, -2); }
    else if (str.endsWith('к') || str.endsWith('k')) { mult = 1000; str = str.slice(0, -1); }
    else if (str.endsWith('м') || str.endsWith('m')) { mult = 1000000; str = str.slice(0, -1); }
    let num = parseFloat(str.replace(',', '.'));
    if (isNaN(num)) return 0;
    return Math.floor(num * mult);
}

function formatShortMoney(num) {
    if (num >= 1000000000000) return (num / 1000000000000).toFixed(2).replace(/\.00$/, '') + 'кккк';
    if (num >= 1000000000) return (num / 1000000000).toFixed(2).replace(/\.00$/, '') + 'ккк';
    if (num >= 1000000) return (num / 1000000).toFixed(2).replace(/\.00$/, '') + 'кк';
    if (num >= 1000) return (num / 1000).toFixed(2).replace(/\.00$/, '') + 'к';
    return num.toString();
}

async function getBalance(userId) {
    const row = await dbGet("SELECT balance FROM users WHERE user_id = ?", [String(userId)]);
    if (!row) { await dbRun("INSERT INTO users (user_id, balance) VALUES (?, 1000)", [String(userId)]); return 1000; }
    return Number(row.balance) || 0;
}

async function updateBalance(userId, amount) {
    const bal = await getBalance(userId);
    let newBal = Math.floor(Number(bal) + Number(amount));
    if (newBal < 0) newBal = 0;
    await dbRun("UPDATE users SET balance = ? WHERE user_id = ?", [newBal, String(userId)]);
}

async function getReputation(userId) {
    const row = await dbGet("SELECT reputation FROM users WHERE user_id = ?", [String(userId)]);
    return row ? (Number(row.reputation) || 0) : 0;
}

async function updateReputation(userId, amount) {
    const rep = await getReputation(userId);
    await dbRun("UPDATE users SET reputation = ? WHERE user_id = ?", [rep + amount, String(userId)]);
}

async function getFullName(userId) {
    try {
        const [user] = await vk.api.users.get({ user_ids: userId });
        return `[id${userId}|${user.first_name} ${user.last_name || ''}]`;
    } catch { return `[id${userId}|Игрок]`; }
}

function formatMoney(num) { return Number(num || 0).toLocaleString('ru-RU'); }

async function getTargetAndReason(message, cmdName) {
    let targetId = null;
    let text = message.text || '';
    let reason = text.replace(new RegExp(`^\\/?${cmdName}\\s*`, 'i'), '');
    if (message.hasReplyMessage) {
        targetId = message.replyMessage.senderId;
    } else {
        const idMatch = reason.match(/\[id(\d+)\|[^\]]+\]/i);
        if (idMatch) { targetId = parseInt(idMatch[1]); reason = reason.replace(idMatch[0], ''); }
        else {
            const mentionMatch = reason.match(/@([a-zA-Z0-9._]+)/i);
            if (mentionMatch) {
                try {
                    const res = await vk.api.utils.resolveScreenName({ screen_name: mentionMatch[1] });
                    if (res.type === 'user') targetId = res.object_id;
                } catch (e) {}
                reason = reason.replace(mentionMatch[0], ''); 
            }
        }
    }
    reason = reason.replace(/[\[\]]/g, '').replace(/"/g, '').trim();
    if (!reason) reason = "Без указания причины";
    return { targetId, reason };
}

async function generateProfileImage(userId) {
    try {
        const [user] = await vk.api.users.get({ user_ids: userId, fields: 'photo_200' });
        const nameText = `${user.first_name} ${user.last_name || ''}`.trim();
        const avatarUrl = user.photo_200 || DEFAULT_PROFILE_PHOTO;
        const avatar = await Jimp.read(avatarUrl); avatar.cover(400, 400);
        const canvas = new Jimp(400, 450, 0x101010FF); canvas.composite(avatar, 0, 0);
        const banner = new Jimp(400, 50, 0x000000B0); canvas.composite(banner, 0, 400);
        try {
            const font = await Jimp.loadFont("https://raw.githubusercontent.com/Fluffffy/jimp-cyrillic-fonts/master/fonts/open-sans-32-white/open-sans-32-white.fnt");
            if (font) canvas.print(font, 0, 405, { text: nameText, alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER, alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE }, 400, 40);
        } catch(e) {
            try {
                const font = await Jimp.loadFont(Jimp.FONT_SANS_32_WHITE);
                canvas.print(font, 0, 405, { text: nameText, alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER, alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE }, 400, 40);
            } catch(e2) {}
        }
        return await canvas.getBufferAsync(Jimp.MIME_PNG);
    } catch (e) { return null; }
}
// ===== ОБРАБОТКА НАЖАТИЙ НА КНОПКИ (CALLBACK) =====
vk.updates.on('message_event', async (context) => {
    let answered = false;
    const safeAnswer = async (params) => {
        if (!answered) {
            answered = true;
            await context.answer(params).catch(() => {});
        }
    };

    try {
        const payload = context.eventPayload;
        const userId = context.userId;
        const peerId = context.peerId;

        // ================= ГЛАВНОЕ МЕНЮ =================
        if (payload.cmd === 'main_menu') {
            await safeAnswer();
            if (payload.action === 'work') return await vk.api.messages.send({ peer_id: peerId, message: "💼 Выберите работу:", keyboard: getWorkKb(), random_id: 0 });
            if (payload.action === 'roulette') return await vk.api.messages.send({ peer_id: peerId, message: "Для создания игры рулетка напишите команду затем цвет красное/черное чет/нечет ставка\nНапример: /рулетка красное 3000", random_id: 0 });
            if (payload.action === 'profile') return await vk.api.messages.send({ peer_id: peerId, message: "Напишите /профиль", random_id: 0 });
            if (payload.action === 'top') return await vk.api.messages.send({ peer_id: peerId, message: "Напишите /топ", random_id: 0 });
        }

        // ================= ПОДДЕРЖКА (СВЯЗЬ С АДМИН) =================
        if (payload.cmd === 'support_start') {
            await safeAnswer();
            return await vk.api.messages.edit({ 
                peer_id: peerId, 
                message: "📩 Связь с администрацией\n\nВыберите действие:", 
                keyboard: supportMenuKb.toString(), 
                conversation_message_id: context.conversationMessageId 
            });
        }

        if (payload.cmd === 'support_write') {
            await safeAnswer();
            adminStates.set(userId, 'support_wait');
            return await vk.api.messages.send({ 
                peer_id: peerId, 
                message: "✍️ Напишите вашу проблему одним сообщением. Оно будет отправлено администрации.", 
                random_id: 0 
            });
        }

        if (payload.cmd === 'support_back') {
            await safeAnswer();
            return await vk.api.messages.edit({ 
                peer_id: peerId, 
                message: "👋 Привет! Выбери действие:", 
                keyboard: mainLsKb.toString(), 
                conversation_message_id: context.conversationMessageId 
            });
        }

        // ================= МОИ ТАЧКИ / РЕВАРД =================
        if (payload.cmd === 'my_cars') {
            await safeAnswer();
            const u = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
            const carsArr = JSON.parse(u?.cars || '[]');
            if (carsArr.length === 0) return await vk.api.messages.send({ peer_id: peerId, message: "🚗 У вас нет машин в автопарке.", random_id: 0 });
            return await vk.api.messages.send({ peer_id: peerId, message: `🚗 Ваш Автопарк (${carsArr.length}/30):\n\n${carsArr.join('\n')}`, random_id: 0 });
        }

        if (payload.cmd === 'my_garage') {
            await safeAnswer();
            const garage = await dbGet("SELECT location, tier FROM properties WHERE owner_id = ? AND type = 'garage'", [String(userId)]);
            if (!garage) return await vk.api.messages.send({ peer_id: peerId, message: "🏘️ У вас нет гаража.", random_id: 0 });
            return await vk.api.messages.send({ peer_id: peerId, message: `🏘️ Ваш гараж: ${garage.location} (Т${garage.tier})`, random_id: 0 });
        }

        // ================= СИСТЕМА ЖАЛОБ =================
        if (payload.cmd === 'complaint_take') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp || comp.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Жалоба уже рассмотрена или взята другим модератором.' });
            
            await dbRun("UPDATE complaints SET status = 'in_progress', reviewer_id = ? WHERE id = ?", [String(userId), payload.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Жалоба взята на рассмотрение.' });
            
            const actionKb = getComplaintActionKb(payload.id);
            const roleRow = await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(userId)]);
            const modRole = roleRow ? roleRow.role : 'Модератор';
            try { await vk.api.messages.send({ peer_id: comp.chat_id, message: `⚖️ Жалоба №${payload.id} взята на рассмотрение ${modRole}ом ${await getFullName(userId)}.`, random_id: 0 }); } catch(e) {}
            
            return await vk.api.messages.edit({ 
                peer_id: peerId, 
                message: `Вы взяли жалобу №${payload.id} на рассмотрение.\n\nНарушитель: ${await getFullName(comp.target_id)}\nПричина: ${comp.reason}\nСодержимое: «${comp.content}»\n\nВыберите действие:`, 
                keyboard: actionKb, 
                conversation_message_id: context.conversationMessageId 
            });
        }

        if (payload.cmd === 'complaint_punish') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp || comp.status !== 'in_progress') return await safeAnswer({ type: 'show_snackbar', text: '❌ Жалоба не на рассмотрении.' });
            if (String(userId) !== comp.reviewer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Вы не брали эту жалобу.' });
            
            await safeAnswer();
            adminStates.set(userId, `complaint_punish_${payload.id}`);
            return await vk.api.messages.send({ 
                peer_id: peerId, 
                message: `Введите команду наказания для нарушителя (без указания @ника).\n\nПример: /mute 30 2.4\nДоступные: /mute [мин] [причина], /kick [причина], /ban [дней] [причина]`, 
                random_id: 0 
            });
        }

        if (payload.cmd === 'complaint_close_start') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp) return await safeAnswer({ type: 'show_snackbar', text: '❌ Жалоба не найдена.' });
            if (comp.status === 'closed' || comp.status === 'punished') return await safeAnswer({ type: 'show_snackbar', text: '❌ Жалоба уже закрыта.' });
            
            await safeAnswer();
            adminStates.set(userId, `complaint_close_reason_${payload.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Напишите причину закрытия жалобы №${payload.id}:`, random_id: 0 });
        }

        // ================= ТОРГОВЛЯ (ДОМ / ГАРАЖ) =================
        if (payload.cmd === 'trade_accept') {
            const trade = await dbGet("SELECT * FROM trades WHERE id = ?", [payload.trade_id]);
            if (!trade || trade.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Сделка уже неактуальна.' });
            if (String(userId) !== trade.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Это не ваше предложение.' });

            const buyerBal = await getBalance(userId);
            if (buyerBal < trade.price) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас недостаточно монеток!' });

            const prop = await dbGet("SELECT * FROM properties WHERE id = ? AND owner_id = ?", [trade.prop_id, trade.seller_id]);
            if (!prop) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недвижимость больше не принадлежит продавцу.' });

            await updateBalance(userId, -trade.price);
            await updateBalance(trade.seller_id, trade.price);
            await dbRun("UPDATE properties SET owner_id = ? WHERE id = ?", [String(userId), prop.id]);
            await dbRun("UPDATE trades SET status = 'accepted' WHERE id = ?", [trade.id]);

            await safeAnswer({ type: 'show_snackbar', text: '✅ Вы купили недвижимость!' });
            try { await vk.api.messages.send({ peer_id: trade.seller_id, message: `✅ Игрок ${await getFullName(userId)} принял ваше предложение и купил недвижимость за ${formatMoney(trade.price)}$!`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Вы успешно купили ${trade.type === 'house' ? 'дом' : 'гараж'} за ${formatMoney(trade.price)}$!`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'trade_decline') {
            const trade = await dbGet("SELECT * FROM trades WHERE id = ?", [payload.trade_id]);
            if (!trade || trade.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Сделка уже неактуальна.' });
            if (String(userId) !== trade.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Это не ваше предложение.' });

            await dbRun("UPDATE trades SET status = 'declined' WHERE id = ?", [trade.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Вы отказались от покупки.' });
            try { await vk.api.messages.send({ peer_id: trade.seller_id, message: `❌ Игрок ${await getFullName(userId)} отказался покупать вашу недвижимость.`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `❌ Вы отказались от покупки.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ================= ТОП =================
        if (payload.cmd === 'top_menu' || payload.cmd === 'top_back') {
            if (String(userId) !== String(payload.author)) return await safeAnswer({ type: 'show_snackbar', text: '❌ Чужое меню!' });
            let type = payload.type || 'msgs'; let scope = payload.scope || 'chat'; let repType = payload.repType || 'pos';
            if (payload.cmd === 'top_back') { type = 'msgs'; scope = 'chat'; }

            const title = await generateTopText(type, scope, repType, '', peerId);
            await safeAnswer();
            const kb = getTopKb(payload.author, type, scope, repType);

            if (context.peerId === context.userId) {
                return await vk.api.messages.send({ peer_id: peerId, message: title, keyboard: kb, random_id: 0 });
            } else {
                return await vk.api.messages.edit({ peer_id: peerId, message: title, keyboard: kb, conversation_message_id: context.conversationMessageId });
            }
        }

        // ================= РОЛИ =================
        if (payload.cmd === 'set_role') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец.' });
            const target = payload.target; const role = payload.role;
            await dbRun("REPLACE INTO staff (user_id, role) VALUES (?, ?)", [String(target), role]);
            
            if (role === 'Разработчик' || role === 'Администратор') {
                try { await vk.api.messages.send({ peer_id: Number(target), message: `👑 Вам выдана должность: ${role}!\nТеперь вы можете отвечать на репорты.`, random_id: 0 }); } catch(e) {}
            }
            await safeAnswer({ type: 'show_snackbar', text: `✅ Роль ${role} выдана!` });
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Пользователь ${await getFullName(target)} назначен на должность: ${role}`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ================= РЕПОРТЫ =================
        if (payload.cmd === 'report_reply') {
            if (userId !== ADMIN_ID && !(await dbGet("SELECT role FROM staff WHERE user_id = ? AND role = 'Разработчик'", [String(userId)]))) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Только для владельца/разработчика.' });
            }
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт закрыт.' });
            
            await safeAnswer();
            adminStates.set(userId, `reply_${payload.report_id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Напишите ответ для [id${report.reporter_id}|Игрока]:`, random_id: 0 });
        }

        if (payload.cmd === 'report_spam') {
            if (userId !== ADMIN_ID && !(await dbGet("SELECT role FROM staff WHERE user_id = ? AND role = 'Разработчик'", [String(userId)]))) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Только для владельца/разработчика.' });
            }
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт закрыт.' });

            const reporterId = report.reporter_id;
            const w = await dbGet("SELECT count FROM warnings WHERE user_id = ?", [String(reporterId)]);
            let warns = w ? w.count + 1 : 1;
            const spamMsg = `❌ ВАШ РЕПОРТ ОТКЛОНЕН!\nПричина: СПАМ/ФЛУД.\nСчет: ${warns}/3.\n⚠️ При 3 предупреждениях — ЧС бота!`;

            if (warns >= 3) {
                await dbRun("REPLACE INTO blacklist (user_id, reason, until) VALUES (?, ?, ?)", [String(reporterId), "Спам по репорту (3/3)", Date.now() + 86400000]); 
                await dbRun("DELETE FROM warnings WHERE user_id = ?", [String(reporterId)]);
                try { const banKb = Keyboard.builder().inline().urlButton({ label: 'Обжалование', url: `https://vk.ru/topic-243089386_69303056` }); await vk.api.messages.send({ peer_id: reporterId, message: spamMsg + `\n\n😈 Вы в ЧС на 1 день.`, keyboard: banKb.toString(), random_id: 0 }); } catch(e){}
            } else {
                await dbRun("REPLACE INTO warnings (user_id, count) VALUES (?, ?)", [String(reporterId), warns]);
                try { await vk.api.messages.send({ peer_id: reporterId, message: spamMsg, random_id: 0 }); } catch(e){}
            }
            
            await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Репорт отклонен (Спам)' });
            return await vk.api.messages.edit({ peer_id: peerId, message: `🚫 Репорт отклонен как Спам.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'report_rate_start') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка.' });
            if (String(userId) !== report.reporter_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваш репорт.' });
            if (report.rating > 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже оценено.' });

            await safeAnswer();
            adminStates.set(userId, `rating_${report.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `⭐ Оценка от 1 до 10:\n(1-4 = Плохо, 5-10 = Хорошо)`, random_id: 0 });
        }

        if (payload.cmd === 'report_bad_reason') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status === 'closed') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт уже закрыт.' });
            await dbRun("UPDATE reports SET status = 'closed', rate_reason = ? WHERE id = ?", [payload.reason, payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Жалоба отправлена.' });
            try { await vk.api.messages.send({ peer_id: ADMIN_ID, message: `⚠️ Плохая оценка репорта #${report.id}!\nИгрок: [id${report.reporter_id}|Игрок]\nПричина: ${payload.reason}`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `🙏 Спасибо за отзыв!\nЗафиксировано: ${payload.reason}.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'report_good_reason') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status === 'closed') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт уже закрыт.' });
            await dbRun("UPDATE reports SET status = 'closed', rate_reason = ? WHERE id = ?", [payload.reason, payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Спасибо за хорошую оценку!' });
            try { await vk.api.messages.send({ peer_id: ADMIN_ID, message: `🌟 Хорошая оценка репорта #${report.id}!\nИгрок: [id${report.reporter_id}|Игрок]\nПлюс: ${payload.reason}`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Спасибо!\nМы рады, что помогли. Репорт закрыт.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'report_close') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка.' });
            await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Репорт закрыт.' });
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Репорт закрыт. Спасибо!`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ================= БИЗНЕС =================
        if (payload.cmd === 'biz_withdraw') {
            if (String(userId) !== String(payload.author)) return await safeAnswer({ type: 'show_snackbar', text: '❌ Чужое меню.' });
            const biz = await dbGet("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (!biz) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нет бизнеса.' });
            const now = Date.now();
            if (now - biz.last_withdraw < 3600000) return await safeAnswer({ type: 'show_snackbar', text: `⏳ Ждите ${Math.floor((3600000 - (now - biz.last_withdraw))/60000)} мин.` });
            const bizData = Object.values(BIZ_DATA).find(b => b.name === biz.biz_name) || { baseIncome: 1000 };
            const earned = Math.floor((now - biz.last_income) * ((bizData.baseIncome * biz.level) / 180000));
            const total = Number(biz.balance) + earned;
            if (total <= 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Пусто.' });
            await updateBalance(userId, total);
            await dbRun("UPDATE businesses SET balance = 0, last_income = ?, last_withdraw = ? WHERE user_id = ?", [now, now, String(userId)]);
            await safeAnswer({ type: 'show_snackbar', text: `✅ Выведено ${formatMoney(total)}$!` });
            return await vk.api.messages.edit({ peer_id: peerId, message: `🏢 Выведено: ${formatMoney(total)}$`, keyboard: getBizKb(userId), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'biz_upgrade') {
            if (String(userId) !== String(payload.author)) return await safeAnswer({ type: 'show_snackbar', text: '❌ Чужое меню.' });
            const biz = await dbGet("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (!biz || biz.level >= 5) return await safeAnswer({ type: 'show_snackbar', text: '❌ Макс уровень или нет бизнеса.' });
            const cost = biz.level * 5000000;
            if (await getBalance(userId) < cost) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас недостаточно монеток' });
            await updateBalance(userId, -cost);
            await dbRun("UPDATE businesses SET level = level + 1 WHERE user_id = ?", [String(userId)]);
            await safeAnswer();
            return await vk.api.messages.edit({ peer_id: peerId, message: `🏢 Уровень повышен! Теперь ${biz.level + 1}/5`, keyboard: getBizKb(userId), conversation_message_id: context.conversationMessageId });
        }
        
        if (payload.cmd === 'biz_sell') {
             if (String(userId) !== String(payload.author)) return await safeAnswer({ type: 'show_snackbar', text: '❌ Чужое меню.' });
             const biz = await dbGet("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
             if (!biz) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нет бизнеса.' });
             await updateBalance(userId, 10000000);
             await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(userId)]);
             await safeAnswer({ type: 'show_snackbar', text: '🔥 Бизнес слит! +10кк' });
             return await vk.api.messages.edit({ peer_id: peerId, message: `🔥 Вы слили бизнес за 10,000,000$!`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ================= РАБОТА =================
        if (payload.cmd === 'work_do') {
            const now = Date.now();
            const workRow = await dbGet("SELECT count, last_reset FROM work_cd WHERE user_id = ?", [String(userId)]);
            let count = workRow ? Number(workRow.count) : 0; let lastReset = workRow ? Number(workRow.last_reset) : 0;
            if (now - lastReset >= 3600000) { count = 0; lastReset = now; }
            if (count >= 3) return await safeAnswer({ type: 'show_snackbar', text: `⏳ Лимит работ (3/ч). Ждите.` });

            if (payload.type === 'Такси') {
                const u = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
                if (JSON.parse(u?.cars || '[]').length === 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нужна машина для такси.' });
            }
            await safeAnswer();
            count++;
            await dbRun("REPLACE INTO work_cd (user_id, count, last_reset) VALUES (?, ?, ?)", [String(userId), count, lastReset]);
            const earned = Math.floor(Math.random() * 6000) + 1000;
            await updateBalance(userId, earned);
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Работа (${payload.type}): +${formatMoney(earned)}$\nОсталось: ${3-count}/3`, keyboard: getWorkKb(), conversation_message_id: context.conversationMessageId });
        }

        // ================= ДУЭЛЬ =================
        if (payload.cmd === 'duel_accept') {
            const row = await dbGet("SELECT challenger, bet FROM active_duels WHERE msg_id = ?", [payload.duel_id]);
            if (row) {
                if (String(userId) === row.challenger) return await safeAnswer({ type: 'show_snackbar', text: '❌ С собой нельзя!' });
                if (await getBalance(userId) < row.bet) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас недостаточно монеток' });
                
                const winnerId = Math.random() < 0.5 ? parseInt(row.challenger) : userId;
                const loserId = winnerId === userId ? parseInt(row.challenger) : userId;
                const prize = Math.floor(row.bet * 1.8);
                
                await updateBalance(winnerId, prize);
                await updateBalance(loserId, -row.bet);
                await dbRun("UPDATE users SET duel_wins = duel_wins + 1 WHERE user_id = ?", [String(winnerId)]);
                await dbRun("DELETE FROM active_duels WHERE msg_id = ?", [payload.duel_id]);
                
                await safeAnswer();
                return await vk.api.messages.edit({ peer_id: peerId, message: `⚔️ Победа: ${await getFullName(winnerId)}\nПроигрыш: ${await getFullName(loserId)}\n💰 ${prize}$`, keyboard: "", disable_mentions: 1, conversation_message_id: context.conversationMessageId });
            }
        }

        // ================= МИНЫ =================
        if (payload.cmd === 'mines_set') {
            const row = await dbGet("SELECT bet FROM games WHERE game_id = ? AND user_id = ?", [String(payload.gameId), String(userId)]);
            if (!row) return await safeAnswer({ type: 'show_snackbar', text: '❌ Игра устарела.' });
            const minesArr = [];
            while(minesArr.length < Number(payload.count)) {
                const r = Math.floor(Math.random() * 9) + 1;
                if (!minesArr.includes(r)) minesArr.push(r);
            }
            await dbRun("UPDATE games SET mines = ?, opened = '[]', multiplier = 1.0, start_time = 0 WHERE game_id = ?", [JSON.stringify(minesArr), String(payload.gameId)]);
            const ui = getMinesGameUI(String(payload.gameId), row.bet, Number(payload.count), minesArr, [], false, null, await getFullName(userId), await getBalance(userId), 0);
            await safeAnswer();
            return await vk.api.messages.edit({ peer_id: peerId, message: ui.text, keyboard: ui.kb, conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'mines_click') {
            const row = await dbGet("SELECT bet, mines, opened, multiplier FROM games WHERE game_id = ? AND user_id = ?", [String(payload.gameId), String(userId)]);
            if (!row) return;
            const bet = row.bet; const mines = JSON.parse(row.mines); const opened = JSON.parse(row.opened); const cell = Number(payload.cell);
            if (opened.includes(cell)) return;
            opened.push(cell);
            let isLoss = false, hitCell = null, currentMoney = 0;

            if (mines.includes(cell)) {
                isLoss = true; hitCell = cell;
                await updateBalance(userId, -bet);
                await dbRun("DELETE FROM games WHERE game_id = ?", [String(payload.gameId)]);
            } else {
                let mult = 1.0;
                for (let i = 0; i < opened.length; i++) mult *= (9 - i) / (9 - mines.length - i);
                mult = Math.round(mult * 0.95 * 100) / 100;
                currentMoney = Math.floor(bet * mult);
                if (opened.length === (9 - mines.length)) {
                    await updateBalance(userId, currentMoney);
                    await dbRun("DELETE FROM games WHERE game_id = ?", [String(payload.gameId)]);
                    isLoss = true; hitCell = -1;
                } else {
                    await dbRun("UPDATE games SET opened = ?, multiplier = ? WHERE game_id = ?", [JSON.stringify(opened), mult, String(payload.gameId)]);
                }
            }
            const balance = await getBalance(userId); const name = await getFullName(userId);
            await safeAnswer();
            if (isLoss) {
                const ui = getMinesGameUI(String(payload.gameId), bet, mines.length, mines, opened, true, hitCell, name, balance);
                let text = hitCell === -1 ? `🏆 ПОБЕДА!\n+${currentMoney}$` : ui.text;
                return await vk.api.messages.edit({ peer_id: peerId, message: text, keyboard: ui.kb, conversation_message_id: context.conversationMessageId });
            } else {
                const ui = getMinesGameUI(String(payload.gameId), bet, mines.length, mines, opened, false, null, name, balance, 0);
                return await vk.api.messages.edit({ peer_id: peerId, message: ui.text, keyboard: ui.kb, conversation_message_id: context.conversationMessageId });
            }
        }

        if (payload.cmd === 'mines_cashout') {
            const row = await dbGet("SELECT bet, multiplier, mines, opened FROM games WHERE game_id = ? AND user_id = ?", [String(payload.gameId), String(userId)]);
            if (!row) return;
            const opened = JSON.parse(row.opened);
            if (opened.length === 0) return; 
            const win = Math.floor(row.bet * row.multiplier);
            await updateBalance(userId, win);
            await dbRun("DELETE FROM games WHERE game_id = ?", [String(payload.gameId)]);
            await safeAnswer();
            return await vk.api.messages.edit({ peer_id: peerId, message: `💰 Забрано: ${win}$ (x${row.multiplier})\nБаланс: ${formatMoney(await getBalance(userId))}$`, keyboard: buildMinesKb(String(payload.gameId), opened, JSON.parse(row.mines), true, null), conversation_message_id: context.conversationMessageId });
        }

        await safeAnswer();
    } catch (e) {
        console.error("Callback Error:", e);
        await safeAnswer({ type: 'show_snackbar', text: '⚠️ Ошибка.' });
    }
});

// ===== СИСТЕМА ПРИГЛАШЕНИЙ (ПРЕМИУМ) И ПРОВЕРКА БАНОВ =====
vk.updates.on('chat_invite_user', async (context) => {
    if (context.memberId > 0) {
        const globalBan = await dbGet("SELECT reason, until FROM blacklist WHERE user_id = ?", [String(context.memberId)]);
        if (globalBan) {
            if (globalBan.until !== 0 && Date.now() > globalBan.until) {
                await dbRun("DELETE FROM blacklist WHERE user_id = ?", [String(context.memberId)]);
            } else {
                try { 
                    await vk.api.messages.removeChatUser({ chat_id: context.peerId - 2000000000, user_id: context.memberId, group_id: GROUP_ID }); 
                    let timeStr = globalBan.until === 0 ? "навсегда" : `на ${Math.ceil((globalBan.until - Date.now()) / 86400000)} дней`;
                    await vk.api.messages.send({ peer_id: context.peerId, message: `🚫 Пользователь ${await getFullName(context.memberId)} находится в общем списке блокировки во всех беседах ${timeStr}.\nПричина: ${globalBan.reason}`, random_id: 0, disable_mentions: 1 });
                } catch(e) {}
                return;
            }
        }
        
        const chatBan = await dbGet("SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
        if (chatBan) {
            if (chatBan.until !== 0 && Date.now() > chatBan.until) {
                await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
            } else {
                try {
                    await vk.api.messages.removeChatUser({ chat_id: context.peerId - 2000000000, user_id: context.memberId, group_id: GROUP_ID });
                    let timeStr = chatBan.until === 0 ? "навсегда" : `на ${Math.ceil((chatBan.until - Date.now()) / 86400000)} дней`;
                    await vk.api.messages.send({ peer_id: context.peerId, message: `🚫 Пользователь ${await getFullName(context.memberId)} имеет блокировку в беседе ${timeStr} по причине: ${chatBan.reason}`, random_id: 0, disable_mentions: 1 });
                } catch(e) {} 
                return;
            }
        }

        // Система приглашений (для Премиума)
        try {
            const members = await vk.api.messages.getConversationMembers({ peer_id: context.peerId });
            const invitedMember = members.items.find(m => m.member_id == context.memberId);
            if (invitedMember && invitedMember.invited_by > 0) {
                const inviterId = invitedMember.invited_by;
                if (inviterId !== ADMIN_ID) {
                    await dbRun("UPDATE users SET invites = COALESCE(invites, 0) + 1 WHERE user_id = ?", [String(inviterId)]);
                    try { await vk.api.messages.send({ peer_id: inviterId, message: `👋 Вы пригласили нового участника! Ваш прогресс приглашений для Премиума увеличен. Проверить: /premium`, random_id: 0 }); } catch(e) {}
                }
            }
        } catch(e) {}
    }

    // Приветствие бота
    if (String(context.memberId) === String(-GROUP_ID)) {
        let isAdmin = false;
        try {
            const members = await vk.api.messages.getConversationMembers({ peer_id: context.peerId });
            const bot = members.items.find(m => m.member_id == -GROUP_ID || m.member_id == GROUP_ID);
            isAdmin = bot && bot.is_admin;
        } catch(e) {}

        const greetText = isAdmin ? "Привет! Я Game Zone Bot. Права есть. Пиши /help." : "Привет! Я Game Zone Bot. Дай админку для полной работы. Пиши /help.";
        const actKb = Keyboard.builder().inline().callbackButton({ label: 'Активировать', payload: { cmd: 'activate_bot' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: 'Отмена', payload: { cmd: 'decline_bot' }, color: Keyboard.NEGATIVE_COLOR });
        
        try {
            await vk.api.messages.send({ peer_id: context.peerId, message: greetText, keyboard: actKb.toString(), random_id: 0, group_id: GROUP_ID, disable_mentions: 1 });
        } catch (err) { console.error(err); }
    }
});

// ===== ЗАПУСК =====
console.log("=========================================");
console.log("ЗАПУСК GAME ZONE BOT...");
console.log("=========================================");

vk.updates.startPolling().then(() => {
    console.log("--- БОТ ЗАПУЩЕН ---");
}).catch(err => {
    console.error("ОШИБКА СТАРТА:", err);
});