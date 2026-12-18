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
const BOT_LS_LINK = `https://vk.com/gim${GROUP_ID}?sel=-${GROUP_ID}`;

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

const adminStates = new Map();
const chsbNotifyCache = new Map();
const userNameCache = new Map();
const pendingCarSells = new Map();
let pendingCarSellId = 1;

// ===== ДАННЫЕ =====
const BIZ_DATA = { 'шаурма': { name: '🌯 Шаурма', price: 500000, baseIncome: 2000 }, 'кафе': { name: '☕ Кафе', price: 1500000, baseIncome: 4000 }, 'game zone': { name: '🕹️ Отдел Game Zone', price: 5000000, baseIncome: 6000 }, 'казино': { name: '🎰 Казино', price: 15000000, baseIncome: 10000 }, 'пятерочка': { name: '🏪 24/7 Пятёрочка', price: 50000000, baseIncome: 15000 }, 'транспортная': { name: '🚚 Транспортная компания', price: 75000000, baseIncome: 25000 }, 'строительная': { name: '🏗️ Строительная компания', price: 100000000, baseIncome: 35000 }, 'азс': { name: '⛽ АЗС', price: 150000000, baseIncome: 50000 } };
const CARS_DATA = { 'м5 ф90': { name: 'BMW M5 F90', price: 15000000, sellPrice: 10000000 }, 'м5 ф10': { name: 'BMW M5 F10', price: 8000000, sellPrice: 5000000 }, 'м3': { name: 'BMW M3 G80', price: 12000000, sellPrice: 8000000 }, 'мерседес': { name: 'Mercedes-Benz E-Class', price: 10000000, sellPrice: 6000000 }, 'ауди': { name: 'Audi RS7', price: 18000000, sellPrice: 12000000 }, 'ламборгини': { name: 'Lamborghini Huracan', price: 35000000, sellPrice: 25000000 }, 'порше': { name: 'Porsche 911 Turbo', price: 28000000, sellPrice: 20000000 }, 'бугатти': { name: 'Bugatti Chiron', price: 100000000, sellPrice: 80000000 }, 'камри': { name: 'Toyota Camry', price: 5000000, sellPrice: 3000000 } };
const PROPERTY_DATA = { 'нижегородская': { name: 'Нижегородская', housePrice: 5000000, garagePrice: 1000000 }, 'рублевка': { name: 'Рублевка', housePrice: 25000000, garagePrice: 5000000 }, 'егоровка': { name: 'Егоровка', housePrice: 50000000, garagePrice: 10000000 }, 'гарель': { name: 'Гарель', housePrice: 100000000, garagePrice: 20000000 } };

const SPECIAL_CASE_CARS = [
    { name: 'Gelik 63', sell: 5000000 },
    { name: 'Gelik 65', sell: 2500000 },
    { name: 'Grabus Mercedes Benz', sell: 10000000 },
    { name: 'Rols', sell: 15000000 },
    { name: 'BMW M5 F90 (ДПС)', sell: 50000000 },
    { name: 'BMW M5 F90', sell: 6000000 },
    { name: 'Bugatti Veyron', sell: 100000000 },
    { name: 'Bugatti Chiron', sell: 120000000 },
    { name: 'BMW M5 f10', sell: 4000000 },
    { name: 'Maklaren', sell: 7500000 },
    { name: 'BMW f7', sell: 10000000 },
    { name: 'BMW f6', sell: 4500000 },
    { name: 'Mercedes Benz', sell: 3000000 }
];

const WINTER_CASE_PRIZES = [
    { type: 'money', val: 50000000, text: '50кк' },
    { type: 'money', val: 100000000, text: '100кк' },
    { type: 'premium', val: 7, text: 'Премиум 7 дней' },
    { type: 'rep', val: 30, text: '30 репутации' },
    { type: 'level', val: 100, text: '100 уровень' },
    { type: 'car', val: 'Lada priora', text: 'Lada priora (госс 450к)' },
    { type: 'car', val: 'Grant', text: 'Grant (госс 500к)' },
    { type: 'level', val: 50, text: '50 уровень' },
    { type: 'money', val: 200000000, text: '200кк' },
    { type: 'money', val: 20000000, text: '20кк' }
];

const FORTUNE_PRIZES = [
    { type: 'money', val: 1000000, text: '1кк' },
    { type: 'money', val: 2000000, text: '2кк' },
    { type: 'money', val: 3000000, text: '3кк' },
    { type: 'xp', val: 500, text: '500 опыта' },
    { type: 'level', val: 5, text: '5 лвл' },
    { type: 'level', val: 10, text: '10 лвл' }
];

