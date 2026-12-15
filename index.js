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

const gameCooldowns = new Map(); 
const adminStates = new Map(); 
const chsbNotifyCache = new Map(); 
const userNameCache = new Map(); 

// ===== ДАННЫЕ =====
const BIZ_DATA = { 'шаурма': { name: '🌯 Шаурма', price: 500000, baseIncome: 2000 }, 'кафе': { name: '☕ Кафе', price: 1500000, baseIncome: 4000 }, 'game zone': { name: '🕹️ Отдел Game Zone', price: 5000000, baseIncome: 6000 }, 'казино': { name: '🎰 Казино', price: 15000000, baseIncome: 10000 }, 'пятерочка': { name: '🏪 24/7 Пятёрочка', price: 50000000, baseIncome: 15000 }, 'транспортная': { name: '🚚 Транспортная компания', price: 75000000, baseIncome: 25000 }, 'строительная': { name: '🏗️ Строительная компания', price: 100000000, baseIncome: 35000 }, 'азс': { name: '⛽ АЗС', price: 150000000, baseIncome: 50000 } };
const CARS_DATA = { 'м5 ф90': { name: 'BMW M5 F90', price: 15000000, sellPrice: 10000000 }, 'м5 ф10': { name: 'BMW M5 F10', price: 8000000, sellPrice: 5000000 }, 'м3': { name: 'BMW M3 G80', price: 12000000, sellPrice: 8000000 }, 'мерседес': { name: 'Mercedes-Benz E-Class', price: 10000000, sellPrice: 6000000 }, 'ауди': { name: 'Audi RS7', price: 18000000, sellPrice: 12000000 }, 'ламборгини': { name: 'Lamborghini Huracan', price: 35000000, sellPrice: 25000000 }, 'порше': { name: 'Porsche 911 Turbo', price: 28000000, sellPrice: 20000000 }, 'бугатти': { name: 'Bugatti Chiron', price: 100000000, sellPrice: 80000000 }, 'камри': { name: 'Toyota Camry', price: 5000000, sellPrice: 3000000 } };
const PROPERTY_DATA = { 'нижегородская': { name: 'Нижегородская', housePrice: 5000000, garagePrice: 1000000 }, 'рублевка': { name: 'Рублевка', housePrice: 25000000, garagePrice: 5000000 }, 'егоровка': { name: 'Егоровка', housePrice: 50000000, garagePrice: 10000000 }, 'гарель': { name: 'Гарель', housePrice: 100000000, garagePrice: 20000000 } };

// ===== ПРИЗЫ КЕЙСОВ =====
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