// ===== ИНИЦИАЛИЗАЦИЯ БД =====
async function initDB() {
    await dbRun("CREATE TABLE IF NOT EXISTS users (user_id TEXT PRIMARY KEY, balance INTEGER DEFAULT 1000, reputation INTEGER DEFAULT 0, xp INTEGER DEFAULT 0, level INTEGER DEFAULT 1, reg_date TEXT, bonus_count INTEGER DEFAULT 0, premium_until INTEGER DEFAULT 0, org TEXT, country TEXT, cars TEXT DEFAULT '[]', reward_cars TEXT DEFAULT '[]', last_bonus_date TEXT, bonus_streak INTEGER DEFAULT 0, sim_card TEXT, winter_cases INTEGER DEFAULT 0, invites INTEGER DEFAULT 0, last_reward INTEGER DEFAULT 0, ls_visited INTEGER DEFAULT 0)");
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
    await dbRun("CREATE TABLE IF NOT EXISTS winter_event (user_id TEXT PRIMARY KEY, reps_given INTEGER DEFAULT 0, game_score INTEGER DEFAULT 0, msgs_sent INTEGER DEFAULT 0, completed INTEGER DEFAULT 0, last_opened INTEGER DEFAULT 0, event_end_time INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS staff (user_id TEXT PRIMARY KEY, role TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS special_cases (user_id TEXT PRIMARY KEY, count INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS orgs (name TEXT PRIMARY KEY, owner_id TEXT, max_slots INTEGER)");
    await dbRun("CREATE TABLE IF NOT EXISTS countries (name TEXT PRIMARY KEY, owner_id TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS trades (id INTEGER PRIMARY KEY AUTOINCREMENT, seller_id TEXT, buyer_id TEXT, type TEXT, prop_id INTEGER, price INTEGER, status TEXT DEFAULT 'pending')");
    await dbRun("CREATE TABLE IF NOT EXISTS games (game_id TEXT PRIMARY KEY, user_id TEXT, bet INTEGER, mines TEXT, opened TEXT, multiplier REAL, msg_id TEXT, start_time INTEGER)");
    await dbRun("CREATE TABLE IF NOT EXISTS work_cd (user_id TEXT PRIMARY KEY, count INTEGER, last_reset INTEGER)");
    await dbRun("CREATE TABLE IF NOT EXISTS fortune_cd (user_id TEXT PRIMARY KEY, last_used INTEGER)");
    await dbRun("CREATE TABLE IF NOT EXISTS sim_cards (number TEXT PRIMARY KEY, owner_id TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS license_plates (plate TEXT PRIMARY KEY, owner_id TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS debts (id INTEGER PRIMARY KEY AUTOINCREMENT, lender_id TEXT, borrower_id TEXT, amount INTEGER, due_date INTEGER, status TEXT DEFAULT 'pending')");
    await dbRun("CREATE TABLE IF NOT EXISTS car_sales (id INTEGER PRIMARY KEY AUTOINCREMENT, seller_id TEXT, buyer_id TEXT, car_index INTEGER, price INTEGER, status TEXT DEFAULT 'pending')");

    try { await dbRun("ALTER TABLE users ADD COLUMN ls_visited INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN reward_cars TEXT DEFAULT '[]'"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN invites INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN last_reward INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN winter_cases INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE chat_bans ADD COLUMN until INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE winter_event ADD COLUMN event_end_time INTEGER DEFAULT 0"); } catch(e) {}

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
function formatShortMoney(num) { if (num >= 1000000000000) return (num / 1000000000000).toFixed(2).replace(/\.00$/, '') + 'кккк'; if (num >= 1000000000) return (num / 1000000000).toFixed(2).replace(/\.00$/, '') + 'ккк'; if (num >= 1000000) return (num / 1000000).toFixed(2).replace(/\.00$/, '') + 'кк'; if (num >= 1000) return (num / 1000).toFixed(2).replace(/\.00$/, '') + 'к'; return num.toString(); }
async function getBalance(userId) { const row = await dbGet("SELECT balance FROM users WHERE user_id = ?", [String(userId)]); if (!row) { await dbRun("INSERT INTO users (user_id, balance, reg_date) VALUES (?, 1000, ?)", [String(userId), new Date().toLocaleDateString('ru-RU')]); return 1000; } return Number(row.balance) || 0; }
async function updateBalance(userId, amount) { const bal = await getBalance(userId); let newBal = Math.floor(Number(bal) + Number(amount)); if (newBal < 0) newBal = 0; await dbRun("UPDATE users SET balance = ? WHERE user_id = ?", [newBal, String(userId)]); }
async function getReputation(userId) { const row = await dbGet("SELECT reputation FROM users WHERE user_id = ?", [String(userId)]); return row ? (Number(row.reputation) || 0) : 0; }
async function updateReputation(userId, amount) { const rep = await getReputation(userId); await dbRun("UPDATE users SET reputation = ? WHERE user_id = ?", [rep + amount, String(userId)]); }
async function getFullName(userId) { if (userNameCache.has(String(userId))) { const cached = userNameCache.get(String(userId)); if (Date.now() - cached.time < 3600000) return cached.name; } try { const [user] = await vk.api.users.get({ user_ids: userId }); const name = `[id${userId}|${user.first_name} ${user.last_name || ''}]`; userNameCache.set(String(userId), { name, time: Date.now() }); return name; } catch { return `[id${userId}|Игрок]`; } }
function formatMoney(num) { return Number(num || 0).toLocaleString('ru-RU'); }

function formatTimeLeft(ms) {
    if (ms < 0) ms = 0;
    const secs = Math.floor(ms / 1000);
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getCarGosPrice(carName) {
    const clean = carName.replace(/\s*\[.*?\]\s*$/, '').trim();
    const lower = clean.toLowerCase();
    for (const data of Object.values(CARS_DATA)) { if (data.name.toLowerCase() === lower) return { price: data.sellPrice, cleanName: data.name }; }
    for (const sp of SPECIAL_CASE_CARS) { if (sp.name.toLowerCase() === lower) return { price: sp.sell, cleanName: sp.name }; }
    if (lower === 'lada priora') return { price: 450000, cleanName: 'Lada priora' };
    if (lower === 'grant') return { price: 500000, cleanName: 'Grant' };
    for (const [key, data] of Object.entries(CARS_DATA)) { if (lower === key || lower === data.name.toLowerCase()) return { price: data.sellPrice, cleanName: data.name }; }
    return { price: 50000000, cleanName: clean };
}

async function getTargetAndReason(message, cmdName) {
    let targetId = null; let text = message.text || ''; let reason = text.replace(new RegExp(`^\\/?${cmdName}\\s*`, 'i'), '');
    if (message.hasReplyMessage) { targetId = message.replyMessage.senderId; } else {
        const idMatch = reason.match(/\[id(\d+)\|[^\]]+\]/i); if (idMatch) { targetId = parseInt(idMatch[1]); reason = reason.replace(idMatch[0], ''); } else {
            const mentionMatch = reason.match(/@([a-zA-Z0-9._]+)/i); if (mentionMatch) { try { const res = await vk.api.utils.resolveScreenName({ screen_name: mentionMatch[1] }); if (res.type === 'user') targetId = res.object_id; } catch (e) {} reason = reason.replace(mentionMatch[0], ''); }
        }
    }
    reason = reason.replace(/[\[\]]/g, '').replace(/"/g, '').trim(); if (!reason) reason = "Без указания причины"; return { targetId, reason };
}

async function resolveUserFromMessage(message, textAfterCmd) {
    if (message.hasReplyMessage) return message.replyMessage.senderId;
    const idMatch = textAfterCmd.match(/\[id(\d+)\|/i);
    if (idMatch) return parseInt(idMatch[1]);
    const mentionMatch = textAfterCmd.match(/@([a-zA-Z0-9._]+)/i);
    if (mentionMatch) {
        try { const res = await vk.api.utils.resolveScreenName({ screen_name: mentionMatch[1] }); if (res.type === 'user') return res.object_id; } catch(e) {}
    }
    return null;
}

async function addXP(userId, amount) {
    const u = await dbGet("SELECT xp, level FROM users WHERE user_id = ?", [String(userId)]);
    if (!u) return;
    let xp = (u.xp || 0) + amount;
    let lvl = u.level || 1;
    while (xp >= 2000) { xp -= 2000; lvl++; }
    await dbRun("UPDATE users SET xp = ?, level = ? WHERE user_id = ?", [xp, lvl, String(userId)]);
}

async function generateProfileImage(userId) {
    try {
        const [user] = await vk.api.users.get({ user_ids: userId, fields: 'photo_200' }); const nameText = `${user.first_name} ${user.last_name || ''}`.trim(); const avatarUrl = user.photo_200 || DEFAULT_PROFILE_PHOTO;
        const avatar = await Jimp.read(avatarUrl); avatar.cover(400, 400); const canvas = new Jimp(400, 450, 0x101010FF); canvas.composite(avatar, 0, 0); const banner = new Jimp(400, 50, 0x000000B0); canvas.composite(banner, 0, 400);
        try { const font = await Jimp.loadFont("https://raw.githubusercontent.com/Fluffffy/jimp-cyrillic-fonts/master/fonts/open-sans-32-white/open-sans-32-white.fnt"); if (font) canvas.print(font, 0, 405, { text: nameText, alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER, alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE }, 400, 40); } catch(e) { try { const font = await Jimp.loadFont(Jimp.FONT_SANS_32_WHITE); canvas.print(font, 0, 405, { text: nameText, alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER, alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE }, 400, 40); } catch(e2) {} }
        return await canvas.getBufferAsync(Jimp.MIME_PNG);
    } catch (e) { return null; }
}

async function generateRouletteImage(number, color) {
    try {
        const img = await Jimp.read(ROULETTE_PHOTOS[0]); const width = img.bitmap.width, height = img.bitmap.height;
        let barColor = 0xD32F2FFF; if (color === 'black') barColor = 0x212121FF; if (color === 'green') barColor = 0x388E3CFF;
        const canvas = new Jimp(width, 200, barColor);
        try { const font = await Jimp.loadFont(Jimp.FONT_SANS_128_WHITE); if (font) canvas.print(font, 0, 20, { text: String(number), alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER, alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE }, width, 160); } catch(e) {}
        return await canvas.getBufferAsync(Jimp.MIME_PNG);
    } catch(e) { return null; }
}

function getMinesGameUI(gameId, bet, minesCount, minesArr, opened, isLoss = false, hitCell = null, name = "", balance = 0, timeLeft = 60) {
    const totalSafe = 9 - minesCount; const currentOpened = opened.length; let currentMult = 1.0; for (let i = 0; i < currentOpened; i++) currentMult *= (9 - i) / (9 - minesCount - i); currentMult = Math.round(currentMult * 0.95 * 100) / 100;
    const currentMoney = Math.floor(bet * currentMult); let nextMult = 1.0; if (currentOpened < totalSafe) { for (let i = 0; i <= currentOpened; i++) nextMult *= (9 - i) / (9 - minesCount - i); nextMult = Math.round(nextMult * 0.95 * 100) / 100; }
    const nextMoney = Math.floor(bet * nextMult); const chance = Math.floor(((9 - minesCount - currentOpened) / (9 - currentOpened)) * 100); let progressBar = "🟩".repeat(currentOpened) + "⬜".repeat(totalSafe - currentOpened);
    if (isLoss) { return { text: `💥 БАБАХ! ПОРАЖЕНИЕ\n────────────────────\n👤 ${name} наступил(а) на мину!\n💣 Мин на поле: ${minesCount}\n✅ Успел(а) открыть: ${currentOpened}\n\n📉 Потеряно: -${bet} 💰\n😢 Не забрал(а): ${currentMoney} 💰 (x${currentMult})\n💳 Баланс: ${formatMoney(balance)} 💰\n\n💬 Бывает. Следующая будет твоей 🍀`, kb: buildMinesKb(gameId, opened, minesArr, true, hitCell) };
    } else { const randomPhrases = ["Выбирай клетку! Первый ход — самый волнующий 😈", "Чисто! Сапёр бы гордился 👏", "Ещё немного, и можно забирать 💸", "Осторожно, мины рядом... 💣", "Фортуна улыбается тебе 😉"]; const phrase = currentOpened === 0 ? randomPhrases[0] : randomPhrases[Math.floor(Math.random() * (randomPhrases.length - 1)) + 1];
        return { text: `💣 МИНЫ\n────────────────────\n👤 ${name}\n💵 Ставка: ${bet} | 💣 Мин: ${minesCount}\n\n${progressBar} ${currentOpened}/${totalSafe}\n📈 Сейчас: x${currentMult.toFixed(2)} → ${currentMoney} 💰\n🎯 Следующая: x${nextMult.toFixed(2)} → ${nextMoney} 💰\n🍀 Шанс безопасной клетки: ${chance}%\n⏱ Осталось: ${timeLeft} сек.\n\n💬 ${phrase}`, kb: buildMinesKb(gameId, opened, minesArr, false, null, currentMoney) };
    }
}
function buildMinesKb(gameId, opened, mines = [], isGameOver = false, hitCell = null, currentMoney = 0) {
    const kb = Keyboard.builder().inline();
    for (let i = 1; i <= 9; i++) {
        if (isGameOver) { if (i === hitCell) kb.callbackButton({ label: '💥', payload: { cmd: 'none' }, color: Keyboard.NEGATIVE_COLOR }); else if (mines.includes(i)) kb.callbackButton({ label: '💣', payload: { cmd: 'none' }, color: Keyboard.NEGATIVE_COLOR }); else if (opened.includes(i)) kb.callbackButton({ label: '✅', payload: { cmd: 'none' }, color: Keyboard.POSITIVE_COLOR }); else kb.callbackButton({ label: '⬜', payload: { cmd: 'none' }, color: Keyboard.SECONDARY_COLOR }); }
        else { if (opened.includes(i)) kb.callbackButton({ label: '✅', payload: { cmd: 'none' }, color: Keyboard.POSITIVE_COLOR }); else kb.callbackButton({ label: '❓', payload: { cmd: 'mines_click', gameId: String(gameId), cell: String(i) }, color: Keyboard.SECONDARY_COLOR }); }
        if (i % 3 === 0) kb.row();
    }
    if (!isGameOver && currentMoney > 0 && opened.length > 0) { kb.callbackButton({ label: `💰 Забрать ${currentMoney}`, payload: { cmd: 'mines_cashout', gameId: String(gameId) }, color: Keyboard.SECONDARY_COLOR }); }
    return kb.toString();
}

// ===== КЛАВИАТУРЫ =====
const mainLsKb = Keyboard.builder().callbackButton({ label: '📩 Связь с администрацией', payload: { cmd: 'support_start' }, color: Keyboard.PRIMARY_COLOR }).row().callbackButton({ label: '👤 Профиль', payload: { cmd: 'main_menu', action: 'profile' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '📖 Команды', payload: { cmd: 'main_menu', action: 'help' }, color: Keyboard.SECONDARY_COLOR });
const supportMenuKb = Keyboard.builder().inline().callbackButton({ label: '✍️ Написать', payload: { cmd: 'support_write' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🔙 Назад', payload: { cmd: 'support_back' }, color: Keyboard.SECONDARY_COLOR });
const getWorkKb = () => { return Keyboard.builder().inline().callbackButton({ label: '🎣 Рыбалка', payload: { cmd: 'work_do', type: 'Рыбалка' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🚕 Такси', payload: { cmd: 'work_do', type: 'Такси' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🔫 Охота', payload: { cmd: 'work_do', type: 'Охота' }, color: Keyboard.POSITIVE_COLOR }).toString(); };
const getMinesCountKb = (gameId) => { const kb = Keyboard.builder().inline(); let count = 0; for (let i = 2; i <= 8; i++) { kb.callbackButton({ label: `${i} 💣`, payload: { cmd: 'mines_set', gameId: String(gameId), count: String(i) }, color: Keyboard.SECONDARY_COLOR }); count++; if (count % 4 === 0 && i !== 8) kb.row(); } return kb.toString(); };
const getTopKb = (authorId, type = 'msgs', scope = 'chat', repType = 'pos', isMain = true) => {
    const kb = Keyboard.builder().inline();
    if (isMain) {
        kb.callbackButton({ label: '✨ Лиги', payload: { cmd: 'top_menu', type: 'level', scope, author: authorId, isMain: false }, color: type === 'level' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🔢 Сообщения', payload: { cmd: 'top_menu', type: 'msgs', scope, author: authorId, isMain: false }, color: type === 'msgs' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).row();
        kb.callbackButton({ label: '🇮🇹 Репутация', payload: { cmd: 'top_menu', type: 'rep', scope, repType, author: authorId, isMain: false }, color: type === 'rep' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🪙 Монетки', payload: { cmd: 'top_menu', type: 'coins', scope, author: authorId, isMain: false }, color: type === 'coins' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).row();
        kb.callbackButton({ label: '🎁 Бонус', payload: { cmd: 'top_menu', type: 'bonus', scope, author: authorId, isMain: false }, color: type === 'bonus' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR });
    } else {
        if (type === 'rep') { kb.callbackButton({ label: '➕ Положит.', payload: { cmd: 'top_menu', type: 'rep', scope, repType: 'pos', author: authorId, isMain: false }, color: repType === 'pos' ? Keyboard.POSITIVE_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '➖ Отрицат.', payload: { cmd: 'top_menu', type: 'rep', scope, repType: 'neg', author: authorId, isMain: false }, color: repType === 'neg' ? Keyboard.NEGATIVE_COLOR : Keyboard.SECONDARY_COLOR }).row(); }
        kb.callbackButton({ label: '🌍 Общее', payload: { cmd: 'top_menu', type, scope: 'global', repType, author: authorId, isMain: false }, color: scope === 'global' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '👥 В беседе', payload: { cmd: 'top_menu', type, scope: 'chat', repType, author: authorId, isMain: false }, color: scope === 'chat' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).row();
        kb.callbackButton({ label: '🔙 Назад', payload: { cmd: 'top_menu', type: 'msgs', scope: 'chat', author: authorId, isMain: true }, color: Keyboard.SECONDARY_COLOR });
    }
    return kb.toString();
};
const getBizKb = (authorId) => { return Keyboard.builder().inline().callbackButton({ label: 'Вывести $$$', payload: { cmd: 'biz_withdraw', author: authorId }, color: Keyboard.POSITIVE_COLOR }).row().callbackButton({ label: 'Повысить уровень', payload: { cmd: 'biz_upgrade', author: authorId }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🔥 Слить бизнес', payload: { cmd: 'biz_sell', author: authorId }, color: Keyboard.NEGATIVE_COLOR }).toString(); };
const getComplaintKb = (complaintId) => { return Keyboard.builder().inline().callbackButton({ label: '⚖️ Взять на рассмотрение', payload: { cmd: 'complaint_take', id: complaintId }, color: Keyboard.PRIMARY_COLOR }).row().callbackButton({ label: '❌ Закрыть жалобу', payload: { cmd: 'complaint_close_start', id: complaintId }, color: Keyboard.NEGATIVE_COLOR }).toString(); };
const getComplaintActionKb = (complaintId) => { return Keyboard.builder().inline().callbackButton({ label: '🚫 Выдать наказание', payload: { cmd: 'complaint_punish', id: complaintId }, color: Keyboard.NEGATIVE_COLOR }).row().callbackButton({ label: '📁 Закрыть жалобу', payload: { cmd: 'complaint_close_start', id: complaintId }, color: Keyboard.SECONDARY_COLOR }).toString(); };
const getReportRateKb = (reportId) => { return Keyboard.builder().inline().callbackButton({ label: '⭐ Оценить работу', payload: { cmd: 'report_rate_start', report_id: reportId }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Закрыть вопрос', payload: { cmd: 'report_close', report_id: reportId }, color: Keyboard.NEGATIVE_COLOR }).toString(); };
const getGoodRateKb = (reportId) => { return Keyboard.builder().inline().callbackButton({ label: '✅ Быстро ответил', payload: { cmd: 'report_good_reason', report_id: reportId, reason: 'Быстро ответил' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🤝 Помог решить проблему', payload: { cmd: 'report_good_reason', report_id: reportId, reason: 'Помог решить проблему' }, color: Keyboard.POSITIVE_COLOR }).row().callbackButton({ label: '😊 Вежливый админ', payload: { cmd: 'report_good_reason', report_id: reportId, reason: 'Вежливый админ' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🌟 Всё супер!', payload: { cmd: 'report_good_reason', report_id: reportId, reason: 'Всё супер!' }, color: Keyboard.POSITIVE_COLOR }).row().callbackButton({ label: '❌ Закрыть репорт', payload: { cmd: 'report_close', report_id: reportId }, color: Keyboard.NEGATIVE_COLOR }).toString(); };
const getBadRateKb = (reportId) => { return Keyboard.builder().inline().callbackButton({ label: '⏳ Давно без ответа', payload: { cmd: 'report_bad_reason', report_id: reportId, reason: 'Давно без ответа' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🚫 Не помог', payload: { cmd: 'report_bad_reason', report_id: reportId, reason: 'Не помог' }, color: Keyboard.SECONDARY_COLOR }).row().callbackButton({ label: '❓ Не понял ответ', payload: { cmd: 'report_bad_reason', report_id: reportId, reason: 'Не понял ответ' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '😡 Грубость', payload: { cmd: 'report_bad_reason', report_id: reportId, reason: 'Грубость' }, color: Keyboard.NEGATIVE_COLOR }).row().callbackButton({ label: '❌ Закрыть репорт', payload: { cmd: 'report_close', report_id: reportId }, color: Keyboard.NEGATIVE_COLOR }).toString(); };
const getAdminReportKb = (reportId) => { return Keyboard.builder().inline().callbackButton({ label: '✍️ Ответить', payload: { cmd: 'report_reply', report_id: reportId }, color: Keyboard.PRIMARY_COLOR }).callbackButton({ label: '🚫 Спам', payload: { cmd: 'report_spam', report_id: reportId }, color: Keyboard.NEGATIVE_COLOR }).toString(); };
const getFortuneKb = (spinId) => { return Keyboard.builder().inline().callbackButton({ label: '🎡 Крутить фортуну!', payload: { cmd: 'fortune_spin', id: String(spinId) }, color: Keyboard.POSITIVE_COLOR }).toString(); };
const getCarConfirmKb = (confirmId) => { return Keyboard.builder().inline().callbackButton({ label: '✅ Да', payload: { cmd: 'car_sell_yes', id: String(confirmId) }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отмена', payload: { cmd: 'car_sell_no', id: String(confirmId) }, color: Keyboard.NEGATIVE_COLOR }).toString(); };
const getHelpKb = () => {
    return Keyboard.builder().inline()
        .callbackButton({ label: '🎮 Игры', payload: { cmd: 'help_menu', section: 'games' }, color: Keyboard.PRIMARY_COLOR }).callbackButton({ label: '💼 Экономика', payload: { cmd: 'help_menu', section: 'eco' }, color: Keyboard.SECONDARY_COLOR }).row()
        .callbackButton({ label: '🏠 Дома', payload: { cmd: 'help_menu', section: 'houses' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🏘️ Гаражи', payload: { cmd: 'help_menu', section: 'garages' }, color: Keyboard.SECONDARY_COLOR }).row()
        .callbackButton({ label: '👤 Профиль', payload: { cmd: 'help_menu', section: 'profile' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '📩 Жалобы', payload: { cmd: 'help_menu', section: 'reports' }, color: Keyboard.SECONDARY_COLOR }).row()
        .callbackButton({ label: '🏛️ Организации', payload: { cmd: 'help_menu', section: 'org' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '❄️ Зимний ивент', payload: { cmd: 'help_menu', section: 'winter' }, color: Keyboard.PRIMARY_COLOR }).row()
        .callbackButton({ label: '💳 Долги', payload: { cmd: 'help_menu', section: 'debts' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🚘 Номера', payload: { cmd: 'help_menu', section: 'plates' }, color: Keyboard.SECONDARY_COLOR }).toString();
};
const getHelpBackKb = () => { return Keyboard.builder().inline().callbackButton({ label: '🔙 Назад', payload: { cmd: 'help_start' }, color: Keyboard.SECONDARY_COLOR }).toString(); };
const getTradeKb = (tradeId) => { return Keyboard.builder().inline().callbackButton({ label: '✅ Согласиться', payload: { cmd: 'trade_accept', trade_id: tradeId }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отказаться', payload: { cmd: 'trade_decline', trade_id: tradeId }, color: Keyboard.NEGATIVE_COLOR }).toString(); };
const getDebtKb = (debtId) => { return Keyboard.builder().inline().callbackButton({ label: '✅ Согласиться', payload: { cmd: 'debt_accept', debt_id: debtId }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отказаться', payload: { cmd: 'debt_decline', debt_id: debtId }, color: Keyboard.NEGATIVE_COLOR }).toString(); };
const getCarSaleKb = (saleId) => { return Keyboard.builder().inline().callbackButton({ label: '✅ Согласиться', payload: { cmd: 'carsale_accept', sale_id: saleId }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отказаться', payload: { cmd: 'carsale_decline', sale_id: saleId }, color: Keyboard.NEGATIVE_COLOR }).toString(); };

async function generateTopText(type, scope, repType, rank, peerId) {
    let orderBy = "balance DESC", filter = "balance > 0", titleType = "";
    if (type === 'level') { orderBy = "level DESC, xp DESC"; titleType = "по уровням"; }
    if (type === 'bonus') { orderBy = "bonus_streak DESC"; titleType = "по сериям бонуса"; }
    if (type === 'rep') { orderBy = repType === 'pos' ? "reputation DESC" : "reputation ASC"; filter = repType === 'pos' ? "reputation > 0" : "reputation < 0"; titleType = "по репутации"; }
    if (type === 'coins') titleType = "по монеткам";
    if (type === 'msgs') { orderBy = "c.count DESC"; filter = "1=1"; titleType = "по сообщениям"; }
    let rows = [];
    if (type === 'msgs') { if (scope === 'global') rows = await dbAll(`SELECT u.user_id, c.count FROM chat_messages c JOIN users u ON u.user_id = c.user_id ORDER BY c.count DESC LIMIT 10`); else rows = await dbAll(`SELECT u.user_id, c.count FROM chat_messages c JOIN users u ON u.user_id = c.user_id WHERE c.peer_id = ? ORDER BY c.count DESC LIMIT 10`, [String(peerId)]);
    } else { if (scope === 'global') rows = await dbAll(`SELECT user_id, balance, level, reputation, bonus_streak, xp FROM users WHERE ${filter} ORDER BY ${orderBy} LIMIT 10`); else rows = await dbAll(`SELECT u.user_id, u.balance, u.level, u.reputation, u.bonus_streak, u.xp FROM users u INNER JOIN chat_messages c ON u.user_id = c.user_id WHERE c.peer_id = ? AND ${filter} ORDER BY ${orderBy} LIMIT 10`, [String(peerId)]); }
    let title = `🏆 ТОП 10 ${titleType}\n📍 Категория: ${scope === 'global' ? 'общее' : 'в беседе'}${type==='rep' ? (repType==='pos' ? ' | положительные' : ' | отрицательные') : ''}\n\n`;
    if (rows.length === 0) return title + "Пока никого нет...";
    const emojis = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];
    for (let i = 0; i < rows.length; i++) {
        const r = rows[i]; const name = await getFullName(r.user_id); let val = "0";
        if (type === 'coins') val = formatShortMoney(r.balance) + ' монет'; else if (type === 'level') val = `${r.level} уровень`; else if (type === 'bonus') val = `${r.bonus_streak || 0} дней`; else if (type === 'rep') val = `${r.reputation > 0 ? '+' : ''}${r.reputation || 0}`; else if (type === 'msgs') val = `${r.count} сообщений`;
        title += `${emojis[i]} ${name} — ${val}\n`;
    }
    return title;
                                                                                             }
// ==================== ОБРАБОТЧИК СООБЩЕНИЙ ====================
const messageNewHandler = async (message) => {
    if (message.isOutbox || message.senderId < 0) return;

    try {
        let text = message.text ? message.text.trim() : '';
        const userId = message.senderId;
        const peerId = message.peerId;
        const isLs = (peerId === userId);
        const isRealChat = !isLs;

        const replyParams = (kb = undefined, forceInline = false) => {
            const p = { disable_mentions: 1 };
            if (kb) {
                if (isLs || forceInline) p.keyboard = kb;
            }
            return p;
        };

        // Если игрок в ЛС — отмечаем, что он писал боту
        if (isLs) {
            const u = await dbGet("SELECT user_id FROM users WHERE user_id = ?", [String(userId)]);
            if (u) await dbRun("UPDATE users SET ls_visited = 1 WHERE user_id = ?", [String(userId)]);
            else await dbRun("INSERT INTO users (user_id, balance, reg_date, ls_visited) VALUES (?, 1000, ?, 1)", [String(userId), new Date().toLocaleDateString('ru-RU')]);
        }

        // ===== ПРОВЕРКА ПРАВ АДМИНА У БОТА (ТОЛЬКО В БЕСЕДАХ) =====
        let botIsAdmin = true;
        if (isRealChat) {
            try {
                const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
                const bot = members.items.find(m => m.member_id == -GROUP_ID);
                botIsAdmin = !!(bot && bot.is_admin);
            } catch(e) { botIsAdmin = false; }

            if (!botIsAdmin) {
                const cacheKey = `noadmin_${peerId}`;
                if (!chsbNotifyCache.has(cacheKey) || Date.now() - chsbNotifyCache.get(cacheKey) > 60000) {
                    chsbNotifyCache.set(cacheKey, Date.now());
                    const errText = "⚠️ Ошибка! У бота нет прав администратора. Выдайте боту права и напишите /start";
                    const errKb = Keyboard.builder().inline().callbackButton({ label: '✅ Активировать', payload: { cmd: 'activate_bot' }, color: Keyboard.POSITIVE_COLOR });
                    try { await vk.api.messages.send({ peer_id: peerId, message: errText, keyboard: errKb.toString(), random_id: 0, disable_mentions: 1 }); } catch(e) {}
                }
                return;
            }
        }

        // ===== СОСТОЯНИЯ АДМИНОВ =====
        if (adminStates.has(userId)) {
            const state = adminStates.get(userId);

            if (state.startsWith('support_')) {
                adminStates.delete(userId);
                const reportText = text;
                if (!reportText) return await message.reply("❌ Вы отменили написание. Нажмите кнопку заново.");
                await dbRun("INSERT INTO reports (reporter_id, text, chat_id) VALUES (?, ?, ?)", [String(userId), reportText, String(peerId)]);
                const r = await dbGet("SELECT id FROM reports WHERE reporter_id = ? ORDER BY id DESC LIMIT 1", [String(userId)]);
                const adminKb = getAdminReportKb(r.id);
                const devs = await dbAll("SELECT user_id FROM staff WHERE role IN ('Разработчик', 'Модератор', 'Администратор')");
                const targets = [ADMIN_ID, ...devs.map(d => d.user_id)];
                for (const t of targets) {
                    try { await vk.api.messages.send({ peer_id: t, message: `📩 РЕПОРТ ОТ ИГРОКА #${r.id}\nОт: ${await getFullName(userId)}\n\n${reportText}`, keyboard: adminKb.toString(), random_id: 0 }); } catch(e) {}
                }
                return await message.reply("✅ Ваше сообщение отправлено администрации. Ожидайте ответа.");
            }

            if (state.startsWith('complaint_close_reason_')) {
                const compId = state.split('_')[3];
                adminStates.delete(userId);
                const closeReason = text || "Причина не указана";
                const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [compId]);
                if (comp) {
                    await dbRun("UPDATE complaints SET status = 'closed', close_reason = ? WHERE id = ?", [closeReason, compId]);
                    try { await vk.api.messages.send({ peer_id: comp.chat_id, message: `📁 Жалоба №${compId} закрыта.\nПричина: ${closeReason}`, random_id: 0 }); } catch(e) {}
                    return await message.reply(`✅ Жалоба №${compId} закрыта.`);
                }
                return;
            }

            // ИСПРАВЛЕНО: вместо handleUpdate вызываем handler напрямую
            if (state.startsWith('complaint_punish_')) {
                const compId = state.split('_')[2];
                adminStates.delete(userId);
                const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [compId]);
                if (!comp) return await message.reply("❌ Жалоба не найдена.");

                let cmdText = text.trim();
                if (!cmdText.startsWith('/')) cmdText = '/' + cmdText;
                if (!cmdText.includes('@') && !cmdText.includes('id')) cmdText += ` @id${comp.target_id}`;

                try {
                    const fakeMessage = {
                        id: 0, date: Math.floor(Date.now()/1000), text: cmdText,
                        senderId: userId, peerId: Number(comp.chat_id),
                        isChat: true, hasReplyMessage: false, replyMessage: null,
                        attachments: [], isOutbox: false, conversationMessageId: Math.floor(Math.random()*1000000),
                        reply: async (txt2, params2) => {
                            try {
                                await vk.api.messages.send({
                                    peer_id: Number(comp.chat_id),
                                    message: typeof txt2 === 'string' ? txt2 : txt2.message,
                                    keyboard: params2?.keyboard, random_id: 0, disable_mentions: 1
                                });
                            } catch(e) {}
                            return { id: 0 };
                        }
                    };
                    await messageNewHandler(fakeMessage);
                    await dbRun("UPDATE complaints SET status = 'punished' WHERE id = ?", [compId]);
                    return await message.reply(`✅ Команда наказания \`${cmdText}\` выполнена!`);
                } catch (e) {
                    return await message.reply(`❌ Ошибка: ${e.message}`);
                }
            }

            if (state.startsWith('rating_')) {
                const reportId = state.split('_')[1];
                const rating = parseInt(text);
                if (isNaN(rating) || rating < 1 || rating > 10) return await message.reply("❌ Введите число от 1 до 10.");
                adminStates.delete(userId);
                const report = await dbGet("SELECT * FROM reports WHERE id = ?", [reportId]);
                if (report) {
                    await dbRun("UPDATE reports SET rating = ? WHERE id = ?", [rating, reportId]);
                    if (rating <= 4) return await message.reply(`😔 Оценка ${rating}/10.\nЧто не так?`, { keyboard: getBadRateKb(reportId) });
                    else {
                        await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [reportId]);
                        return await message.reply(`🙏 Оценка ${rating}/10!\nСпасибо!`, { keyboard: getGoodRateKb(reportId) });
                    }
                }
                return;
            }

            if (state.startsWith('reply_')) {
                const reportId = state.split('_')[1];
                const replyText = text;
                adminStates.delete(userId);
                const report = await dbGet("SELECT * FROM reports WHERE id = ?", [reportId]);
                if (report) {
                    await dbRun("UPDATE reports SET status = 'answered', reply_text = ? WHERE id = ?", [replyText, reportId]);
                    const replyKb = getReportRateKb(reportId);
                    const replyMsg = `📩 Ответ от Администрации для ${await getFullName(report.reporter_id)}:\n\n${replyText}\n\n👇 Оцените работу:`;
                    try { await vk.api.messages.send({ peer_id: Number(report.chat_id), message: replyMsg, keyboard: replyKb.toString(), random_id: 0 }); } catch(e) {}
                }
                return await message.reply("✅ Ответ отправлен в беседу.");
            }

            if (state.startsWith('punish_spam_')) {
                const targetId = state.split('_')[2];
                const days = parseInt(text);
                if (isNaN(days) || days < 1) return await message.reply("❌ Введите корректное число дней.");
                adminStates.delete(userId);
                const until = Date.now() + days * 86400000;
                await dbRun("REPLACE INTO blacklist (user_id, reason, until) VALUES (?, ?, ?)", [String(targetId), "Спам/Флуд в репортах (3/3)", until]);
                await dbRun("DELETE FROM warnings WHERE user_id = ?", [String(targetId)]);
                const banKb = Keyboard.builder().inline()
                    .urlButton({ label: '📩 Обжалование', url: `https://vk.ru/topic-243089386_69303056` })
                    .row()
                    .urlButton({ label: '📜 Правила', url: `https://vk.ru/topic-243089386_69454146` });
                try { await vk.api.messages.send({ peer_id: targetId, message: `⛔️ Вы были заблокированы в боте на ${days} дней за нарушение правил.`, keyboard: banKb.toString(), random_id: 0 }); } catch(e) {}
                return await message.reply(`✅ Пользователь ${await getFullName(targetId)} заблокирован на ${days} дней.`);
            }

            if (state === 'setadmin_wait') {
                adminStates.delete(userId);
                const { targetId } = await getTargetAndReason(message, 'setadmin');
                if (!targetId) return await message.reply("❌ Пользователь не найден.");
                const kb = Keyboard.builder().inline()
                    .callbackButton({ label: 'Модератор', payload: { cmd: 'set_role', target: targetId, role: 'Модератор' }, color: Keyboard.SECONDARY_COLOR })
                    .callbackButton({ label: 'Администратор', payload: { cmd: 'set_role', target: targetId, role: 'Администратор' }, color: Keyboard.PRIMARY_COLOR })
                    .row()
                    .callbackButton({ label: 'Тестировщик', payload: { cmd: 'set_role', target: targetId, role: 'Тестировщик' }, color: Keyboard.SECONDARY_COLOR })
                    .callbackButton({ label: 'Разработчик', payload: { cmd: 'set_role', target: targetId, role: 'Разработчик' }, color: Keyboard.NEGATIVE_COLOR });
                return await message.reply("Выберите роль для пользователя:", { keyboard: kb.toString() });
            }
        }

        let cleanText = text.replace(/^\//, '').trim().toLowerCase();
        let parts = cleanText.split(/\s+/);
        let cmdWord = parts[0];

        if (userId !== ADMIN_ID) {
            const isFrozen = await dbGet("SELECT user_id FROM frozen WHERE user_id = ?", [String(userId)]);
            if (isFrozen) return await message.reply("💀 Вы заморожены в боте. Ожидайте наказания!");
        }

        if (userId !== ADMIN_ID) {
            const isBlacklisted = await dbGet("SELECT reason, until FROM blacklist WHERE user_id = ?", [String(userId)]);
            if (isBlacklisted) {
                if (isBlacklisted.until !== 0 && Date.now() > isBlacklisted.until) await dbRun("DELETE FROM blacklist WHERE user_id = ?", [String(userId)]);
                else {
                    const cacheKey = `chsb_${userId}`;
                    if (!chsbNotifyCache.has(cacheKey) || Date.now() - chsbNotifyCache.get(cacheKey) > 60000) {
                        chsbNotifyCache.set(cacheKey, Date.now());
                        let timeStr = isBlacklisted.until === 0 ? "НАВСЕГДА" : `до ${new Date(isBlacklisted.until).toLocaleString('ru-RU')}`;
                        const banText = `😈 Вы в ЧС бота ${timeStr}.\nПричина: ${isBlacklisted.reason}`;
                        const banKb = Keyboard.builder().inline()
                            .urlButton({ label: '📩 Обжалование', url: `https://vk.ru/topic-243089386_69303056` })
                            .row()
                            .urlButton({ label: '📜 Правила', url: `https://vk.ru/topic-243089386_69454146` });
                        try { await vk.api.messages.send({ peer_id: peerId, message: banText, keyboard: banKb.toString(), random_id: 0, disable_mentions: 1 }); } catch(e) {}
                    }
                    return;
                }
            }
        }

        // Мут — удаление сообщений
        if (isRealChat && userId !== ADMIN_ID) {
            const activeMute = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
            if (activeMute) {
                if (Date.now() < activeMute.mute_until) {
                    try { await vk.api.messages.delete({ peer_id: peerId, cmids: [message.conversationMessageId], delete_for_all: 1 }); }
                    catch (e) { try { await vk.api.messages.delete({ message_ids: [message.id], delete_for_all: 1 }); } catch(e2) {} }
                    return;
                } else {
                    await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
                }
            }
        }

        // ===== "начать" без слэша в ЛС =====
        if (isLs && (cleanText === 'начать' || cleanText === 'меню')) {
            return await message.reply("👋 Привет! Выберите действие в клавиатуре 👇", replyParams(mainLsKb));
        }

        // Счётчик сообщений в беседах (для топа/ивента)
        if (isRealChat && userId !== ADMIN_ID) {
            const existing = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            if (existing) await dbRun("UPDATE chat_messages SET count = count + 1 WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            else await dbRun("INSERT INTO chat_messages (peer_id, user_id, count) VALUES (?, ?, 1)", [String(peerId), String(userId)]);
        }

        if (!text.startsWith('/')) return;

        // /duel /cl /kl /gban /sysban /выдать — УДАЛЕНЫ
        const validCmds = ['стакан', 'кубик', 'монетка', 'дрим', 'краш', 'рулетка', 'рул', 'автомат', 'блэкджек', 'мины', 'топ', 'top', 'профиль', 'баланс', 'бизнес', 'бизнесы', 'машины', 'работа', 'бонус', 'фортуна', 'казино', 'help', 'помощь', 'start', 'начать', 'transfer', 'перевод', 'вывести', 'мойбизнес', 'закрыть', 'rep', 'реп', 'промолист', 'promo', 'купить', 'купитьбиз', 'чсб', 'разчсб', 'kick', 'обнулить', 'создать', 'cc', 'ping', 'пинг', 'убрать', 'дом', 'дома', 'гараж', 'гаражи', 'продать', 'бан', 'ban', 'mute', 'мут', 'unmute', 'размут', 'unban', 'разбан', 'заморозить', 'разморозить', 'снять', 'unfreeze', 'pr', 'sellcar', 'слить', 'дондом', 'донгараж', 'premium', 'рег', 'q', 'жалоба', 'report', 'вступить', 'покинуть', 'организации', 'организация', 'страна', 'страны', 'датьдолг', 'мойдолг', 'снятьпред', 'купитьсим', 'слитьсим', 'event', 'открыть', 'слитьбиз', 'logs', 'чсблист', 'banlist', 'setadmin', 'deladmin', 'staff', 'мои', 'кейсы', 'chatid', 'id', 'tr', 'prem', 'поздравить', 'ahelp', 'объявление', 'объявления', 'объявлений', 'rewards', 'sellhome', 'sellgarage', 'minus', 'kickb', 'купитьномера', 'надетьномера', 'снятьномера', 'моиномера', 'sellmycar', 'вернутьдолг', 'моидолги', 'долги', 'правиладолг', 'ревард', 'правила', 'правиланомера', 'pay', 'кейс', 'сбрось'];

        if (!validCmds.includes(cmdWord)) return;

        // ===== ЗАЩИТА: НЕ ПИСАЛ В ЛС БОТА =====
        if (isRealChat && userId !== ADMIN_ID) {
            const uCheck = await dbGet("SELECT ls_visited FROM users WHERE user_id = ?", [String(userId)]);
            if (!uCheck || uCheck.ls_visited !== 1) {
                const goLsKb = Keyboard.builder().inline().urlButton({ label: '💬 Написать боту', url: BOT_LS_LINK });
                return await message.reply(
                    `⚠️ Ошибка! Вы не писали в ЛС бота.\n\nЧтобы записать вас в базу данных, напишите в ЛС бота и нажмите кнопку ниже 👇`,
                    replyParams(goLsKb.toString(), true)
                );
            }
        }

        let userRow = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(userId)]);
        if (!userRow) {
            const today = new Date().toLocaleDateString('ru-RU');
            await dbRun("INSERT INTO users (user_id, balance, reg_date, ls_visited) VALUES (?, 1000, ?, ?)", [String(userId), today, isLs ? 1 : 0]);
            userRow = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(userId)]);
        } else {
            let newXp = (Number(userRow.xp) || 0) + 20;
            let newLvl = Number(userRow.level) || 1;
            while (newXp >= 2000) { newXp -= 2000; newLvl++; }
            await dbRun("UPDATE users SET xp = ?, level = ? WHERE user_id = ?", [newXp, newLvl, String(userId)]);
        }

        const balance = await getBalance(userId);
        const rep = await getReputation(userId);
        const isPremium = userRow.premium_until > Date.now();
        const userRole = (await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(userId)]))?.role || 'Игрок';
        const isOwnerOrDev = userId === ADMIN_ID || userRole === 'Разработчик';
        const isAdmin = userId === ADMIN_ID || userRole === 'Разработчик' || userRole === 'Администратор';
        const isModerator = userRole === 'Модератор';

        // ===== /start =====
        if (cmdWord === 'start') {
            if (isLs) return await message.reply("👋 Привет! Выберите действие в клавиатуре 👇", replyParams(mainLsKb));
            const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
            const sender = members.items.find(m => m.member_id == userId);
            const senderIsAdmin = sender && (sender.is_admin || sender.is_owner);
            const bot = members.items.find(m => m.member_id == -GROUP_ID);
            const botHasRights = !!(bot && bot.is_admin);
            if (!senderIsAdmin && userId !== ADMIN_ID) return await message.reply("❌ Только администраторы беседы могут активировать бота!", replyParams());
            if (!botHasRights) return await message.reply("❌ У бота нет прав администратора!", replyParams());
            return await message.reply(`✅ Бот активирован!\n\n🎄 Добро пожаловать в Game Zone! 🎄\n📖 Пиши /help чтобы посмотреть все команды`, replyParams());
        }

        // ===== /начать =====
        if (cmdWord === 'начать') {
            if (!isLs) return await message.reply("❌ Команда /начать доступна только в личных сообщениях бота!", replyParams());
            return await message.reply("👋 Привет! Выберите действие в клавиатуре 👇", replyParams(mainLsKb));
        }

        if (cmdWord === 'help' || cmdWord === 'помощь') {
            return await message.reply(`🎄 СПРАВОЧНИК КОМАНД 🎄\n\n👇 Выберите раздел:`, replyParams(getHelpKb(), true));
        }

        if (cmdWord === 'chatid') return await message.reply(`🆔 ID этого чата: ${peerId}`, replyParams());
        if (cmdWord === 'id') return await message.reply(`👤 Ваш ID: ${userId}\n🔗 Ссылка: vk.com/id${userId}\n🏷 Тег: @id${userId}`, replyParams());

        // ===== /правила =====
        if (cmdWord === 'правила') {
            return await message.reply(`📜 ПРАВИЛА СООБЩЕСТВА GAME ZONE\n══════════════════════\n\n🎯 Зачем мы здесь?\nНаше сообщество создано для того, чтобы ты мог:\n• 💰 Зарабатывать игровую валюту\n• 🚗 Покупать и продавать машины\n• 🏢 Строить бизнес-империю\n• 🏠 Владеть домами и гаражами\n• 🎮 Играть в увлекательные игры\n• 🎁 Получать щедрые бонусы\n• 👥 Общаться и находить друзей\n\n══════════════════════\n\n🚫 ЧТО ЗАПРЕЩЕНО:\n\n❌ Спам и флуд\nНе засоряй чат сообщениями без смысла. Наказание: мут от 10 минут до 3 дней.\n\n❌ Оскорбления и токсичность\nУважай других игроков. Наказание: мут до 7 дней.\n\n❌ Мошенничество\nОбман с передачей денег/машин/имущества. Наказание: ЧС бота.\n\n❌ Реклама\nРеклама других сообществ/ботов/сайтов. Наказание: бан.\n\n❌ Спам-репорты\nЛожные жалобы без причины. Наказание: предупреждение 1/3 → бан бота.\n\n❌ Обход наказаний\nЕсли вы в ЧС — не пытайтесь обойти через новый аккаунт. Наказание: бан навсегда.\n\n❌ Разжигание конфликтов\nПризывы к ссорам, конфликтам, травле. Наказание: ЧС бота.\n\n❌ Использование багов\nНашли баг? Сообщите администрации. Эксплуатировать баги запрещено. Наказание: сброс статов + бан.\n\n══════════════════════\n\n💰 ЗА ЧТО МОЖНО ПОЛУЧИТЬ ДЕНЬГИ:\n\n✅ Игры\nМонетка, Кубик, Стакан, Рулетка, Краш, Мины, Автомат, Блэкджек, Дрим, Фортуна — выигрывай!\n\n✅ Работа\n/работа — Рыбалка, Такси, Охота. До 3 раз в час.\n\n✅ Бизнес\nКупи бизнес и получай пассивный доход: /бизнесы\n\n✅ Ежедневный бонус\n/bonus — 500к-2кк + опыт.\n\n✅ Фортуна\n/фортуна — 1кк, 2кк, 3кк, 500 XP, 5 лвл или 10 лвл!\n\n✅ Кейсы\nОткрывай особые и зимние кейсы — машины, деньги, уровни.\n\n✅ Приглашения\nПриглашай друзей — /premium.\n\n✅ Промокоды\nСледи за новостями в сообществе!\n\n══════════════════════\n\n🎄 ПРИЯТНОГО ПОЛЬЗОВАНИЯ БОТОМ! 🎄\n\n📩 Есть вопросы? /report или напиши в ЛС бота.\n📖 Все команды: /help\n\n❄️ Играй, зарабатывай, побеждай! ❄️`, replyParams());
        }

        // ===== /правиланомера =====
        if (cmdWord === 'правиланомера') {
            return await message.reply(`🚘 ПРАВИЛА ИСПОЛЬЗОВАНИЯ НОМЕРОВ\n══════════════════════\n\n📌 Что это?\nКрасивые номера для ваших машин. С ними ты выделишься среди других игроков!\n\n══════════════════════\n\n🛒 КУПИТЬ НОМЕР:\n/купитьномера [номер] [регион]\n\n📌 Пример:\n/купитьномера х777ам 95\n\n📌 Стоимость: 5.000.000$\n📌 Регионы: 95, 67, 97, 05\n📌 Если номер занят — купить нельзя!\n\n══════════════════════\n\n🚗 НАДЕТЬ НОМЕР:\n/надетьномера [машина] [номер] [регион]\n\n📌 Пример:\n/надетьномера BMW m5 f90 х777ам 95\n\n📌 Номер должен быть куплен именно вами!\n📌 Номер вешается на конкретную машину (по названию)\n\n══════════════════════\n\n🔧 СНЯТЬ НОМЕР:\n/снятьномера [номер] [регион]\n\n📌 Пример:\n/снятьномера х777ам 95\n\n══════════════════════\n\n📋 МОИ НОМЕРА:\n/моиномера — список всех купленных номеров\n\n══════════════════════\n\n💡 ВАЖНО:\n• Если продаёшь машину — номера остаются у тебя\n• Можно перевесить номер на другую машину\n• Один номер — только на одну машину\n\n❄️ Удачи на дорогах! 🎄`, replyParams());
        }

        // ===== /rewards =====
        if (cmdWord === 'rewards') {
            if (userRow.last_reward && (Date.now() - userRow.last_reward) < 60 * 86400000) {
                const nextDate = new Date(userRow.last_reward + 60 * 86400000).toLocaleDateString('ru-RU');
                return await message.reply(`❌ Вы уже получали награду.\n📅 Следующая будет доступна: ${nextDate}`, replyParams());
            }
            try {
                const isMember = await vk.api.groups.isMember({ group_id: GROUP_ID, user_id: userId });
                if (isMember !== 1) {
                    const subKb = Keyboard.builder().inline().urlButton({ label: '📢 Подписаться', url: `https://vk.com/public${GROUP_ID}` });
                    return await message.reply(`⚠️ Награда доступна только подписчикам!\n\nПодпишитесь на группу и напишите /rewards снова.`, replyParams(subKb.toString(), true));
                }
            } catch(e) {}
            await updateBalance(userId, 50000000);
            const newLvl = (Number(userRow.level) || 1) + 50;
            const newPrem = (userRow.premium_until > Date.now() ? userRow.premium_until : Date.now()) + 30 * 86400000;
            await dbRun("UPDATE users SET level = ?, premium_until = ?, last_reward = ? WHERE user_id = ?", [newLvl, newPrem, Date.now(), String(userId)]);
            return await message.reply(`🎁 НАГРАДА ЗА ПОДПИСКУ\n══════════════════════\n\n1️⃣ 💰 50кк\n2️⃣ ⭐ 50 лвл\n3️⃣ 💎 Премиум 30 дней (х2 опыт)\n\n📅 Следующая награда через 60 дней.\n❄️ Спасибо, что вы с нами! 🎄`, replyParams());
        }

        // ===== /minus (новая логика) =====
        if (cmdWord === 'minus') {
            if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав для этой команды.", replyParams());
            if (parts.length < 3 && !message.hasReplyMessage) return await message.reply(`❌ Формат: /minus @ник [что]\n\n📌 Что можно: репутация, номера, кейсы, бизнес, дом, гараж, машины, сим, всё\n\n📌 Пример: /minus @Mokhma.volk репутация`, replyParams());
            const { targetId } = await getTargetAndReason(message, 'minus');
            if (!targetId) return await message.reply("❌ Укажите пользователя.", replyParams());
            if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.", replyParams());

            const what = parts[parts.length - 1].toLowerCase();
            let done = [];
            if (what === 'репутация' || what === 'реп') { await dbRun("UPDATE users SET reputation = 0 WHERE user_id = ?", [String(targetId)]); done.push("репутация"); }
            else if (what === 'номера' || what === 'нз') { await dbRun("DELETE FROM license_plates WHERE owner_id = ?", [String(targetId)]); done.push("номера"); }
            else if (what === 'кейсы') { await dbRun("UPDATE users SET winter_cases = 0 WHERE user_id = ?", [String(targetId)]); await dbRun("DELETE FROM special_cases WHERE user_id = ?", [String(targetId)]); done.push("кейсы"); }
            else if (what === 'бизнес') { await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(targetId)]); done.push("бизнес"); }
            else if (what === 'дом') { await dbRun("DELETE FROM properties WHERE owner_id = ? AND type = 'house'", [String(targetId)]); done.push("дом"); }
            else if (what === 'гараж') { await dbRun("DELETE FROM properties WHERE owner_id = ? AND type = 'garage'", [String(targetId)]); done.push("гараж"); }
            else if (what === 'машины') { await dbRun("UPDATE users SET cars = '[]', reward_cars = '[]' WHERE user_id = ?", [String(targetId)]); done.push("машины"); }
            else if (what === 'сим') { await dbRun("DELETE FROM sim_cards WHERE owner_id = ?", [String(targetId)]); await dbRun("UPDATE users SET sim_card = NULL WHERE user_id = ?", [String(targetId)]); done.push("сим"); }
            else if (what === 'всё' || what === 'все' || what === 'all') {
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, cars = '[]', reward_cars = '[]', sim_card = NULL, winter_cases = 0, bonus_streak = 0 WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM properties WHERE owner_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM license_plates WHERE owner_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM special_cases WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM sim_cards WHERE owner_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM debts WHERE lender_id = ? OR borrower_id = ?", [String(targetId), String(targetId)]);
                done.push("всё");
            } else return await message.reply(`❌ Неизвестное: "${what}"\n📌 Доступно: репутация, номера, кейсы, бизнес, дом, гараж, машины, сим, всё`, replyParams());
            return await message.reply(`✅ У игрока ${await getFullName(targetId)} обнулено:\n• ${done.join('\n• ')}`, replyParams());
        }

        // ===== /setadmin =====
        if (cmdWord === 'setadmin') {
            if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав для этой команды.", replyParams());
            if (!message.hasReplyMessage && parts.length < 2) {
                return await message.reply(`👑 ВЫДАЧА РОЛИ\n══════════════════════\n\n📌 Формат:\n/setadmin @vk\n\n📌 Пример:\n/setadmin @Mokhma.volk\n\n📌 После ввода появятся кнопки с ролями.`, replyParams());
            }
            adminStates.set(userId, 'setadmin_wait');
            return await message.reply("Укажите пользователя (ответом, @упоминанием или ссылкой).");
        }

        // ===== /deladmin =====
        if (cmdWord === 'deladmin') {
            if (userId !== ADMIN_ID) return await message.reply("❌ Только владелец.", replyParams());
            if (!message.hasReplyMessage && parts.length < 2) {
                return await message.reply(`👑 СНЯТИЕ РОЛИ\n══════════════════════\n\n📌 Формат:\n/deladmin @vk\n\n📌 Пример:\n/deladmin @Mokhma.volk`, replyParams());
            }
            const { targetId } = await getTargetAndReason(message, 'deladmin');
            if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
            await dbRun("DELETE FROM staff WHERE user_id = ?", [String(targetId)]);
            return await message.reply(`✅ С пользователя ${await getFullName(targetId)} снята роль.`, replyParams());
        }

        // ===== /staff =====
        if (cmdWord === 'staff') {
            const staff = await dbAll("SELECT user_id, role FROM staff");
            let txt = `👑 СОСТАВ ПЕРСОНАЛА\n══════════════════════\n\n`;
            txt += `💎 [id${ADMIN_ID}|Владелец] (Владелец)\n`;
            if (staff.length === 0) txt += `\nПока никого в составе.`;
            else for (const s of staff) txt += `🔹 ${await getFullName(s.user_id)} (${s.role})\n`;
            return await message.reply(txt, replyParams());
        }

        // ===== /pay (замена /выдать) =====
        if (cmdWord === 'pay') {
            if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав для этой команды.", replyParams());
            if (!message.hasReplyMessage && parts.length < 3) {
                return await message.reply(`💰 ВЫДАЧА ДЕНЕГ\n══════════════════════\n\n📌 Формат:\n/pay [сумма] @vk\n/pay [сумма] all\n\n📌 Пример:\n/pay 5000000 @Mokhma.volk\n/pay 1000000 all`, replyParams());
            }
            const amount = parseAmount(parts[1]);
            if (!amount || amount <= 0) return await message.reply("❌ Укажите сумму.", replyParams());
            const targetQuery = parts.slice(2).join(' ').trim().toLowerCase();
            const isAll = targetQuery === 'all' || targetQuery === 'все' || targetQuery === 'всем';
            if (isAll) {
                await dbRun("UPDATE users SET balance = balance + ?", [amount]);
                return await message.reply(`💰 Выдано всем игрокам по ${formatMoney(amount)}$!`, replyParams());
            }
            let targetId = message.hasReplyMessage ? message.replyMessage.senderId : null;
            if (!targetId && targetQuery) targetId = await resolveUserFromMessage({ hasReplyMessage: false }, targetQuery);
            if (!targetId) return await message.reply("⚠️ Укажите пользователя или all.", replyParams());
            await updateBalance(targetId, amount);
            return await message.reply(`💰 Выдано ${formatMoney(amount)}$ — ${await getFullName(targetId)}!`, replyParams());
        }

        // ===== /кейс (замена /выдать кейс) =====
        if (cmdWord === 'кейс') {
            if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав для этой команды.", replyParams());
            const caseType = parts[1] ? parts[1].toLowerCase() : '';
            const amount = parseInt(parts[2]) || 1;
            const targetQuery = parts.slice(3).join(' ').trim().toLowerCase();

            if (!caseType || (caseType !== 'зимний' && caseType !== 'особый')) {
                return await message.reply(`📦 ВЫДАЧА КЕЙСОВ\n══════════════════════\n\n📌 Формат:\n/кейс [зимний/особый] [кол-во] @vk\n/кейс [зимний/особый] [кол-во] all\n\n📌 Пример:\n/кейс зимний 5 @Mokhma.volk\n/кейс особый 3 all`, replyParams());
            }

            const isAll = targetQuery === 'all' || targetQuery === 'все' || targetQuery === 'всем';
            if (isAll) {
                const users = await dbAll("SELECT user_id FROM users WHERE user_id NOT IN (SELECT user_id FROM blacklist)");
                for (const u of users) {
                    if (caseType === 'зимний') await dbRun("UPDATE users SET winter_cases = COALESCE(winter_cases, 0) + ? WHERE user_id = ?", [amount, u.user_id]);
                    else { const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [u.user_id]); await dbRun("REPLACE INTO special_cases (user_id, count) VALUES (?, ?)", [u.user_id, (sc ? sc.count : 0) + amount]); }
                }
                return await message.reply(`✅ Всем игрокам выдано по ${amount} ${caseType} кейс(ов)!`, replyParams());
            }

            let targetId = null;
            if (message.hasReplyMessage) targetId = message.replyMessage.senderId;
            else if (targetQuery) targetId = await resolveUserFromMessage({ hasReplyMessage: false }, targetQuery);
            if (!targetId) return await message.reply("⚠️ Укажите пользователя или all.", replyParams());
            if (caseType === 'зимний') await dbRun("UPDATE users SET winter_cases = COALESCE(winter_cases, 0) + ? WHERE user_id = ?", [amount, String(targetId)]);
            else { const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(targetId)]); await dbRun("REPLACE INTO special_cases (user_id, count) VALUES (?, ?)", [String(targetId), (sc ? sc.count : 0) + amount]); }
            return await message.reply(`✅ Игроку ${await getFullName(targetId)} выдано ${amount} ${caseType} кейс(ов)!`, replyParams());
        }

        // ===== /сбрось all =====
        if (cmdWord === 'сбрось') {
            if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав для этой команды.", replyParams());
            const target = parts[1] ? parts[1].toLowerCase() : '';
            if (target !== 'all' && target !== 'все') return await message.reply(`❌ Формат: /сбрось all\n\n⚠️ Сбрасывает ВСЕХ игроков полностью (баланс, репутация, машины, бизнесы, дома, номера, кейсы и т.д.).`, replyParams());
            await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, cars = '[]', reward_cars = '[]', sim_card = NULL, winter_cases = 0, bonus_streak = 0, bonus_count = 0, premium_until = 0");
            await dbRun("DELETE FROM businesses");
            await dbRun("DELETE FROM properties");
            await dbRun("DELETE FROM license_plates");
            await dbRun("DELETE FROM special_cases");
            await dbRun("DELETE FROM sim_cards");
            await dbRun("DELETE FROM chat_messages");
            await dbRun("DELETE FROM debts");
            await dbRun("DELETE FROM rep_limits");
            return await message.reply(`💥 ПОЛНЫЙ СБРОС ВСЕХ ИГРОКОВ ВЫПОЛНЕН!\n\n• Балансы: 0\n• Репутация: 0\n• Уровни: 1\n• Машины: очищены\n• Бизнесы: удалены\n• Дома/гаражи: удалены\n• Номера: удалены\n• Кейсы: удалены\n• Топ: очищен`, replyParams());
        }

        // ===== /обнулить @vk (полный сброс) =====
        if (cmdWord === 'обнулить') {
            if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав для этой команды.", replyParams());
            if (!message.hasReplyMessage && parts.length < 2) {
                return await message.reply(`💥 ПОЛНОЕ ОБНУЛЕНИЕ ИГРОКА\n══════════════════════\n\n📌 Формат:\n/обнулить @vk\n\n📌 У игрока обнуляется ВСЁ:\n• Баланс\n• Репутация\n• Уровень\n• Машины и автопарк\n• Бизнес\n• Дома и гаражи\n• Номера\n• Кейсы\n• Топ`, replyParams());
            }
            const targetQuery = parts.slice(1).join(' ').trim().toLowerCase();
            if (targetQuery === 'all') return await message.reply("❌ Для сброса ВСЕХ используйте /сбрось all", replyParams());
            const { targetId } = await getTargetAndReason(message, 'обнулить');
            if (!targetId) return await message.reply("⚠️ Укажите пользователя или /сбрось all.", replyParams());
            await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, cars = '[]', reward_cars = '[]', sim_card = NULL, winter_cases = 0, bonus_streak = 0 WHERE user_id = ?", [String(targetId)]);
            await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(targetId)]);
            await dbRun("DELETE FROM properties WHERE owner_id = ?", [String(targetId)]);
            await dbRun("DELETE FROM license_plates WHERE owner_id = ?", [String(targetId)]);
            await dbRun("DELETE FROM special_cases WHERE user_id = ?", [String(targetId)]);
            await dbRun("DELETE FROM sim_cards WHERE owner_id = ?", [String(targetId)]);
            await dbRun("DELETE FROM chat_messages WHERE user_id = ?", [String(targetId)]);
            return await message.reply(`💥 Игрок ${await getFullName(targetId)} полностью обнулён!\n\n• Баланс: 0\n• Репутация: 0\n• Уровень: 1\n• Машины: 0\n• Бизнесы: удалены\n• Дома/гаражи: удалены\n• Номера: удалены\n• Кейсы: удалены\n• Топ: очищен`, replyParams());
        }

        // ===== /ahelp (обновлённый) =====
        if (cmdWord === 'ahelp') {
            if (!isOwnerOrDev && !isAdmin && !isModerator) return await message.reply("❌ У вас нет прав для этой команды.", replyParams());
            let txt = `👑 ПАНЕЛЬ АДМИНИСТРАЦИИ\n══════════════════════\n\n`;
            if (isOwnerOrDev) {
                txt += `💎 ТОЛЬКО ВЛАДЕЛЕЦ/РАЗРАБОТЧИК:\n/setadmin @vk — выдать роль\n/deladmin @vk — снять роль\n/staff — список персонала\n/pay [сумма] @vk/all — выдать деньги\n/кейс [зимний/особый] [кол-во] @vk/all — выдать кейсы\n/обнулить @vk — полный сброс игрока\n/сбрось all — сброс ВСЕХ игроков\n/minus @vk [что] — точечное обнуление\n/чсб @vk [дней] [причина] — занести в ЧС бота\n/разчсб @vk — убрать из ЧС бота\n/tr реп @vk [кол-во] — выдать репутацию\n/prem @vk/all [дней] — выдать премиум\n/поздравить [зима/нг] all — рассылка\n/создать [код] [сумма] [лимит] — создать промокод\n/cc — удалить все промокоды\n/объявление [текст] — рассылка всем\n/logs @vk — логи игрока\n/чсблист — список ЧС\n/banlist — список банов\n/обнулить @vk — полный сброс\n/заморозить @vk\n/разморозить @vk\n/убрать @vk/all — сбросить статы\n/pr @vk — проверить баланс\n\n`;
            }
            if (isOwnerOrDev || isAdmin) {
                txt += `🔨 АДМИН+:\n/ban @vk [причина] — бан в беседе\n/unban @vk — разбанить\n/kick @vk [причина] — кик\n/kickb — исключить бота\n/mute @vk [мин] — мут\n/unmute @vk — снять мут\n/снятьпред @vk — снять предупреждения\n\n`;
            }
            if (isModerator) {
                txt += `🛡️ МОДЕРАТОР:\n/ban @vk [причина]\n/mute @vk [мин]\n/kick @vk [причина]\n(наказания в жалобах: брать, рассматривать, закрывать)\n\n`;
            }
            txt += `⚠️ Модератор и Администратор имеют доступ только к /ban, /mute, /kick и рассмотрению жалоб.\n\n❄️ Работаем на благо игроков! 🎄`;
            return await message.reply(txt, replyParams());
        }

        if (cmdWord === 'ping' || cmdWord === 'пинг') {
            const start = Date.now();
            try { await vk.api.users.get({ user_ids: userId }); } catch (e) {}
            return await message.reply(`🏓 Понг: ${Date.now() - start} мс`, replyParams());
        }

        if (cmdWord === 'работа') return await message.reply("💼 Выберите работу:", replyParams(getWorkKb(), true));

        // ===== /premium (бесконечный) =====
        if (cmdWord === 'premium') {
            const invites = userRow.invites || 0;
            if (invites >= 50) {
                const newPrem = (userRow.premium_until > Date.now() ? userRow.premium_until : Date.now()) + 30 * 86400000;
                await dbRun("UPDATE users SET premium_until = ?, invites = invites - 50 WHERE user_id = ?", [newPrem, String(userId)]);
                return await message.reply(`🎉 ПОЗДРАВЛЯЕМ!\n\nВы пригласили 50 человек и получаете Премиум на 30 дней (х2 на всё)!`, replyParams());
            }
            let status = isPremium ? `💎 Премиум до ${new Date(userRow.premium_until).toLocaleDateString('ru-RU')}\n\n` : '';
            return await message.reply(`${status}💎 ПРЕМИУМ\n══════════════════════\n\n📌 Как получить:\nПригласи 50 человек в беседу — получи Премиум на 30 дней!\n\n📊 Прогресс: ${invites}/50\n\n🎁 Что даёт Премиум:\n• х2 на все выигрыши\n• х2 на бонусы\n• х2 репутацию\n\n💡 Можно получать бесконечно!`, replyParams());
        }

        // ===== /мои тачки / ревард =====
        if (cmdWord === 'мои тачки' || (cmdWord === 'мои' && parts[1] === 'тачки') || cmdWord === 'ревард') {
            const carsArr = JSON.parse(userRow.cars || '[]');
            const rewardArr = JSON.parse(userRow.reward_cars || '[]');
            if (cmdWord === 'ревард') {
                if (rewardArr.length === 0) return await message.reply("🏆 У вас нет машин в Реварде.", replyParams());
                return await message.reply(`🏆 РЕВАРД (${rewardArr.length}/10):\n\n${rewardArr.map((c,i) => `${i+1}) ${c}`).join('\n')}`, replyParams());
            }
            if (carsArr.length === 0) return await message.reply("🚗 У вас нет машин.", replyParams());
            return await message.reply(`🚗 АВТОПАРК (${carsArr.length}/30):\n\n${carsArr.map((c, i) => `${i+1}) ${c}`).join('\n')}`, replyParams());
        }

        // ===== СИМ-КАРТЫ =====
        if (cmdWord === 'купитьсим') {
            if (userRow.sim_card) return await message.reply(`❌ У вас уже есть сим-карта (${userRow.sim_card}). Слейте: /слитьсим`, replyParams());
            let desiredNumber = parts[1];
            if (!desiredNumber || desiredNumber.length !== 4 || isNaN(desiredNumber)) return await message.reply("❌ Формат: /купитьсим [4 цифры]\nПример: /купитьсим 7777", replyParams());
            const existing = await dbGet("SELECT owner_id FROM sim_cards WHERE number = ?", [desiredNumber]);
            if (existing) return await message.reply(`❌ Номер ${desiredNumber} уже занят!`, replyParams());
            await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [desiredNumber, String(userId)]);
            await dbRun("UPDATE users SET sim_card = ? WHERE user_id = ?", [desiredNumber, String(userId)]);
            return await message.reply(`📱 Сим-карта куплена!\nВаш номер: ${desiredNumber}`, replyParams());
        }

        if (cmdWord === 'слитьсим') {
            if (!userRow.sim_card) return await message.reply("❌ Нет сим-карты.", replyParams());
            await dbRun("DELETE FROM sim_cards WHERE number = ?", [userRow.sim_card]);
            await dbRun("UPDATE users SET sim_card = NULL WHERE user_id = ?", [String(userId)]);
            await updateBalance(userId, 10000);
            return await message.reply(`📱 Сим-карта слита за 10,000$!`, replyParams());
        }

        // ===== РЕПУТАЦИЯ =====
        if (cmdWord === 'rep' || cmdWord === 'реп') {
            if (parts.length < 2) return await message.reply("🔔 Формат: /rep + /rep -\nПример: /rep + (ответом) или /rep + @ник", replyParams());
            const isPlus = parts[1] === '+'; const isMinus = parts[1] === '-';
            if (!isPlus && !isMinus) return await message.reply("🔔 Используйте + или -", replyParams());
            let targetId = null;
            if (message.hasReplyMessage) targetId = message.replyMessage.senderId;
            else {
                const targetStr = parts.slice(2).join(' ');
                const idMatch = targetStr.match(/\[id(\d+)\|/i); const mentionMatch = targetStr.match(/@([a-zA-Z0-9._]+)/i);
                if (idMatch) targetId = parseInt(idMatch[1]);
                else if (mentionMatch) { try { const res = await vk.api.utils.resolveScreenName({ screen_name: mentionMatch[1] }); if (res.type === 'user') targetId = res.object_id; } catch (e) {} }
            }
            if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
            if (targetId === userId) return await message.reply("❌ Нельзя изменить себе.", replyParams());
            const now = Date.now();
            const repLimit = await dbGet("SELECT last_given FROM rep_limits WHERE user_id = ? AND target_id = ?", [String(userId), String(targetId)]);
            if (repLimit && (now - repLimit.last_given) < 86400000) {
                const timeLeft = 86400000 - (now - repLimit.last_given);
                return await message.reply(`⛔ Вы уже изменяли репутацию. Через ${formatTimeLeft(timeLeft)}.`);
            }
            await dbRun("INSERT OR REPLACE INTO rep_limits (user_id, target_id, last_given) VALUES (?, ?, ?)", [String(userId), String(targetId), now]);
            if (isPlus) {
                await updateReputation(targetId, isPremium ? 2 : 1);
                let ev = await dbGet("SELECT * FROM winter_event WHERE user_id = ?", [String(userId)]);
                if (!ev) await dbRun("INSERT INTO winter_event (user_id) VALUES (?)", [String(userId)]);
                await dbRun("UPDATE winter_event SET reps_given = reps_given + 1 WHERE user_id = ?", [String(userId)]);
            } else await updateReputation(targetId, isPremium ? -2 : -1);
            const newRep = await getReputation(targetId);
            const action = isPlus ? "повысил" : "понизил"; const sign = isPlus ? "+" : "-";
            return await message.reply(`${await getFullName(userId)} ${action} репутацию ${await getFullName(targetId)}, теперь ${sign}${Math.abs(newRep)}`, replyParams());
        }

        // ===== ПРОФИЛЬ =====
        if (cmdWord === 'профиль' || cmdWord === 'баланс') {
            let profileId = userId;
            if (message.hasReplyMessage) profileId = message.replyMessage.senderId;
            else {
                const rest = parts.slice(1).join(' ');
                const idMatch = rest.match(/\[id(\d+)\|/i); const mentionMatch = rest.match(/@([a-zA-Z0-9._]+)/i);
                if (idMatch) profileId = parseInt(idMatch[1]);
                else if (mentionMatch) { try { const res = await vk.api.utils.resolveScreenName({ screen_name: mentionMatch[1] }); if (res.type === 'user') profileId = res.object_id; } catch(e) {} }
            }
            const pUser = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(profileId)]);
            if (!pUser) return await message.reply("❌ Игрок не найден.", replyParams());
            const pBalance = await getBalance(profileId); const pRep = await getReputation(profileId);
            const pIsPremium = pUser.premium_until > Date.now();
            const pRole = (await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(profileId)]))?.role || 'Игрок';
            const houseData = await dbGet("SELECT location, tier FROM properties WHERE owner_id = ? AND type = 'house' LIMIT 1", [String(profileId)]);
            const garageData = await dbGet("SELECT location, tier FROM properties WHERE owner_id = ? AND type = 'garage' LIMIT 1", [String(profileId)]);
            const bizData = await dbGet("SELECT biz_name FROM businesses WHERE user_id = ?", [String(profileId)]);
            const premStr = pIsPremium ? `До ${new Date(pUser.premium_until).toLocaleDateString('ru-RU')}` : "Нет";
            const bizStr = bizData ? bizData.biz_name : "Нет";
            const scRow = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(profileId)]);
            const specialCount = scRow ? scRow.count : 0; const winterCount = pUser.winter_cases || 0;
            const pCars = JSON.parse(pUser.cars || '[]');

            const profText = `🎄❄️ ПРОФИЛЬ ❄️🎄\n══════════════════════\n👤 ${await getFullName(profileId)}\n\n💰 Баланс: ${formatMoney(pBalance)}$\n📱 Тел: ${pUser.sim_card || "Нет"}\n💎 Премиум: ${premStr}\n📊 Реп: ${pRep}\n⭐ Уровень: ${pUser.level} (${pUser.xp}/2000 XP)\n📅 Дата рег.: ${pUser.reg_date || "—"}\n👑 Статус: ${pRole}\n══════════════════════\n❄️ Зимние кейсы: ${winterCount}\n🌟 Особые кейсы: ${specialCount}\n🚗 Машин: ${pCars.length}/30\n══════════════════════\n🏢 Бизнес: ${bizStr}\n🏠 Дом: ${houseData ? houseData.location + ' Т' + houseData.tier : "Нет"}\n🏘️ Гараж: ${garageData ? garageData.location + ' Т' + garageData.tier : "Нет"}\n🏛️ Орг: ${pUser.org || "Нет"}\n🌍 Страна: ${pUser.country || "Нет"}\n══════════════════════\n🆔 ID: ${profileId}`;

            let attachment = null;
            try { const photoBuffer = await generateProfileImage(profileId); if (photoBuffer) attachment = (await vk.upload.messagePhoto({ source: { value: photoBuffer } })).toString(); } catch(e) {}

            const profileKb = Keyboard.builder().inline()
                .callbackButton({ label: '🚗 Мои тачки', payload: { cmd: 'my_cars', author: profileId }, color: Keyboard.PRIMARY_COLOR })
                .row()
                .callbackButton({ label: '🔙 Назад', payload: { cmd: 'profile_back' }, color: Keyboard.SECONDARY_COLOR });

            return await message.reply({ message: profText, attachment: attachment || undefined, keyboard: profileKb.toString(), disable_mentions: 1 });
        }

        // ===== КЕЙСЫ =====
        if ((cmdWord === 'мои' && parts[1] === 'кейсы') || cmdWord === 'кейсы') {
            const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(userId)]);
            const specialCount = sc ? sc.count : 0; const winterCount = userRow.winter_cases || 0;
            if (specialCount === 0 && winterCount === 0) return await message.reply("🎒 У вас нет кейсов.", replyParams());
            let txt = "🎒 ВАШИ КЕЙСЫ\n══════════════════════\n\n";
            if (winterCount > 0) txt += `❄️ Зимний кейс: ${winterCount} шт.\n`;
            if (specialCount > 0) txt += `🌟 Особый кейс: ${specialCount} шт.\n`;
            return await message.reply(txt + "\n📦 /открыть кейс зимний | /открыть кейс особый", replyParams());
        }

        if (cmdWord === 'топ' || cmdWord === 'top') {
            const topText = await generateTopText('msgs', 'chat', 'pos', '', peerId);
            let ev = await dbGet("SELECT game_score, last_opened FROM winter_event WHERE user_id = ?", [String(userId)]);
            if (ev && ev.game_score < 3 && !(ev.last_opened > 0 && Date.now() < ev.last_opened + 86400000)) {
                await dbRun("UPDATE winter_event SET game_score = game_score + 1 WHERE user_id = ?", [String(userId)]);
            }
            return await message.reply(topText, replyParams(getTopKb(userId, 'msgs', 'chat', 'pos', true), true));
        }

        if (cmdWord === 'event') {
            let eventRow = await dbGet("SELECT * FROM winter_event WHERE user_id = ?", [String(userId)]);
            if (!eventRow) {
                await dbRun("INSERT INTO winter_event (user_id) VALUES (?)", [String(userId)]);
                eventRow = { reps_given: 0, game_score: 0, completed: 0, last_opened: 0 };
            }
            if (eventRow.last_opened > 0 && (Date.now() < eventRow.last_opened + 86400000)) {
                const hoursLeft = Math.ceil((86400000 - (Date.now() - eventRow.last_opened)) / 3600000);
                return await message.reply(`❄️ Кейс уже забран!\n⏳ Следующий через ${hoursLeft} ч.`, replyParams());
            }
            const msgCount = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            const currentMsgs = msgCount ? msgCount.count : 0;
            const task1Done = eventRow.reps_given >= 5;
            const task2Done = eventRow.game_score >= 3;
            const task3Done = currentMsgs >= 10;
            if (task1Done && task2Done && task3Done) {
                if (eventRow.completed !== 1) {
                    await dbRun("UPDATE winter_event SET completed = 1 WHERE user_id = ?", [String(userId)]);
                    return await message.reply(`🎉 ВСЕ ЗАДАНИЯ ВЫПОЛНЕНЫ!\n\nЗаберите подарок: /открыть кейс зимний`, replyParams());
                }
                return await message.reply(`🎁 Напишите: /открыть кейс зимний`, replyParams());
            }
            const p1 = Math.min(eventRow.reps_given, 5), p2 = Math.min(currentMsgs, 10), p3 = Math.min(eventRow.game_score, 3);
            let txt = `🎄 ЗИМНИЙ ИВЕНТ ❄️\n══════════════════════\n\n📋 Задания до 10.01.2027:\n\n1) Выдать репутацию: ${p1}/5 ${"🟩".repeat(p1) + "⬜".repeat(5-p1)}\n2) Написать 10 сообщений: ${p2}/10 ${"🟩".repeat(Math.floor(p2/2)) + "⬜".repeat(5-Math.floor(p2/2))}\n3) Написать /top 3 раза: ${p3}/3 ${"🟩".repeat(p3) + "⬜".repeat(3-p3)}\n\n💡 Когда выполнишь: /открыть кейс зимний`;
            return await message.reply(txt, replyParams());
        }

        if (cmdWord === 'открыть') {
            const caseName = parts.slice(1).join(' ').toLowerCase().trim();
            let amount = 1;
            if (parts.length > 2 && !isNaN(parseInt(parts[parts.length - 1]))) {
                amount = parseInt(parts[parts.length - 1]);
                if (amount > 10) amount = 10;
            }
            const isWinter = caseName.includes('зимний');
            const isSpecial = caseName.includes('особый');
            if (isWinter) {
                const eventRow = await dbGet("SELECT completed, last_opened FROM winter_event WHERE user_id = ?", [String(userId)]);
                let wCases = userRow.winter_cases || 0;
                if (wCases < amount && (!eventRow || eventRow.completed !== 1)) return await message.reply("❌ У вас нет Зимнего кейса. Выполните /event.", replyParams());
                await dbRun("UPDATE users SET winter_cases = winter_cases - ? WHERE user_id = ?", [amount, String(userId)]);
                let results = [], totalLvl = 0, totalRep = 0, totalPrem = 0, totalMoney = 0;
                let carsToAdd = [], carsArr = JSON.parse(userRow.cars || '[]'), rArr = JSON.parse(userRow.reward_cars || '[]');
                for (let i = 0; i < amount; i++) {
                    const prize = WINTER_CASE_PRIZES[Math.floor(Math.random() * WINTER_CASE_PRIZES.length)];
                    results.push(prize.text);
                    if (prize.type === 'money') totalMoney += prize.val;
                    else if (prize.type === 'level') totalLvl += prize.val;
                    else if (prize.type === 'rep') totalRep += prize.val;
                    else if (prize.type === 'premium') totalPrem += prize.val;
                    else if (prize.type === 'car') {
                        if (carsArr.length + carsToAdd.length >= 30) rArr.push(prize.val);
                        else carsToAdd.push(prize.val);
                    }
                }
                if (totalMoney > 0) await updateBalance(userId, totalMoney);
                if (totalRep > 0) await updateReputation(userId, totalRep);
                if (totalLvl > 0) await dbRun("UPDATE users SET level = level + ? WHERE user_id = ?", [totalLvl, String(userId)]);
                if (totalPrem > 0) {
                    const baseTime = (userRow.premium_until && userRow.premium_until > Date.now()) ? userRow.premium_until : Date.now();
                    await dbRun("UPDATE users SET premium_until = ? WHERE user_id = ?", [baseTime + totalPrem * 86400000, String(userId)]);
                }
                if (carsToAdd.length > 0) await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr.concat(carsToAdd)), String(userId)]);
                if (rArr.length > JSON.parse(userRow.reward_cars || '[]').length) await dbRun("UPDATE users SET reward_cars = ? WHERE user_id = ?", [JSON.stringify(rArr), String(userId)]);
                await dbRun("UPDATE winter_event SET last_opened = ?, completed = 0, reps_given = 0, game_score = 0 WHERE user_id = ?", [Date.now(), String(userId)]);
                return await message.reply(`📦 ЗИМНИЙ КЕЙС\n══════════════════════\n\nВыпало:\n${results.join('\n')}\n\n🎉 Поздравляем!`, replyParams());
            }
            if (isSpecial) {
                const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(userId)]);
                if (!sc || sc.count < amount) return await message.reply(`❌ У вас нет ${amount} особых кейсов (есть ${sc ? sc.count : 0}).`, replyParams());
                await dbRun("UPDATE special_cases SET count = count - ? WHERE user_id = ?", [amount, String(userId)]);
                let carsArr = JSON.parse(userRow.cars || '[]'), rArr = JSON.parse(userRow.reward_cars || '[]');
                let results = [], addedCount = 0;
                for (let i = 0; i < amount; i++) {
                    const prize = SPECIAL_CASE_CARS[Math.floor(Math.random() * SPECIAL_CASE_CARS.length)];
                    results.push(`${prize.name} (госс ${formatMoney(prize.sell)}$)`);
                    if (carsArr.length + addedCount >= 30) rArr.push(prize.name);
                    else { carsArr.push(prize.name); addedCount++; }
                }
                await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
                if (rArr.length > JSON.parse(userRow.reward_cars || '[]').length) await dbRun("UPDATE users SET reward_cars = ? WHERE user_id = ?", [JSON.stringify(rArr), String(userId)]);
                return await message.reply(`📦 ОСОБЫЙ КЕЙС\n══════════════════════\n\nВыпало:\n${results.join('\n')}`, replyParams());
            }
        }

        // ===== /bonus (новая логика) =====
        if (cmdWord === 'бонус' || cmdWord === 'bonus') {
            const now = Date.now();
            const lastBonus = userRow.last_bonus_date ? parseInt(userRow.last_bonus_date) : 0;
            const cd = 86400000;
            if (lastBonus > 0 && (now - lastBonus) < cd) {
                const timeLeft = cd - (now - lastBonus);
                return await message.reply(`🎁 Вы уже получили ежедневный бонус!\n\n⏳ Приходите через ${formatTimeLeft(timeLeft)}`, replyParams());
            }
            let streak = userRow.bonus_streak || 0;
            if (lastBonus > 0 && (now - lastBonus) > 172800000) streak = 1; else streak++;
            const moneyPrize = Math.floor(Math.random() * 1500000) + 500000;
            const xpPrize = Math.floor(Math.random() * 700) + 300;
            await updateBalance(userId, moneyPrize);
            await addXP(userId, xpPrize);
            await dbRun("UPDATE users SET last_bonus_date = ?, bonus_streak = ?, bonus_count = bonus_count + 1 WHERE user_id = ?", [String(now), streak, String(userId)]);
            return await message.reply(`🎁 ЕЖЕДНЕВНЫЙ БОНУС\n══════════════════════\n\n💰 Награда: ${formatMoney(moneyPrize)}$\n⭐ Опыт: +${xpPrize} XP\n🔥 Серия: ${streak} ${streak === 1 ? 'день' : (streak < 5 ? 'дня' : 'дней')} подряд!\n\n❄️ Возвращайтесь завтра! 🎄`, replyParams());
        }

        // ==================== ИГРЫ ====================
        const MIN_BET = 100;
        const INSUFFICIENT = "У вас недостаточно средств мин ставка с 100 пожалуйста заработайте и придите играть";
        const INSUFFICIENT_ALT = "У вас недостаточно средств минимальная ставка с 100 до вб";

        // Монетка
        if (cmdWord === 'монетка') {
            let side = ["орел", "решка"].find(s => parts.includes(s));
            let betStr = parts.find(p => p !== side && p !== 'монетка'); let bet = parseAmount(betStr);
            if (!side || !betStr) return await message.reply("Для того чтобы играть а игру монетка орел/решка напишите пожалуйста /монетка решка/орел ставка например /монетка орел 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (isNaN(bet) || bet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (bet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            await updateBalance(userId, -bet);
            const res = Math.random() < 0.5 ? 'орел' : 'решка';
            const win = res === side;
            const prize = win ? bet * 2 : 0;
            if (win) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            const msg = `🪙 МОНЕТКА\n══════════════════════\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎲 Выпало: ${res}\n══════════════════════\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×2)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msg, replyParams());
        }

        // Краш (ИСПРАВЛЕН: /краш 5000 → автостоп 2.0)
        if (cmdWord === 'краш') {
            let autoStop, bet;
            if (parts.length === 2) {
                autoStop = 2.0;
                bet = parseAmount(parts[1]);
            } else if (parts.length >= 3) {
                autoStop = parseFloat(parts[1]);
                bet = parseAmount(parts[2]);
            } else {
                return await message.reply("Для того чтобы играть игру краш напишите /краш ставка например: /краш 1 5000", replyParams());
            }
            if (isNaN(autoStop) || autoStop < 1.01 || isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть игру краш напишите /краш ставка например: /краш 1 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (isNaN(bet) || bet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (bet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            await updateBalance(userId, -bet);
            const rand = Math.random(); let crashPoint = rand > 0.03 ? Math.floor((1 / (1 - rand)) * 0.97 * 100) / 100 : 1.00;
            const win = crashPoint >= autoStop;
            const prize = win ? Math.floor(bet * autoStop) : 0;
            if (win) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            const msg = `📈 КРАШ\n══════════════════════\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Автостоп: ×${autoStop.toFixed(2)}\n📉 Краш: ×${crashPoint.toFixed(2)}\n══════════════════════\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×${autoStop.toFixed(2)})` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msg, replyParams());
        }

        // Стакан
        if (cmdWord === 'стакан') {
            let cup = parseInt(parts[1]) || parseInt(parts[2]); let bet = parseAmount(parts.find(p => p !== 'стакан' && !isNaN(parseInt(p)) && parseInt(p) > 3));
            if (cup < 1 || cup > 3 || isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть в игре стакан напишите /стакан цифр с 1-3 ставка например: /стакан 1 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (bet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            await updateBalance(userId, -bet);
            const res = Math.floor(Math.random() * 3) + 1;
            const win = res === cup;
            const prize = win ? bet * 3 : 0;
            if (win) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            const msg = `🥤 СТАКАН\n══════════════════════\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Ваш выбор: ${cup}\n🎲 Шарик под: ${res}\n══════════════════════\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×3)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msg, replyParams());
        }

        // Кубик
        if (cmdWord === 'кубик') {
            let guess = parseInt(parts[1]) || parseInt(parts[2]); let bet = parseAmount(parts.find(p => p !== 'кубик' && !isNaN(parseInt(p)) && parseInt(p) > 6));
            if (guess < 1 || guess > 6 || isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть в игре кубик напишите /кубик цифр ставка например: /кубик 4 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (bet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            await updateBalance(userId, -bet);
            const res = Math.floor(Math.random() * 6) + 1;
            const win = res === guess;
            const prize = win ? bet * 6 : 0;
            if (win) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            const msg = `🎲 КУБИК\n══════════════════════\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Ваш выбор: ${guess}\n🎲 Выпало: ${res}\n══════════════════════\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×6)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msg, replyParams());
        }

        // Автомат
        if (cmdWord === 'автомат') {
            let bet = parseAmount(parts[1]);
            if (isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть в игре автомат напишите /автомат ставка например: /автомат 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (bet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            await updateBalance(userId, -bet);
            const emojis = ['🍒', '🍋', '🍇', '💎', '7️⃣'];
            const r1 = emojis[Math.floor(Math.random() * 5)], r2 = emojis[Math.floor(Math.random() * 5)], r3 = emojis[Math.floor(Math.random() * 5)];
            let prize = (r1 === r2 && r2 === r3) ? bet * 10 : (r1 === r2 || r2 === r3 || r1 === r3) ? bet * 2 : 0;
            if (prize > 0) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            const msg = `🎰 АВТОМАТ\n══════════════════════\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎰 [${r1}|${r2}|${r3}]\n══════════════════════\n${prize > 0 ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msg, replyParams());
        }

        // Блэкджек
        if (cmdWord === 'блэкджек') {
            let bet = parseAmount(parts[1]);
            if (isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть в игре блэкджек напишите /блэкджек ставка например: /блэкджек 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (bet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            await updateBalance(userId, -bet);
            const p = Math.floor(Math.random() * 10) + 12, d = Math.floor(Math.random() * 10) + 12;
            const win = p > d && p <= 21;
            const prize = win ? bet * 2 : 0;
            if (win) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            const msg = `🃏 БЛЭКДЖЕК\n══════════════════════\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🃏 Вы: ${p}\n🃏 Дилер: ${d}\n══════════════════════\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×2)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msg, replyParams());
        }

        // Дрим (1-7)
        if (cmdWord === 'дрим') {
            const guess = parseInt(parts[1]); const betStr = parts[2]; let actualBet = parseAmount(betStr);
            if (!guess || guess < 1 || guess > 7 || isNaN(actualBet) || actualBet <= 0) return await message.reply("Для того чтобы играть в игре дрим напишите /дрим цифр с 1-7 ставка например: /дрим 1 5000", replyParams());
            if (actualBet === 'ALL') actualBet = balance;
            if (actualBet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (actualBet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            await updateBalance(userId, -actualBet);
            const res = Math.floor(Math.random() * 7) + 1;
            const win = res === guess;
            const prize = win ? actualBet * 7 : 0;
            if (win) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            const msg = `💎 ДРИМ\n══════════════════════\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(actualBet)}$\n🎯 Ваш выбор: ${guess}\n🎲 Выпало: ${res}\n══════════════════════\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×7)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(actualBet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msg, replyParams());
        }

        // Рулетка
        if (cmdWord === 'рулетка' || cmdWord === 'рул') {
            if (parts.length < 3) return await message.reply("Для создания игры рулетка напишите команду затем цвет красное/черное чет/нечет ставка\nНапример: /рулетка красное 3000", replyParams());
            let choice = parts[1]; let betStr = parts[2];
            if (!isNaN(parseInt(parts[1]))) { choice = parts[2]; betStr = parts[1]; }
            let bet = parseAmount(betStr);
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (bet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            const validRed = ["красное", "красный", "кр"]; const validBlack = ["черное", "черный", "чр"]; const validEven = ["чет", "четное"]; const validOdd = ["нечет", "нечетное"];
            const res = Math.floor(Math.random() * 36) + 1;
            const redNumbers = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
            let isWin = false; let cName = redNumbers.includes(res) ? "Красное" : "Черное"; let cColor = redNumbers.includes(res) ? 'red' : 'black';
            if (parseInt(choice) === res) isWin = true;
            else if (validRed.includes(choice) && redNumbers.includes(res)) isWin = true;
            else if (validBlack.includes(choice) && !redNumbers.includes(res)) isWin = true;
            else if (validEven.includes(choice) && res % 2 === 0) isWin = true;
            else if (validOdd.includes(choice) && res % 2 !== 0) isWin = true;
            await updateBalance(userId, -bet);
            const prize = isWin ? bet * 2 : 0;
            if (isWin) await updateBalance(userId, prize);
            let attachment = null;
            try { const photoBuffer = await generateRouletteImage(res, cColor); if (photoBuffer) attachment = (await vk.upload.messagePhoto({ source: { value: photoBuffer } })).toString(); } catch(e) {}
            const msg = `🎰 РУЛЕТКА\n══════════════════════\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Выбор: ${choice}\n🎲 Выпало: ${res} (${cName})\n══════════════════════\n${isWin ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×2)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(await getBalance(userId))}$`;
            return await message.reply({ message: msg, attachment: attachment || undefined, disable_mentions: 1 });
        }

        // ===== ФОРТУНА (через кнопку) =====
        if (cmdWord === 'фортуна') {
            const currentTime = Math.floor(Date.now() / 1000);
            const lastUse = (await dbGet("SELECT last_used FROM fortune_cd WHERE user_id = ?", [String(userId)]))?.last_used || 0;
            if (currentTime - lastUse < 86400) {
                const timeLeft = (86400 - (currentTime - lastUse)) * 1000;
                return await message.reply(`🎡 Вы уже крутанули фортуну!\n\n⏳ Приходите через ${formatTimeLeft(timeLeft)}`, replyParams());
            }
            if (balance < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            const spinKb = getFortuneKb(userId);
            return await message.reply(`🎡 ФОРТУНА\n══════════════════════\n\nКрутанём фортуну? 😈\n\n🎁 Возможные награды:\n• 1кк\n• 2кк\n• 3кк\n• 500 опыта\n• 5 лвл\n• 10 лвл\n\n💰 Стоимость: 100$\n⏳ Раз в 24 часа`, replyParams(spinKb, true));
        }

        // Мины
        if (cmdWord === 'мины') {
            let bet = parseAmount(parts[1]);
            if (isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть игру мины напишите /мины потом ставка например: /мины 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (bet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            const gameId = String(Math.floor(Math.random() * 90000) + 10000);
            await dbRun("INSERT INTO games (game_id, user_id, bet, mines, opened, multiplier, msg_id, start_time) VALUES (?, ?, ?, '[]', '[]', 1.0, ?, 0)", [gameId, String(userId), bet, String(message.id)]);
            return await message.reply(`💣 МИНЫ\n💵 Ставка: ${bet}$\n\nВыберите кол-во мин:`, replyParams(getMinesCountKb(gameId), true));
        }

        // ===== ПЕРЕВОД =====
        if (cmdWord === 'transfer' || cmdWord === 'перевод') {
            if (!message.hasReplyMessage) return await message.reply("❌ Формат: /transfer [сумма] (ответом)", replyParams());
            const amount = parseAmount(parts[1]);
            if (!amount || amount === 'ALL' || amount < 50) return await message.reply("❌ Сумма от 50$", replyParams());
            if (amount > balance) return await message.reply("❌ Недостаточно монеток", replyParams());
            await updateBalance(userId, -amount);
            await updateBalance(message.replyMessage.senderId, amount);
            return await message.reply(`💸 Переведено ${formatMoney(amount)}$ игроку ${await getFullName(message.replyMessage.senderId)}.`, replyParams());
        }

        // ===== МАШИНЫ =====
        if (cmdWord === 'машины') {
            let txt = "🚗 АВТОСАЛОН\n══════════════════════\n";
            for (const [key, data] of Object.entries(CARS_DATA)) txt += `${data.name} — ${formatMoney(data.price)}$\n`;
            return await message.reply(txt + "\n🛒 /купить машина [Название]", replyParams());
        }

        if (cmdWord === 'купить' && parts[1] === 'машина') {
            const query = parts.slice(2).join(' ').toLowerCase().trim();
            if (!query) return await message.reply("❌ Укажите: /купить машина м5 ф90", replyParams());
            let selectedCar = null;
            for (const [key, data] of Object.entries(CARS_DATA)) { if (key.includes(query) || data.name.toLowerCase().includes(query)) { selectedCar = data; break; } }
            if (!selectedCar) return await message.reply("❌ Такой машины нет. /машины", replyParams());
            let carsArr = JSON.parse(userRow.cars || '[]');
            if (carsArr.length >= 30) return await message.reply("⚠️ У вас 30/30 машин!", replyParams());
            if (balance < selectedCar.price) return await message.reply(`❌ Нужно ${formatMoney(selectedCar.price)}$`, replyParams());
            await updateBalance(userId, -selectedCar.price);
            carsArr.push(selectedCar.name);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
            return await message.reply(`🎉 Куплена ${selectedCar.name} за ${formatMoney(selectedCar.price)}$!`, replyParams());
        }

        // ===== SELLCAR (с подтверждением) =====
        if (cmdWord === 'sellcar' || cmdWord === 'слить') {
            if (!parts[1]) return await message.reply("Для того чтобы слить автомобиль напишите /sellcar названия машин либо если хотите слить все машины то /sellcar все", replyParams());
            const query = parts.slice(1).join(' ').toLowerCase().trim();
            let carsArr = JSON.parse(userRow.cars || '[]');
            if (carsArr.length === 0) return await message.reply("❌ У вас нет машин.", replyParams());

            if (query === 'все' || query === 'всё') {
                let totalSellPrice = 0;
                for (const carName of carsArr) { const g = getCarGosPrice(carName); totalSellPrice += g.price; }
                await updateBalance(userId, totalSellPrice);
                await dbRun("UPDATE users SET cars = '[]' WHERE user_id = ?", [String(userId)]);
                return await message.reply(`🚗 Вы успешно слили ВСЕ машины!\n💰 Получено: ${formatMoney(totalSellPrice)}$`, replyParams());
            }

            const carIndex = carsArr.findIndex(c => c.toLowerCase().includes(query));
            if (carIndex === -1) return await message.reply("❌ У вас нет такой машины.", replyParams());
            const carName = carsArr[carIndex];
            const g = getCarGosPrice(carName);
            const confirmId = pendingCarSellId++;
            const hasPlate = /\s*\[.*?\]\s*$/.test(carName);
            const plateText = hasPlate ? carName.match(/\[(.*?)\]/)[1] : 'Нет';
            pendingCarSells.set(confirmId, { userId, carIndex, carName, price: g.price });

            return await message.reply(
                `🚗 ПРОДАЖА В ГОСС\n══════════════════════\n\n🚘 Машина: ${carName.replace(/\s*\[.*?\]\s*$/, '')}\n🔢 Номер: ${plateText}\n💰 Госс-цена: ${formatMoney(g.price)}$\n\n❓ Вы уверены, что хотите слить машину в госс?`,
                replyParams(getCarConfirmKb(confirmId), true)
            );
        }

        // ===== SELLMYCAR =====
        if (cmdWord === 'sellmycar') {
            if (parts.length < 3) return await message.reply("❌ Формат: /sellmycar [№ машины] [цена] (ответом на игрока)\nПример: /sellmycar 1 5000000", replyParams());
            let targetId = message.hasReplyMessage ? message.replyMessage.senderId : null;
            let carNum = parseInt(parts[1]);
            let price = parseAmount(parts[2]);
            if (!targetId && parts[3]) {
                targetId = await resolveUserFromMessage({ hasReplyMessage: false }, parts.slice(2).join(' '));
                price = parseAmount(parts[3]);
            }
            if (!targetId || targetId === userId) return await message.reply("❌ Укажите покупателя (ответом или @).", replyParams());
            if (isNaN(carNum) || carNum < 1 || isNaN(price) || price <= 0) return await message.reply("❌ Проверьте номер машины и цену.", replyParams());

            const carsArr = JSON.parse(userRow.cars || '[]');
            if (carNum > carsArr.length) return await message.reply("❌ У вас нет машины с таким номером.", replyParams());
            const carName = carsArr[carNum - 1];

            const s = await dbRun("INSERT INTO car_sales (seller_id, buyer_id, car_index, price, status) VALUES (?, ?, ?, ?, 'pending')", [String(userId), String(targetId), carNum - 1, price]);
            const saleMsg = `🤝 ПРЕДЛОЖЕНИЕ О ПОКУПКЕ МАШИНЫ\n══════════════════════\n👤 Продавец: ${await getFullName(userId)}\n🚗 Машина: ${carName}\n💰 Цена: ${formatMoney(price)}$\n══════════════════════\n${await getFullName(targetId)}, подтвердите сделку:`;
            try { await vk.api.messages.send({ peer_id: targetId, message: saleMsg, keyboard: getCarSaleKb(s.lastID), random_id: 0 }); } catch(e) {}
            return await message.reply(`✅ Предложение отправлено ${await getFullName(targetId)} в ЛС!`, replyParams());
        }

        // ===== НОМЕРА =====
        if (cmdWord === 'купитьномера') {
            if (!parts[1]) return await message.reply("❌ Формат: /купитьномера [номер]\nПример: /купитьномера х777ам 95", replyParams());
            let plate = parts.slice(1).join(' ');
            const price = 5000000;
            const existing = await dbGet("SELECT owner_id FROM license_plates WHERE plate = ?", [plate]);
            if (existing) return await message.reply("❌ Этот номер уже занят!", replyParams());
            if (balance < price) return await message.reply(`❌ Недостаточно средств. Нужно ${formatMoney(price)}$`, replyParams());
            await updateBalance(userId, -price);
            await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [plate, String(userId)]);
            return await message.reply(`✅ Вы купили номер ${plate} за ${formatMoney(price)}$!`, replyParams());
        }

        if (cmdWord === 'надетьномера') {
            if (parts.length < 3) return await message.reply("❌ Формат: /надетьномера [машина] [номер]\nПример: /надетьномера BMW m5 f90 х777ам 95", replyParams());
            let plateParts = [];
            const lastWord = parts[parts.length - 1];
            if (/^\d{2}$/.test(lastWord)) plateParts = [parts[parts.length - 2], parts[parts.length - 1]];
            else plateParts = [parts[parts.length - 1]];
            const plate = plateParts.join(' ');
            const carQuery = parts.slice(1, parts.length - plateParts.length).join(' ').toLowerCase();

            const plateOwn = await dbGet("SELECT owner_id FROM license_plates WHERE plate = ?", [plate]);
            if (!plateOwn || plateOwn.owner_id !== String(userId)) return await message.reply("❌ У вас нет такого номера!", replyParams());
            const carsArr = JSON.parse(userRow.cars || '[]');
            const carIndex = carsArr.findIndex(c => {
                const clean = c.replace(/\s*\[.*?\]\s*$/, '').toLowerCase();
                return clean.includes(carQuery) || carQuery.includes(clean);
            });
            if (carIndex === -1) return await message.reply("❌ У вас нет такой машины.", replyParams());
            const already = carsArr.findIndex(c => c.includes(`[${plate}]`));
            if (already !== -1) return await message.reply("❌ Этот номер уже висит на другой машине.", replyParams());
            const cleanCar = carsArr[carIndex].replace(/\s*\[.*?\]\s*$/, '');
            carsArr[carIndex] = `${cleanCar} [${plate}]`;
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
            return await message.reply(`✅ Номер ${plate} надет на ${cleanCar}!`, replyParams());
        }

        if (cmdWord === 'снятьномера') {
            if (!parts[1]) return await message.reply("❌ Формат: /снятьномера [номер]\nПример: /снятьномера х777ам 95", replyParams());
            let plate = parts.slice(1).join(' ');
            const carsArr = JSON.parse(userRow.cars || '[]');
            const carIndex = carsArr.findIndex(c => c.includes(`[${plate}]`));
            if (carIndex === -1) return await message.reply("❌ У вас нет машины с таким номером.", replyParams());
            const newName = carsArr[carIndex].replace(` [${plate}]`, '');
            carsArr[carIndex] = newName;
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
            return await message.reply(`✅ Номер ${plate} снят с ${newName}!`, replyParams());
        }

        if (cmdWord === 'моиномера') {
            const plates = await dbAll("SELECT plate FROM license_plates WHERE owner_id = ?", [String(userId)]);
            if (plates.length === 0) return await message.reply("❌ У вас нет номеров.", replyParams());
            let txt = "🚘 ВАШИ НОМЕРА\n══════════════════════\n";
            for (const p of plates) txt += `▪️ ${p.plate}\n`;
            return await message.reply(txt, replyParams());
        }

        // ===== ДОЛГИ =====
        if (cmdWord === 'датьдолг') {
            if (!message.hasReplyMessage && parts.length < 4) return await message.reply("❌ Формат: /датьдолг [дней] [сумма] (ответом) или /датьдолг @ник [дней] [сумма]", replyParams());
            let targetId = null, days = 0, amount = 0;
            if (message.hasReplyMessage) { targetId = message.replyMessage.senderId; days = parseInt(parts[1]); amount = parseAmount(parts[2]); }
            else {
                targetId = await resolveUserFromMessage({ hasReplyMessage: false }, parts[1]);
                days = parseInt(parts[2]); amount = parseAmount(parts[3]);
            }
            if (!targetId || targetId === userId) return await message.reply("❌ Укажите игрока.", replyParams());
            if (isNaN(days) || days < 1 || isNaN(amount) || amount <= 0) return await message.reply("❌ Формат: /датьдолг [дней] [сумма]", replyParams());
            if (balance < amount) return await message.reply("❌ Недостаточно средств.", replyParams());
            const dueDate = Date.now() + days * 86400000;
            const d = await dbRun("INSERT INTO debts (lender_id, borrower_id, amount, due_date, status) VALUES (?, ?, ?, ?, 'pending')", [String(userId), String(targetId), amount, dueDate]);
            const debtMsg = `🤝 ПРЕДЛОЖЕНИЕ ДОЛГА\n══════════════════════\n👤 Кредитор: ${await getFullName(userId)}\n📅 Срок: ${days} дн.\n💵 Сумма: ${formatMoney(amount)}$\n══════════════════════\n${await getFullName(targetId)}, взять долг?`;
            try { await vk.api.messages.send({ peer_id: peerId, message: debtMsg, keyboard: getDebtKb(d.lastID), random_id: 0 }); } catch(e) {}
            return await message.reply(`✅ Предложение отправлено ${await getFullName(targetId)}!`, replyParams());
        }

        if (cmdWord === 'вернутьдолг') {
            if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение кредитора: /вернутьдолг [сумма]", replyParams());
            const lenderId = message.replyMessage.senderId;
            const amount = parseAmount(parts[1]);
            if (isNaN(amount) || amount <= 0) return await message.reply("❌ Формат: /вернутьдолг [сумма]", replyParams());
            const debt = await dbGet("SELECT * FROM debts WHERE lender_id = ? AND borrower_id = ? AND status = 'active'", [String(lenderId), String(userId)]);
            if (!debt) return await message.reply("❌ У вас нет активного долга перед этим игроком!", replyParams());
            if (balance < amount) return await message.reply("❌ Недостаточно средств!", replyParams());
            if (amount > debt.amount) return await message.reply("❌ Нельзя вернуть больше, чем должны.", replyParams());
            await updateBalance(userId, -amount);
            await updateBalance(lenderId, amount);
            if (amount === debt.amount) {
                await dbRun("UPDATE debts SET status = 'paid' WHERE id = ?", [debt.id]);
                return await message.reply(`✅ Вы полностью погасили долг перед ${await getFullName(lenderId)}!`, replyParams());
            }
            await dbRun("UPDATE debts SET amount = amount - ? WHERE id = ?", [amount, debt.id]);
            return await message.reply(`✅ Вернули ${formatMoney(amount)}$. Остаток: ${formatMoney(debt.amount - amount)}$`, replyParams());
        }

        if (cmdWord === 'моидолги') {
            const debts = await dbAll("SELECT * FROM debts WHERE borrower_id = ? AND status = 'active'", [String(userId)]);
            if (debts.length === 0) return await message.reply("✅ У вас нет активных долгов.", replyParams());
            let txt = "💳 ВАШИ ДОЛГИ\n══════════════════════\n";
            for (const d of debts) txt += `▪️ ${await getFullName(d.lender_id)} — ${formatMoney(d.amount)}$ (до ${new Date(d.due_date).toLocaleDateString('ru-RU')})\n`;
            return await message.reply(txt, replyParams());
        }

        if (cmdWord === 'долги') {
            const debts = await dbAll("SELECT * FROM debts WHERE lender_id = ? AND status = 'active'", [String(userId)]);
            if (debts.length === 0) return await message.reply("✅ Вам никто не должен.", replyParams());
            let txt = "💳 ВАМ ДОЛЖНЫ\n══════════════════════\n";
            for (const d of debts) txt += `▪️ ${await getFullName(d.borrower_id)} — ${formatMoney(d.amount)}$ (до ${new Date(d.due_date).toLocaleDateString('ru-RU')})\n`;
            return await message.reply(txt, replyParams());
        }

        if (cmdWord === 'правиладолг') {
            return await message.reply(`📜 ПРАВИЛА ДОЛГОВ\n══════════════════════\n\n1️⃣ Долг даётся на указанный срок.\n2️⃣ Если не вернул вовремя — кредитор обращается к владельцу.\n3️⃣ Возврат: /вернутьдолг [сумма] (ответом кредитору).\n4️⃣ Мои долги: /моидолги\n5️⃣ Кто должен мне: /долги\n6️⃣ Дать долг: /датьдолг [дней] [сумма] (ответом).`, replyParams());
        }

        // ===== БИЗНЕС =====
        if (cmdWord === 'бизнес' || cmdWord === 'бизнесы') {
            let txt = "🏢 БИЗНЕСЫ (макс 1)\n══════════════════════\n";
            for (const [key, data] of Object.entries(BIZ_DATA)) txt += `${data.name} — ${formatMoney(data.price)}$\n`;
            return await message.reply(txt + "\n🛒 /купитьбиз [Название]", replyParams());
        }

        if (cmdWord === 'купитьбиз') {
            const bizQuery = parts.slice(1).join(' ').toLowerCase().trim();
            if (!bizQuery) return await message.reply("❌ Укажите: /купитьбиз Шаурма", replyParams());
            if (await dbGet("SELECT user_id FROM businesses WHERE user_id = ?", [String(userId)])) return await message.reply("❌ У вас уже есть бизнес.", replyParams());
            let selectedBiz = null;
            for (const [key, data] of Object.entries(BIZ_DATA)) { if (key.includes(bizQuery) || data.name.toLowerCase().includes(bizQuery)) { selectedBiz = data; break; } }
            if (!selectedBiz) return await message.reply("❌ Нет такого. /бизнесы", replyParams());
            if (balance < selectedBiz.price) return await message.reply(`❌ Нужно ${formatMoney(selectedBiz.price)}$`, replyParams());
            await updateBalance(userId, -selectedBiz.price);
            await dbRun("INSERT INTO businesses (user_id, biz_name, level, balance, last_income, last_withdraw) VALUES (?, ?, 1, 0, ?, 0)", [String(userId), selectedBiz.name, Date.now()]);
            return await message.reply(`🎉 Куплен ${selectedBiz.name} за ${formatMoney(selectedBiz.price)}$!`, replyParams());
        }

        if (cmdWord === 'мойбизнес') {
            const biz = await dbGet("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (!biz) return await message.reply("❌ Нет бизнеса. /бизнесы", replyParams());
            const bizData = Object.values(BIZ_DATA).find(b => b.name === biz.biz_name) || { baseIncome: 1000 };
            const timePassed = Date.now() - biz.last_income; const earned = Math.floor(timePassed * ((bizData.baseIncome * biz.level) / 180000));
            const totalBalance = Number(biz.balance) + earned;
            const nextLevelCost = (Number(biz.level) === 1 ? 2000000 : Number(biz.level) === 2 ? 5000000 : Number(biz.level) * 5000000);
            return await message.reply({ message: `🏢 БИЗНЕС ${await getFullName(userId)}\n══════════════════════\n${biz.biz_name}\n\n💪 Уровень: ${biz.level}/5\n🐱 Доход: ${formatMoney(bizData.baseIncome * biz.level * 20)}$/час\n💸 Баланс: ${formatMoney(totalBalance)}$\n\n⬆️ Повышение: ${formatMoney(nextLevelCost)}$`, keyboard: getBizKb(userId), disable_mentions: 1 });
        }

        if (cmdWord === 'вывести') {
            const biz = await dbGet("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (!biz) return await message.reply("❌ Нет бизнеса.", replyParams());
            const now = Date.now(); const lastWithdraw = Number(biz.last_withdraw) || 0; const cd = 3600000;
            if (now - lastWithdraw < cd) { const m = Math.floor((cd - (now - lastWithdraw)) / 60000); return await message.reply(`⏳ Вывод раз в час. Ждите ${m} мин.`, replyParams()); }
            const bizData = Object.values(BIZ_DATA).find(b => b.name === biz.biz_name) || { baseIncome: 1000 };
            const earned = Math.floor((now - biz.last_income) * ((bizData.baseIncome * biz.level) / 180000));
            const totalBalance = Number(biz.balance) + earned;
            if (totalBalance <= 0) return await message.reply("❌ На балансе 0.", replyParams());
            await updateBalance(userId, totalBalance);
            await dbRun("UPDATE businesses SET balance = 0, last_income = ?, last_withdraw = ? WHERE user_id = ?", [now, now, String(userId)]);
            return await message.reply(`💸 Выведено ${formatMoney(totalBalance)}$!`, replyParams());
        }

        if (cmdWord === 'слитьбиз') {
            const biz = await dbGet("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (!biz) return await message.reply("❌ Нет бизнеса.", replyParams());
            await updateBalance(userId, 10000000);
            await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(userId)]);
            return await message.reply("🔥 Бизнес слит!\n💰 +10,000,000$", replyParams());
        }

        // ===== ДОМА / ГАРАЖИ =====
        if (cmdWord === 'дома') {
            let txt = "🏠 ДОМА\n══════════════════════\n"; let i = 1;
            for (const [key, data] of Object.entries(PROPERTY_DATA)) { const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'house'", [data.name]); txt += `${i}. ${data.name} — ${formatMoney(data.housePrice)}$ (свободно ${20 - c.c}/20)\n`; i++; }
            return await message.reply(txt + "\n💡 /купить дом топ [№] [Локация]\n💡 /sellhome", replyParams());
        }

        if (cmdWord === 'гаражи') {
            let txt = "🏘️ ГАРАЖИ\n══════════════════════\n"; let i = 1;
            for (const [key, data] of Object.entries(PROPERTY_DATA)) { const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'garage'", [data.name]); txt += `${i}. ${data.name} — ${formatMoney(data.garagePrice)}$ (свободно ${20 - c.c}/20)\n`; i++; }
            return await message.reply(txt + "\n💡 /купить гараж топ [№] [Локация]\n💡 /sellgarage", replyParams());
        }

        if (cmdWord === 'купить' && (parts[1] === 'дом' || parts[1] === 'гараж')) {
            const propTypeStr = parts[1]; const propType = propTypeStr === 'дом' ? 'house' : 'garage';
            let tierNum = 0; let locationName = '';
            if (parts[2] && parts[2].toLowerCase() === 'топ') { tierNum = parseInt(parts[3]); locationName = parts.slice(4).join(' ').toLowerCase().trim(); }
            else { tierNum = parseInt(parts[2]); locationName = parts.slice(3).join(' ').toLowerCase().trim(); }
            if (!tierNum || !locationName) return await message.reply(`❌ Формат: /купить ${propTypeStr} топ [№] [Локация]`, replyParams());
            const existingProp = await dbGet("SELECT id FROM properties WHERE owner_id = ? AND type = ?", [String(userId), propType]);
            if (existingProp) return await message.reply(`❌ У вас уже есть ${propTypeStr}.`, replyParams());
            const countRow = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = ?", [locationName, propType]);
            if (countRow.c >= 20) return await message.reply(`❌ В ${locationName} нет свободных ${propTypeStr}.`, replyParams());
            let selectedLoc = null;
            for (const [key, data] of Object.entries(PROPERTY_DATA)) { if (key.includes(locationName) || data.name.toLowerCase().includes(locationName)) { selectedLoc = { key, ...data }; break; } }
            if (!selectedLoc) return await message.reply("❌ Локация не найдена. /дома или /гаражи", replyParams());
            const price = propType === 'house' ? selectedLoc.housePrice : selectedLoc.garagePrice;
            if (balance < price) return await message.reply(`❌ Нужно ${formatMoney(price)}$`, replyParams());
            await updateBalance(userId, -price);
            await dbRun("INSERT INTO properties (type, location, tier, owner_id) VALUES (?, ?, ?, ?)", [propType, selectedLoc.name, tierNum, String(userId)]);
            return await message.reply(`${propTypeStr === 'дом' ? '🏠' : '🏘️'} Куплен ${propTypeStr} в ${selectedLoc.name} за ${formatMoney(price)}$!`, replyParams());
        }

        if (cmdWord === 'sellhome' || cmdWord === 'sellgarage') {
            const propType = cmdWord === 'sellhome' ? 'house' : 'garage';
            const propName = cmdWord === 'sellhome' ? 'дом' : 'гараж';
            const myProp = await dbGet("SELECT id, location FROM properties WHERE owner_id = ? AND type = ? ORDER BY id DESC LIMIT 1", [String(userId), propType]);
            if (!myProp) return await message.reply(`❌ У вас нет ${propName}.`, replyParams());
            await dbRun("DELETE FROM properties WHERE id = ?", [myProp.id]);
            const refund = propType === 'house' ? 2500000 : 500000;
            await updateBalance(userId, refund);
            return await message.reply(`🏛️ Вы снесли ${propName} в ${myProp.location}. Компенсация: ${formatMoney(refund)}$`, replyParams());
        }

        if (cmdWord === 'продать' && (parts[1] === 'дом' || parts[1] === 'гараж')) {
            const propTypeStr = parts[1]; const propType = propTypeStr === 'дом' ? 'house' : 'garage';
            if (!message.hasReplyMessage) return await message.reply(`❌ Ответьте на сообщение покупателя: /продать ${propTypeStr} [сумма]`, replyParams());
            const buyerId = message.replyMessage.senderId; const price = parseAmount(parts[2]);
            if (!price || price < 1000) return await message.reply("❌ Укажите сумму (от 1000$).", replyParams());
            if (buyerId === userId) return await message.reply("❌ Нельзя продать себе.", replyParams());
            const myProp = await dbGet("SELECT id, location, type FROM properties WHERE owner_id = ? AND type = ? ORDER BY id DESC LIMIT 1", [String(userId), propType]);
            if (!myProp) return await message.reply(`❌ У вас нет ${propTypeStr}.`, replyParams());
            const trade = await dbRun("INSERT INTO trades (seller_id, buyer_id, type, prop_id, price, status) VALUES (?, ?, ?, ?, ?, 'pending')", [String(userId), String(buyerId), propType, myProp.id, price]);
            const tradeMsg = `🤝 ПРЕДЛОЖЕНИЕ\n══════════════════════\n👤 Продавец: ${await getFullName(userId)}\n👤 Покупатель: ${await getFullName(buyerId)}\n🏠 Товар: ${propTypeStr} (${myProp.location})\n💰 Цена: ${formatMoney(price)}$`;
            return await message.reply(tradeMsg, replyParams(getTradeKb(trade.lastID), true));
        }

        if (cmdWord === 'дондом' || cmdWord === 'донгараж') {
            const propType = cmdWord === 'дондом' ? 'house' : 'garage'; const emoji = cmdWord === 'дондом' ? '🏠' : '🏘️'; const typeName = cmdWord === 'дондом' ? 'ДОМОВ' : 'ГАРАЖЕЙ';
            const rows = await dbAll(`SELECT p.id, p.location, p.tier, p.owner_id as user_id FROM properties p WHERE p.type = ? AND p.tier BETWEEN 1 AND 10 ORDER BY p.tier ASC, p.id ASC LIMIT 10`, [propType]);
            if (rows.length === 0) return await message.reply(`${emoji} Нет ${typeName.toLowerCase()} с тирами Т1-Т10.`, replyParams());
            const ownerIds = [...new Set(rows.map(r => r.user_id))]; let ownersInfo = [];
            if (ownerIds.length > 0) { try { ownersInfo = await vk.api.users.get({ user_ids: ownerIds.join(',') }); } catch(e) {} }
            let txt = `${emoji} ТОП 10 ${typeName} (Т1-Т10)\n══════════════════════\n`;
            const emojis = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];
            for (let i = 0; i < rows.length; i++) { const r = rows[i]; const uInfo = ownersInfo.find(u => u.id == r.user_id); const ownerName = uInfo ? `[id${uInfo.id}|${uInfo.first_name} ${uInfo.last_name || ''}]` : 'Неизвестно'; txt += `${emojis[i]} [ID:${r.id}] ${r.location} Т${r.tier} — ${ownerName}\n`; }
            return await message.reply(txt, replyParams());
        }

        // ===== ОРГАНИЗАЦИИ / СТРАНЫ =====
        if (cmdWord === 'организации') {
            const orgs = await dbAll("SELECT o.name, o.max_slots, (SELECT COUNT(*) FROM users WHERE org = o.name) as current_members FROM orgs o");
            let txt = "🏛️ ОРГАНИЗАЦИИ\n══════════════════════\n"; if (orgs.length === 0) txt += "Свободных нет.\n";
            for (const o of orgs) txt += `▪️ ${o.name} [${o.current_members}/${o.max_slots}]\n`;
            return await message.reply(txt + "\nВступить: /вступить [название]", replyParams());
        }

        if (cmdWord === 'страны' || cmdWord === 'страна') {
            const countries = await dbAll("SELECT name FROM countries");
            let txt = "🌍 СТРАНЫ\n══════════════════════\n"; if (countries.length === 0) txt += "Свободных нет.\n";
            for (const c of countries) txt += `▪️ ${c.name}\n`;
            return await message.reply(txt + "\nВступить: /вступить [название]", replyParams());
        }

        if (cmdWord === 'вступить') {
            let name = parts.slice(1).join(' ').trim();
            if (!name) return await message.reply("❌ Формат: /вступить [название]", replyParams());
            if (name.toLowerCase().startsWith('страна ')) name = name.slice(7).trim();
            if (name.toLowerCase().startsWith('организация ')) name = name.slice(12).trim();
            if (name.toLowerCase().startsWith('в страну ')) name = name.slice(9).trim();
            if (name.toLowerCase().startsWith('в организацию ')) name = name.slice(14).trim();
            const orgs = await dbAll("SELECT * FROM orgs");
            const countries = await dbAll("SELECT * FROM countries");
            const org = orgs.find(o => o.name.toLowerCase() === name.toLowerCase());
            const country = countries.find(c => c.name.toLowerCase() === name.toLowerCase());
            if (!org && !country) return await message.reply("❌ Не найдено.", replyParams());
            if (org) {
                if (userRow.org) return await message.reply("❌ Вы уже в организации.", replyParams());
                const currentMembers = await dbGet("SELECT COUNT(*) as c FROM users WHERE org = ?", [org.name]);
                if (currentMembers.c >= org.max_slots) return await message.reply("❌ Мест нет.", replyParams());
                await dbRun("UPDATE users SET org = ? WHERE user_id = ?", [org.name, String(userId)]);
                return await message.reply(`✅ Вы вступили в ${org.name}!`, replyParams());
            }
            if (country) {
                if (userRow.country) return await message.reply("❌ Вы уже в стране.", replyParams());
                await dbRun("UPDATE users SET country = ? WHERE user_id = ?", [country.name, String(userId)]);
                return await message.reply(`✅ Вы вступили в страну ${country.name}!`, replyParams());
            }
        }

        if (cmdWord === 'покинуть') {
            if (parts.length < 2) return await message.reply("❌ Формат: /покинуть страна | /покинуть организация", replyParams());
            const target = parts[1].toLowerCase();
            if (target === 'страна') {
                if (!userRow.country) return await message.reply("❌ Вы не в стране.", replyParams());
                await dbRun("UPDATE users SET country = NULL WHERE user_id = ?", [String(userId)]);
                return await message.reply("✅ Вы покинули страну!", replyParams());
            }
            if (target === 'организация') {
                if (!userRow.org) return await message.reply("❌ Вы не в организации.", replyParams());
                await dbRun("UPDATE users SET org = NULL WHERE user_id = ?", [String(userId)]);
                return await message.reply("✅ Вы покинули организацию!", replyParams());
            }
            return await message.reply("❌ Формат: /покинуть страна | /покинуть организация", replyParams());
        }

        // ===== ЖАЛОБА =====
        if (cmdWord === 'жалоба') {
            if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение нарушителя и напишите:\n/жалоба [причина]", replyParams());
            const targetId = message.replyMessage.senderId;
            const reason = parts.slice(1).join(' ') || "Причина не указана";
            const content = message.replyMessage.text || "Сообщение без текста";
            if (targetId === userId) return await message.reply("❌ Нельзя пожаловаться на себя.", replyParams());
            if (targetId < 0) return await message.reply("❌ Нельзя пожаловаться на бота.", replyParams());
            const pendingComp = await dbGet("SELECT id FROM complaints WHERE reporter_id = ? AND status IN ('pending','in_progress')", [String(userId)]);
            if (pendingComp) return await message.reply("Вы не можете использовать команду репорт так часто! Ожидайте, когда вам ответит на ваш вопрос!", replyParams());
            const c = await dbRun("INSERT INTO complaints (reporter_id, target_id, reason, chat_id, msg_id, content) VALUES (?, ?, ?, ?, ?, ?)", [String(userId), String(targetId), reason, String(peerId), message.replyMessage.id, content]);
            const compId = c.lastID;
            const compKb = getComplaintKb(compId);
            const staff = await dbAll("SELECT user_id, role FROM staff WHERE role IN ('Модератор', 'Администратор', 'Разработчик')");
            const targets = [ADMIN_ID, ...staff.map(s => s.user_id)];
            const compText = `📩 ЖАЛОБА №${compId}\n\n👤 Отправитель: ${await getFullName(userId)}\n🚫 Нарушитель: ${await getFullName(targetId)}\n📌 Причина: ${reason}\n💬 Содержимое: «${content}»`;
            for (const t of targets) { try { await vk.api.messages.send({ peer_id: t, message: compText, keyboard: compKb.toString(), random_id: 0 }); } catch(e) {} }
            return await message.reply(`✅ Жалоба №${compId} принята и передана модераторам.`, replyParams());
        }

        // ===== /report =====
        if (cmdWord === 'report') {
            const reportText = parts.slice(1).join(' ');
            if (!reportText) return await message.reply(`📩 Формат:\n/report [текст жалобы]\n\nПример: /report Админ выдал неверный бан`, replyParams());
            // ИСПРАВЛЕНО: проверка только pending
            const pendingRep = await dbGet("SELECT id FROM reports WHERE reporter_id = ? AND status = 'pending'", [String(userId)]);
            if (pendingRep) return await message.reply("Вы не можете использовать команду репорт так часто! Ожидайте, когда вам ответит на ваш вопрос!", replyParams());
            await dbRun("INSERT INTO reports (reporter_id, text, chat_id) VALUES (?, ?, ?)", [String(userId), reportText, String(peerId)]);
            const r = await dbGet("SELECT id FROM reports WHERE reporter_id = ? ORDER BY id DESC LIMIT 1", [String(userId)]);
            const adminKb = getAdminReportKb(r.id);
            const devs = await dbAll("SELECT user_id FROM staff WHERE role = 'Разработчик'");
            const targets = [ADMIN_ID, ...devs.map(d => d.user_id)];
            for (const t of targets) { try { await vk.api.messages.send({ peer_id: t, message: `📩 НОВЫЙ РЕПОРТ #${r.id}\nОт: ${await getFullName(userId)}\nЧат: ${peerId}\n\n${reportText}`, keyboard: adminKb.toString(), random_id: 0 }); } catch(e) {} }
            return await message.reply(`✅ Репорт #${r.id} отправлен администрации. Ожидайте ответа.`, replyParams());
        }

        if (cmdWord === 'premium') {
            return await message.reply(`💎 ПРЕМИУМ\n\nЧерез владельца: [id${ADMIN_ID}|Владелец].`, replyParams());
        }

        if (cmdWord === 'промолист') {
            const rows = await dbAll("SELECT code, amount, limit_count, used_by FROM promos");
            if (rows.length === 0) return await message.reply("❌ Нет активных промокодов.");
            let promoList = "🎁 АКТИВНЫЕ ПРОМОКОДЫ\n══════════════════════\n";
            for (const r of rows) { const usedCount = r.used_by ? r.used_by.split(",").length : 0; promoList += `▪️ \`${r.code}\` — ${formatMoney(r.amount)}$ (${usedCount}/${r.limit_count})\n`; }
            return await message.reply(promoList);
        }

        if (cmdWord === 'promo') {
            if (parts.length === 2) {
                try { const isMember = await vk.api.groups.isMember({ group_id: GROUP_ID, user_id: userId }); if (isMember !== 1) { const subKb = Keyboard.builder().inline().urlButton({ label: '📢 Подписаться', url: `https://vk.com/public${GROUP_ID}` }); return await message.reply("⚠️ Промокоды только для подписчиков!", replyParams(subKb.toString(), true)); } } catch (e) {}
                const row = await dbGet("SELECT amount, limit_count, used_by FROM promos WHERE code = ?", [parts[1]]);
                if (!row) return await message.reply("❌ Промокод не существует.", replyParams());
                const usedBy = row.used_by ? row.used_by.split(",") : [];
                if (usedBy.length >= row.limit_count) { await dbRun("DELETE FROM promos WHERE code = ?", [parts[1]]); return await message.reply("❌ Промокод не действителен.", replyParams()); }
                if (usedBy.includes(String(userId))) return await message.reply("❌ Уже активирован.", replyParams());
                usedBy.push(String(userId)); await updateBalance(userId, row.amount);
                if (usedBy.length >= row.limit_count) { await dbRun("DELETE FROM promos WHERE code = ?", [parts[1]]); return await message.reply(`✅ +${row.amount}$\n⚠️ Промокод удалён.`, replyParams()); }
                await dbRun("UPDATE promos SET used_by = ? WHERE code = ?", [usedBy.join(","), parts[1]]);
                return await message.reply(`✅ +${row.amount}$\nОсталось: ${row.limit_count - usedBy.length}`, replyParams());
            }
            return await message.reply("❌ Формат: /promo [код]", replyParams());
        }

        // ===== ОСТАЛЬНЫЕ АДМИН-КОМАНДЫ =====
        // /tr (репутация)
        if (cmdWord === 'tr') {
            if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав для этой команды.", replyParams());
            if (parts[1] !== 'реп') return await message.reply("❌ Формат: /tr реп @ник [кол-во]", replyParams());
            const { targetId } = await getTargetAndReason(message, 'tr реп');
            if (!targetId) return await message.reply("❌ Укажите пользователя.", replyParams());
            const amount = parseInt(parts.find(p => !isNaN(parseInt(p)) || p.startsWith('-') || p.startsWith('+')));
            if (isNaN(amount)) return await message.reply("❌ Укажите кол-во.", replyParams());
            await updateReputation(targetId, amount);
            return await message.reply(`✅ Выдано ${amount} репутации — ${await getFullName(targetId)}. Теперь: ${await getReputation(targetId)}`, replyParams());
        }

        if (cmdWord === 'prem') {
            if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
            const targetQuery = parts[1]; const days = parseInt(parts[2]);
            if (!targetQuery || isNaN(days)) return await message.reply("❌ Формат: /prem @ник [дней] или /prem all [дней]", replyParams());
            if (targetQuery.toLowerCase() === 'all' || targetQuery.toLowerCase() === 'все') {
                await dbRun("UPDATE users SET premium_until = premium_until + ? WHERE user_id NOT IN (SELECT user_id FROM blacklist)", [days * 86400000]);
                return await message.reply(`✅ Всем выдан Премиум на ${days} дней!`, replyParams());
            }
            const targetId = await resolveUserFromMessage({ hasReplyMessage: false }, parts.slice(1).join(' '));
            if (!targetId) return await message.reply("❌ Не найден.", replyParams());
            const pUser = await dbGet("SELECT premium_until FROM users WHERE user_id = ?", [String(targetId)]);
            const baseTime = (pUser && pUser.premium_until > Date.now()) ? pUser.premium_until : Date.now();
            await dbRun("UPDATE users SET premium_until = ? WHERE user_id = ?", [baseTime + days * 86400000, String(targetId)]);
            return await message.reply(`✅ Игроку ${await getFullName(targetId)} выдан Премиум на ${days} дней!`, replyParams());
        }

        if (cmdWord === 'поздравить') {
            if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
            const theme = parts[1] ? parts[1].toLowerCase() : 'зима';
            if (theme !== 'зима' && theme !== 'нг') return await message.reply("❌ Формат: /поздравить зима all", replyParams());
            const textToSend = theme === 'зима' ? "🌨️ Поздравляем с зимой! 🎄 Пусть сезон принесёт тепло и радость!" : "🎄 С наступающим Новым Годом! ✨";
            const target = parts[2] ? parts[2].toLowerCase() : 'all';
            if (target === 'all' || target === 'все') {
                const users = await dbAll("SELECT user_id FROM users WHERE user_id NOT IN (SELECT user_id FROM blacklist)");
                for (const u of users) { try { await vk.api.messages.send({ peer_id: u.user_id, message: textToSend, random_id: 0 }); } catch(e) {} }
                return await message.reply("✅ Поздравление отправлено всем в ЛС!", replyParams());
            }
        }

        if (cmdWord === 'kickb') {
            if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
            if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
            try {
                await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: -GROUP_ID, group_id: GROUP_ID });
                return await message.reply(`✅ Бот исключён из беседы.`, replyParams());
            } catch(e) {
                return await message.reply(`⚠️ Не удалось: ${e.message}`, replyParams());
            }
        }

        // ===== МОДЕРАТОРСКИЕ / АДМИНСКИЕ =====
        if (isOwnerOrDev || isAdmin || isModerator) {
            if (cmdWord === 'снятьпред') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'снятьпред');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("DELETE FROM warnings WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ С ${await getFullName(targetId)} сняты предупреждения.`, replyParams());
            }

            if (cmdWord === 'объявление' || cmdWord === 'объявления' || cmdWord === 'объявлений') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                const txt = text.replace(/^\/?(объявление|объявления|объявлений)\s*/i, '').trim();
                if (!txt) return await message.reply("❌ Введите текст.", replyParams());
                const allUsers = await dbAll("SELECT user_id FROM users"); const allChats = await dbAll("SELECT DISTINCT peer_id FROM chat_messages WHERE peer_id > 2000000000");
                let sentCount = 0;
                for (const u of allUsers) { try { await vk.api.messages.send({ peer_id: u.user_id, message: `📢 ОБЪЯВЛЕНИЕ:\n${txt}`, random_id: Math.floor(Math.random() * 1000000000) }); sentCount++; } catch(e) {} }
                for (const c of allChats) { try { await vk.api.messages.send({ peer_id: c.peer_id, message: `📢 ОБЪЯВЛЕНИЕ:\n${txt}`, random_id: Math.floor(Math.random() * 1000000000) }); sentCount++; } catch(e) {} }
                return await message.reply(`✅ Доставлено: ${sentCount}`, replyParams());
            }

            if (cmdWord === 'pr') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'pr');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                const bal = await getBalance(targetId);
                return await message.reply(`💳 У ${await getFullName(targetId)}: ${formatShortMoney(bal)}$`, replyParams());
            }

            if (cmdWord === 'заморозить') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'заморозить');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.", replyParams());
                await dbRun("REPLACE INTO frozen (user_id) VALUES (?)", [String(targetId)]);
                try { await vk.api.messages.send({ peer_id: targetId, message: "💀 Вы заморожены в боте.", random_id: 0 }); } catch(e) {}
                return await message.reply(`✅ ${await getFullName(targetId)} заморожен.`, replyParams());
            }

            if (cmdWord === 'разморозить' || cmdWord === 'unfreeze') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, cmdWord);
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("DELETE FROM frozen WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ ${await getFullName(targetId)} разморожен.`, replyParams());
            }

            if (cmdWord === 'unmute' || cmdWord === 'размут') {
                if (!isOwnerOrDev && !isAdmin) return await message.reply("❌ У вас нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /unmute @VK", replyParams());
                const { targetId } = await getTargetAndReason(message, cmdWord);
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                const activeMute = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (!activeMute || Date.now() >= activeMute.mute_until) return await message.reply("❌ Нет активного мута.", replyParams());
                await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (isRealChat) { try { await vk.api.messages.changeConversationMemberRestrictions({ group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'none', for: 0 }); } catch(e) {} }
                return await message.reply(`✅ С ${await getFullName(targetId)} снят мут.`, replyParams());
            }

            if (cmdWord === 'unban' || cmdWord === 'разбан') {
                if (!isOwnerOrDev && !isAdmin) return await message.reply("❌ У вас нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /unban @VK", replyParams());
                const { targetId } = await getTargetAndReason(message, cmdWord);
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                let removed = false;
                const existingGlobal = await dbGet("SELECT user_id FROM blacklist WHERE user_id = ?", [String(targetId)]);
                if (existingGlobal && isOwnerOrDev) { await dbRun("DELETE FROM blacklist WHERE user_id = ?", [String(targetId)]); removed = true; }
                if (isRealChat) { const existingChat = await dbGet("SELECT user_id FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]); if (existingChat) { await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]); removed = true; } }
                if (!removed) return await message.reply("❌ Не в бан-листе.", replyParams());
                return await message.reply(`✅ ${await getFullName(message.senderId)} разбанил ${await getFullName(targetId)}.`, replyParams());
            }

            if (cmdWord === 'mute' || cmdWord === 'мут') {
                if (!isOwnerOrDev && !isAdmin && !isModerator) return await message.reply("❌ У вас нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /mute @VK [мин] [причина]", replyParams());
                let targetId = null; let args = message.text.split(' ').slice(1);
                if (message.hasReplyMessage) targetId = message.replyMessage.senderId;
                else { targetId = await getTargetAndReason(message, 'mute').then(r => r.targetId); args.shift(); }
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.", replyParams());
                let muteMinutes = 10; let reason = "Причина не указана";
                if (args.length > 0) {
                    for (let i = 0; i < args.length; i++) { const t = parseInt(args[i]); if (!isNaN(t) && t > 0) { muteMinutes = t; args.splice(i, 1); break; } }
                    if (args.length > 0) reason = args.join(' ');
                }
                const existingMute = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (existingMute && Date.now() < existingMute.mute_until) return await message.reply("❌ Уже замучен.", replyParams());
                const muteUntil = Date.now() + (muteMinutes * 60 * 1000);
                await dbRun("REPLACE INTO mutes (user_id, peer_id, mute_until, reason) VALUES (?, ?, ?, ?)", [String(targetId), String(peerId), muteUntil, reason]);
                if (isRealChat) { try { await vk.api.messages.changeConversationMemberRestrictions({ group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'ro', for: muteMinutes * 60 }); } catch(e) {} }
                return await message.reply(`🚫 ${await getFullName(targetId)} получил мут на ${muteMinutes} мин.\n📌 ${reason}`, replyParams());
            }

            if (cmdWord === 'бан' || cmdWord === 'ban') {
                if (!isOwnerOrDev && !isAdmin && !isModerator) return await message.reply("❌ У вас нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /ban @VK Причина", replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
                const { targetId, reason } = await getTargetAndReason(message, cmdWord === 'бан' ? 'бан' : 'ban');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.", replyParams());
                const existingBan = await dbGet("SELECT reason FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (existingBan) return await message.reply("❌ Уже забанен в этой беседе!", replyParams());
                await dbRun("REPLACE INTO chat_bans (user_id, peer_id, reason, until) VALUES (?, ?, ?, 0)", [String(targetId), String(peerId), reason]);
                let kicked = false;
                for (let i = 0; i < 5; i++) {
                    try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); kicked = true; break; }
                    catch(e) { await new Promise(r => setTimeout(r, 1000)); }
                }
                if (kicked) {
                    try { await vk.api.messages.send({ peer_id: peerId, message: `🚫 ${await getFullName(targetId)} забанен в этой беседе.\nПричина: ${reason}`, random_id: 0, disable_mentions: 1 }); } catch(e) {}
                    return await message.reply(`✅ Игрок ${await getFullName(targetId)} забанен и исключён!`, replyParams());
                }
                return await message.reply(`⚠️ Не удалось кикнуть. Запись в базу создана.`, replyParams());
            }

            if (cmdWord === 'kick') {
                if (!isOwnerOrDev && !isAdmin && !isModerator) return await message.reply("❌ У вас нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /kick @VK Причина", replyParams());
                const { targetId, reason } = await getTargetAndReason(message, 'kick');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.", replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
                try { await vk.api.messages.removeChatUser({ chat_id: message.peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); return await message.reply(`${await getFullName(message.senderId)} исключил ${await getFullName(targetId)}. Причина: "${reason}"`, replyParams()); }
                catch (e) { return await message.reply(`⚠️ Пользователь не в беседе.`, replyParams()); }
            }

            if (cmdWord === 'logs') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'logs');
                if (!targetId) return await message.reply("⚠️ /logs @vk", replyParams());
                const userInfo = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(targetId)]);
                const chatStats = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(targetId)]);
                let logText = `📋 Логи [id${targetId}|Игрок]:\nБаланс: ${userInfo ? userInfo.balance : 0}\nРепутация: ${userInfo ? userInfo.reputation : 0}\nСообщений: ${chatStats ? chatStats.count : 0}\nДата рег: ${userInfo ? userInfo.reg_date : '—'}\n`;
                const fileName = `logs_${targetId}_${Date.now()}.txt`; const filePath = path.join(DATA_DIR, fileName);
                fs.writeFileSync(filePath, logText);
                try {
                    const doc = await vk.upload.messageDocument({ peer_id: ADMIN_ID, source: { value: fs.createReadStream(filePath) } });
                    await vk.api.messages.send({ peer_id: ADMIN_ID, message: `Логи [id${targetId}|Игрок]:`, attachment: doc.toString(), random_id: 0 });
                    fs.unlinkSync(filePath);
                    return await message.reply("✅ Логи отправлены в ЛС.", replyParams());
                } catch(e) { return await message.reply("❌ Ошибка.", replyParams()); }
            }

            if (cmdWord === 'banlist') {
                if (!isOwnerOrDev && !isAdmin) return await message.reply("❌ У вас нет прав.", replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
                const bans = await dbAll("SELECT user_id, reason FROM chat_bans WHERE peer_id = ?", [String(peerId)]);
                if (bans.length === 0) return await message.reply("✅ Нет банов в этой беседе.", replyParams());
                let txt = `🚫 БАНЫ В ЭТОЙ БЕСЕДЕ\n══════════════════════\n`;
                for (const b of bans) txt += `▪️ [id${b.user_id}|Игрок] — ${b.reason}\n`;
                return await message.reply(txt, replyParams());
            }

            if (cmdWord === 'чсблист') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                const bans = await dbAll("SELECT user_id, reason, until FROM blacklist");
                if (bans.length === 0) return await message.reply("✅ ЧС пуст.", replyParams());
                let txt = `😈 ЧС БОТА\n══════════════════════\n`;
                for (const b of bans) { const ts = b.until === 0 ? "Навсегда" : `До ${new Date(b.until).toLocaleDateString()}`; txt += `▪️ [id${b.user_id}|Игрок] — ${b.reason} (${ts})\n`; }
                return await message.reply(txt, replyParams());
            }

            if (cmdWord === 'чсб') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /чсб @VK [дней] Причина", replyParams());
                const { targetId, reason } = await getTargetAndReason(message, 'чсб');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.", replyParams());
                const existingBan = await dbGet("SELECT reason FROM blacklist WHERE user_id = ?", [String(targetId)]);
                if (existingBan) return await message.reply("❌ Уже в ЧС!", replyParams());
                let days = 0; let finalReason = reason;
                const partsReason = reason.split(' ');
                if (partsReason.length > 1 && !isNaN(parseInt(partsReason[0]))) { days = parseInt(partsReason[0]); finalReason = partsReason.slice(1).join(' '); }
                if (!finalReason) finalReason = "Причина не указана";
                let until = days > 0 ? Date.now() + days * 86400000 : 0;
                await dbRun("REPLACE INTO blacklist (user_id, reason, until) VALUES (?, ?, ?)", [String(targetId), finalReason, until]);
                return await message.reply(`${await getFullName(message.senderId)} занёс в ЧС бота ${await getFullName(targetId)} ${days > 0 ? `на ${days} дн.` : 'навсегда'}.\nПричина: "${finalReason}"`, replyParams());
            }

            if (cmdWord === 'разчсб') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'разчсб');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                await dbRun("DELETE FROM blacklist WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ ${await getFullName(message.senderId)} разбанил ${await getFullName(targetId)} в ЧС.`, replyParams());
            }

            if (cmdWord === 'убрать') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                const targetQuery = cleanText.replace('убрать', '').trim().toLowerCase();
                if (targetQuery === 'all' || targetQuery === 'все' || targetQuery === 'всем') { await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, bonus_streak = 0"); return await message.reply(`💥 Статы ВСЕХ обнулены!`, replyParams()); }
                const { targetId } = await getTargetAndReason(message, 'убрать');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя или 'all'.", replyParams());
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, bonus_streak = 0 WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`💥 Статы ${await getFullName(targetId)} обнулены!`, replyParams());
            }

            if (cmdWord === 'cc') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                await dbRun("DELETE FROM promos");
                return await message.reply("✅ Промокоды удалены.", replyParams());
            }

            if (cmdWord === 'создать') {
                if (!isOwnerOrDev) return await message.reply("❌ У вас нет прав.", replyParams());
                if (parts.length === 4) { const amt = parseAmount(parts[2]); const lim = parseAmount(parts[3]); if (amt > 0 && lim > 0) { await dbRun("REPLACE INTO promos (code, amount, limit_count, used_by) VALUES (?, ?, ?, '')", [parts[1], amt, lim]); return await message.reply(`✅ Промокод \`${parts[1]}\` создан!`, replyParams()); } }
                return await message.reply("❌ Формат: /создать [код] [сумма] [лимит]", replyParams());
            }
        }

        // Если пользователь Модератор/Администратор и команда не из разрешённых — ошибка
        if ((isModerator || isAdmin) && !isOwnerOrDev) {
            const allowedMod = ['ban', 'бан', 'mute', 'мут', 'kick', 'unban', 'разбан', 'unmute', 'размут'];
            if (!allowedMod.includes(cmdWord)) {
                return await message.reply(`❌ Эта команда недоступна для вашей роли.\n\n📌 Доступно: /ban, /mute, /kick + рассмотрение жалоб`, replyParams());
            }
        }

        return;

    } catch (error) {
        console.error("ОШИБКА ПРИ ОБРАБОТКЕ:", error);
        try { await message.reply(`⚠️ Ошибка: ${error.message}`, { disable_mentions: 1 }); } catch (e) {}
    }
};

vk.updates.on('message_new', messageNewHandler);
// ==================== ОБРАБОТКА НАЖАТИЙ НА КНОПКИ ====================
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
        const isLs = (peerId === userId);

        // ===== ПРОВЕРКА ЧУЖИХ КНОПОК =====
        const ownerCmds = ['main_menu', 'help_start', 'help_menu', 'support_start', 'support_write', 'support_back', 'my_cars', 'my_garage', 'profile_back'];
        if (ownerCmds.includes(payload.cmd) && payload.author && String(payload.author) !== String(userId)) {
            return await safeAnswer({ type: 'show_snackbar', text: '❌ Это меню другого игрока!' });
        }

        // ===== АКТИВАЦИЯ БОТА =====
        if (payload.cmd === 'activate_bot') {
            if (isLs) {
                await safeAnswer({ type: 'show_snackbar', text: '✅ Бот активирован!' });
                try { await vk.api.messages.edit({ peer_id: peerId, message: "Бот успешно активирован ✅ напишите /help", conversation_message_id: context.conversationMessageId, keyboard: Keyboard.builder().toString() }); } catch(e) {}
                return;
            }
            let isAdmin = false;
            let botHasRights = false;
            try {
                const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
                const member = members.items.find(m => m.member_id == userId);
                isAdmin = member && (member.is_admin || member.is_owner);
                const bot = members.items.find(m => m.member_id == -GROUP_ID);
                botHasRights = !!(bot && bot.is_admin);
            } catch(e) {}
            if (!isAdmin && userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Вы не администратор беседы!' });
            if (!botHasRights && userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ У бота нет прав администратора!' });
            await safeAnswer({ type: 'show_snackbar', text: '✅ Бот успешно активирован!' });
            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: "✅ Бот активирован!\n\n🎄 Добро пожаловать в Game Zone!\n📖 Пиши /help",
                    conversation_message_id: context.conversationMessageId,
                    keyboard: Keyboard.builder().toString()
                });
            } catch(e) {}
            return;
        }

        if (payload.cmd === 'decline_bot') {
            await safeAnswer({ type: 'show_snackbar', text: '❌ Активация отменена.' });
            return;
        }

        // ================= ГЛАВНОЕ МЕНЮ =================
        if (payload.cmd === 'main_menu') {
            await safeAnswer();
            if (payload.action === 'work') return await vk.api.messages.send({ peer_id: peerId, message: "💼 Выберите работу:", keyboard: getWorkKb(), random_id: 0 });
            if (payload.action === 'roulette') return await vk.api.messages.send({ peer_id: peerId, message: "Для создания игры рулетка напишите команду затем цвет красное/черное чет/нечет ставка\nНапример: /рулетка красное 3000", random_id: 0 });
            if (payload.action === 'profile') {
                return await vk.updates.handleUpdate({ type: 'message_new', object: { message: { id: 0, date: Math.floor(Date.now() / 1000), out: 0, from_id: userId, peer_id: peerId, text: '/профиль', conversation_message_id: Math.floor(Math.random() * 1000000), is_chat: !isLs } } });
            }
            if (payload.action === 'top') return await vk.api.messages.send({ peer_id: peerId, message: "Напишите /топ", random_id: 0 });
            if (payload.action === 'help') {
                if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), random_id: 0 });
                else return await vk.api.messages.edit({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), conversation_message_id: context.conversationMessageId });
            }
        }

        // ===== КНОПКА "НАЗАД" В ПРОФИЛЕ =====
        if (payload.cmd === 'profile_back') {
            await safeAnswer();
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "👋 Привет! Выбери действие:", keyboard: mainLsKb.toString(), random_id: 0 });
            return await vk.api.messages.edit({ peer_id: peerId, message: "Главное меню:", keyboard: mainLsKb.toString(), conversation_message_id: context.conversationMessageId });
        }

        // ================= HELP =================
        if (payload.cmd === 'help_start') {
            await safeAnswer();
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'help_menu') {
            await safeAnswer();
            let msg = "";
            if (payload.section === 'games') {
                msg = `🎮 ИГРЫ\n══════════════════════\n\n🪙 /монетка [орел/решка] [ставка]\n📈 /краш [автостоп] [ставка]\n🥤 /стакан [1-3] [ставка]\n🎲 /кубик [1-6] [ставка]\n🎰 /автомат [ставка]\n🃏 /блэкджек [ставка]\n💎 /дрим [1-7] [ставка]\n🎡 /рулетка [цвет/число] [ставка]\n💣 /мины [ставка]\n🎡 /фортуна — раз в день\n\n💰 Мин. ставка: 100$\n💡 Ставка «вб» — всё в балансе`;
            }
            if (payload.section === 'eco') {
                msg = `💼 ЭКОНОМИКА\n══════════════════════\n\n💼 /работа — Рыбалка, Такси, Охота\n🏢 /бизнесы — список бизнесов\n🛒 /купитьбиз [название]\n💸 /мойбизнес — управление\n🏦 /вывести — забрать доход\n🔥 /слитьбиз — продать бизнес\n🎁 /bonus — ежедневный бонус\n💸 /transfer [сумма] (ответом)\n\n🚗 /машины — автосалон\n🛒 /купить машина [название]\n💳 /sellcar [название/все] — слить в госс\n🤝 /sellmycar [№] [цена] — продать игроку\n\n📱 /купитьсим [4 цифры]\n📱 /слитьсим\n\n🏠 /sellhome — снести дом\n🏘️ /sellgarage — снести гараж`;
            }
            if (payload.section === 'profile') {
                msg = `👤 ПРОФИЛЬ\n══════════════════════\n\n👤 /профиль — ваш профиль\n🏆 /топ — топ игроков\n📊 /rep + (ответом) — повысить реп\n📊 /rep - (ответом) — понизить реп\n💎 /premium — инфо о премиуме\n🏓 /ping — проверка бота\n🆔 /chatid — ID чата\n🆔 /id — ваш ID\n🎁 /rewards — награда за подписку\n🚗 /мои тачки — ваш автопарк\n🚘 /моиномера — ваши номера\n\n⭐ Уровень: 2000 XP = новый уровень`;
            }
            if (payload.section === 'reports') {
                msg = `📩 ЖАЛОБЫ И РЕПОРТЫ\n══════════════════════\n\n📩 /жалоба [причина] (ответом) — жалоба на игрока\n📩 /report [текст] — репорт администрации\n\n⚠️ Защита:\n• 1 активный репорт одновременно\n• 3 спам-репорта → блокировка`;
            }
            if (payload.section === 'org') {
                msg = `🏛️ ОРГАНИЗАЦИИ И СТРАНЫ\n══════════════════════\n\n🏛️ /организации — список организаций\n🌍 /страны — список стран\n✅ /вступить [название] — вступить\n🚪 /покинуть страна — выйти из страны\n🚪 /покинуть организация — выйти из орг`;
            }
            if (payload.section === 'winter') {
                msg = `❄️ ЗИМНИЙ ИВЕНТ ❄️\n══════════════════════\n\n🎄 /event — задания ивента\n📦 /открыть кейс зимний — открыть\n📦 /открыть кейс особый — открыть\n🎒 /мои кейсы — ваши кейсы\n\n🎁 Призы зимнего кейса:\n50кк, 100кк, Prem 7д, 30 реп,\n100 лвл, Lada priora, Grant,\n50 лвл, 200кк, 20кк`;
            }
            if (payload.section === 'debts') {
                msg = `💳 ДОЛГИ\n══════════════════════\n\n💵 /датьдолг [дней] [сумма] (ответом)\n💸 /вернутьдолг [сумма] (ответом)\n📋 /моидолги — ваши долги\n📋 /долги — кто должен вам\n📜 /правиладолг — правила`;
            }
            if (payload.section === 'plates') {
                msg = `🚘 НОМЕРА НА МАШИНЫ\n══════════════════════\n\n🛒 /купитьномера [номер] [регион]\n📌 Пример: /купитьномера х777ам 95\n💰 Цена: 5.000.000$\n\n🚗 /надетьномера [машина] [номер]\n📌 Пример: /надетьномера BMW m5 f90 х777ам 95\n\n🔧 /снятьномера [номер]\n📋 /моиномера — список номеров\n📖 /правиланомера — подробные правила`;
            }
            if (payload.section === 'houses') {
                let txt = `🏠 ДОМА\n══════════════════════\n`;
                for (const [k, d] of Object.entries(PROPERTY_DATA)) {
                    const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'house'", [d.name]);
                    txt += `📍 ${d.name} (${c.c}/20) — ${formatMoney(d.housePrice)}$\n`;
                }
                msg = txt + `\n💡 Купить: /купить дом топ [№] [Локация]\n💡 Продать: /sellhome\n💡 Продать игроку: /продать дом [сумма] (ответом)`;
            }
            if (payload.section === 'garages') {
                let txt = `🏘️ ГАРАЖИ\n══════════════════════\n`;
                for (const [k, d] of Object.entries(PROPERTY_DATA)) {
                    const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'garage'", [d.name]);
                    txt += `📍 ${d.name} (${c.c}/20) — ${formatMoney(d.garagePrice)}$\n`;
                }
                msg = txt + `\n💡 Купить: /купить гараж топ [№] [Локация]\n💡 Продать: /sellgarage\n💡 Продать игроку: /продать гараж [сумма] (ответом)`;
            }
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: msg, keyboard: getHelpBackKb(), random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: msg, keyboard: getHelpBackKb(), conversation_message_id: context.conversationMessageId });
        }

        // ================= ПОДДЕРЖКА =================
        if (payload.cmd === 'support_start') {
            await safeAnswer();
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "📩 Связь с администрацией\n\nВыберите действие:", keyboard: supportMenuKb.toString(), random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: "📩 Связь с администрацией\n\nВыберите действие:", keyboard: supportMenuKb.toString(), conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'support_write') {
            await safeAnswer();
            adminStates.set(userId, 'support_wait');
            return await vk.api.messages.send({ peer_id: peerId, message: "✍️ Напишите вашу проблему одним сообщением. Оно будет отправлено администрации.", random_id: 0 });
        }
        if (payload.cmd === 'support_back') {
            await safeAnswer();
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "👋 Привет! Выбери действие:", keyboard: mainLsKb.toString(), random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: "👋 Привет! Выбери действие:", keyboard: mainLsKb.toString(), conversation_message_id: context.conversationMessageId });
        }

        // ================= МОИ ТАЧКИ (РЕДАКТИРОВАНИЕ) =================
        if (payload.cmd === 'my_cars') {
            await safeAnswer();
            const u = await dbGet("SELECT cars, sim_card FROM users WHERE user_id = ?", [String(userId)]);
            const carsArr = JSON.parse(u?.cars || '[]');
            const backKb = Keyboard.builder().inline()
                .callbackButton({ label: '🔙 Назад в профиль', payload: { cmd: 'main_menu', action: 'profile' }, color: Keyboard.SECONDARY_COLOR });

            let txt = `🚗 АВТОПАРК\n══════════════════════\n👤 ${await getFullName(userId)}\n📱 Номер: ${u?.sim_card || 'Нет'}\n\n`;
            if (carsArr.length === 0) {
                txt += "🚫 У вас нет машин.\n\n💡 Купить: /машины";
            } else {
                txt += carsArr.map((c, i) => `${i+1}) ${c}`).join('\n');
                txt += `\n\n📊 Всего: ${carsArr.length}/30`;
            }
            return await vk.api.messages.edit({
                peer_id: peerId,
                message: txt,
                keyboard: backKb.toString(),
                conversation_message_id: context.conversationMessageId
            });
        }

        if (payload.cmd === 'my_garage') {
            await safeAnswer();
            const garage = await dbGet("SELECT location, tier FROM properties WHERE owner_id = ? AND type = 'garage'", [String(userId)]);
            if (!garage) return await vk.api.messages.send({ peer_id: peerId, message: "🏘️ У вас нет гаража.", random_id: 0 });
            return await vk.api.messages.send({ peer_id: peerId, message: `🏘️ Ваш гараж: ${garage.location} (Т${garage.tier})`, random_id: 0 });
        }

        // ================= ФОРТУНА (КРУТИТЬ) =================
        if (payload.cmd === 'fortune_spin') {
            const currentTime = Math.floor(Date.now() / 1000);
            const lastUse = (await dbGet("SELECT last_used FROM fortune_cd WHERE user_id = ?", [String(userId)]))?.last_used || 0;
            if (currentTime - lastUse < 86400) {
                const timeLeft = (86400 - (currentTime - lastUse)) * 1000;
                await safeAnswer({ type: 'show_snackbar', text: `⏳ Через ${formatTimeLeft(timeLeft)}` });
                return;
            }
            const bal = await getBalance(userId);
            if (bal < 100) {
                await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно монеток (мин. 100$)' });
                return;
            }
            await updateBalance(userId, -100);
            await dbRun("REPLACE INTO fortune_cd (user_id, last_used) VALUES (?, ?)", [String(userId), currentTime]);

            const prize = FORTUNE_PRIZES[Math.floor(Math.random() * FORTUNE_PRIZES.length)];
            let prizeText = '';
            if (prize.type === 'money') { await updateBalance(userId, prize.val); prizeText = `💰 +${formatMoney(prize.val)}$`; }
            else if (prize.type === 'xp') { await addXP(userId, prize.val); prizeText = `⭐ +${prize.val} XP`; }
            else if (prize.type === 'level') { await dbRun("UPDATE users SET level = level + ? WHERE user_id = ?", [prize.val, String(userId)]); prizeText = `📈 +${prize.val} уровней`; }

            await safeAnswer({ type: 'show_snackbar', text: `🎉 ${prizeText}` });
            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: `🎡 ФОРТУНА\n══════════════════════\n\n🎉 ВЫ ВЫИГРАЛИ:\n\n${prizeText}\n\n💳 Баланс: ${formatMoney(await getBalance(userId))}$\n⏳ Следующая попытка через 24 часа`,
                    keyboard: "",
                    conversation_message_id: context.conversationMessageId
                });
            } catch(e) {}
            return;
        }

        // ================= ПРОДАЖА МАШИНЫ В ГОСС (ДА/НЕТ) =================
        if (payload.cmd === 'car_sell_yes') {
            const id = parseInt(payload.id);
            const data = pendingCarSells.get(id);
            if (!data) return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже неактуально' });
            if (data.userId !== userId) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваша сделка' });
            pendingCarSells.delete(id);

            const u = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
            const carsArr = JSON.parse(u?.cars || '[]');
            if (data.carIndex >= carsArr.length) {
                await safeAnswer({ type: 'show_snackbar', text: '❌ Машина уже продана' });
                return;
            }
            carsArr.splice(data.carIndex, 1);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
            await updateBalance(userId, data.price);
            await safeAnswer({ type: 'show_snackbar', text: `✅ +${formatMoney(data.price)}$` });
            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: `🚗 МАШИНА ПРОДАНА В ГОСС\n══════════════════════\n\n🚘 ${data.carName.replace(/\s*\[.*?\]\s*$/, '')}\n💰 Получено: +${formatMoney(data.price)}$\n💳 Баланс: ${formatMoney(await getBalance(userId))}$`,
                    keyboard: "",
                    conversation_message_id: context.conversationMessageId
                });
            } catch(e) {}
            return;
        }

        if (payload.cmd === 'car_sell_no') {
            const id = parseInt(payload.id);
            const data = pendingCarSells.get(id);
            if (data) pendingCarSells.delete(id);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отменено' });
            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: `❌ Продажа отменена.`,
                    keyboard: "",
                    conversation_message_id: context.conversationMessageId
                });
            } catch(e) {}
            return;
        }

        // ================= ЖАЛОБЫ =================
        if (payload.cmd === 'complaint_take') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp || comp.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже рассмотрена.' });
            await dbRun("UPDATE complaints SET status = 'in_progress', reviewer_id = ? WHERE id = ?", [String(userId), payload.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Взята в работу.' });
            const actionKb = getComplaintActionKb(payload.id);
            const roleRow = await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(userId)]);
            const modRole = roleRow ? roleRow.role : 'Модератор';
            try { await vk.api.messages.send({ peer_id: comp.chat_id, message: `⚖️ Жалоба №${payload.id} взята ${modRole}ом ${await getFullName(userId)}.`, random_id: 0 }); } catch(e) {}
            const txt = `Вы взяли жалобу №${payload.id}.\n\n🚫 Нарушитель: ${await getFullName(comp.target_id)}\n📌 Причина: ${comp.reason}\n💬 Содержимое: «${comp.content}»`;
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: txt, keyboard: actionKb, random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: actionKb, conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'complaint_punish') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp || comp.status !== 'in_progress') return await safeAnswer({ type: 'show_snackbar', text: '❌ Не на рассмотрении.' });
            if (String(userId) !== comp.reviewer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Вы не брали жалобу.' });
            await safeAnswer();
            adminStates.set(userId, `complaint_punish_${payload.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Введите команду наказания:\n\n📌 Пример: /mute 30 2.4\n📌 Доступно: /mute, /kick, /ban`, random_id: 0 });
        }

        if (payload.cmd === 'complaint_close_start') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не найдена.' });
            if (comp.status === 'closed' || comp.status === 'punished') return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже закрыта.' });
            await safeAnswer();
            adminStates.set(userId, `complaint_close_reason_${payload.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Напишите причину закрытия жалобы №${payload.id}:`, random_id: 0 });
        }

        // ================= ТОРГОВЛЯ ДОМ/ГАРАЖ =================
        if (payload.cmd === 'trade_accept') {
            const trade = await dbGet("SELECT * FROM trades WHERE id = ?", [payload.trade_id]);
            if (!trade || trade.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально.' });
            if (String(userId) !== trade.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваше предложение.' });
            const buyerBal = await getBalance(userId);
            if (buyerBal < trade.price) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно монеток!' });
            const prop = await dbGet("SELECT * FROM properties WHERE id = ? AND owner_id = ?", [trade.prop_id, trade.seller_id]);
            if (!prop) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недвижимость не у продавца.' });
            await updateBalance(userId, -trade.price);
            await updateBalance(trade.seller_id, trade.price);
            await dbRun("UPDATE properties SET owner_id = ? WHERE id = ?", [String(userId), prop.id]);
            await dbRun("UPDATE trades SET status = 'accepted' WHERE id = ?", [trade.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Куплено!' });
            try { await vk.api.messages.send({ peer_id: trade.seller_id, message: `✅ ${await getFullName(userId)} купил вашу недвижимость за ${formatMoney(trade.price)}$!`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Вы купили ${trade.type === 'house' ? 'дом' : 'гараж'} за ${formatMoney(trade.price)}$!`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'trade_decline') {
            const trade = await dbGet("SELECT * FROM trades WHERE id = ?", [payload.trade_id]);
            if (!trade || trade.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально.' });
            if (String(userId) !== trade.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваше предложение.' });
            await dbRun("UPDATE trades SET status = 'declined' WHERE id = ?", [trade.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отказ.' });
            try { await vk.api.messages.send({ peer_id: trade.seller_id, message: `❌ ${await getFullName(userId)} отказался от покупки.`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `❌ Вы отказались от покупки.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ================= ДОЛГИ =================
        if (payload.cmd === 'debt_accept') {
            const debt = await dbGet("SELECT * FROM debts WHERE id = ?", [payload.debt_id]);
            if (!debt || debt.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально.' });
            if (String(userId) !== debt.borrower_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам предложили.' });
            const lenderBal = await getBalance(debt.lender_id);
            if (lenderBal < debt.amount) return await safeAnswer({ type: 'show_snackbar', text: '❌ У кредитора нет денег.' });
            await updateBalance(debt.lender_id, -debt.amount);
            await updateBalance(userId, debt.amount);
            await dbRun("UPDATE debts SET status = 'active' WHERE id = ?", [debt.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Вы взяли долг!' });
            try { await vk.api.messages.send({ peer_id: debt.lender_id, message: `✅ ${await getFullName(userId)} принял ваш долг на ${formatMoney(debt.amount)}$!`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({
                peer_id: peerId,
                message: `✅ Вы взяли долг ${formatMoney(debt.amount)}$.\n📅 Вернуть до: ${new Date(debt.due_date).toLocaleDateString('ru-RU')}\n\n💡 Возврат: /вернутьдолг [сумма] (ответом кредитору)`,
                keyboard: "",
                conversation_message_id: context.conversationMessageId
            });
        }

        if (payload.cmd === 'debt_decline') {
            const debt = await dbGet("SELECT * FROM debts WHERE id = ?", [payload.debt_id]);
            if (!debt || debt.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально.' });
            if (String(userId) !== debt.borrower_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам предложили.' });
            await dbRun("UPDATE debts SET status = 'declined' WHERE id = ?", [debt.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отказ.' });
            try { await vk.api.messages.send({ peer_id: debt.lender_id, message: `❌ ${await getFullName(userId)} отказался от долга.`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `❌ Вы отказались от долга.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ================= ПРОДАЖА МАШИНЫ =================
        if (payload.cmd === 'carsale_accept') {
            const sale = await dbGet("SELECT * FROM car_sales WHERE id = ?", [payload.sale_id]);
            if (!sale || sale.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально.' });
            if (String(userId) !== sale.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам предложили.' });
            const buyerBal = await getBalance(userId);
            if (buyerBal < sale.price) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно средств!' });
            const seller = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(sale.seller_id)]);
            let sellerCars = JSON.parse(seller.cars || '[]');
            if (sale.car_index >= sellerCars.length) return await safeAnswer({ type: 'show_snackbar', text: '❌ Машины больше нет.' });
            const carName = sellerCars[sale.car_index];
            sellerCars.splice(sale.car_index, 1);
            const buyer = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
            let buyerCars = JSON.parse(buyer.cars || '[]');
            if (buyerCars.length >= 30) return await safeAnswer({ type: 'show_snackbar', text: '❌ 30/30 машин!' });
            buyerCars.push(carName);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(sellerCars), String(sale.seller_id)]);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(buyerCars), String(userId)]);
            await updateBalance(userId, -sale.price);
            await updateBalance(sale.seller_id, sale.price);
            await dbRun("UPDATE car_sales SET status = 'accepted' WHERE id = ?", [sale.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Куплено!' });
            try { await vk.api.messages.send({ peer_id: sale.seller_id, message: `✅ ${await getFullName(userId)} купил у вас ${carName} за ${formatMoney(sale.price)}$!`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Вы купили ${carName} за ${formatMoney(sale.price)}$!`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'carsale_decline') {
            const sale = await dbGet("SELECT * FROM car_sales WHERE id = ?", [payload.sale_id]);
            if (!sale || sale.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально.' });
            if (String(userId) !== sale.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам предложили.' });
            await dbRun("UPDATE car_sales SET status = 'declined' WHERE id = ?", [sale.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отказ.' });
            try { await vk.api.messages.send({ peer_id: sale.seller_id, message: `❌ ${await getFullName(userId)} отказался покупать машину.`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `❌ Вы отказались.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ================= ТОП =================
        if (payload.cmd === 'top_menu' || payload.cmd === 'top_back') {
            if (String(userId) !== String(payload.author)) return await safeAnswer({ type: 'show_snackbar', text: '❌ Чужое меню!' });
            let type = payload.type || 'msgs';
            let scope = payload.scope || 'chat';
            let repType = payload.repType || 'pos';
            let isMain = payload.isMain !== undefined ? payload.isMain : false;
            if (payload.cmd === 'top_back') { type = 'msgs'; scope = 'chat'; isMain = true; }
            try {
                const title = await generateTopText(type, scope, repType, '', peerId);
                await safeAnswer();
                const kb = getTopKb(payload.author, type, scope, repType, isMain);
                if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: title, keyboard: kb, random_id: 0 });
                else return await vk.api.messages.edit({ peer_id: peerId, message: title, keyboard: kb, conversation_message_id: context.conversationMessageId });
            } catch (err) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка загрузки.' });
            }
        }

        // ================= РОЛИ =================
        if (payload.cmd === 'set_role') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец.' });
            const target = payload.target; const role = payload.role;
            await dbRun("REPLACE INTO staff (user_id, role) VALUES (?, ?)", [String(target), role]);
            if (role === 'Разработчик' || role === 'Администратор') {
                try { await vk.api.messages.send({ peer_id: Number(target), message: `👑 Вам выдана должность: ${role}!`, random_id: 0 }); } catch(e) {}
            }
            await safeAnswer({ type: 'show_snackbar', text: `✅ ${role} выдана!` });
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ ${await getFullName(target)} — ${role}`, keyboard: "", conversation_message_id: context.conversationMessageId });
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
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Напишите ответ для ${await getFullName(report.reporter_id)}:`, random_id: 0 });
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
            const warnText = `❌ Ваш репорт отклонен как спам.\nПрошу вас не спамить, не засорять без причины.\nВам выдано предупреждение: ${warns}/3.\n\n⚠️ Когда будет 3/3 вы получите автоматическую блокировку бота на указанный дней который владелец указывает.`;

            if (warns >= 3) {
                try {
                    const daysKb = Keyboard.builder().inline().callbackButton({ label: '🚫 Выдать ЧС', payload: { cmd: 'report_spam_ban_start', target: reporterId }, color: Keyboard.NEGATIVE_COLOR });
                    await vk.api.messages.send({
                        peer_id: ADMIN_ID,
                        message: `⚠️ У пользователя ${await getFullName(reporterId)} накопился накопительный счёт предупреждений!\nПожалуйста, напишите насколько дней выдавать данному игроку ограничение на использование бота:`,
                        keyboard: daysKb.toString(),
                        random_id: 0
                    });
                } catch(e) {}
                await dbRun("REPLACE INTO warnings (user_id, count) VALUES (?, ?)", [String(reporterId), warns]);
                try {
                    const banKb = Keyboard.builder().inline()
                        .urlButton({ label: '📩 Обжалование', url: `https://vk.ru/topic-243089386_69303056` })
                        .row()
                        .urlButton({ label: '📜 Правила', url: `https://vk.ru/topic-243089386_69454146` });
                    await vk.api.messages.send({
                        peer_id: Number(report.chat_id),
                        message: `⛔️ Пользователь ${await getFullName(reporterId)} заблокирован за нарушение правил бота и не может использовать бота.`,
                        keyboard: banKb.toString(),
                        random_id: 0
                    });
                } catch(e) {}
            } else {
                await dbRun("REPLACE INTO warnings (user_id, count) VALUES (?, ?)", [String(reporterId), warns]);
                try { await vk.api.messages.send({ peer_id: Number(report.chat_id), message: warnText, random_id: 0 }); } catch(e) {}
            }
            await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Репорт отклонён (Спам)' });
            return await vk.api.messages.edit({ peer_id: peerId, message: `🚫 Отклонён как Спам.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'report_spam_ban_start') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец.' });
            adminStates.set(userId, `punish_spam_${payload.target}`);
            await safeAnswer({ type: 'show_snackbar', text: 'Введите дни в чат' });
            return await vk.api.messages.send({ peer_id: peerId, message: `Введите количество дней блокировки для ${await getFullName(payload.target)}:`, random_id: 0 });
        }

        if (payload.cmd === 'report_rate_start') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка.' });
            if (String(userId) !== report.reporter_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваш репорт!' });
            if (report.rating > 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже оценено.' });
            await safeAnswer();
            adminStates.set(userId, `rating_${report.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `⭐ Оценка от 1 до 10:\n(1-4 = Плохо, 5-10 = Хорошо)`, random_id: 0 });
        }

        if (payload.cmd === 'report_bad_reason') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status === 'closed') return await safeAnswer({ type: 'show_snackbar', text: '❌ Закрыт.' });
            await dbRun("UPDATE reports SET status = 'closed', rate_reason = ? WHERE id = ?", [payload.reason, payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Жалоба отправлена.' });
            try { await vk.api.messages.send({ peer_id: ADMIN_ID, message: `⚠️ Плохая оценка репорта #${report.id}!\nИгрок: ${await getFullName(report.reporter_id)}\nПричина: ${payload.reason}`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `🙏 Спасибо за отзыв!\nЗафиксировано: ${payload.reason}.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'report_good_reason') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status === 'closed') return await safeAnswer({ type: 'show_snackbar', text: '❌ Закрыт.' });
            await dbRun("UPDATE reports SET status = 'closed', rate_reason = ? WHERE id = ?", [payload.reason, payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Спасибо за оценку!' });
            try { await vk.api.messages.send({ peer_id: ADMIN_ID, message: `🌟 Хорошая оценка репорта #${report.id}!\nИгрок: ${await getFullName(report.reporter_id)}\nПлюс: ${payload.reason}`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Спасибо! Репорт закрыт.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'report_close') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка.' });
            await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Закрыт.' });
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Репорт закрыт.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ================= БИЗНЕС =================
        if (payload.cmd === 'biz_withdraw') {
            if (String(userId) !== String(payload.author)) return await safeAnswer({ type: 'show_snackbar', text: '❌ Чужое меню.' });
            const biz = await dbGet("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (!biz) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нет бизнеса.' });
            const now = Date.now();
            if (now - biz.last_withdraw < 3600000) return await safeAnswer({ type: 'show_snackbar', text: `⏳ Ждите ${Math.floor((3600000 - (now - biz.last_withdraw)) / 60000)} мин.` });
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
            if (!biz || biz.level >= 5) return await safeAnswer({ type: 'show_snackbar', text: '❌ Макс уровень.' });
            const cost = biz.level * 5000000;
            if (await getBalance(userId) < cost) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно монеток' });
            await updateBalance(userId, -cost);
            await dbRun("UPDATE businesses SET level = level + 1 WHERE user_id = ?", [String(userId)]);
            await safeAnswer();
            return await vk.api.messages.edit({ peer_id: peerId, message: `🏢 Уровень повышен! ${biz.level + 1}/5`, keyboard: getBizKb(userId), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'biz_sell') {
            if (String(userId) !== String(payload.author)) return await safeAnswer({ type: 'show_snackbar', text: '❌ Чужое меню.' });
            const biz = await dbGet("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (!biz) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нет бизнеса.' });
            await updateBalance(userId, 10000000);
            await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(userId)]);
            await safeAnswer({ type: 'show_snackbar', text: '🔥 Слит! +10кк' });
            return await vk.api.messages.edit({ peer_id: peerId, message: `🔥 Бизнес слит за 10,000,000$!`, keyboard: "", conversation_message_id: context.conversationMessageId });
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
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Работа (${payload.type}): +${formatMoney(earned)}$\nОсталось: ${3 - count}/3`, keyboard: getWorkKb(), conversation_message_id: context.conversationMessageId });
        }

        // ================= МИНЫ =================
        if (payload.cmd === 'mines_set') {
            const row = await dbGet("SELECT bet FROM games WHERE game_id = ? AND user_id = ?", [String(payload.gameId), String(userId)]);
            if (!row) return await safeAnswer({ type: 'show_snackbar', text: '❌ Игра устарела.' });
            const minesArr = [];
            while (minesArr.length < Number(payload.count)) {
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
                let text = hitCell === -1 ? `🏆 ПОБЕДА!\n+${formatMoney(currentMoney)}$` : ui.text;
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
            return await vk.api.messages.edit({ peer_id: peerId, message: `💰 Забрано: ${formatMoney(win)}$ (x${row.multiplier})\nБаланс: ${formatMoney(await getBalance(userId))}$`, keyboard: buildMinesKb(String(payload.gameId), opened, JSON.parse(row.mines), true, null), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'none') {
            await safeAnswer();
            return;
        }

        await safeAnswer();
    } catch (e) {
        console.error("Callback Error:", e);
        await safeAnswer({ type: 'show_snackbar', text: '⚠️ Ошибка.' });
    }
});

// ==================== СИСТЕМА ПРИГЛАШЕНИЙ И ПРОВЕРКА БАНОВ ====================
vk.updates.on('chat_invite_user', async (context) => {
    if (context.memberId > 0) {
        // 1. Локальный бан (ban)
        const chatBan = await dbGet("SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
        if (chatBan) {
            if (chatBan.until !== 0 && Date.now() > chatBan.until) {
                await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
            } else {
                try {
                    await vk.api.messages.send({
                        peer_id: context.peerId,
                        message: `🚫 ${await getFullName(context.memberId)} в блокировке в этой беседе.\nПричина: ${chatBan.reason}`,
                        random_id: 0, disable_mentions: 1
                    });
                } catch(e) {}
                for (let i = 0; i < 5; i++) {
                    await new Promise(r => setTimeout(r, 1000));
                    try { await vk.api.messages.removeChatUser({ chat_id: context.peerId - 2000000000, user_id: context.memberId, group_id: GROUP_ID }); break; }
                    catch(e) { console.log(`Кик ${i+1}:`, e.message); }
                }
                return;
            }
        }

        // 2. Система приглашений
        try {
            const members = await vk.api.messages.getConversationMembers({ peer_id: context.peerId });
            const invitedMember = members.items.find(m => m.member_id == context.memberId);
            if (invitedMember && invitedMember.invited_by > 0) {
                const inviterId = invitedMember.invited_by;
                if (inviterId !== ADMIN_ID) {
                    await dbRun("UPDATE users SET invites = COALESCE(invites, 0) + 1 WHERE user_id = ?", [String(inviterId)]);
                    const inviterRow = await dbGet("SELECT invites FROM users WHERE user_id = ?", [String(inviterId)]);
                    const invitesNow = inviterRow?.invites || 0;
                    if (invitesNow >= 50) {
                        // Автовыдача премиума
                        const newPrem = (Date.now()) + 30 * 86400000;
                        await dbRun("UPDATE users SET premium_until = ?, invites = invites - 50 WHERE user_id = ?", [newPrem, String(inviterId)]);
                        try { await vk.api.messages.send({ peer_id: inviterId, message: `🎉 ПОЗДРАВЛЯЕМ!\n\nВы пригласили 50 человек и получаете Премиум на 30 дней!\nСчётчик сброшен — начинайте заново!`, random_id: 0 }); } catch(e) {}
                    } else {
                        try { await vk.api.messages.send({ peer_id: inviterId, message: `👋 Вы пригласили нового участника!\n📊 Прогресс: ${invitesNow}/50`, random_id: 0 }); } catch(e) {}
                    }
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
        const greetText = isAdmin ? "🎄 Привет! Я Game Zone Bot. Права есть. Пиши /help." : "🎄 Привет! Я Game Zone Bot. Дай админку для работы. Пиши /help.";
        const actKb = Keyboard.builder().inline().callbackButton({ label: '✅ Активировать', payload: { cmd: 'activate_bot' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отмена', payload: { cmd: 'decline_bot' }, color: Keyboard.NEGATIVE_COLOR });
        try {
            await vk.api.messages.send({ peer_id: context.peerId, message: greetText, keyboard: actKb.toString(), random_id: 0, group_id: GROUP_ID, disable_mentions: 1 });
        } catch (err) { console.error(err); }
    }
});

// ==================== ЗАПУСК ====================
console.log("=========================================");
console.log("🎄 ЗАПУСК GAME ZONE BOT...");
console.log("=========================================");

vk.updates.startPolling().then(() => {
    console.log("✅ БОТ ЗАПУЩЕН");
    console.log("=========================================");
}).catch(err => {
    console.error("❌ ОШИБКА СТАРТА:", err);
});