// ===== ИНИЦИАЛИЗАЦИЯ БД =====
async function initDB() {
    await dbRun("CREATE TABLE IF NOT EXISTS users (user_id TEXT PRIMARY KEY, balance INTEGER DEFAULT 1000, reputation INTEGER DEFAULT 0, xp INTEGER DEFAULT 0, level INTEGER DEFAULT 1, reg_date TEXT, duel_wins INTEGER DEFAULT 0, bonus_count INTEGER DEFAULT 0, premium_until INTEGER DEFAULT 0, org TEXT, country TEXT, cars TEXT DEFAULT '[]', reward_cars TEXT DEFAULT '[]', last_bonus_date TEXT, bonus_streak INTEGER DEFAULT 0, sim_card TEXT, winter_cases INTEGER DEFAULT 0, invites INTEGER DEFAULT 0, last_reward INTEGER DEFAULT 0)");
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

    try { await dbRun("ALTER TABLE users ADD COLUMN reward_cars TEXT DEFAULT '[]'"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN invites INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN last_reward INTEGER DEFAULT 0"); } catch(e) {}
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

async function getTargetAndReason(message, cmdName) {
    let targetId = null; let text = message.text || ''; let reason = text.replace(new RegExp(`^\\/?${cmdName}\\s*`, 'i'), '');
    if (message.hasReplyMessage) { targetId = message.replyMessage.senderId; } else {
        const idMatch = reason.match(/\[id(\d+)\|[^\]]+\]/i); if (idMatch) { targetId = parseInt(idMatch[1]); reason = reason.replace(idMatch[0], ''); } else {
            const mentionMatch = reason.match(/@([a-zA-Z0-9._]+)/i); if (mentionMatch) { try { const res = await vk.api.utils.resolveScreenName({ screen_name: mentionMatch[1] }); if (res.type === 'user') targetId = res.object_id; } catch (e) {} reason = reason.replace(mentionMatch[0], ''); }
        }
    }
    reason = reason.replace(/[\[\]]/g, '').replace(/"/g, '').trim(); if (!reason) reason = "Без указания причины"; return { targetId, reason };
}

// Извлечение ника из @упоминания / ответа / [id|ник] в тексте (для долгов, продажи машин и т.п.)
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
        try {
            const font = await Jimp.loadFont(Jimp.FONT_SANS_128_WHITE);
            if (font) canvas.print(font, 0, 20, { text: String(number), alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER, alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE }, width, 160);
        } catch(e) {}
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
        kb.callbackButton({ label: '✨ Лиги', payload: { cmd: 'top_menu', type: 'level', scope, author: authorId, isMain: false }, color: type === 'level' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '⚔️ Дуэли', payload: { cmd: 'top_menu', type: 'duels', scope, author: authorId, isMain: false }, color: type === 'duels' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).row();
        kb.callbackButton({ label: '🇮🇹 Репутация', payload: { cmd: 'top_menu', type: 'rep', scope, repType, author: authorId, isMain: false }, color: type === 'rep' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🔢 Сообщения', payload: { cmd: 'top_menu', type: 'msgs', scope, author: authorId, isMain: false }, color: type === 'msgs' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).row();
        kb.callbackButton({ label: '🎁 Бонус', payload: { cmd: 'top_menu', type: 'bonus', scope, author: authorId, isMain: false }, color: type === 'bonus' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🪙 Монетки', payload: { cmd: 'top_menu', type: 'coins', scope, author: authorId, isMain: false }, color: type === 'coins' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR });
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
    if (type === 'duels') { orderBy = "duel_wins DESC"; titleType = "по победам в дуэлях"; }
    if (type === 'bonus') { orderBy = "bonus_streak DESC"; titleType = "по сериям бонуса"; }
    if (type === 'rep') { orderBy = repType === 'pos' ? "reputation DESC" : "reputation ASC"; filter = repType === 'pos' ? "reputation > 0" : "reputation < 0"; titleType = "по репутации"; }
    if (type === 'coins') titleType = "по монеткам";
    if (type === 'msgs') { orderBy = "c.count DESC"; filter = "1=1"; titleType = "по сообщениям"; }
    let rows = [];
    if (type === 'msgs') { if (scope === 'global') rows = await dbAll(`SELECT u.user_id, c.count FROM chat_messages c JOIN users u ON u.user_id = c.user_id ORDER BY c.count DESC LIMIT 10`); else rows = await dbAll(`SELECT u.user_id, c.count FROM chat_messages c JOIN users u ON u.user_id = c.user_id WHERE c.peer_id = ? ORDER BY c.count DESC LIMIT 10`, [String(peerId)]);
    } else { if (scope === 'global') rows = await dbAll(`SELECT user_id, balance, level, reputation, duel_wins, bonus_streak, xp FROM users WHERE ${filter} ORDER BY ${orderBy} LIMIT 10`); else rows = await dbAll(`SELECT u.user_id, u.balance, u.level, u.reputation, u.duel_wins, u.bonus_streak, u.xp FROM users u INNER JOIN chat_messages c ON u.user_id = c.user_id WHERE c.peer_id = ? AND ${filter} ORDER BY ${orderBy} LIMIT 10`, [String(peerId)]); }
    let title = `⭐ ТОП 10 ${titleType}\n⭐ Категория: ${scope === 'global' ? 'общее' : 'в беседе'}${type==='rep' ? (repType==='pos' ? ' | положительные' : ' | отрицательные') : ''}\n\n`;
    if (rows.length === 0) return title + "Пока никого нет...";
    const emojis = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];
    for (let i = 0; i < rows.length; i++) {
        const r = rows[i]; const name = await getFullName(r.user_id); let val = "0";
        if (type === 'coins') val = formatShortMoney(r.balance) + ' монет'; else if (type === 'level') val = `${r.level} уровень`; else if (type === 'duels') val = `${r.duel_wins || 0} побед`; else if (type === 'bonus') val = `${r.bonus_streak || 0} дней`; else if (type === 'rep') val = `${r.reputation > 0 ? '+' : ''}${r.reputation || 0}`; else if (type === 'msgs') val = `${r.count} сообщений`;
        title += `${emojis[i]} ${name} - ${val}\n`;
    }
    return title;
        }
// ===== ОБРАБОТКА СООБЩЕНИЙ =====
vk.updates.on('message_new', async (message) => {
    if (message.isOutbox || message.senderId < 0) return;

    try {
        let text = message.text ? message.text.trim() : '';
        const userId = message.senderId;
        const peerId = message.peerId;
        // ИСПРАВЛЕНИЕ БАГА ВЛАДЕЛЬЦА: ЛС определяется по peerId === userId, а не по isChat
        const isLs = (peerId === userId);
        const isRealChat = !isLs;

        const replyParams = (kb = undefined) => {
            const p = { disable_mentions: 1 };
            if (kb) p.keyboard = kb;
            return p;
        };

        // ===== ПРОВЕРКА ПРАВ АДМИНА У БОТА (ТОЛЬКО В НАСТОЯЩИХ БЕСЕДАХ) =====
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
                    const errText = "Ошибка! У бота нету администратора, пожалуйста проверьте есть ли у бота администратор, если нет выдайте и напишите /start";
                    const errKb = Keyboard.builder().inline().callbackButton({ label: 'Активировать', payload: { cmd: 'activate_bot' }, color: Keyboard.POSITIVE_COLOR });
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

            if (state.startsWith('complaint_punish_')) {
                const compId = state.split('_')[2];
                adminStates.delete(userId);
                const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [compId]);
                if (!comp) return await message.reply("❌ Жалоба не найдена.");
                let cmdText = text.trim();
                if (!cmdText.startsWith('/')) cmdText = '/' + cmdText;
                if (!cmdText.includes('@') && !cmdText.includes('id')) cmdText += ` @id${comp.target_id}`;
                try {
                    await vk.updates.handleUpdate({
                        type: 'message_new',
                        object: { message: { id: 0, date: Math.floor(Date.now() / 1000), out: 0, from_id: userId, peer_id: Number(comp.chat_id), text: cmdText, conversation_message_id: Math.floor(Math.random() * 1000000), is_chat: true } }
                    });
                    await dbRun("UPDATE complaints SET status = 'punished' WHERE id = ?", [compId]);
                    return await message.reply(`✅ Команда наказания \`${cmdText}\` успешно выполнена!`);
                } catch (e) {
                    return await message.reply(`❌ Ошибка при выполнении: ${e.message}`);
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
                    if (rating <= 4) return await message.reply(`😔 Оценка ${rating}/10 (Плохо).\nЧто не так?`, { keyboard: getBadRateKb(reportId) });
                    else {
                        await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [reportId]);
                        return await message.reply(`🙏 Оценка ${rating}/10 (Хорошо)!\nСпасибо, что выбрали причину:`, { keyboard: getGoodRateKb(reportId) });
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
                const banKb = Keyboard.builder().inline().urlButton({ label: 'Обжалование', url: `https://vk.ru/topic-243089386_69303056` }).row().urlButton({ label: 'Правила', url: `https://vk.ru/topic-243089386_69454146` });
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
                        const banText = `😈 Вы в ЧС бота ${timeStr}. Причина: ${isBlacklisted.reason}`;
                        const banKb = Keyboard.builder().inline().urlButton({ label: 'Обжалование', url: `https://vk.ru/topic-243089386_69303056` }).row().urlButton({ label: 'Правила', url: `https://vk.ru/topic-243089386_69454146` });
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

        // ===== /начать и просто "начать" В ЛС =====
        if (isLs && (cleanText === 'начать' || cleanText === 'меню')) {
            return await message.reply("Выберите действия в клавиатуре 👇", replyParams(mainLsKb));
        }

        // Счетчик сообщений (для топа и ивента) — считает ВСЕ сообщения в беседах
        if (isRealChat && userId !== ADMIN_ID) {
            const existing = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            if (existing) await dbRun("UPDATE chat_messages SET count = count + 1 WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            else await dbRun("INSERT INTO chat_messages (peer_id, user_id, count) VALUES (?, ?, 1)", [String(peerId), String(userId)]);
        }

        if (!text.startsWith('/')) return;

        // /duel УДАЛЁН ИЗ ВСЕХ СПИСКОВ
        const validCmds = ['стакан', 'кубик', 'монетка', 'дрим', 'краш', 'рулетка', 'рул', 'автомат', 'блэкджек', 'мины', 'топ', 'top', 'профиль', 'баланс', 'бизнес', 'бизнесы', 'машины', 'работа', 'бонус', 'фортуна', 'казино', 'help', 'помощь', 'start', 'начать', 'transfer', 'перевод', 'вывести', 'мойбизнес', 'закрыть', 'rep', 'реп', 'промолист', 'promo', 'купить', 'купитьбиз', 'чсб', 'разчсб', 'kick', 'выдать', 'обнулить', 'создать', 'cc', 'ping', 'пинг', 'убрать', 'дом', 'дома', 'гараж', 'гаражи', 'продать', 'бан', 'ban', 'kl', 'mute', 'unmute', 'размут', 'unban', 'разбан', 'заморозить', 'разморозить', 'снять', 'unfreeze', 'pr', 'sellcar', 'слить', 'дондом', 'донгараж', 'cmd', 'моикоманды', 'premium', 'рег', 'q', 'жалоба', 'report', 'вступить', 'покинуть', 'организации', 'организация', 'страна', 'страны', 'датьдолг', 'мойдолг', 'cl', 'снятьпред', 'купитьсим', 'слитьсим', 'event', 'открыть', 'слитьбиз', 'logs', 'чсблист', 'banlist', 'setadmin', 'deladmin', 'staff', 'мои', 'кейсы', 'chatid', 'id', 'tr', 'prem', 'поздравить', 'gban', 'ahelp', 'объявление', 'объявления', 'объявлений', 'rewards', 'sellhome', 'sellgarage', 'sysban', 'minus', 'kickb', 'купитьномера', 'надетьномера', 'снятьномера', 'моиномера', 'sellmycar', 'вернутьдолг', 'моидолги', 'долги', 'правиладолг', 'ревард'];

        if (!validCmds.includes(cmdWord)) return;

        let userRow = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(userId)]);
        if (!userRow) {
            const today = new Date().toLocaleDateString('ru-RU');
            await dbRun("INSERT INTO users (user_id, balance, reg_date) VALUES (?, 1000, ?)", [String(userId), today]);
            userRow = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(userId)]);
        } else {
            // ФИКС УРОВНЯ: XP растёт до 2000, потом сброс на 0 и level++
            let newXp = (Number(userRow.xp) || 0) + 20;
            let newLvl = Number(userRow.level) || 1;
            while (newXp >= 2000) { newXp -= 2000; newLvl++; }
            await dbRun("UPDATE users SET xp = ?, level = ? WHERE user_id = ?", [newXp, newLvl, String(userId)]);
        }

        const balance = await getBalance(userId);
        const rep = await getReputation(userId);
        const isPremium = userRow.premium_until > Date.now();
        const userRole = (await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(userId)]))?.role || 'Игрок';

        // ===== /start (активация, только в беседах) =====
        if (cmdWord === 'start') {
            if (isLs) {
                return await message.reply("👋 Привет! Выбери действие:", replyParams(mainLsKb));
            }
            // В беседе — проверка админки
            const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
            const sender = members.items.find(m => m.member_id == userId);
            const senderIsAdmin = sender && (sender.is_admin || sender.is_owner);
            const bot = members.items.find(m => m.member_id == -GROUP_ID);
            const botHasRights = !!(bot && bot.is_admin);

            if (!senderIsAdmin && userId !== ADMIN_ID) {
                return await message.reply("❌ Только администраторы беседы могут активировать бота!", replyParams());
            }
            if (!botHasRights) {
                return await message.reply("❌ У бота нет прав администратора! Выдайте боту права и напишите /start снова.", replyParams());
            }
            return await message.reply("✅ Бот активирован! Пиши /help.", replyParams());
        }

        // ===== /начать (строго только в ЛС, без проверок) =====
        if (cmdWord === 'начать') {
            if (!isLs) return await message.reply("❌ Команда /начать доступна только в личных сообщениях бота!", replyParams());
            return await message.reply("Выберите действия в клавиатуре 👇", replyParams(mainLsKb));
        }

        if (cmdWord === 'help' || cmdWord === 'помощь') {
            return await message.reply("📖 Выберите раздел:", replyParams(getHelpKb()));
        }

        if (cmdWord === 'chatid') return await message.reply(`🆔 ID этого чата: ${peerId}`, replyParams());
        if (cmdWord === 'id') return await message.reply(`👤 Ваш ID: ${userId}\n🔗 Ссылка: vk.com/id${userId}\n🏷 Тег: @id${userId}`, replyParams());

        // ===== REWARDS =====
        if (cmdWord === 'rewards') {
            if (userRow.last_reward && (Date.now() - userRow.last_reward) < 60 * 86400000) {
                const nextDate = new Date(userRow.last_reward + 60 * 86400000).toLocaleDateString('ru-RU');
                return await message.reply(`❌ Вы уже получали награду. Следующая будет доступна: ${nextDate}`, replyParams());
            }
            try {
                const isMember = await vk.api.groups.isMember({ group_id: GROUP_ID, user_id: userId });
                if (isMember !== 1) {
                    const subKb = Keyboard.builder().inline().urlButton({ label: '📢 Подписаться', url: `https://vk.com/public${GROUP_ID}` });
                    return await message.reply("⚠️ Награда доступна только подписчикам!\n\nПодпишитесь на группу и напишите /rewards снова.", replyParams(subKb.toString()));
                }
            } catch(e) {}
            await updateBalance(userId, 50000000);
            const newLvl = (Number(userRow.level) || 1) + 50;
            const newPrem = (userRow.premium_until > Date.now() ? userRow.premium_until : Date.now()) + 30 * 86400000;
            await dbRun("UPDATE users SET level = ?, premium_until = ?, last_reward = ? WHERE user_id = ?", [newLvl, newPrem, Date.now(), String(userId)]);
            return await message.reply(`🎁 Вы получаете бонус за подписку!\n1) 50кк\n2) 50 лвл\n3) Премиум на 30 дней (х2 опыт)\n\n📅 Следующая награда через 60 дней.`, replyParams());
        }

        // ===== SYSBAN (полный ЧС бота) =====
        if (cmdWord === 'sysban') {
            if (userId !== ADMIN_ID && userRole !== 'Разработчик') return await message.reply("❌ Только для владельца/разработчика.");
            if (parts.length < 2 && !message.hasReplyMessage) return await message.reply("❌ Формат: /sysban @ник [дней] [причина]");
            const { targetId, reason } = await getTargetAndReason(message, 'sysban');
            if (!targetId) return await message.reply("⚠️ Укажите пользователя.");
            if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя занести себя.");
            let days = 0; let finalReason = reason;
            const partsReason = reason.split(' ');
            if (partsReason.length > 1 && !isNaN(parseInt(partsReason[0]))) { days = parseInt(partsReason[0]); finalReason = partsReason.slice(1).join(' '); }
            if (!finalReason || finalReason === "Без указания причины") finalReason = "Не указана";
            let until = days > 0 ? Date.now() + days * 86400000 : 0;
            await dbRun("REPLACE INTO blacklist (user_id, reason, until) VALUES (?, ?, ?)", [String(targetId), finalReason, until]);
            const timeStr = days > 0 ? `на ${days} дн.` : 'навсегда';
            const banKb = Keyboard.builder().inline().urlButton({ label: 'Обжалование', url: `https://vk.ru/topic-243089386_69303056` }).row().urlButton({ label: 'Правила', url: `https://vk.ru/topic-243089386_69454146` });
            try { await vk.api.messages.send({ peer_id: targetId, message: `😈 Вы были забанены в боте ${timeStr}.\nПричина: ${finalReason}`, keyboard: banKb.toString(), random_id: 0 }); } catch(e) {}
            return await message.reply(`✅ Пользователь ${await getFullName(targetId)} занесен в ЧС бота ${timeStr}.\nПричина: ${finalReason}`);
        }

        if (cmdWord === 'minus') {
            if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
            const { targetId } = await getTargetAndReason(message, 'minus');
            if (!targetId) return await message.reply("❌ Укажите пользователя.\nФормат: /minus @ник реп/монетки/бизнес/бонусы/все");
            if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя обнулить себя.");
            const statToReset = parts[parts.length - 1].toLowerCase();
            let resetMsg = [];
            if (statToReset === 'все' || statToReset === 'all') {
                await dbRun("UPDATE users SET balance = 0, reputation = 0, duel_wins = 0, bonus_streak = 0 WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM properties WHERE owner_id = ?", [String(targetId)]);
                resetMsg.push("все статы, бизнесы и недвижимость");
            } else {
                if (statToReset === 'реп') { await dbRun("UPDATE users SET reputation = 0 WHERE user_id = ?", [String(targetId)]); resetMsg.push("репутацию"); }
                if (statToReset === 'монетки') { await dbRun("UPDATE users SET balance = 0 WHERE user_id = ?", [String(targetId)]); resetMsg.push("монетки"); }
                if (statToReset === 'бизнес') { await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(targetId)]); resetMsg.push("бизнес"); }
                if (statToReset === 'бонусы') { await dbRun("UPDATE users SET bonus_streak = 0 WHERE user_id = ?", [String(targetId)]); resetMsg.push("бонусы"); }
                if (statToReset === 'дом') { await dbRun("DELETE FROM properties WHERE owner_id = ? AND type = 'house'", [String(targetId)]); resetMsg.push("дом"); }
                if (statToReset === 'гараж') { await dbRun("DELETE FROM properties WHERE owner_id = ? AND type = 'garage'", [String(targetId)]); resetMsg.push("гараж"); }
            }
            return await message.reply(`✅ У игрока ${await getFullName(targetId)} обнулено: ${resetMsg.join(', ')}.`);
        }

        // ===== ЖАЛОБА (защита от двойного) =====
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
            const compText = `📩 ЖАЛОБА №${compId}\n\nОтправитель: ${await getFullName(userId)}\nНарушитель: ${await getFullName(targetId)}\nПричина: ${reason}\nСодержимое: «${content}»`;
            for (const t of targets) { try { await vk.api.messages.send({ peer_id: t, message: compText, keyboard: compKb.toString(), random_id: 0 }); } catch(e) {} }
            return await message.reply(`✅ Жалоба №${compId} принята и передана модераторам.`, replyParams());
        }

        // ===== /report (с защитой и правильным текстом) =====
        if (cmdWord === 'report') {
            const reportText = parts.slice(1).join(' ');
            if (!reportText) return await message.reply(`📩 Формат:\n/report [текст жалобы]\n\nПример: /report Админ выдал неверный бан`, replyParams());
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

        // ===== TR / PREM / ПОЗДРАВИТЬ =====
        if (cmdWord === 'tr') {
            if (userId !== ADMIN_ID && userRole !== 'Разработчик') return await message.reply("❌ Только для владельца/разработчика.");
            if (parts[1] !== 'реп') return await message.reply("❌ Формат: /tr реп @ник [кол-во]");
            const { targetId } = await getTargetAndReason(message, 'tr реп');
            if (!targetId) return await message.reply("❌ Укажите пользователя.");
            const amountStr = parts.find(p => !isNaN(parseInt(p)) || p.startsWith('-') || p.startsWith('+'));
            const amount = parseInt(amountStr);
            if (isNaN(amount)) return await message.reply("❌ Укажите кол-во.");
            await updateReputation(targetId, amount);
            const newRep = await getReputation(targetId);
            return await message.reply(`✅ Выдано ${amount} репутации игроку ${await getFullName(targetId)}. Теперь: ${newRep}`);
        }

        if (cmdWord === 'prem') {
            if (userId !== ADMIN_ID && userRole !== 'Разработчик') return await message.reply("❌ Только для владельца/разработчика.");
            const targetQuery = parts[1]; const days = parseInt(parts[2]);
            if (!targetQuery || isNaN(days)) return await message.reply("❌ Формат: /prem @ник [дней] или /prem all [дней]");
            if (targetQuery.toLowerCase() === 'all' || targetQuery.toLowerCase() === 'все') {
                await dbRun("UPDATE users SET premium_until = premium_until + ? WHERE user_id NOT IN (SELECT user_id FROM blacklist)", [days * 86400000]);
                return await message.reply(`✅ Всем игрокам выдан Премиум на ${days} дней!`);
            } else {
                const { targetId } = await getTargetAndReason(message, 'prem');
                if (!targetId) return await message.reply("❌ Не найден.");
                const pUser = await dbGet("SELECT premium_until FROM users WHERE user_id = ?", [String(targetId)]);
                const baseTime = (pUser && pUser.premium_until > Date.now()) ? pUser.premium_until : Date.now();
                await dbRun("UPDATE users SET premium_until = ? WHERE user_id = ?", [baseTime + days * 86400000, String(targetId)]);
                return await message.reply(`✅ Игроку ${await getFullName(targetId)} выдан Премиум на ${days} дней!`);
            }
        }

        if (cmdWord === 'поздравить') {
            if (userId !== ADMIN_ID && userRole !== 'Разработчик') return await message.reply("❌ Только для владельца/разработчика.");
            const theme = parts[1] ? parts[1].toLowerCase() : 'зима';
            if (theme !== 'зима' && theme !== 'нг') return await message.reply("❌ Формат: /поздравить зима all");
            const textToSend = theme === 'зима' ? "🌨️ Поздравляем с зимой! Пусть этот сезон принесёт только тёплые эмоции, уют и много подарков! 🎁❄️" : "🎄 С наступающим Новым Годом! Пусть следующий год будет полон удачи и побед! ✨🎅";
            const target = parts[2] ? parts[2].toLowerCase() : 'all';
            if (target === 'all' || target === 'все') {
                const users = await dbAll("SELECT user_id FROM users WHERE user_id NOT IN (SELECT user_id FROM blacklist)");
                for (const u of users) { try { await vk.api.messages.send({ peer_id: u.user_id, message: textToSend, random_id: 0 }); } catch(e) {} }
                return await message.reply("✅ Поздравление отправлено всем в ЛС!");
            }
            const { targetId } = await getTargetAndReason(message, 'поздравить');
            if (!targetId) return await message.reply("❌ Не найден.");
            try { await vk.api.messages.send({ peer_id: targetId, message: textToSend, random_id: 0 }); } catch(e) {}
            return await message.reply(`✅ Отправлено ${await getFullName(targetId)} в ЛС!`);
        }

        // ===== GBAN (кик из всех бесед + chat_bans для всех, БЕЗ ЧС бота) =====
        if (cmdWord === 'gban') {
            if (userId !== ADMIN_ID && userRole !== 'Разработчик') return await message.reply("❌ Только для владельца/разработчика.");
            const { targetId, reason } = await getTargetAndReason(message, 'gban');
            if (!targetId) return await message.reply("⚠️ Укажите пользователя (ответом или @упоминанием).");
            if (targetId === ADMIN_ID) return await message.reply("❌ Себя забанить нельзя.");

            let allChats = [];
            try {
                const convs = await vk.api.messages.getConversations({ count: 200, filter: 'chats' });
                allChats = convs.items.map(i => i.conversation.peer.id);
            } catch(e) {
                const dbChats = await dbAll("SELECT DISTINCT peer_id FROM chat_messages WHERE peer_id > 2000000000");
                allChats = dbChats.map(c => c.peer_id);
            }

            let kickedCount = 0;
            for (const cid of allChats) {
                await dbRun("REPLACE INTO chat_bans (user_id, peer_id, reason, until) VALUES (?, ?, ?, 0)", [String(targetId), String(cid), reason]);
                for (let i = 0; i < 3; i++) {
                    try {
                        await vk.api.messages.removeChatUser({ chat_id: Number(cid) - 2000000000, user_id: targetId, group_id: GROUP_ID });
                        kickedCount++;
                        break;
                    } catch(e) { await new Promise(r => setTimeout(r, 300)); }
                }
            }
            return await message.reply(`✅ Пользователь ${await getFullName(targetId)} забанен глобально (без ЧС бота).\nИсключен из ${kickedCount} бесед.\nПричина: ${reason}`);
        }

        // ===== KICKB (без проверки админки бота) =====
        if (cmdWord === 'kickb') {
            if (userId !== ADMIN_ID && userRole !== 'Разработчик') return await message.reply("❌ Только для владельца/разработчика.");
            if (!isRealChat) return await message.reply("❌ Только в беседе.");
            try {
                await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: -GROUP_ID, group_id: GROUP_ID });
                return await message.reply(`✅ Бот успешно исключён из беседы.`);
            } catch(e) {
                return await message.reply(`⚠️ Не удалось исключить бота: ${e.message}`);
            }
        }

        if (cmdWord === 'ahelp') {
            if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
            let txt = `👑 АДМИН КОМАНДЫ\n\n/setadmin [@ник]\n/deladmin [@ник]\n/staff\n/выдать [сумма] [@ник/all]\n/выдать кейс зимний/особый [@ник/all] [кол-во]\n/обнулить [@ник/all]\n/cl [@ник/all]\n/kl @ник\n/снятьпред @ник\n/чсб @ник [дней] [причина]\n/разчсб @ник\n/gban @ник [причина]\n/ban @ник [причина]\n/unban @ник\n/banlist\n/mute @ник [мин]\n/unmute @ник\n/kick @ник [причина]\n/kickb\n/заморозить @ник\n/разморозить @ник\n/logs @ник\n/объявление [текст]\n/создать [код] [сумма] [лимит]\n/cc\n/tr реп [@ник] [кол-во]\n/prem [@ник/all] [дней]\n/поздравить [зима/нг] all\n/sysban [@ник] [дней] [причина]\n/minus [@ник] [стат]`;
            return await message.reply(txt);
        }

        if (cmdWord === 'ping' || cmdWord === 'пинг') {
            const start = Date.now();
            try { await vk.api.users.get({ user_ids: userId }); } catch (e) {}
            return await message.reply(`🏓 Понг: ${Date.now() - start} мс`, replyParams());
        }

        if (cmdWord === 'работа') return await message.reply("💼 Выберите работу:", replyParams(getWorkKb()));

        if (cmdWord === 'premium') {
            if (isPremium) return await message.reply(`💎 У вас уже есть Премиум до ${new Date(userRow.premium_until).toLocaleDateString('ru-RU')}!`, replyParams());
            const invites = userRow.invites || 0;
            if (invites >= 50) {
                const newPrem = (userRow.premium_until > Date.now() ? userRow.premium_until : Date.now()) + 30 * 86400000;
                await dbRun("UPDATE users SET premium_until = ?, invites = invites - 50 WHERE user_id = ?", [newPrem, String(userId)]);
                return await message.reply("🎉 Вы пригласили 50 человек и получаете Премиум на 30 дней (х2 на всё)!", replyParams());
            }
            return await message.reply(`💎 ПРЕМИУМ\n\nПригласите 50 человек в беседу → Премиум на 30 дней!\n\n📊 Прогресс: ${invites}/50`, replyParams());
        }

        // ===== МОИ ТАЧКИ / РЕВАРД =====
        if (cmdWord === 'мои тачки' || (cmdWord === 'мои' && parts[1] === 'тачки') || cmdWord === 'ревард') {
            const carsArr = JSON.parse(userRow.cars || '[]');
            const rewardArr = JSON.parse(userRow.reward_cars || '[]');
            if (cmdWord === 'ревард') {
                if (rewardArr.length === 0) return await message.reply("🏆 У вас нет машин в Реварде.", replyParams());
                return await message.reply(`🏆 Ваши машины в Реварде (${rewardArr.length}/10):\n\n${rewardArr.join('\n')}`, replyParams());
            }
            if (carsArr.length === 0) return await message.reply("🚗 У вас нет машин.", replyParams());
            const numbered = carsArr.map((c, i) => `${i+1}) ${c}`).join('\n');
            return await message.reply(`🚗 Ваш Автопарк (${carsArr.length}/30):\n\n${numbered}`, replyParams());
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
                const hours = Math.floor(timeLeft / 3600000); const minutes = Math.floor((timeLeft % 3600000) / 60000);
                return await message.reply(`⛔ Вы уже изменяли репутацию. Через ${hours} ч. ${minutes} мин.`);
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

            const profText = `🎄 Профиль ${await getFullName(profileId)} 🎄\n──────────────\n💰 Баланс: ${formatMoney(pBalance)}$\n📱 Тел: ${pUser.sim_card || "Нет"}\n💎 Премиум: ${premStr}\n📊 Реп: ${pRep}\n⭐ Уровень: ${pUser.level} (${pUser.xp}/2000 XP)\n📅 Дата рег.: ${pUser.reg_date || "—"}\n👑 Статус: ${pRole}\n──────────────\n❄️ Зимние кейсы: ${winterCount}\n🌟 Особые кейсы: ${specialCount}\n🚗 Машин: ${pCars.length}/30\n──────────────\n🏢 Бизнес: ${bizStr}\n🏠 Дом: ${houseData ? houseData.location + ' Т' + houseData.tier : "Нет"}\n🏘️ Гараж: ${garageData ? garageData.location + ' Т' + garageData.tier : "Нет"}\n🏛️ Орг: ${pUser.org || "Нет"}\n🌍 Страна: ${pUser.country || "Нет"}\n──────────────\n🆔 ID: ${profileId}`;

            let attachment = null;
            try { const photoBuffer = await generateProfileImage(profileId); if (photoBuffer) attachment = (await vk.upload.messagePhoto({ source: { value: photoBuffer } })).toString(); } catch(e) {}

            // Кнопка "Мои тачки" + Назад в главное меню
            const profileKb = Keyboard.builder().inline()
                .callbackButton({ label: '🚗 Мои тачки', payload: { cmd: 'my_cars', author: profileId }, color: Keyboard.PRIMARY_COLOR })
                .row()
                .callbackButton({ label: '🔙 Назад', payload: { cmd: 'profile_back' }, color: Keyboard.SECONDARY_COLOR });

            return await message.reply({ message: profText, attachment: attachment || undefined, keyboard: profileKb.toString() });
        }

        // ===== КЕЙСЫ =====
        if ((cmdWord === 'мои' && parts[1] === 'кейсы') || cmdWord === 'кейсы') {
            const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(userId)]);
            const specialCount = sc ? sc.count : 0; const winterCount = userRow.winter_cases || 0;
            if (specialCount === 0 && winterCount === 0) return await message.reply("🎒 У вас нет кейсов.", replyParams());
            let txt = "🎒 Ваши кейсы:\n\n";
            if (winterCount > 0) txt += `❄️ Зимний кейс: ${winterCount} шт.\n`;
            if (specialCount > 0) txt += `🌟 Особый кейс: ${specialCount} шт.\n`;
            return await message.reply(txt + "\n/открыть кейс зимний | /открыть кейс особый", replyParams());
        }

        if (cmdWord === 'топ' || cmdWord === 'top') {
            const topText = await generateTopText('msgs', 'chat', 'pos', '', peerId);
            let ev = await dbGet("SELECT game_score, last_opened FROM winter_event WHERE user_id = ?", [String(userId)]);
            if (ev && ev.game_score < 3 && !(ev.last_opened > 0 && Date.now() < ev.last_opened + 86400000)) {
                await dbRun("UPDATE winter_event SET game_score = game_score + 1 WHERE user_id = ?", [String(userId)]);
            }
            return await message.reply(topText, replyParams(getTopKb(userId, 'msgs', 'chat', 'pos', true)));
        }

        if (cmdWord === 'event') {
            let eventRow = await dbGet("SELECT * FROM winter_event WHERE user_id = ?", [String(userId)]);
            if (!eventRow) {
                await dbRun("INSERT INTO winter_event (user_id) VALUES (?)", [String(userId)]);
                eventRow = { reps_given: 0, game_score: 0, msgs_sent: 0, completed: 0, last_opened: 0 };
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
                    return await message.reply(`🎉 Все задания выполнены!\n\nЗаберите подарок: /открыть кейс зимний`, replyParams());
                }
                return await message.reply(`🎁 Напишите: /открыть кейс зимний`, replyParams());
            }
            const p1 = Math.min(eventRow.reps_given, 5), p2 = Math.min(currentMsgs, 10), p3 = Math.min(eventRow.game_score, 3);
            let progressText = `🎄 ЗИМНИЙ ИВЕНТ ❄️\n\nЗадания до 10.01.2027:\n\n`;
            progressText += `1) Выдать репутацию: ${p1}/5 ${"🟩".repeat(p1) + "⬜".repeat(5-p1)}\n`;
            progressText += `2) Написать 10 сообщений: ${p2}/10 ${"🟩".repeat(Math.floor(p2/2)) + "⬜".repeat(5-Math.floor(p2/2))}\n`;
            progressText += `3) Написать /top 3 раза: ${p3}/3 ${"🟩".repeat(p3) + "⬜".repeat(3-p3)}\n\n`;
            progressText += `Когда выполнишь: /открыть кейс зимний`;
            return await message.reply(progressText, replyParams());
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
                await message.reply(`📦 Открываю ${amount} зимний кейс(ов)...`, replyParams());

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
                return await message.reply(`📦 Выпало:\n${results.join('\n')}\n\n🎉 Поздравляем!`, replyParams());
            }

            if (isSpecial) {
                const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(userId)]);
                if (!sc || sc.count < amount) return await message.reply(`❌ У вас нет ${amount} особых кейсов (есть ${sc ? sc.count : 0}).`, replyParams());
                await dbRun("UPDATE special_cases SET count = count - ? WHERE user_id = ?", [amount, String(userId)]);
                await message.reply(`📦 Открываю ${amount} особый кейс(ов)...`, replyParams());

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
                return await message.reply(`📦 Выпало:\n${results.join('\n')}`, replyParams());
            }
        }

        // ===== БОНУС =====
        if (cmdWord === 'бонус') {
            const now = Date.now();
            const lastBonus = userRow.last_bonus_date ? parseInt(userRow.last_bonus_date) : 0;
            const cd = 86400000;
            if (lastBonus > 0 && (now - lastBonus) < cd) {
                const timeLeft = cd - (now - lastBonus);
                const hours = Math.floor(timeLeft / 3600000); const minutes = Math.floor((timeLeft % 3600000) / 60000);
                return await message.reply(`🕒 Бонус ещё не готов. Через ${hours} ч. ${minutes} мин.`, replyParams());
            }
            let streak = userRow.bonus_streak || 0;
            if (lastBonus > 0 && (now - lastBonus) > 172800000) streak = 1; else streak++;
            await updateBalance(userId, isPremium ? 1000000 : 500000);
            await dbRun("UPDATE users SET last_bonus_date = ?, bonus_streak = ?, bonus_count = bonus_count + 1 WHERE user_id = ?", [String(now), streak, String(userId)]);
            return await message.reply(`🎁 Бонус: ${formatMoney(isPremium ? 1000000 : 500000)}$\n🔥 Серия: ${streak} дн. подряд!`, replyParams());
        }

        // ==================== ИГРЫ (КРАСИВЫЕ ШАБЛОНЫ) ====================
        const MIN_BET = 100;
        const INSUFFICIENT = "У вас недостаточно средств мин ставка с 100 пожалуйста заработайте и придите играть";
        const INSUFFICIENT_ALT = "У вас недостаточно средств минимальная ставка с 100 до вб";

        // Монетка
        if (cmdWord === 'монетка') {
            let side = ["орел", "решка"].find(s => parts.includes(s));
            let betStr = parts.find(p => p !== side && p !== 'монетка'); let bet = parseAmount(betStr);
            if (!side || !betStr) return await message.reply("Для того чтобы играть а игру монетка орел/решка напишите пожалуйста /монетка решка/орел ставка например /монетка орел 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (bet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            await updateBalance(userId, -bet);
            const res = Math.random() < 0.5 ? 'орел' : 'решка';
            const win = res === side;
            const prize = win ? bet * 2 : 0;
            if (win) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            const msgText = `🪙 МОНЕТКА\n──────────────\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎲 Выпало: ${res}\n──────────────\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×2)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msgText, replyParams());
        }

        // Краш
        if (cmdWord === 'краш') {
            const autoStop = parseFloat(parts[1]); let bet = parseAmount(parts[2]);
            if (isNaN(autoStop) || autoStop < 1.01 || isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть игру краш напишите /краш ставка например: /краш 1 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            if (bet > balance) return await message.reply(INSUFFICIENT_ALT, replyParams());
            await updateBalance(userId, -bet);
            const rand = Math.random(); let crashPoint = rand > 0.03 ? Math.floor((1 / (1 - rand)) * 0.97 * 100) / 100 : 1.00;
            const win = crashPoint >= autoStop;
            const prize = win ? Math.floor(bet * autoStop) : 0;
            if (win) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            const msgText = `📈 КРАШ\n──────────────\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Автостоп: ×${autoStop.toFixed(2)}\n📉 Краш: ×${crashPoint.toFixed(2)}\n──────────────\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×${autoStop.toFixed(2)})` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msgText, replyParams());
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
            const msgText = `🥤 СТАКАН\n──────────────\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Ваш выбор: ${cup}\n🎲 Шарик под: ${res}\n──────────────\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×3)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msgText, replyParams());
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
            const msgText = `🎲 КУБИК\n──────────────\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Ваш выбор: ${guess}\n🎲 Выпало: ${res}\n──────────────\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×6)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msgText, replyParams());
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
            const msgText = `🎰 АВТОМАТ\n──────────────\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎰 [${r1}|${r2}|${r3}]\n──────────────\n${prize > 0 ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msgText, replyParams());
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
            const msgText = `🃏 БЛЭКДЖЕК\n──────────────\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🃏 Вы: ${p}\n🃏 Дилер: ${d}\n──────────────\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×2)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msgText, replyParams());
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
            const msgText = `💎 ДРИМ\n──────────────\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(actualBet)}$\n🎯 Ваш выбор: ${guess}\n🎲 Выпало: ${res}\n──────────────\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×7)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(actualBet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`;
            return await message.reply(msgText, replyParams());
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
            const msgText = `🎰 РУЛЕТКА\n──────────────\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Выбор: ${choice}\n🎲 Выпало: ${res} (${cName})\n──────────────\n${isWin ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×2)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(await getBalance(userId))}$`;
            return await message.reply({ message: msgText, attachment: attachment || undefined, disable_mentions: 1 });
        }

        // Фортуна
        if (cmdWord === 'фортуна') {
            const currentTime = Math.floor(Date.now() / 1000);
            const lastUse = (await dbGet("SELECT last_used FROM fortune_cd WHERE user_id = ?", [String(userId)]))?.last_used || 0;
            if (currentTime - lastUse < 600) return await message.reply(`⏳ Фортуна через ${Math.floor((600 - (currentTime - lastUse)) / 60)} мин.`, replyParams());
            if (balance < MIN_BET) return await message.reply(INSUFFICIENT, replyParams());
            await updateBalance(userId, -100);
            await dbRun("REPLACE INTO fortune_cd (user_id, last_used) VALUES (?, ?)", [String(userId), currentTime]);
            const prizes = [50000000, 10000000, 30000000, 20000000, 5000000, 7000000];
            const prize = prizes[Math.floor(Math.random() * prizes.length)];
            await updateBalance(userId, prize);
            const msgText = `🎰 ФОРТУНА\n──────────────\n👤 ${await getFullName(userId)}\n💸 Выигрыш: +${formatMoney(prize)}$\n💳 Баланс: ${formatMoney(await getBalance(userId))}$\n──────────────\nБратан след раз приди сегодня ничего не дам 😉`;
            return await message.reply(msgText, replyParams());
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
            return await message.reply(`💣 МИНЫ\n💵 Ставка: ${bet}$\n\nВыберите кол-во мин:`, replyParams(getMinesCountKb(gameId)));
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
            let txt = "🚗 АВТОСАЛОН\n──────────────\n";
            for (const [key, data] of Object.entries(CARS_DATA)) txt += `${data.name} — ${formatMoney(data.price)}$\n`;
            return await message.reply(txt + "\n🛒 /купить машина [Название]", replyParams());
        }

        if (cmdWord === 'купить' && parts[1] === 'машина') {
            const query = parts.slice(2).join(' ').toLowerCase().trim();
            if (!query) return await message.reply("❌ Укажите: /купить машина м5 ф90", replyParams());
            let selectedCar = null;
            for (const [key, data] of Object.entries(CARS_DATA)) { if (key.includes(query) || data.name.toLowerCase().includes(query)) { selectedCar = data; break; } }
            if (!selectedCar) return await message.reply("❌ Такой машины нет. Список: /машины", replyParams());
            let carsArr = JSON.parse(userRow.cars || '[]');
            if (carsArr.length >= 30) return await message.reply("⚠️ У вас 30/30 машин!", replyParams());
            if (balance < selectedCar.price) return await message.reply(`❌ Нужно ${formatMoney(selectedCar.price)}$`, replyParams());
            await updateBalance(userId, -selectedCar.price);
            carsArr.push(selectedCar.name);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
            return await message.reply(`🎉 Куплена ${selectedCar.name} за ${formatMoney(selectedCar.price)}$!`, replyParams());
        }

        // ===== SELLCAR (с "все") =====
        if (cmdWord === 'sellcar' || cmdWord === 'слить') {
            if (!parts[1]) return await message.reply("Для того чтобы слить автомобиль напишите /sellcar названия машин либо если хотите слить все машины то /sellcar все", replyParams());
            const query = parts.slice(1).join(' ').toLowerCase().trim();
            let carsArr = JSON.parse(userRow.cars || '[]');
            if (carsArr.length === 0) return await message.reply("❌ У вас нет машин.", replyParams());

            if (query === 'все' || query === 'всё') {
                let totalSellPrice = 0;
                for (const carName of carsArr) {
                    let carData = null;
                    for (const [key, data] of Object.entries(CARS_DATA)) { if (data.name.toLowerCase().includes(carName.toLowerCase()) || carName.toLowerCase().includes(data.name.toLowerCase())) { carData = data; break; } }
                    if (!carData) {
                        const sp = SPECIAL_CASE_CARS.find(s => s.name.toLowerCase().includes(carName.toLowerCase()) || carName.toLowerCase().includes(s.name.toLowerCase()));
                        if (sp) { totalSellPrice += sp.sell; continue; }
                    }
                    totalSellPrice += carData ? carData.sellPrice : 50000000;
                }
                await updateBalance(userId, totalSellPrice);
                await dbRun("UPDATE users SET cars = '[]' WHERE user_id = ?", [String(userId)]);
                return await message.reply(`🚗 Вы успешно слили ВСЕ машины!\n💰 Получено: ${formatMoney(totalSellPrice)}$`, replyParams());
            }
            const carIndex = carsArr.findIndex(c => c.toLowerCase().includes(query));
            if (carIndex === -1) return await message.reply("❌ У вас нет такой машины.", replyParams());
            const carName = carsArr[carIndex]; let carData = null;
            for (const [key, data] of Object.entries(CARS_DATA)) { if (data.name.toLowerCase().includes(carName.toLowerCase()) || carName.toLowerCase().includes(data.name.toLowerCase())) { carData = data; break; } }
            if (!carData) {
                const sp = SPECIAL_CASE_CARS.find(s => s.name.toLowerCase().includes(carName.toLowerCase()) || carName.toLowerCase().includes(s.name.toLowerCase()));
                if (sp) carData = { sellPrice: sp.sell };
            }
            carsArr.splice(carIndex, 1);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
            const sellPrice = carData ? carData.sellPrice : 50000000;
            await updateBalance(userId, sellPrice);
            return await message.reply(`🚗 Машина ${carName} слита в госс! +${formatMoney(sellPrice)}$`, replyParams());
        }

        // ===== SELLMYCAR (продажа игроку по индексу) =====
        if (cmdWord === 'sellmycar') {
            if (parts.length < 3) return await message.reply("❌ Формат: /sellmycar [№ машины] [цена] (ответом на игрока)\nПример: /sellmycar 1 5000000", replyParams());
            let targetId = message.hasReplyMessage ? message.replyMessage.senderId : null;
            let carNum = parseInt(parts[1]);
            let price = parseAmount(parts[2]);
            if (!targetId && parts[3]) {
                const t = await resolveUserFromMessage(message, parts.slice(2).join(' '));
                targetId = t;
                price = parseAmount(parts[3]);
            }
            if (!targetId || targetId === userId) return await message.reply("❌ Укажите покупателя (ответом или @).", replyParams());
            if (isNaN(carNum) || carNum < 1 || isNaN(price) || price <= 0) return await message.reply("❌ Проверьте номер машины и цену.", replyParams());

            const carsArr = JSON.parse(userRow.cars || '[]');
            if (carNum > carsArr.length) return await message.reply("❌ У вас нет машины с таким номером.", replyParams());
            const carName = carsArr[carNum - 1];

            const s = await dbRun("INSERT INTO car_sales (seller_id, buyer_id, car_index, price, status) VALUES (?, ?, ?, ?, 'pending')", [String(userId), String(targetId), carNum - 1, price]);
            const saleMsg = `🤝 ПРЕДЛОЖЕНИЕ О ПОКУПКЕ МАШИНЫ\n\n👤 Продавец: ${await getFullName(userId)}\n🚗 Машина: ${carName}\n💰 Цена: ${formatMoney(price)}$\n\n${await getFullName(targetId)}, подтвердите сделку:`;
            try { await vk.api.messages.send({ peer_id: targetId, message: saleMsg, keyboard: getCarSaleKb(s.lastID), random_id: 0 }); } catch(e) {}
            return await message.reply(`✅ Предложение отправлено ${await getFullName(targetId)} в ЛС!`, replyParams());
        }

        // ===== НОМЕРА НА МАШИНЫ =====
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
            // Определяем номер как последние 2 слова (если есть 2-значный регион) или 1 слово
            let plateParts = [];
            const lastWord = parts[parts.length - 1];
            if (/^\d{2}$/.test(lastWord)) plateParts = [parts[parts.length - 2], parts[parts.length - 1]];
            else plateParts = [parts[parts.length - 1]];
            const plate = plateParts.join(' ');
            const carQuery = parts.slice(1, parts.length - plateParts.length).join(' ').toLowerCase();

            const plateOwn = await dbGet("SELECT owner_id FROM license_plates WHERE plate = ?", [plate]);
            if (!plateOwn || plateOwn.owner_id !== String(userId)) return await message.reply("❌ У вас нет такого номера!", replyParams());
            const carsArr = JSON.parse(userRow.cars || '[]');
            // Ищем машину по названию БЕЗ уже висящего на ней номера — чтобы не перезаписать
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
            let txt = "🚘 ВАШИ НОМЕРА\n──────────────\n";
            for (const p of plates) txt += `▪️ ${p.plate}\n`;
            return await message.reply(txt, replyParams());
        }

        // ===== ДОЛГИ =====
        if (cmdWord === 'датьдолг') {
            if (!message.hasReplyMessage && parts.length < 4) return await message.reply("❌ Формат: /датьдолг [дней] [сумма] (ответом на игрока) или /датьдолг @ник [дней] [сумма]", replyParams());
            let targetId = null; let days = 0; let amount = 0;
            if (message.hasReplyMessage) {
                targetId = message.replyMessage.senderId;
                days = parseInt(parts[1]);
                amount = parseAmount(parts[2]);
            } else {
                const mentionMatch = parts[1].match(/@([a-zA-Z0-9._]+)/i);
                if (mentionMatch) {
                    try { const res = await vk.api.utils.resolveScreenName({ screen_name: mentionMatch[1] }); if (res.type === 'user') targetId = res.object_id; } catch(e) {}
                }
                days = parseInt(parts[2]);
                amount = parseAmount(parts[3]);
            }
            if (!targetId || targetId === userId) return await message.reply("❌ Укажите игрока.", replyParams());
            if (isNaN(days) || days < 1 || isNaN(amount) || amount <= 0) return await message.reply("❌ Формат: /датьдолг [дней] [сумма]", replyParams());
            if (balance < amount) return await message.reply("❌ Недостаточно средств.", replyParams());
            const dueDate = Date.now() + days * 86400000;
            const d = await dbRun("INSERT INTO debts (lender_id, borrower_id, amount, due_date, status) VALUES (?, ?, ?, ?, 'pending')", [String(userId), String(targetId), amount, dueDate]);
            const debtMsg = `🤝 ПРЕДЛОЖЕНИЕ ДОЛГА\n──────────────\n👤 Кредитор: ${await getFullName(userId)}\n📅 Срок: ${days} дн.\n💵 Сумма: ${formatMoney(amount)}$\n──────────────\n${await getFullName(targetId)}, взять долг?`;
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
            let txt = "💳 ВАШИ ДОЛГИ\n──────────────\n";
            for (const d of debts) txt += `▪️ ${await getFullName(d.lender_id)} — ${formatMoney(d.amount)}$ (до ${new Date(d.due_date).toLocaleDateString('ru-RU')})\n`;
            return await message.reply(txt, replyParams());
        }

        if (cmdWord === 'долги') {
            const debts = await dbAll("SELECT * FROM debts WHERE lender_id = ? AND status = 'active'", [String(userId)]);
            if (debts.length === 0) return await message.reply("✅ Вам никто не должен.", replyParams());
            let txt = "💳 ВАМ ДОЛЖНЫ\n──────────────\n";
            for (const d of debts) txt += `▪️ ${await getFullName(d.borrower_id)} — ${formatMoney(d.amount)}$ (до ${new Date(d.due_date).toLocaleDateString('ru-RU')})\n`;
            return await message.reply(txt, replyParams());
        }

        if (cmdWord === 'правиладолг') {
            return await message.reply(`📜 ПРАВИЛА ДОЛГОВ\n──────────────\n1️⃣ Долг даётся на указанный срок.\n2️⃣ Если не вернул вовремя — кредитор обращается к владельцу.\n3️⃣ Возврат: /вернутьдолг [сумма] (ответом кредитору).\n4️⃣ Мои долги: /моидолги\n5️⃣ Кто должен мне: /долги\n6️⃣ Дать долг: /датьдолг [дней] [сумма] (ответом).`, replyParams());
        }

        // ===== БИЗНЕС =====
        if (cmdWord === 'бизнес' || cmdWord === 'бизнесы') {
            let bizText = "🏢 БИЗНЕСЫ (макс 1)\n──────────────\n";
            for (const [key, data] of Object.entries(BIZ_DATA)) bizText += `${data.name} — ${formatMoney(data.price)}$\n`;
            return await message.reply(bizText + "\n🛒 /купитьбиз [Название]", replyParams());
        }

        if (cmdWord === 'купитьбиз') {
            const bizQuery = parts.slice(1).join(' ').toLowerCase().trim();
            if (!bizQuery) return await message.reply("❌ Укажите бизнес: /купитьбиз Шаурма", replyParams());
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
            return await message.reply({ message: `🏢 БИЗНЕС ${await getFullName(userId)}\n──────────────\n${biz.biz_name}\n💪 Уровень: ${biz.level}/5\n🐱 Доход: ${formatMoney(bizData.baseIncome * biz.level * 20)}$/час\n💸 Баланс: ${formatMoney(totalBalance)}$\n\n⬆️ Повышение: ${formatMoney(nextLevelCost)}$`, keyboard: getBizKb(userId) });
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

        // ===== ДОМА И ГАРАЖИ =====
        if (cmdWord === 'дома') {
            let txt = "🏠 ДОМА\n──────────────\n"; let i = 1;
            for (const [key, data] of Object.entries(PROPERTY_DATA)) { const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'house'", [data.name]); txt += `${i}. ${data.name} — ${formatMoney(data.housePrice)}$ (свободно ${20 - c.c}/20)\n`; i++; }
            return await message.reply(txt + "\n💡 /купить дом топ [№] [Локация]\n💡 /sellhome или /продать дом [сумма] (ответом)", replyParams());
        }

        if (cmdWord === 'гаражи') {
            let txt = "🏘️ ГАРАЖИ\n──────────────\n"; let i = 1;
            for (const [key, data] of Object.entries(PROPERTY_DATA)) { const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'garage'", [data.name]); txt += `${i}. ${data.name} — ${formatMoney(data.garagePrice)}$ (свободно ${20 - c.c}/20)\n`; i++; }
            return await message.reply(txt + "\n💡 /купить гараж топ [№] [Локация]\n💡 /sellgarage или /продать гараж [сумма] (ответом)", replyParams());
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
            if (countRow.c >= 20) return await message.reply(`❌ В ${locationName} нет свободных ${propTypeStr} (20/20).`, replyParams());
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
            const tradeMsg = `🤝 ПРЕДЛОЖЕНИЕ О ПОКУПКЕ\n──────────────\n👤 Продавец: ${await getFullName(userId)}\n👤 Покупатель: ${await getFullName(buyerId)}\n🏠 Товар: ${propTypeStr} (${myProp.location})\n💰 Цена: ${formatMoney(price)}$\n──────────────\n${await getFullName(buyerId)}, согласны?`;
            return await message.reply(tradeMsg, replyParams(getTradeKb(trade.lastID)));
        }

        if (cmdWord === 'дондом' || cmdWord === 'донгараж') {
            const propType = cmdWord === 'дондом' ? 'house' : 'garage'; const emoji = cmdWord === 'дондом' ? '🏠' : '🏘️'; const typeName = cmdWord === 'дондом' ? 'ДОМОВ' : 'ГАРАЖЕЙ';
            const rows = await dbAll(`SELECT p.id, p.location, p.tier, p.owner_id as user_id FROM properties p WHERE p.type = ? AND p.tier BETWEEN 1 AND 10 ORDER BY p.tier ASC, p.id ASC LIMIT 10`, [propType]);
            if (rows.length === 0) return await message.reply(`${emoji} Нет ${typeName.toLowerCase()} с тирами Т1-Т10.`, replyParams());
            const ownerIds = [...new Set(rows.map(r => r.user_id))]; let ownersInfo = [];
            if (ownerIds.length > 0) { try { ownersInfo = await vk.api.users.get({ user_ids: ownerIds.join(',') }); } catch(e) {} }
            let txt = `${emoji} ТОП 10 ${typeName} (Т1-Т10)\n──────────────\n`; let count = 0; const emojis = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];
            for (const r of rows) { const uInfo = ownersInfo.find(u => u.id == r.user_id); const ownerName = uInfo ? `[id${uInfo.id}|${uInfo.first_name} ${uInfo.last_name || ''}]` : 'Неизвестно'; txt += `${emojis[count]} [ID:${r.id}] ${r.location} Т${r.tier} — ${ownerName}\n`; count++; }
            return await message.reply(txt, replyParams());
        }

        // ===== ОРГАНИЗАЦИИ / СТРАНЫ =====
        if (cmdWord === 'организации') {
            const orgs = await dbAll("SELECT o.name, o.max_slots, (SELECT COUNT(*) FROM users WHERE org = o.name) as current_members FROM orgs o");
            let txt = "🏛️ ОРГАНИЗАЦИИ\n──────────────\n"; if (orgs.length === 0) txt += "Свободных нет.\n";
            for (const o of orgs) txt += `▪️ ${o.name} [${o.current_members}/${o.max_slots}]\n`;
            return await message.reply(txt + "\nВступить: /вступить [название]", replyParams());
        }

        if (cmdWord === 'страны' || cmdWord === 'страна') {
            const countries = await dbAll("SELECT name FROM countries");
            let txt = "🌍 СТРАНЫ\n──────────────\n"; if (countries.length === 0) txt += "Свободных нет.\n";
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

        // ===== ПОКИНУТЬ (отдельно страна / организация) =====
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

        if (cmdWord === 'premium') {
            return await message.reply(`💎 ПРЕМИУМ\n\nЧерез владельца: [id${ADMIN_ID}|Владелец].`, replyParams());
        }

        if (cmdWord === 'промолист') {
            const rows = await dbAll("SELECT code, amount, limit_count, used_by FROM promos");
            if (rows.length === 0) return await message.reply("❌ Нет активных промокодов.");
            let promoList = "🎁 АКТИВНЫЕ ПРОМОКОДЫ\n──────────────\n";
            for (const r of rows) { const usedCount = r.used_by ? r.used_by.split(",").length : 0; promoList += `▪️ \`${r.code}\` — ${formatMoney(r.amount)}$ (${usedCount}/${r.limit_count})\n`; }
            return await message.reply(promoList);
        }

        if (cmdWord === 'promo') {
            if (parts.length === 2) {
                try { const isMember = await vk.api.groups.isMember({ group_id: GROUP_ID, user_id: userId }); if (isMember !== 1) { const subKb = Keyboard.builder().inline().urlButton({ label: '📢 Подписаться', url: `https://vk.com/public${GROUP_ID}` }); return await message.reply("⚠️ Промокоды только для подписчиков!", replyParams(subKb.toString())); } } catch (e) {}
                const row = await dbGet("SELECT amount, limit_count, used_by FROM promos WHERE code = ?", [parts[1]]);
                if (!row) return await message.reply("❌ Промокод не существует или исчерпан.");
                const usedBy = row.used_by ? row.used_by.split(",") : [];
                if (usedBy.length >= row.limit_count) { await dbRun("DELETE FROM promos WHERE code = ?", [parts[1]]); return await message.reply("❌ Промокод не действителен."); }
                if (usedBy.includes(String(userId))) return await message.reply("❌ Уже активирован.");
                usedBy.push(String(userId)); await updateBalance(userId, row.amount);
                if (usedBy.length >= row.limit_count) { await dbRun("DELETE FROM promos WHERE code = ?", [parts[1]]); return await message.reply(`✅ +${row.amount}$\n⚠️ Промокод удалён (лимит исчерпан).`); }
                await dbRun("UPDATE promos SET used_by = ? WHERE code = ?", [usedBy.join(","), parts[1]]);
                return await message.reply(`✅ +${row.amount}$\nОсталось: ${row.limit_count - usedBy.length}`);
            }
            return await message.reply("❌ Формат: /promo [код]");
        }

        // ===== АДМИНСКИЕ КОМАНДЫ (остальные) =====
        if (userId === ADMIN_ID || userRole === 'Разработчик' || (userRole === 'Модератор' && ['kick', 'бан', 'ban', 'mute', 'мут'].includes(cmdWord))) {
            if (cmdWord === 'setadmin') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                adminStates.set(userId, 'setadmin_wait'); return await message.reply("Укажите пользователя (ответом, @ или ссылкой).");
            }
            if (cmdWord === 'deladmin') {
                if (userId !== ADMIN_ID) return;
                const { targetId } = await getTargetAndReason(message, 'deladmin');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.");
                await dbRun("DELETE FROM staff WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ С ${await getFullName(targetId)} снята роль.`);
            }
            if (cmdWord === 'staff') {
                const staff = await dbAll("SELECT user_id, role FROM staff");
                let txt = "👑 ПЕРСОНАЛ\n──────────────\n"; txt += `[id${ADMIN_ID}|Владелец] — Владелец\n`;
                for (const s of staff) txt += `${await getFullName(s.user_id)} — ${s.role}\n`;
                return await message.reply(txt, replyParams());
            }
            if (cmdWord === 'выдать' && parts[1] === 'кейс' && (parts[2] === 'особый' || parts[2] === 'зимний')) {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const caseType = parts[2];
                let targetQuery = ''; let amount = 1;
                const args = parts.slice(3);
                for (const arg of args) {
                    if (!isNaN(parseInt(arg)) && parseInt(arg) > 0) { amount = parseInt(arg); } else { targetQuery += arg + ' '; }
                }
                targetQuery = targetQuery.trim().toLowerCase();
                const isAll = targetQuery === 'all' || targetQuery === 'все' || targetQuery === 'всем';
                if (isAll) {
                    const users = await dbAll("SELECT user_id FROM users WHERE user_id NOT IN (SELECT user_id FROM blacklist)");
                    for (const u of users) {
                        if (caseType === 'зимний') await dbRun("UPDATE users SET winter_cases = COALESCE(winter_cases, 0) + ? WHERE user_id = ?", [amount, u.user_id]);
                        else { const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [u.user_id]); await dbRun("REPLACE INTO special_cases (user_id, count) VALUES (?, ?)", [u.user_id, (sc ? sc.count : 0) + amount]); }
                    }
                    return await message.reply(`✅ Всем выдано по ${amount} ${caseType} кейс(ов)!`);
                }
                const { targetId } = await getTargetAndReason(message, 'выдать кейс');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя или 'all'.");
                if (caseType === 'зимний') await dbRun("UPDATE users SET winter_cases = COALESCE(winter_cases, 0) + ? WHERE user_id = ?", [amount, String(targetId)]);
                else { const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(targetId)]); await dbRun("REPLACE INTO special_cases (user_id, count) VALUES (?, ?)", [String(targetId), (sc ? sc.count : 0) + amount]); }
                return await message.reply(`✅ Игроку ${await getFullName(targetId)} выдано ${amount} ${caseType} кейс(ов)!`);
            }
            if (cmdWord === 'cl') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const targetQuery = parts.slice(1).join(' ').trim().toLowerCase();
                if (targetQuery === 'all') { await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, duel_wins = 0, bonus_count = 0, sim_card = NULL"); await dbRun("DELETE FROM chat_messages"); await dbRun("DELETE FROM businesses"); await dbRun("DELETE FROM properties"); return await message.reply("💥 СБРОС ВСЕХ ВЫПОЛНЕН!"); }
                const { targetId } = await getTargetAndReason(message, 'cl');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя или 'all'.");
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, duel_wins = 0, bonus_count = 0, sim_card = NULL WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(targetId)]); await dbRun("DELETE FROM properties WHERE owner_id = ?", [String(targetId)]); await dbRun("DELETE FROM chat_messages WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`💥 Сброс ${await getFullName(targetId)} выполнен!`);
            }
            if (cmdWord === 'снятьпред') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const { targetId } = await getTargetAndReason(message, 'снятьпред');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.");
                await dbRun("DELETE FROM warnings WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ С ${await getFullName(targetId)} сняты предупреждения.`);
            }
            if (cmdWord === 'объявление' || cmdWord === 'объявления' || cmdWord === 'объявлений') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const txt = text.replace(/^\/?(объявление|объявления|объявлений)\s*/i, '').trim();
                if (!txt) return await message.reply("❌ Введите текст.");
                const allUsers = await dbAll("SELECT user_id FROM users"); const allChats = await dbAll("SELECT DISTINCT peer_id FROM chat_messages WHERE peer_id > 2000000000");
                let sentCount = 0;
                for (const u of allUsers) { try { await vk.api.messages.send({ peer_id: u.user_id, message: `📢 ОБЪЯВЛЕНИЕ:\n${txt}`, random_id: Math.floor(Math.random() * 1000000000) }); sentCount++; } catch(e) {} }
                for (const c of allChats) { try { await vk.api.messages.send({ peer_id: c.peer_id, message: `📢 ОБЪЯВЛЕНИЕ:\n${txt}`, random_id: Math.floor(Math.random() * 1000000000) }); sentCount++; } catch(e) {} }
                return await message.reply(`✅ Доставлено: ${sentCount}`);
            }
            if (cmdWord === 'pr') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const { targetId } = await getTargetAndReason(message, 'pr');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.");
                const bal = await getBalance(targetId);
                return await message.reply(`💳 У ${await getFullName(targetId)}: ${formatShortMoney(bal)}$`);
            }
            if (cmdWord === 'заморозить') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const { targetId } = await getTargetAndReason(message, 'заморозить');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.");
                if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя себя.");
                await dbRun("REPLACE INTO frozen (user_id) VALUES (?)", [String(targetId)]);
                try { await vk.api.messages.send({ peer_id: targetId, message: "💀 Вы заморожены!", random_id: Math.floor(Math.random() * 1000000000) }); } catch(e) {}
                return await message.reply(`✅ ${await getFullName(targetId)} заморожен.`);
            }
            if (cmdWord === 'разморозить' || cmdWord === 'unfreeze') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const { targetId } = await getTargetAndReason(message, cmdWord);
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.");
                await dbRun("DELETE FROM frozen WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ ${await getFullName(targetId)} разморожен.`);
            }
            if (cmdWord === 'unmute' || cmdWord === 'размут') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /unmute @VK");
                const { targetId } = await getTargetAndReason(message, cmdWord);
                if (!targetId) return await message.reply("⚠️ Не найден.");
                const activeMute = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (!activeMute || Date.now() >= activeMute.mute_until) return await message.reply("❌ Нет активного мута.");
                await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (isRealChat) { try { await vk.api.messages.changeConversationMemberRestrictions({ group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'none', for: 0 }); } catch(e) {} }
                return await message.reply(`✅ С ${await getFullName(targetId)} снят мут.`);
            }
            if (cmdWord === 'unban' || cmdWord === 'разбан') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /unban @VK");
                const { targetId } = await getTargetAndReason(message, cmdWord);
                if (!targetId) return await message.reply("⚠️ Не найден.");
                let removed = false;
                const existingGlobal = await dbGet("SELECT user_id FROM blacklist WHERE user_id = ?", [String(targetId)]);
                if (existingGlobal) { await dbRun("DELETE FROM blacklist WHERE user_id = ?", [String(targetId)]); removed = true; }
                if (isRealChat) { const existingChat = await dbGet("SELECT user_id FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]); if (existingChat) { await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]); removed = true; } }
                if (!removed) return await message.reply("❌ Не в бан-листе.");
                return await message.reply(`✅ ${await getFullName(message.senderId)} разбанил ${await getFullName(targetId)}.`);
            }
            if (cmdWord === 'kl') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /kl @VK");
                const { targetId } = await getTargetAndReason(message, 'kl');
                if (!targetId) return await message.reply("⚠️ Не найден.");
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.");
                await dbRun("DELETE FROM properties WHERE owner_id = ?", [String(targetId)]);
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, duel_wins = 0, bonus_count = 0, reward_cars = '[]', last_bonus_date = NULL, bonus_streak = 0 WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`💥 ${await getFullName(targetId)} сброшен!`);
            }
            if (cmdWord === 'mute' || cmdWord === 'мут') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик' && userRole !== 'Модератор') return;
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /mute @VK [мин] [причина]");
                let targetId = null; let args = message.text.split(' ').slice(1);
                if (message.hasReplyMessage) { targetId = message.replyMessage.senderId; }
                else { const { targetId: tId } = await getTargetAndReason(message, 'mute'); targetId = tId; args.shift(); }
                if (!targetId) return await message.reply("⚠️ Не найден.");
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.");
                let muteMinutes = 10; let reason = "Причина не указана";
                if (args.length > 0) {
                    for (let i = 0; i < args.length; i++) { const t = parseInt(args[i]); if (!isNaN(t) && t > 0) { muteMinutes = t; args.splice(i, 1); break; } }
                    if (args.length > 0) reason = args.join(' ');
                }
                const existingMute = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (existingMute && Date.now() < existingMute.mute_until) return await message.reply("❌ Уже замучен.");
                const muteUntil = Date.now() + (muteMinutes * 60 * 1000);
                await dbRun("REPLACE INTO mutes (user_id, peer_id, mute_until, reason) VALUES (?, ?, ?, ?)", [String(targetId), String(peerId), muteUntil, reason]);
                if (isRealChat) { try { await vk.api.messages.changeConversationMemberRestrictions({ group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'ro', for: muteMinutes * 60 }); } catch(e) {} }
                return await message.reply(`🚫 ${await getFullName(targetId)} получил мут на ${muteMinutes} мин.\n📌 ${reason}`);
            }
            // /ban — кик только из ЭТОЙ беседы + запись в chat_bans (НЕ в blacklist!)
            if (cmdWord === 'бан' || cmdWord === 'ban') {
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 Формат: /ban @VK Причина");
                if (!isRealChat) return await message.reply("❌ Только в беседе.");
                const { targetId, reason } = await getTargetAndReason(message, cmdWord === 'бан' ? 'бан' : 'ban');
                if (!targetId) return await message.reply("⚠️ Не найден.");
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.");
                const existingBan = await dbGet("SELECT reason FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (existingBan) return await message.reply("❌ Уже забанен в этой беседе!");
                await dbRun("REPLACE INTO chat_bans (user_id, peer_id, reason, until) VALUES (?, ?, ?, 0)", [String(targetId), String(peerId), reason]);
                let kicked = false;
                for (let i = 0; i < 5; i++) {
                    try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); kicked = true; break; }
                    catch(e) { await new Promise(r => setTimeout(r, 1000)); }
                }
                if (kicked) {
                    try { await vk.api.messages.send({ peer_id: peerId, message: `🚫 ${await getFullName(targetId)} забанен в этой беседе.\nПричина: ${reason}`, random_id: 0, disable_mentions: 1 }); } catch(e) {}
                    return await message.reply(`✅ Игрок ${await getFullName(targetId)} забанен и исключён!`);
                }
                return await message.reply(`⚠️ Не удалось кикнуть (ВК не дал). Запись в базу создана.`);
            }
            if (cmdWord === 'logs') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const { targetId } = await getTargetAndReason(message, 'logs');
                if (!targetId) return await message.reply("⚠️ /logs @vk");
                const userInfo = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(targetId)]);
                const chatStats = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(targetId)]);
                let logText = `📋 Логи [id${targetId}|Игрок]:\nБаланс: ${userInfo ? userInfo.balance : 0}\nРепутация: ${userInfo ? userInfo.reputation : 0}\nСообщений в беседе: ${chatStats ? chatStats.count : 0}\nДата рег: ${userInfo ? userInfo.reg_date : '—'}\n`;
                const fileName = `logs_${targetId}_${Date.now()}.txt`; const filePath = path.join(DATA_DIR, fileName);
                fs.writeFileSync(filePath, logText);
                try {
                    const doc = await vk.upload.messageDocument({ peer_id: ADMIN_ID, source: { value: fs.createReadStream(filePath) } });
                    await vk.api.messages.send({ peer_id: ADMIN_ID, message: `Логи [id${targetId}|Игрок]:`, attachment: doc.toString(), random_id: 0 });
                    fs.unlinkSync(filePath);
                    return await message.reply("✅ Логи отправлены в ЛС.");
                } catch(e) { return await message.reply("❌ Ошибка отправки."); }
            }
            if (cmdWord === 'banlist') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                if (!isRealChat) return await message.reply("❌ Только в беседе.");
                const bans = await dbAll("SELECT user_id, reason FROM chat_bans WHERE peer_id = ?", [String(peerId)]);
                if (bans.length === 0) return await message.reply("✅ Нет банов в этой беседе.");
                let txt = `🚫 БАНЫ В ЭТОЙ БЕСЕДЕ\n`;
                for (const b of bans) txt += `▪️ [id${b.user_id}|Игрок] — ${b.reason}\n`;
                return await message.reply(txt);
            }
            if (cmdWord === 'чсблист') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const bans = await dbAll("SELECT user_id, reason, until FROM blacklist");
                if (bans.length === 0) return await message.reply("✅ ЧС пуст.");
                let txt = `😈 ЧС БОТА\n`;
                for (const b of bans) { const ts = b.until === 0 ? "Навсегда" : `До ${new Date(b.until).toLocaleDateString()}`; txt += `▪️ [id${b.user_id}|Игрок] — ${b.reason} (${ts})\n`; }
                return await message.reply(txt);
            }
            if (cmdWord === 'убрать') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const targetQuery = cleanText.replace('убрать', '').trim().toLowerCase();
                if (targetQuery === 'all' || targetQuery === 'все' || targetQuery === 'всем') { await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, duel_wins = 0, bonus_count = 0"); return await message.reply(`💥 Статы ВСЕХ игроков обнулены!`); }
                const { targetId } = await getTargetAndReason(message, 'убрать');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя или 'all'.");
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, duel_wins = 0, bonus_count = 0 WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`💥 Статы ${await getFullName(targetId)} обнулены!`);
            }
            if (cmdWord === 'kick') {
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /kick @VK Причина");
                const { targetId, reason } = await getTargetAndReason(message, 'kick');
                if (!targetId) return await message.reply("⚠️ Не найден.");
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.");
                if (!isRealChat) return await message.reply("❌ Только в беседе.");
                try { await vk.api.messages.removeChatUser({ chat_id: message.peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); return await message.reply(`${await getFullName(message.senderId)} исключил ${await getFullName(targetId)}. Причина: "${reason}"`); }
                catch (e) { return await message.reply(`⚠️ Пользователь не в беседе.`); }
            }
            if (cmdWord === 'чсб') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /чсб @VK [дней] Причина");
                const { targetId, reason } = await getTargetAndReason(message, 'чсб');
                if (!targetId) return await message.reply("⚠️ Не найден.");
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.");
                const existingBan = await dbGet("SELECT reason FROM blacklist WHERE user_id = ?", [String(targetId)]);
                if (existingBan) return await message.reply("❌ Уже в ЧС!");
                let days = 0; let finalReason = reason;
                const partsReason = reason.split(' ');
                if (partsReason.length > 1 && !isNaN(parseInt(partsReason[0]))) { days = parseInt(partsReason[0]); finalReason = partsReason.slice(1).join(' '); }
                if (!finalReason) finalReason = "Причина не указана";
                let until = days > 0 ? Date.now() + days * 86400000 : 0;
                await dbRun("REPLACE INTO blacklist (user_id, reason, until) VALUES (?, ?, ?)", [String(targetId), finalReason, until]);
                return await message.reply(`${await getFullName(message.senderId)} занёс в ЧС бота ${await getFullName(targetId)} ${days > 0 ? `на ${days} дн.` : 'навсегда'}.\nПричина: "${finalReason}"`);
            }
            if (cmdWord === 'разчсб') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const { targetId } = await getTargetAndReason(message, 'разчсб');
                if (!targetId) return await message.reply("⚠️ Не найден.");
                await dbRun("DELETE FROM blacklist WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ ${await getFullName(message.senderId)} разбанил ${await getFullName(targetId)} в ЧС.`);
            }
            if (cmdWord === 'выдать' && parts[1] !== 'кейс') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const args = message.text.split(' '); args.shift();
                let amount = 0; let remainingArgs = [];
                for (const arg of args) { const parsed = parseAmount(arg); if (parsed > 0 && parsed !== 'ALL') amount = parsed; else remainingArgs.push(arg); }
                if (amount <= 0) return await message.reply("❌ Укажите сумму.");
                const targetQuery = remainingArgs.join(' ').trim().toLowerCase();
                if (targetQuery === 'all' || targetQuery === 'все' || targetQuery === 'всем') { await dbRun("UPDATE users SET balance = balance + ?", [amount]); return await message.reply(`💰 Выдано всем по ${formatMoney(amount)}$!`); }
                let targetId = message.hasReplyMessage ? message.replyMessage.senderId : null;
                if (!targetId && targetQuery) {
                    const mentionMatch = targetQuery.match(/@([a-zA-Z0-9._]+)/i) || targetQuery.match(/\[id(\d+)\|/);
                    const urlMatch = targetQuery.match(/(?:https?:\/\/)?(?:vk\.com|vk\.ru)\/([a-zA-Z0-9._]+)/i);
                    if (mentionMatch) { if (mentionMatch[1].match(/^\d+$/)) targetId = parseInt(mentionMatch[1]); else { try { const res = await vk.api.utils.resolveScreenName({ screen_name: mentionMatch[1] }); if (res.type === 'user') targetId = res.object_id; } catch (e) {} } }
                    else if (urlMatch) { try { const res = await vk.api.utils.resolveScreenName({ screen_name: urlMatch[1] }); if (res.type === 'user') targetId = res.object_id; } catch (e) {} }
                }
                if (!targetId) return await message.reply("⚠️ Укажите пользователя или 'all'.");
                await updateBalance(targetId, amount);
                return await message.reply(`💰 Выдано ${formatMoney(amount)}$ — ${await getFullName(targetId)}!`);
            }
            if (cmdWord === 'обнулить') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                const args = message.text.split(' '); args.shift();
                const targetQuery = args.join(' ').trim().toLowerCase();
                if (targetQuery === 'all') { await dbRun("UPDATE users SET balance = 0"); await dbRun("UPDATE businesses SET balance = 0"); return await message.reply("💥 Балансы всех обнулены!"); }
                const { targetId } = await getTargetAndReason(message, 'обнулить');
                if (!targetId) return await message.reply("⚠️ Укажите 'all' или пользователя.");
                await dbRun("UPDATE users SET balance = 0 WHERE user_id = ?", [String(targetId)]); await dbRun("UPDATE businesses SET balance = 0 WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`💥 Баланс ${await getFullName(targetId)} обнулён!`);
            }
            if (cmdWord === 'cc') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                await dbRun("DELETE FROM promos");
                return await message.reply("✅ Промокоды удалены.");
            }
            if (cmdWord === 'создать') {
                if (userId !== ADMIN_ID && userRole !== 'Разработчик') return;
                if (parts.length === 4) { const amt = parseAmount(parts[2]); const lim = parseAmount(parts[3]); if (amt > 0 && lim > 0) { await dbRun("REPLACE INTO promos (code, amount, limit_count, used_by) VALUES (?, ?, ?, '')", [parts[1], amt, lim]); return await message.reply(`✅ Промокод \`${parts[1]}\` создан!`); } }
                return await message.reply("❌ Формат: /создать [код] [сумма] [лимит]");
            }
        }

        return;

    } catch (error) {
        console.error("ОШИБКА ПРИ ОБРАБОТКЕ:", error);
        try { await message.reply(`⚠️ Ошибка: ${error.message}`, { disable_mentions: 1 }); } catch (e) {}
    }
});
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

            if (!isAdmin && userId !== ADMIN_ID) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Вы не администратор беседы!' });
            }
            if (!botHasRights && userId !== ADMIN_ID) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ У бота нет прав администратора!' });
            }

            await safeAnswer({ type: 'show_snackbar', text: '✅ Бот успешно активирован!' });
            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: "Бот успешно активирован ✅ напишите /help чтобы ознакомиться со всеми командами!",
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
                // Открываем профиль через /профиль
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
            if (isLs) {
                return await vk.api.messages.send({ peer_id: peerId, message: "👋 Привет! Выбери действие:", keyboard: mainLsKb.toString(), random_id: 0 });
            }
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
            if (payload.section === 'games') msg = "🎮 Игры:\n/мины (ставка)\n/рулетка (цвет ставка)\n/краш (множитель ставка)\n/монетка (сторона ставка)\n/кубик (1-6 ставка)\n/стакан (1-3 ставка)\n/дрим (1-7 ставка)\n/автомат (ставка)\n/блэкджек (ставка)\n/фортуна";
            if (payload.section === 'eco') msg = "💼 Экономика:\n/работа\n/бизнесы\n/купитьбиз (название)\n/мойбизнес\n/вывести\n/слитьбиз\n/бонус\n/transfer (сумма) [ответом]\n/машины\n/купить машина (название)\n/sellcar (название/все)\n/sellmycar [№] [цена] (ответом)\n/купитьсим (4 цифры)\n/слитьсим\n/sellhome\n/sellgarage";
            if (payload.section === 'profile') msg = "👤 Профиль:\n/профиль\n/топ\n/rep + [ответом/@ник]\n/rep - [ответом/@ник]\n/premium\n/ping\n/chatid\n/id\n/rewards\n/мои тачки\n/моиномера";
            if (payload.section === 'reports') msg = "📩 Жалобы:\n/жалоба [причина] (ответом на сообщение)\n/report (текст)";
            if (payload.section === 'org') msg = "🏛️ Орг/Страны:\n/организации\n/страны\n/вступить (название)\n/покинуть страна\n/покинуть организация";
            if (payload.section === 'winter') msg = "❄️ ЗИМНИЙ ИВЕНТ ❄️\n\n🎁 Ивент:\n/event\n/открыть кейс зимний\n/открыть кейс особый\n/мои кейсы";
            if (payload.section === 'debts') msg = "💳 Долги:\n/датьдолг [дней] [сумма] (ответом)\n/вернутьдолг [сумма] (ответом)\n/моидолги\n/долги\n/правиладолг";
            if (payload.section === 'plates') msg = "🚘 Номера:\n/купитьномера [номер] (например х777ам 95) — 5.000.000$\n/надетьномера [машина] [номер]\n/снятьномера [номер]\n/моиномера";

            if (payload.section === 'houses') {
                let txt = "🏠 ДОМА\n──────────────\n";
                for (const [k, d] of Object.entries(PROPERTY_DATA)) {
                    const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'house'", [d.name]);
                    txt += `📍 ${d.name} (${c.c}/20) — ${formatMoney(d.housePrice)}$\n`;
                }
                msg = txt + "\n💡 Купить: /купить дом топ [№] [Локация]\n💡 Продать: /sellhome или /продать дом [сумма] (ответом)";
            }

            if (payload.section === 'garages') {
                let txt = "🏘️ ГАРАЖИ\n──────────────\n";
                for (const [k, d] of Object.entries(PROPERTY_DATA)) {
                    const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'garage'", [d.name]);
                    txt += `📍 ${d.name} (${c.c}/20) — ${formatMoney(d.garagePrice)}$\n`;
                }
                msg = txt + "\n💡 Купить: /купить гараж топ [№] [Локация]\n💡 Продать: /sellgarage или /продать гараж [сумма] (ответом)";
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

        // ================= МОИ ТАЧКИ (РЕДАКТИРОВАНИЕ ПРОФИЛЯ) =================
        if (payload.cmd === 'my_cars') {
            await safeAnswer();
            const u = await dbGet("SELECT cars, sim_card FROM users WHERE user_id = ?", [String(userId)]);
            const carsArr = JSON.parse(u?.cars || '[]');
            const backKb = Keyboard.builder().inline()
                .callbackButton({ label: '🔙 Назад в профиль', payload: { cmd: 'main_menu', action: 'profile' }, color: Keyboard.SECONDARY_COLOR });

            let txt = `🚗 АВТОПАРК ${await getFullName(userId)}\n──────────────\n📱 Ваш номер: ${u?.sim_card || 'Нет'}\n\n`;
            if (carsArr.length === 0) {
                txt += "🚫 У вас нет машин.";
            } else {
                const formattedCars = carsArr.map((c, i) => `${i+1}) ${c}`).join('\n');
                txt += `${formattedCars}\n\n📊 Всего машин: ${carsArr.length}/30`;
            }

            // Редактируем сообщение профиля, не отправляем новое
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

        // ================= ЖАЛОБЫ =================
        if (payload.cmd === 'complaint_take') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp || comp.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Жалоба уже рассмотрена или взята другим модератором.' });

            await dbRun("UPDATE complaints SET status = 'in_progress', reviewer_id = ? WHERE id = ?", [String(userId), payload.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Жалоба взята.' });

            const actionKb = getComplaintActionKb(payload.id);
            const roleRow = await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(userId)]);
            const modRole = roleRow ? roleRow.role : 'Модератор';
            try { await vk.api.messages.send({ peer_id: comp.chat_id, message: `⚖️ Жалоба №${payload.id} взята на рассмотрение ${modRole}ом ${await getFullName(userId)}.`, random_id: 0 }); } catch(e) {}

            const txt = `Вы взяли жалобу №${payload.id}.\n\nНарушитель: ${await getFullName(comp.target_id)}\nПричина: ${comp.reason}\nСодержимое: «${comp.content}»\n\nВыберите действие:`;
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: txt, keyboard: actionKb, random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: actionKb, conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'complaint_punish') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp || comp.status !== 'in_progress') return await safeAnswer({ type: 'show_snackbar', text: '❌ Жалоба не на рассмотрении.' });
            if (String(userId) !== comp.reviewer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Вы не брали эту жалобу.' });
            await safeAnswer();
            adminStates.set(userId, `complaint_punish_${payload.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `Введите команду наказания для нарушителя (без @ника).\n\nПример: /mute 30 2.4`, random_id: 0 });
        }

        if (payload.cmd === 'complaint_close_start') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp) return await safeAnswer({ type: 'show_snackbar', text: '❌ Жалоба не найдена.' });
            if (comp.status === 'closed' || comp.status === 'punished') return await safeAnswer({ type: 'show_snackbar', text: '❌ Жалоба уже закрыта.' });
            await safeAnswer();
            adminStates.set(userId, `complaint_close_reason_${payload.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Напишите причину закрытия жалобы №${payload.id}:`, random_id: 0 });
        }

        // ================= ТОРГОВЛЯ ДОМ/ГАРАЖ =================
        if (payload.cmd === 'trade_accept') {
            const trade = await dbGet("SELECT * FROM trades WHERE id = ?", [payload.trade_id]);
            if (!trade || trade.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Сделка уже неактуальна.' });
            if (String(userId) !== trade.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Это не ваше предложение.' });

            const buyerBal = await getBalance(userId);
            if (buyerBal < trade.price) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас недостаточно монеток!' });

            const prop = await dbGet("SELECT * FROM properties WHERE id = ? AND owner_id = ?", [trade.prop_id, trade.seller_id]);
            if (!prop) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недвижимость больше не у продавца.' });

            await updateBalance(userId, -trade.price);
            await updateBalance(trade.seller_id, trade.price);
            await dbRun("UPDATE properties SET owner_id = ? WHERE id = ?", [String(userId), prop.id]);
            await dbRun("UPDATE trades SET status = 'accepted' WHERE id = ?", [trade.id]);

            await safeAnswer({ type: 'show_snackbar', text: '✅ Вы купили недвижимость!' });
            try { await vk.api.messages.send({ peer_id: trade.seller_id, message: `✅ ${await getFullName(userId)} купил вашу недвижимость за ${formatMoney(trade.price)}$!`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Вы успешно купили ${trade.type === 'house' ? 'дом' : 'гараж'} за ${formatMoney(trade.price)}$!`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'trade_decline') {
            const trade = await dbGet("SELECT * FROM trades WHERE id = ?", [payload.trade_id]);
            if (!trade || trade.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Сделка уже неактуальна.' });
            if (String(userId) !== trade.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Это не ваше предложение.' });
            await dbRun("UPDATE trades SET status = 'declined' WHERE id = ?", [trade.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Вы отказались.' });
            try { await vk.api.messages.send({ peer_id: trade.seller_id, message: `❌ ${await getFullName(userId)} отказался покупать недвижимость.`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `❌ Вы отказались от покупки.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ================= ДОЛГИ (КНОПКИ) =================
        if (payload.cmd === 'debt_accept') {
            const debt = await dbGet("SELECT * FROM debts WHERE id = ?", [payload.debt_id]);
            if (!debt || debt.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Долг уже неактуален.' });
            if (String(userId) !== debt.borrower_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Это не вам предложили долг.' });

            const lenderBal = await getBalance(debt.lender_id);
            if (lenderBal < debt.amount) return await safeAnswer({ type: 'show_snackbar', text: '❌ У кредитора уже нет столько денег.' });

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
            if (!debt || debt.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Долг уже неактуален.' });
            if (String(userId) !== debt.borrower_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Это не вам предложили долг.' });
            await dbRun("UPDATE debts SET status = 'declined' WHERE id = ?", [debt.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Вы отказались.' });
            try { await vk.api.messages.send({ peer_id: debt.lender_id, message: `❌ ${await getFullName(userId)} отказался от долга.`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `❌ Вы отказались от долга.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ================= ПРОДАЖА МАШИНЫ =================
        if (payload.cmd === 'carsale_accept') {
            const sale = await dbGet("SELECT * FROM car_sales WHERE id = ?", [payload.sale_id]);
            if (!sale || sale.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Предложение уже неактуально.' });
            if (String(userId) !== sale.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Это не вам предложили машину.' });

            const buyerBal = await getBalance(userId);
            if (buyerBal < sale.price) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас недостаточно средств!' });

            const seller = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(sale.seller_id)]);
            let sellerCars = JSON.parse(seller.cars || '[]');
            if (sale.car_index >= sellerCars.length) return await safeAnswer({ type: 'show_snackbar', text: '❌ У продавца больше нет этой машины.' });

            const carName = sellerCars[sale.car_index];
            sellerCars.splice(sale.car_index, 1);

            const buyer = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
            let buyerCars = JSON.parse(buyer.cars || '[]');
            if (buyerCars.length >= 30) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас 30/30 машин, некуда ставить!' });

            buyerCars.push(carName);

            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(sellerCars), String(sale.seller_id)]);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(buyerCars), String(userId)]);
            await updateBalance(userId, -sale.price);
            await updateBalance(sale.seller_id, sale.price);
            await dbRun("UPDATE car_sales SET status = 'accepted' WHERE id = ?", [sale.id]);

            await safeAnswer({ type: 'show_snackbar', text: '✅ Вы купили машину!' });
            try { await vk.api.messages.send({ peer_id: sale.seller_id, message: `✅ ${await getFullName(userId)} купил у вас ${carName} за ${formatMoney(sale.price)}$!`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Вы успешно купили ${carName} за ${formatMoney(sale.price)}$!`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'carsale_decline') {
            const sale = await dbGet("SELECT * FROM car_sales WHERE id = ?", [payload.sale_id]);
            if (!sale || sale.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Предложение уже неактуально.' });
            if (String(userId) !== sale.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Это не вам предложили машину.' });
            await dbRun("UPDATE car_sales SET status = 'declined' WHERE id = ?", [sale.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Вы отказались.' });
            try { await vk.api.messages.send({ peer_id: sale.seller_id, message: `❌ ${await getFullName(userId)} отказался покупать машину.`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `❌ Вы отказались от покупки.`, keyboard: "", conversation_message_id: context.conversationMessageId });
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
                console.error("Ошибка топа:", err);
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
            await safeAnswer({ type: 'show_snackbar', text: `✅ Роль ${role} выдана!` });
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

        // ===== REPORT_SPAM (НОВЫЙ ТЕКСТ 1/3..3/3) =====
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
                // Уведомляем владельца с кнопкой "Выдать ЧС"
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

                // Игроку — сообщение в чат с кнопками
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
            return await vk.api.messages.edit({ peer_id: peerId, message: `🚫 Репорт отклонён как Спам.`, keyboard: "", conversation_message_id: context.conversationMessageId });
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
            if (!report || report.status === 'closed') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт закрыт.' });
            await dbRun("UPDATE reports SET status = 'closed', rate_reason = ? WHERE id = ?", [payload.reason, payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Жалоба отправлена.' });
            try { await vk.api.messages.send({ peer_id: ADMIN_ID, message: `⚠️ Плохая оценка репорта #${report.id}!\nИгрок: ${await getFullName(report.reporter_id)}\nПричина: ${payload.reason}`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `🙏 Спасибо за отзыв!\nЗафиксировано: ${payload.reason}.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'report_good_reason') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status === 'closed') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт закрыт.' });
            await dbRun("UPDATE reports SET status = 'closed', rate_reason = ? WHERE id = ?", [payload.reason, payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Спасибо за оценку!' });
            try { await vk.api.messages.send({ peer_id: ADMIN_ID, message: `🌟 Хорошая оценка репорта #${report.id}!\nИгрок: ${await getFullName(report.reporter_id)}\nПлюс: ${payload.reason}`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Спасибо! Репорт закрыт.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'report_close') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка.' });
            await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Репорт закрыт.' });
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
            if (!biz || biz.level >= 5) return await safeAnswer({ type: 'show_snackbar', text: '❌ Макс уровень или нет бизнеса.' });
            const cost = biz.level * 5000000;
            if (await getBalance(userId) < cost) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно монеток' });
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

// ===== СИСТЕМА ПРИГЛАШЕНИЙ И ПРОВЕРКА БАНОВ =====
vk.updates.on('chat_invite_user', async (context) => {
    if (context.memberId > 0) {
        // 1. ГЛОБАЛЬНЫЙ БАН (gban) — кик из всех бесед через blacklist НЕ используется; используем chat_bans с until=0 для всех
        // Но для гбана мы пишем в chat_bans по каждому peer_id, поэтому проверка та же что и для /ban.
        // А для ЧС бота (blacklist) — блокируем использование бота, но не кикаем из бесед.

        // 2. БАН В БЕСЕДЕ (ban или gban) — chat_bans
        const chatBan = await dbGet("SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
        if (chatBan) {
            if (chatBan.until !== 0 && Date.now() > chatBan.until) {
                await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
            } else {
                try {
                    await vk.api.messages.send({
                        peer_id: context.peerId,
                        message: `🚫 Пользователь ${await getFullName(context.memberId)} находится в блокировке в данной беседе.\nПричина: ${chatBan.reason}`,
                        random_id: 0,
                        disable_mentions: 1
                    });
                } catch(e) {}

                for (let i = 0; i < 5; i++) {
                    await new Promise(r => setTimeout(r, 1000));
                    try {
                        await vk.api.messages.removeChatUser({ chat_id: context.peerId - 2000000000, user_id: context.memberId, group_id: GROUP_ID });
                        break;
                    } catch(e) { console.log(`Кик ${i+1} (ban) не удался:`, e.message); }
                }
                return;
            }
        }

        // 3. Система приглашений
        try {
            const members = await vk.api.messages.getConversationMembers({ peer_id: context.peerId });
            const invitedMember = members.items.find(m => m.member_id == context.memberId);
            if (invitedMember && invitedMember.invited_by > 0) {
                const inviterId = invitedMember.invited_by;
                if (inviterId !== ADMIN_ID) {
                    await dbRun("UPDATE users SET invites = COALESCE(invites, 0) + 1 WHERE user_id = ?", [String(inviterId)]);
                    try { await vk.api.messages.send({ peer_id: inviterId, message: `👋 Вы пригласили нового участника! Ваш прогресс приглашений для Премиума увеличен.`, random_id: 0 }); } catch(e) {}
                }
            }
        } catch(e) {}
    }

    // Приветствие бота, когда его добавляют в беседу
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
