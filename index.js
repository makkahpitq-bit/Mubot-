const { VK, Keyboard } = require('vk-io');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');
const Jimp = require('jimp');

console.log("ВЕРСИЯ NODE.JS:", process.version);

const TOKEN = "vk1.a.AP1n2HYshIvxjIs4zgHk-8D9YhA5TfocGLGiegFtOPtiBsDsxtU2RY_4muinefxI4qPxKyUB-WaLyKE1BrqAYzPWmxWEBPCvmEoF4AESV9yVn1QOr_OglVaHUxk9ndwasEkxw7lZhl2POVPxMwY20-YsY1OKffhMa62Wn-lv-BoGsG9YmZE6CisTD2_AdJ4FniwDIIQsLajcxjzxW2U3S8YdITWeuQ2GKNmb1657HM0";
const GROUP_ID = 243089386;
const ADMIN_ID = 200005093141;
const BOT_LS_LINK = `https://vk.com/gim${GROUP_ID}?sel=-${GROUP_ID}`;
const DEFAULT_PROFILE_PHOTO = 'https://sun9-40.userapi.com/s/v1/ig2/NjVI-oWypORWXWSX6D7p537O9zXty6K8h4nYerGEy0bZTHcpbvFY_V1nCbVaWBtfVcte4MHBhJWG5Cbb-b5KaM3o.jpg?quality=95&as=32x22,48x34,72x50,108x76,160x112,240x168,277x194&from=bu&cs=277x0';
const ROULETTE_PHOTOS = ['https://sun9-63.userapi.com/s/v1/ig2/to7LopyEWd8Z1KvH7SUG3N1JPeHQpK4NRx_h7wJHnKvpiFbzpGm7k6274tKqxtJkLpU035GKCJTtL9CnOtB5OcM9.jpg?quality=95&as=32x18,48x27,72x40,108x61,160x90,240x135,360x202,480x270,540x304,640x360,720x405,1080x607,1280x720,1440x810,2208x1242&from=bu&cs=2208x0'];

const vk = new VK({ token: TOKEN, apiVersion: '5.199', pollingGroupId: GROUP_ID });
const DATA_DIR = './data';
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
const db = new sqlite3.Database(path.join(DATA_DIR, 'game.db'));

const dbRun = (q, p = []) => new Promise((res, rej) => db.run(q, p, function(e) { e ? rej(e) : res(this); }));
const dbGet = (q, p = []) => new Promise((res, rej) => db.get(q, p, (e, r) => e ? rej(e) : res(r)));
const dbAll = (q, p = []) => new Promise((res, rej) => db.all(q, p, (e, r) => e ? rej(e) : res(r)));

const adminStates = new Map();
const chsbNotifyCache = new Map();
const userNameCache = new Map();
const pendingCarSells = new Map();
const bidStates = new Map();
let pendingCarSellId = 1;

// АВТОСАЛОН
const CAR_LOW = [
    { name: 'ZAZ 968', price: 20000, speed: 118 },{ name: 'VAZ 1111 (Ока)', price: 30000, speed: 120 },
    { name: 'VAZ 2101', price: 60000, speed: 142 },{ name: 'GAZ Volga 2410', price: 80000, speed: 170 },
    { name: 'VAZ 2106', price: 83000, speed: 160 },{ name: 'Volkswagen Golf GTI', price: 2140000, speed: 197 },
    { name: 'VAZ 2107', price: 150000, speed: 158 },{ name: 'VAZ 21099', price: 150000, speed: 165 },
    { name: 'VAZ 2108', price: 170000, speed: 160 },{ name: 'VAZ 2109', price: 180000, speed: 162 },
    { name: 'VAZ 2110', price: 190000, speed: 160 },{ name: 'VAZ 2114', price: 195000, speed: 160 },
    { name: 'VAZ 2111', price: 200000, speed: 175 },{ name: 'VAZ 2112', price: 200000, speed: 160 },
    { name: 'VAZ 2115', price: 210000, speed: 160 },{ name: 'Volvo 242DL', price: 250000, speed: 176 },
    { name: 'VAZ 2170 (Приора)', price: 300000, speed: 183 },{ name: 'BMW M3 E30', price: 300000, speed: 239 },
    { name: 'Niva Urban', price: 350000, speed: 140 },{ name: 'UAZ Hunter', price: 360000, speed: 140 },
    { name: 'Lada Granta', price: 370000, speed: 176 },{ name: 'Mazda Sedan 3', price: 380000, speed: 218 },
    { name: 'Toyota Mark II', price: 420000, speed: 223 },{ name: 'Mercedes-Benz W124', price: 440000, speed: 188 },
    { name: 'Jeep Grand Cherokee', price: 450000, speed: 185 },{ name: 'Audi 100 C4', price: 520000, speed: 195 },
    { name: 'BMW M3 E36', price: 600000, speed: 235 },{ name: 'ЛуАЗ 969', price: 600000, speed: 115 },
    { name: 'Lada Vesta Sedan', price: 700000, speed: 198 },{ name: 'Mercedes-Benz E420 W210', price: 700000, speed: 225 },
    { name: 'Audi A6 C5', price: 1000000, speed: 215 }
];
const CAR_MEDIUM = [
    { name: 'BMW M5 E34', price: 600000, speed: 235 },{ name: 'NISSAN SKYLINE R34', price: 680000, speed: 250 },
    { name: 'LADA VESTA SW CROSS', price: 700000, speed: 190 },{ name: 'RENAULT LOGAN', price: 715000, speed: 175 },
    { name: 'AUDI A4', price: 750000, speed: 210 },{ name: 'KIA RIO', price: 800000, speed: 190 },
    { name: 'BMW M5 E39', price: 800000, speed: 250 },{ name: 'HYUNDAI SOLARIS 2021', price: 830000, speed: 193 },
    { name: 'VOLKSWAGEN POLO', price: 850000, speed: 190 },{ name: 'SKODA RAPID 2020', price: 870000, speed: 195 },
    { name: 'MERCEDES-BENZ S600 W140', price: 900000, speed: 250 },{ name: 'FORD FOCUS 3 SEDAN', price: 930000, speed: 200 },
    { name: 'BMW 7-SERIES E38', price: 950000, speed: 250 },{ name: 'BMW M3 E46', price: 1050000, speed: 250 },
    { name: 'ACURA TSX', price: 1150000, speed: 240 },{ name: 'UAZ PATRIOT', price: 1200000, speed: 150 },
    { name: 'UAZ PATRIOT PICKUP', price: 1250000, speed: 150 },{ name: 'VOLKSWAGEN GOLF GTI', price: 1400000, speed: 250 },
    { name: 'TOYOTA CHASER TOURER V 100', price: 1400000, speed: 250 },{ name: 'BMW X5 E53', price: 1500000, speed: 230 },
    { name: 'TOYOTA PRIUS 2018', price: 1500000, speed: 180 },{ name: 'TOYOTA CAMRY XV55', price: 1600000, speed: 210 },
    { name: 'NISSAN QASHQAI', price: 1600000, speed: 200 },{ name: 'NISSAN SILVIA S15', price: 1700000, speed: 250 },
    { name: 'FORD FOCUS RS', price: 1800000, speed: 250 },{ name: 'MITSUBISHI LANCER EVO X', price: 2000000, speed: 250 },
    { name: 'BMW M5 E60', price: 2100000, speed: 250 },{ name: 'SUBARU WRX STI', price: 2200000, speed: 250 },
    { name: 'GEELY EMGRAND 7', price: 2200000, speed: 190 },{ name: 'TOYOTA CAMRY 3.5', price: 2400000, speed: 230 },
    { name: 'KIA K5', price: 2500000, speed: 210 },{ name: 'SKODA OCTAVIA A7', price: 2500000, speed: 220 },
    { name: 'FORD MUSTANG GT', price: 2600000, speed: 250 },{ name: 'TOYOTA SUPRA A80', price: 2700000, speed: 250 },
    { name: 'MERCEDES-BENZ A45 AMG', price: 2800000, speed: 250 },{ name: 'MINI COOPER', price: 2850000, speed: 220 },
    { name: 'VOLKSWAGEN PASSAT 2021', price: 2900000, speed: 230 },{ name: 'ALFA ROMEO GIULIA', price: 3000000, speed: 240 },
    { name: 'SUBARU LEVORG', price: 3000000, speed: 230 },{ name: 'BMW X5M E70', price: 3200000, speed: 250 },
    { name: 'INFINITI Q60S', price: 3200000, speed: 250 },{ name: 'LAND ROVER RANGE ROVER III', price: 3200000, speed: 220 },
    { name: 'LEXUS RC F', price: 3400000, speed: 270 },{ name: 'VOLVO V60', price: 3500000, speed: 230 },
    { name: 'INFINITI FX50S', price: 3700000, speed: 250 },{ name: 'XPENG P7', price: 4000000, speed: 200 },
    { name: 'NISSAN PATHFINDER 2022', price: 4200000, speed: 210 }
];
const CAR_HIGH = [
    { name: 'BMW M5 F90', price: 9500000, speed: 250 },{ name: 'AUDI RS7 SPORTBACK', price: 9500000, speed: 250 },
    { name: 'RANGE ROVER SVR', price: 10000000, speed: 280 },{ name: 'AUDI RS6 C7 RESTYLING', price: 10000000, speed: 250 },
    { name: 'MERCEDES-BENZ G63 AMG W463A', price: 10500000, speed: 220 },{ name: 'PORSCHE PANAMERA TURBO S', price: 11000000, speed: 250 },
    { name: 'BMW X6M F96', price: 11500000, speed: 250 },{ name: 'MERCEDES-AMG GT 63 S', price: 12000000, speed: 250 },
    { name: 'AUDI RS Q8', price: 12500000, speed: 250 },{ name: 'BMW M8 COMPETITION', price: 13000000, speed: 250 },
    { name: 'MERCEDES-BENZ S-CLASS W223', price: 13500000, speed: 250 },{ name: 'PORSCHE CAYENNE TURBO GT', price: 14000000, speed: 250 },
    { name: 'BMW XM', price: 14500000, speed: 250 },{ name: 'MERCEDES-BENZ GLS 63 AMG', price: 15000000, speed: 250 },
    { name: 'AUDI RS e-tron GT', price: 15500000, speed: 250 },{ name: 'BMW iX M60', price: 16000000, speed: 250 },
    { name: 'MERCEDES-BENZ EQS AMG', price: 16500000, speed: 250 },{ name: 'PORSCHE TAYCAN TURBO S', price: 17000000, speed: 260 },
    { name: 'AUDI RS 7 SPORTBACK 2024', price: 17500000, speed: 250 },{ name: 'BMW M5 CS', price: 18000000, speed: 250 },
    { name: 'MERCEDES-AMG SL 63', price: 18500000, speed: 250 },{ name: 'PORSCHE 911 TURBO S', price: 19000000, speed: 250 },
    { name: 'BMW M4 CSL', price: 19500000, speed: 250 },{ name: 'AUDI RS 6 AVANT 2024', price: 20000000, speed: 250 },
    { name: 'MERCEDES-BENZ G63 AMG 4x4²', price: 25000000, speed: 220 },{ name: 'BMW X7 M60i', price: 22000000, speed: 250 },
    { name: 'PORSCHE CAYENNE COUPE TURBO', price: 21000000, speed: 250 },{ name: 'AUDI Q8 V12 TDI', price: 23000000, speed: 250 },
    { name: 'MERCEDES-BENZ MAYBACH S680', price: 24000000, speed: 250 },{ name: 'BMW ALPINA XB7', price: 26000000, speed: 250 },
    { name: 'PORSCHE PANAMERA GTS', price: 27000000, speed: 250 },{ name: 'AUDI RS Q8 2024', price: 28000000, speed: 250 },
    { name: 'MERCEDES-AMG ONE', price: 30000000, speed: 350 },{ name: 'BMW M8 GRAN COUPE', price: 29000000, speed: 250 }
];
function getCarClass(n) { const lc = n.toLowerCase(); if (CAR_LOW.find(c => c.name.toLowerCase() === lc)) return 'low'; if (CAR_MEDIUM.find(c => c.name.toLowerCase() === lc)) return 'medium'; if (CAR_HIGH.find(c => c.name.toLowerCase() === lc)) return 'high'; return 'unknown'; }
function getCarGosPrice(n) {
    const clean = n.replace(/\s*\[.*?\]\s*$/, '').trim();
    const cls = getCarClass(clean);
    if (cls === 'low') return Math.floor(Math.random() * 400000) + 100000;
    if (cls === 'medium') return Math.floor(Math.random() * 1200000) + 800000;
    if (cls === 'high') return Math.floor(Math.random() * 15000000) + 5000000;
    const sp = { 'Gelik 63': 5000000, 'Gelik 65': 2500000, 'Grabus Mercedes Benz': 10000000, 'Rols': 15000000, 'BMW M5 F90 (ДПС)': 50000000, 'Bugatti Veyron': 100000000, 'Bugatti Chiron': 120000000, 'BMW M5 f10': 4000000, 'Maklaren': 7500000, 'BMW f7': 10000000, 'BMW f6': 4500000, 'Mercedes Benz': 3000000, 'Lada priora': 450000, 'Grant': 500000 };
    return sp[clean] || 50000000;
}
const BUSINESS_TYPES = {
    'ларек': { name: '🏪 Ларёк', price: 500000, incomePerDay: 300000, maxSlotsPerLocation: 10, canMultipleLocations: true, locations: ['Арзамас', 'Нижегородская', 'Бусаев', 'Егоровка', 'Рублевка'] },
    '24/7': { name: '🏬 24/7', price: 5000000, incomePerDay: 1000000, maxSlotsPerLocation: 10, canMultipleLocations: false },
    'азс': { name: '⛽ АЗС', price: 15000000, incomePerDay: 3000000, maxSlotsPerLocation: 10, canMultipleLocations: false },
    'казино': { name: '🎰 Казино', price: 100000000, incomePerDay: 150000000, maxSlotsPerLocation: 1, canMultipleLocations: false },
    'сто': { name: '🔧 СТО', price: 80000000, incomePerDay: 100000000, maxSlotsPerLocation: 1, canMultipleLocations: false },
    'техцентр': { name: '🛠️ Технический центр', price: 70000000, incomePerDay: 70000000, maxSlotsPerLocation: 1, canMultipleLocations: false }
};
const PAY_PER_DAY = 15000;
const PROPERTY_DATA = {
    'нижегородская': { name: 'Нижегородская', housePrice: 5000000, garagePrice: 1000000 },
    'рублевка': { name: 'Рублевка', housePrice: 25000000, garagePrice: 5000000 },
    'егоровка': { name: 'Егоровка', housePrice: 50000000, garagePrice: 10000000 },
    'гарель': { name: 'Гарель', housePrice: 100000000, garagePrice: 20000000 }
};
const SPECIAL_CASE_CARS = [
    { name: 'Gelik 63', sell: 5000000 },{ name: 'Gelik 65', sell: 2500000 },{ name: 'Grabus Mercedes Benz', sell: 10000000 },
    { name: 'Rols', sell: 15000000 },{ name: 'BMW M5 F90 (ДПС)', sell: 50000000 },{ name: 'BMW M5 F90', sell: 6000000 },
    { name: 'Bugatti Veyron', sell: 100000000 },{ name: 'Bugatti Chiron', sell: 120000000 },{ name: 'BMW M5 f10', sell: 4000000 },
    { name: 'Maklaren', sell: 7500000 },{ name: 'BMW f7', sell: 10000000 },{ name: 'BMW f6', sell: 4500000 },{ name: 'Mercedes Benz', sell: 3000000 }
];
const WINTER_CASE_PRIZES = [
    { type: 'money', val: 50000000, text: '50кк' },{ type: 'money', val: 100000000, text: '100кк' },
    { type: 'premium', val: 7, text: 'Премиум 7 дней' },{ type: 'rep', val: 30, text: '30 репутации' },
    { type: 'level', val: 100, text: '100 уровень' },{ type: 'car', val: 'Lada priora', text: 'Lada priora (госс 450к)' },
    { type: 'car', val: 'Grant', text: 'Grant (госс 500к)' },{ type: 'level', val: 50, text: '50 уровень' },
    { type: 'money', val: 200000000, text: '200кк' },{ type: 'money', val: 20000000, text: '20кк' }
];
const FORTUNE_PRIZES = [
    { type: 'money', val: 1000000, text: '1кк' },{ type: 'money', val: 2000000, text: '2кк' },
    { type: 'money', val: 3000000, text: '3кк' },{ type: 'xp', val: 500, text: '500 опыта' },
    { type: 'level', val: 5, text: '5 лвл' },{ type: 'level', val: 10, text: '10 лвл' }
];

async function initDB() {
    await dbRun("CREATE TABLE IF NOT EXISTS users (user_id TEXT PRIMARY KEY, balance INTEGER DEFAULT 1000, reputation INTEGER DEFAULT 0, xp INTEGER DEFAULT 0, level INTEGER DEFAULT 1, reg_date TEXT, bonus_count INTEGER DEFAULT 0, premium_until INTEGER DEFAULT 0, org TEXT, country TEXT, cars TEXT DEFAULT '[]', reward_cars TEXT DEFAULT '[]', last_bonus_date TEXT, bonus_streak INTEGER DEFAULT 0, sim_card TEXT, winter_cases INTEGER DEFAULT 0, invites INTEGER DEFAULT 0, last_reward INTEGER DEFAULT 0, ls_visited INTEGER DEFAULT 0, home_paid_until INTEGER DEFAULT 0, garage_paid_until INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS promos (code TEXT PRIMARY KEY, amount INTEGER, limit_count INTEGER, used_by TEXT DEFAULT '')");
    await dbRun("CREATE TABLE IF NOT EXISTS blacklist (user_id TEXT PRIMARY KEY, reason TEXT, until INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS chat_bans (user_id TEXT, peer_id TEXT, reason TEXT, until INTEGER DEFAULT 0, PRIMARY KEY (user_id, peer_id))");
    await dbRun("CREATE TABLE IF NOT EXISTS mutes (user_id TEXT, peer_id TEXT, mute_until INTEGER, reason TEXT, PRIMARY KEY (user_id, peer_id))");
    await dbRun("CREATE TABLE IF NOT EXISTS frozen (user_id TEXT PRIMARY KEY)");
    await dbRun("CREATE TABLE IF NOT EXISTS chat_messages (peer_id TEXT, user_id TEXT, count INTEGER DEFAULT 0, PRIMARY KEY (peer_id, user_id))");
    await dbRun("CREATE TABLE IF NOT EXISTS businesses (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, biz_name TEXT, biz_type TEXT, location TEXT, level INTEGER DEFAULT 1, balance INTEGER DEFAULT 0, last_income INTEGER, last_withdraw INTEGER DEFAULT 0, paid_until INTEGER DEFAULT 0, created_at INTEGER DEFAULT 0)");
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
    await dbRun("CREATE TABLE IF NOT EXISTS trades (id INTEGER PRIMARY KEY AUTOINCREMENT, seller_id TEXT, buyer_id TEXT, type TEXT, prop_id INTEGER, price INTEGER, status TEXT DEFAULT 'pending')");
    await dbRun("CREATE TABLE IF NOT EXISTS games (game_id TEXT PRIMARY KEY, user_id TEXT, bet INTEGER, mines TEXT, opened TEXT, multiplier REAL, msg_id TEXT, start_time INTEGER)");
    await dbRun("CREATE TABLE IF NOT EXISTS work_cd (user_id TEXT PRIMARY KEY, count INTEGER, last_reset INTEGER)");
    await dbRun("CREATE TABLE IF NOT EXISTS fortune_cd (user_id TEXT PRIMARY KEY, last_used INTEGER)");
    await dbRun("CREATE TABLE IF NOT EXISTS sim_cards (number TEXT PRIMARY KEY, owner_id TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS license_plates (plate TEXT PRIMARY KEY, owner_id TEXT)");
    await dbRun("CREATE TABLE IF NOT EXISTS debts (id INTEGER PRIMARY KEY AUTOINCREMENT, lender_id TEXT, borrower_id TEXT, amount INTEGER, due_date INTEGER, status TEXT DEFAULT 'pending')");
    await dbRun("CREATE TABLE IF NOT EXISTS car_sales (id INTEGER PRIMARY KEY AUTOINCREMENT, seller_id TEXT, buyer_id TEXT, car_index INTEGER, price INTEGER, status TEXT DEFAULT 'pending')");
    await dbRun("CREATE TABLE IF NOT EXISTS auction_items (id INTEGER PRIMARY KEY AUTOINCREMENT, seller_id TEXT, item_type TEXT, item_name TEXT, start_price INTEGER, current_price INTEGER, current_bidder TEXT, created_at INTEGER, ends_at INTEGER, status TEXT DEFAULT 'active')");
    await dbRun("CREATE TABLE IF NOT EXISTS auction_bids (id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER, bidder_id TEXT, amount INTEGER, created_at INTEGER)");

    try {
        const cols = await dbAll("PRAGMA table_info(businesses)");
        const hasId = cols.some(c => c.name === 'id');
        if (!hasId) {
            await dbRun("ALTER TABLE businesses RENAME TO businesses_old");
            await dbRun("CREATE TABLE businesses (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, biz_name TEXT, biz_type TEXT, location TEXT, level INTEGER DEFAULT 1, balance INTEGER DEFAULT 0, last_income INTEGER, last_withdraw INTEGER DEFAULT 0, paid_until INTEGER DEFAULT 0, created_at INTEGER DEFAULT 0)");
            try { await dbRun("INSERT INTO businesses (user_id, biz_name, level, balance, last_income, last_withdraw) SELECT user_id, biz_name, level, balance, last_income, last_withdraw FROM businesses_old"); } catch(e) {}
            await dbRun("DROP TABLE businesses_old");
        }
    } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN ls_visited INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN home_paid_until INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN garage_paid_until INTEGER DEFAULT 0"); } catch(e) {}

    await dbRun("INSERT OR IGNORE INTO countries (name) VALUES ('Россия')");
    await dbRun("INSERT OR IGNORE INTO countries (name) VALUES ('Чечня')");
    await dbRun("INSERT OR IGNORE INTO orgs (name, max_slots) VALUES ('ФСБ', 10)");
    await dbRun("INSERT OR IGNORE INTO orgs (name, max_slots) VALUES ('УМВД', 10)");
    await dbRun("INSERT OR IGNORE INTO orgs (name, max_slots) VALUES ('Армия', 5)");
    await dbRun("INSERT OR IGNORE INTO orgs (name, max_slots) VALUES ('Правительство', 3)");
    console.log("БД ГОТОВА");
}
initDB();

function parseAmount(str) {
    if (!str) return 0;
    str = String(str).toLowerCase().replace(/\s/g, '');
    if (str.endsWith('всё') || str.endsWith('все') || str.endsWith('вб')) return 'ALL';
    let mult = 1;
    if (str.endsWith('кккк')) { mult = 1e12; str = str.slice(0, -4); }
    else if (str.endsWith('ккк')) { mult = 1e9; str = str.slice(0, -3); }
    else if (str.endsWith('кк')) { mult = 1e6; str = str.slice(0, -2); }
    else if (str.endsWith('к')) { mult = 1000; str = str.slice(0, -1); }
    else if (str.endsWith('м')) { mult = 1e6; str = str.slice(0, -1); }
    const num = parseFloat(str.replace(',', '.'));
    if (isNaN(num)) return 0;
    return Math.floor(num * mult);
}
function formatShortMoney(num) { if (num >= 1e12) return (num/1e12).toFixed(2).replace(/\.00$/,'')+'кккк'; if (num >= 1e9) return (num/1e9).toFixed(2).replace(/\.00$/,'')+'ккк'; if (num >= 1e6) return (num/1e6).toFixed(2).replace(/\.00$/,'')+'кк'; if (num >= 1000) return (num/1000).toFixed(2).replace(/\.00$/,'')+'к'; return num.toString(); }
async function getBalance(userId) { const row = await dbGet("SELECT balance FROM users WHERE user_id = ?", [String(userId)]); if (!row) { await dbRun("INSERT INTO users (user_id, balance, reg_date) VALUES (?, 1000, ?)", [String(userId), new Date().toLocaleDateString('ru-RU')]); return 1000; } return Number(row.balance) || 0; }
async function updateBalance(userId, amount) { const bal = await getBalance(userId); let nb = Math.floor(Number(bal) + Number(amount)); if (nb < 0) nb = 0; await dbRun("UPDATE users SET balance = ? WHERE user_id = ?", [nb, String(userId)]); }
async function getReputation(userId) { const r = await dbGet("SELECT reputation FROM users WHERE user_id = ?", [String(userId)]); return r ? (Number(r.reputation) || 0) : 0; }
async function updateReputation(userId, amount) { const r = await getReputation(userId); await dbRun("UPDATE users SET reputation = ? WHERE user_id = ?", [r + amount, String(userId)]); }
async function getFullName(userId) { if (userNameCache.has(String(userId))) { const c = userNameCache.get(String(userId)); if (Date.now() - c.time < 3600000) return c.name; } try { const [u] = await vk.api.users.get({ user_ids: userId }); const name = `[id${userId}|${u.first_name} ${u.last_name || ''}]`; userNameCache.set(String(userId), { name, time: Date.now() }); return name; } catch { return `[id${userId}|Игрок]`; } }
function formatMoney(n) { return Number(n || 0).toLocaleString('ru-RU'); }
function formatTimeLeft(ms) { if (ms < 0) ms = 0; const s = Math.floor(ms/1000); return `${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor((s%3600)/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; }
function getBizType(b) { if (b.biz_type && BUSINESS_TYPES[b.biz_type]) return b.biz_type; const bn = (b.biz_name || '').toLowerCase(); if (bn.includes('шаурм') || bn.includes('кафе') || bn.includes('game')) return 'ларек'; if (bn.includes('пятёроч') || bn.includes('24/7')) return '24/7'; if (bn.includes('казино')) return 'казино'; if (bn.includes('азс')) return 'азс'; if (bn.includes('транспорт') || bn.includes('строитель')) return 'техцентр'; return 'ларек'; }
function getBizInfo(b) { const t = getBizType(b); const bt = BUSINESS_TYPES[t] || { name: '🏢 Бизнес', incomePerDay: 300000, price: 500000 }; return { type: t, data: bt }; }
async function getTargetAndReason(message, cmdName) {
    let targetId = null; let text = message.text || ''; let reason = text.replace(new RegExp(`^\\/?${cmdName}\\s*`, 'i'), '');
    if (message.hasReplyMessage) targetId = message.replyMessage.senderId;
    else {
        const im = reason.match(/\[id(\d+)\|[^\]]+\]/i); if (im) { targetId = parseInt(im[1]); reason = reason.replace(im[0], ''); }
        else { const mm = reason.match(/@([a-zA-Z0-9._]+)/i); if (mm) { try { const r = await vk.api.utils.resolveScreenName({ screen_name: mm[1] }); if (r.type === 'user') targetId = r.object_id; } catch(e) {} reason = reason.replace(mm[0], ''); } }
    }
    reason = reason.replace(/[\[\]]/g, '').replace(/"/g, '').trim(); if (!reason) reason = "Без указания причины";
    return { targetId, reason };
}
async function resolveUserFromMessage(message, textAfterCmd) {
    if (message.hasReplyMessage) return message.replyMessage.senderId;
    const im = textAfterCmd.match(/\[id(\d+)\|/i); if (im) return parseInt(im[1]);
    const mm = textAfterCmd.match(/@([a-zA-Z0-9._]+)/i);
    if (mm) { try { const r = await vk.api.utils.resolveScreenName({ screen_name: mm[1] }); if (r.type === 'user') return r.object_id; } catch(e) {} }
    return null;
}
async function addXP(userId, amount) { const u = await dbGet("SELECT xp, level FROM users WHERE user_id = ?", [String(userId)]); if (!u) return; let xp = (u.xp || 0) + amount; let lvl = u.level || 1; while (xp >= 2000) { xp -= 2000; lvl++; } await dbRun("UPDATE users SET xp = ?, level = ? WHERE user_id = ?", [xp, lvl, String(userId)]); }

async function generateProfileImage(userId) {
    try {
        const [u] = await vk.api.users.get({ user_ids: userId, fields: 'photo_200' });
        const nameText = `${u.first_name} ${u.last_name || ''}`.trim();
        const avatar = await Jimp.read(u.photo_200 || DEFAULT_PROFILE_PHOTO); avatar.cover(400, 400);
        const canvas = new Jimp(400, 450, 0x101010FF); canvas.composite(avatar, 0, 0);
        const banner = new Jimp(400, 50, 0x000000B0); canvas.composite(banner, 0, 400);
        try { const f = await Jimp.loadFont(Jimp.FONT_SANS_32_WHITE); canvas.print(f, 0, 405, { text: nameText, alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER, alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE }, 400, 40); } catch(e) {}
        return await canvas.getBufferAsync(Jimp.MIME_PNG);
    } catch(e) { return null; }
}
async function generateRouletteImage(number, color) {
    try {
        const img = await Jimp.read(ROULETTE_PHOTOS[0]);
        let bar = 0xD32F2FFF; if (color === 'black') bar = 0x212121FF; if (color === 'green') bar = 0x388E3CFF;
        const c = new Jimp(img.bitmap.width, 200, bar);
        try { const f = await Jimp.loadFont(Jimp.FONT_SANS_128_WHITE); c.print(f, 0, 20, { text: String(number), alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER, alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE }, img.bitmap.width, 160); } catch(e) {}
        return await c.getBufferAsync(Jimp.MIME_PNG);
    } catch(e) { return null; }
}
function getMinesGameUI(gameId, bet, minesCount, minesArr, opened, isLoss = false, hitCell = null, name = "", balance = 0, timeLeft = 60) {
    const totalSafe = 9 - minesCount; const curOpened = opened.length;
    let curMult = 1.0; for (let i = 0; i < curOpened; i++) curMult *= (9 - i) / (9 - minesCount - i);
    curMult = Math.round(curMult * 0.95 * 100) / 100; const curMoney = Math.floor(bet * curMult);
    let nextMult = 1.0; if (curOpened < totalSafe) { for (let i = 0; i <= curOpened; i++) nextMult *= (9 - i) / (9 - minesCount - i); nextMult = Math.round(nextMult * 0.95 * 100) / 100; }
    const nextMoney = Math.floor(bet * nextMult); const chance = Math.floor(((9 - minesCount - curOpened) / (9 - curOpened)) * 100);
    const bar = "🟩".repeat(curOpened) + "⬜".repeat(totalSafe - curOpened);
    if (isLoss) return { text: `💥 БАБАХ! ПОРАЖЕНИЕ\n👤 ${name} наступил(а) на мину!\n💣 Мин: ${minesCount}\n✅ Открыто: ${curOpened}\n\n📉 Потеряно: -${bet} 💰\n😢 Не забрал: ${curMoney} 💰 (x${curMult})\n💳 Баланс: ${formatMoney(balance)} 💰\n\n💬 Следующая будет твоей 🍀`, kb: buildMinesKb(gameId, opened, minesArr, true, hitCell) };
    const phrases = ["Выбирай клетку! 😈", "Чисто! 👏", "Ещё немного 💸", "Осторожно 💣", "Фортуна улыбается 😉"];
    const phrase = curOpened === 0 ? phrases[0] : phrases[Math.floor(Math.random() * (phrases.length - 1)) + 1];
    return { text: `💣 МИНЫ\n👤 ${name}\n💵 Ставка: ${bet} | 💣 Мин: ${minesCount}\n\n${bar} ${curOpened}/${totalSafe}\n📈 Сейчас: x${curMult.toFixed(2)} → ${curMoney} 💰\n🎯 Следующая: x${nextMult.toFixed(2)} → ${nextMoney} 💰\n🍀 Шанс: ${chance}%\n⏱ ${timeLeft} сек.\n\n💬 ${phrase}`, kb: buildMinesKb(gameId, opened, minesArr, false, null, curMoney) };
}
function buildMinesKb(gameId, opened, mines = [], isGameOver = false, hitCell = null, curMoney = 0) {
    const kb = Keyboard.builder().inline();
    for (let i = 1; i <= 9; i++) {
        if (isGameOver) { if (i === hitCell) kb.callbackButton({ label: '💥', payload: { cmd: 'none' }, color: Keyboard.NEGATIVE_COLOR }); else if (mines.includes(i)) kb.callbackButton({ label: '💣', payload: { cmd: 'none' }, color: Keyboard.NEGATIVE_COLOR }); else if (opened.includes(i)) kb.callbackButton({ label: '✅', payload: { cmd: 'none' }, color: Keyboard.POSITIVE_COLOR }); else kb.callbackButton({ label: '⬜', payload: { cmd: 'none' }, color: Keyboard.SECONDARY_COLOR }); }
        else { if (opened.includes(i)) kb.callbackButton({ label: '✅', payload: { cmd: 'none' }, color: Keyboard.POSITIVE_COLOR }); else kb.callbackButton({ label: '❓', payload: { cmd: 'mines_click', gameId: String(gameId), cell: String(i) }, color: Keyboard.SECONDARY_COLOR }); }
        if (i % 3 === 0) kb.row();
    }
    if (!isGameOver && curMoney > 0 && opened.length > 0) kb.callbackButton({ label: `💰 Забрать ${curMoney}`, payload: { cmd: 'mines_cashout', gameId: String(gameId) }, color: Keyboard.SECONDARY_COLOR });
    return kb.toString();
}

// КЛАВИАТУРЫ
const mainLsKb = Keyboard.builder().callbackButton({ label: '📩 Связь с администрацией', payload: { cmd: 'support_start' }, color: Keyboard.PRIMARY_COLOR }).row().callbackButton({ label: '👤 Профиль', payload: { cmd: 'main_menu', action: 'profile' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '📖 Команды', payload: { cmd: 'main_menu', action: 'help' }, color: Keyboard.SECONDARY_COLOR });
const supportMenuKb = Keyboard.builder().inline().callbackButton({ label: '✍️ Написать', payload: { cmd: 'support_write' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🔙 Назад', payload: { cmd: 'support_back' }, color: Keyboard.SECONDARY_COLOR });
const getWorkKb = () => Keyboard.builder().inline().callbackButton({ label: '🎣 Рыбалка', payload: { cmd: 'work_do', type: 'Рыбалка' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🚕 Такси', payload: { cmd: 'work_do', type: 'Такси' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🔫 Охота', payload: { cmd: 'work_do', type: 'Охота' }, color: Keyboard.POSITIVE_COLOR }).toString();
const getMinesCountKb = (gameId) => { const kb = Keyboard.builder().inline(); let cnt = 0; for (let i = 2; i <= 8; i++) { kb.callbackButton({ label: `${i} 💣`, payload: { cmd: 'mines_set', gameId: String(gameId), count: String(i) }, color: Keyboard.SECONDARY_COLOR }); cnt++; if (cnt % 4 === 0 && i !== 8) kb.row(); } return kb.toString(); };
const getTopKb = (authorId, type = 'msgs', scope = 'chat', repType = 'pos', isMain = true) => {
    const kb = Keyboard.builder().inline();
    if (isMain) {
        kb.callbackButton({ label: '✨ Лиги', payload: { cmd: 'top_menu', type: 'level', scope, author: authorId, isMain: false }, color: type === 'level' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🔢 Сообщения', payload: { cmd: 'top_menu', type: 'msgs', scope, author: authorId, isMain: false }, color: type === 'msgs' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).row();
        kb.callbackButton({ label: '📊 Репутация', payload: { cmd: 'top_menu', type: 'rep', scope, repType, author: authorId, isMain: false }, color: type === 'rep' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🪙 Монетки', payload: { cmd: 'top_menu', type: 'coins', scope, author: authorId, isMain: false }, color: type === 'coins' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).row();
        kb.callbackButton({ label: '🎁 Бонус', payload: { cmd: 'top_menu', type: 'bonus', scope, author: authorId, isMain: false }, color: type === 'bonus' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR });
    } else {
        if (type === 'rep') kb.callbackButton({ label: '➕ Положит.', payload: { cmd: 'top_menu', type: 'rep', scope, repType: 'pos', author: authorId, isMain: false }, color: repType === 'pos' ? Keyboard.POSITIVE_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '➖ Отрицат.', payload: { cmd: 'top_menu', type: 'rep', scope, repType: 'neg', author: authorId, isMain: false }, color: repType === 'neg' ? Keyboard.NEGATIVE_COLOR : Keyboard.SECONDARY_COLOR }).row();
        kb.callbackButton({ label: '🌍 Общее', payload: { cmd: 'top_menu', type, scope: 'global', repType, author: authorId, isMain: false }, color: scope === 'global' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).callbackButton({ label: '👥 В беседе', payload: { cmd: 'top_menu', type, scope: 'chat', repType, author: authorId, isMain: false }, color: scope === 'chat' ? Keyboard.PRIMARY_COLOR : Keyboard.SECONDARY_COLOR }).row();
        kb.callbackButton({ label: '🔙 Назад', payload: { cmd: 'top_menu', type: 'msgs', scope: 'chat', author: authorId, isMain: true }, color: Keyboard.SECONDARY_COLOR });
    }
    return kb.toString();
};
const getComplaintKb = (id) => Keyboard.builder().inline().callbackButton({ label: '⚖️ Взять', payload: { cmd: 'complaint_take', id }, color: Keyboard.PRIMARY_COLOR }).row().callbackButton({ label: '❌ Закрыть', payload: { cmd: 'complaint_close_start', id }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getComplaintActionKb = (id) => Keyboard.builder().inline().callbackButton({ label: '🚫 Наказать', payload: { cmd: 'complaint_punish', id }, color: Keyboard.NEGATIVE_COLOR }).row().callbackButton({ label: '📁 Закрыть', payload: { cmd: 'complaint_close_start', id }, color: Keyboard.SECONDARY_COLOR }).toString();
const getReportRateKb = (id) => Keyboard.builder().inline().callbackButton({ label: '⭐ Оценить', payload: { cmd: 'report_rate_start', report_id: id }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Закрыть', payload: { cmd: 'report_close', report_id: id }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getGoodRateKb = (id) => Keyboard.builder().inline().callbackButton({ label: '✅ Быстро', payload: { cmd: 'report_good_reason', report_id: id, reason: 'Быстро ответил' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🤝 Помог', payload: { cmd: 'report_good_reason', report_id: id, reason: 'Помог' }, color: Keyboard.POSITIVE_COLOR }).row().callbackButton({ label: '❌ Закрыть', payload: { cmd: 'report_close', report_id: id }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getBadRateKb = (id) => Keyboard.builder().inline().callbackButton({ label: '⏳ Долго', payload: { cmd: 'report_bad_reason', report_id: id, reason: 'Долго' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🚫 Не помог', payload: { cmd: 'report_bad_reason', report_id: id, reason: 'Не помог' }, color: Keyboard.SECONDARY_COLOR }).row().callbackButton({ label: '❌ Закрыть', payload: { cmd: 'report_close', report_id: id }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getAdminReportKb = (id) => Keyboard.builder().inline().callbackButton({ label: '✍️ Ответить', payload: { cmd: 'report_reply', report_id: id }, color: Keyboard.PRIMARY_COLOR }).callbackButton({ label: '🚫 Спам', payload: { cmd: 'report_spam', report_id: id }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getFortuneKb = () => Keyboard.builder().inline().callbackButton({ label: '🎡 Крутить', payload: { cmd: 'fortune_spin' }, color: Keyboard.POSITIVE_COLOR }).toString();
const getCarConfirmKb = (id) => Keyboard.builder().inline().callbackButton({ label: '✅ Да', payload: { cmd: 'car_sell_yes', id: String(id) }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отмена', payload: { cmd: 'car_sell_no', id: String(id) }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getTradeKb = (id) => Keyboard.builder().inline().callbackButton({ label: '✅ Согласиться', payload: { cmd: 'trade_accept', trade_id: id }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отказаться', payload: { cmd: 'trade_decline', trade_id: id }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getDebtKb = (id) => Keyboard.builder().inline().callbackButton({ label: '✅ Согласиться', payload: { cmd: 'debt_accept', debt_id: id }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отказаться', payload: { cmd: 'debt_decline', debt_id: id }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getCarSaleKb = (id) => Keyboard.builder().inline().callbackButton({ label: '✅ Согласиться', payload: { cmd: 'carsale_accept', sale_id: id }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отказаться', payload: { cmd: 'carsale_decline', sale_id: id }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getAutoClassKb = () => Keyboard.builder().inline().callbackButton({ label: '🚗 Низкий класс', payload: { cmd: 'auto_class', cls: 'low' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🚙 Средний класс', payload: { cmd: 'auto_class', cls: 'medium' }, color: Keyboard.PRIMARY_COLOR }).row().callbackButton({ label: '🏎️ Высокий класс', payload: { cmd: 'auto_class', cls: 'high' }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getAutoBackKb = () => Keyboard.builder().inline().callbackButton({ label: '🔙 Назад', payload: { cmd: 'auto_back' }, color: Keyboard.SECONDARY_COLOR }).toString();
const getAuctionKb = (authorId) => Keyboard.builder().inline()
    .callbackButton({ label: '🚗 Машины', payload: { cmd: 'auction_view', type: 'car', author: authorId }, color: Keyboard.PRIMARY_COLOR })
    .callbackButton({ label: '🏢 Бизнесы', payload: { cmd: 'auction_view', type: 'business', author: authorId }, color: Keyboard.PRIMARY_COLOR }).row()
    .callbackButton({ label: '📱 Сим', payload: { cmd: 'auction_view', type: 'sim', author: authorId }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '🚘 Номера', payload: { cmd: 'auction_view', type: 'plate', author: authorId }, color: Keyboard.SECONDARY_COLOR }).row()
    .callbackButton({ label: '📊 Мои ставки', payload: { cmd: 'auction_my_bids', author: authorId }, color: Keyboard.POSITIVE_COLOR })
    .callbackButton({ label: '📦 Мои товары', payload: { cmd: 'auction_my_items', author: authorId }, color: Keyboard.POSITIVE_COLOR }).toString();
const getAuctionBackKb = (authorId) => Keyboard.builder().inline().callbackButton({ label: '🔙 Назад', payload: { cmd: 'auction_menu', author: authorId }, color: Keyboard.SECONDARY_COLOR }).toString();
const getBizTypesKb = (authorId) => Keyboard.builder().inline()
    .callbackButton({ label: '🏪 Ларьки', payload: { cmd: 'biz_shop', type: 'ларек', author: authorId }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '🏬 24/7', payload: { cmd: 'biz_shop', type: '24/7', author: authorId }, color: Keyboard.PRIMARY_COLOR }).row()
    .callbackButton({ label: '⛽ АЗС', payload: { cmd: 'biz_shop', type: 'азс', author: authorId }, color: Keyboard.PRIMARY_COLOR })
    .callbackButton({ label: '🎰 Казино', payload: { cmd: 'biz_shop', type: 'казино', author: authorId }, color: Keyboard.NEGATIVE_COLOR }).row()
    .callbackButton({ label: '🔧 СТО', payload: { cmd: 'biz_shop', type: 'сто', author: authorId }, color: Keyboard.NEGATIVE_COLOR })
    .callbackButton({ label: '🛠️ Техцентр', payload: { cmd: 'biz_shop', type: 'техцентр', author: authorId }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getBizLocationsKb = (authorId, type) => {
    const kb = Keyboard.builder().inline(); const locs = BUSINESS_TYPES[type].locations;
    for (let i = 0; i < locs.length; i++) { kb.callbackButton({ label: locs[i], payload: { cmd: 'biz_buy', type, location: locs[i], author: authorId }, color: Keyboard.PRIMARY_COLOR }); if (i % 2 === 1 && i !== locs.length - 1) kb.row(); }
    kb.row().callbackButton({ label: '🔙 Назад', payload: { cmd: 'biz_menu', author: authorId }, color: Keyboard.SECONDARY_COLOR });
    return kb.toString();
};
const getBankKb = (authorId) => Keyboard.builder().inline()
    .callbackButton({ label: '🏠 Оплатить дом', payload: { cmd: 'bank_pay', what: 'house', author: authorId }, color: Keyboard.PRIMARY_COLOR })
    .callbackButton({ label: '🏢 Оплатить бизнес', payload: { cmd: 'bank_pay', what: 'business', author: authorId }, color: Keyboard.PRIMARY_COLOR }).row()
    .callbackButton({ label: '🏘️ Оплатить гараж', payload: { cmd: 'bank_pay', what: 'garage', author: authorId }, color: Keyboard.PRIMARY_COLOR }).toString();
const getBankDaysKb = (authorId, what) => Keyboard.builder().inline()
    .callbackButton({ label: '10 дней', payload: { cmd: 'bank_days', what, days: 10, author: authorId }, color: Keyboard.PRIMARY_COLOR })
    .callbackButton({ label: '20 дней', payload: { cmd: 'bank_days', what, days: 20, author: authorId }, color: Keyboard.PRIMARY_COLOR }).row()
    .callbackButton({ label: '30 дней', payload: { cmd: 'bank_days', what, days: 30, author: authorId }, color: Keyboard.POSITIVE_COLOR }).row()
    .callbackButton({ label: '🔙 Назад', payload: { cmd: 'bank_menu', author: authorId }, color: Keyboard.SECONDARY_COLOR }).toString();
const getHelpKb = () => Keyboard.builder().inline()
    .callbackButton({ label: '🎮 Игры', payload: { cmd: 'help_menu', section: 'games' }, color: Keyboard.PRIMARY_COLOR })
    .callbackButton({ label: '💼 Экономика', payload: { cmd: 'help_menu', section: 'eco' }, color: Keyboard.SECONDARY_COLOR }).row()
    .callbackButton({ label: '🚗 Автосалон', payload: { cmd: 'help_menu', section: 'auto' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '🔨 Аукцион', payload: { cmd: 'help_menu', section: 'auction' }, color: Keyboard.PRIMARY_COLOR }).row()
    .callbackButton({ label: '🏢 Бизнесы', payload: { cmd: 'help_menu', section: 'biz' }, color: Keyboard.PRIMARY_COLOR })
    .callbackButton({ label: '🏦 Банк', payload: { cmd: 'help_menu', section: 'bank' }, color: Keyboard.POSITIVE_COLOR }).row()
    .callbackButton({ label: '🏠 Дома/Гаражи', payload: { cmd: 'help_menu', section: 'houses_garages' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '💳 Долги/Номера', payload: { cmd: 'help_menu', section: 'debts_plates' }, color: Keyboard.SECONDARY_COLOR }).row()
    .callbackButton({ label: '👤 Профиль/Жалобы', payload: { cmd: 'help_menu', section: 'profile_reports' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '📜 Правила/Орг', payload: { cmd: 'help_menu', section: 'rules_org' }, color: Keyboard.SECONDARY_COLOR }).toString();
const getHelpBackKb = () => Keyboard.builder().inline().callbackButton({ label: '🔙 Назад', payload: { cmd: 'help_start' }, color: Keyboard.SECONDARY_COLOR }).toString();

async function generateTopText(type, scope, repType, rank, peerId) {
    let orderBy = "balance DESC", filter = "balance > 0", titleType = "";
    if (type === 'level') { orderBy = "level DESC, xp DESC"; titleType = "по уровням"; }
    if (type === 'bonus') { orderBy = "bonus_streak DESC"; titleType = "по сериям бонуса"; }
    if (type === 'rep') { orderBy = repType === 'pos' ? "reputation DESC" : "reputation ASC"; filter = repType === 'pos' ? "reputation > 0" : "reputation < 0"; titleType = "по репутации"; }
    if (type === 'coins') titleType = "по монеткам";
    if (type === 'msgs') { orderBy = "c.count DESC"; filter = "1=1"; titleType = "по сообщениям"; }
    let rows = [];
    if (type === 'msgs') {
        if (scope === 'global') rows = await dbAll(`SELECT u.user_id, COALESCE(c.count, 0) as count FROM users u LEFT JOIN chat_messages c ON u.user_id = c.user_id GROUP BY u.user_id ORDER BY count DESC LIMIT 10`);
        else rows = await dbAll(`SELECT u.user_id, c.count FROM chat_messages c JOIN users u ON u.user_id = c.user_id WHERE c.peer_id = ? ORDER BY c.count DESC LIMIT 10`, [String(peerId)]);
    } else {
        if (scope === 'global') rows = await dbAll(`SELECT user_id, balance, level, reputation, bonus_streak, xp FROM users WHERE ${filter} ORDER BY ${orderBy} LIMIT 10`);
        else rows = await dbAll(`SELECT u.user_id, u.balance, u.level, u.reputation, u.bonus_streak, u.xp FROM users u INNER JOIN chat_messages c ON u.user_id = c.user_id WHERE c.peer_id = ? AND ${filter} ORDER BY ${orderBy} LIMIT 10`, [String(peerId)]);
    }
    let title = `🏆 ТОП 10 ${titleType}\n📍 ${scope === 'global' ? 'общее' : 'в беседе'}${type==='rep' ? (repType==='pos' ? ' | положительные' : ' | отрицательные') : ''}\n\n`;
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
            if (kb && (isLs || forceInline)) p.keyboard = kb;
            return p;
        };

        if (isLs) {
            const u = await dbGet("SELECT user_id FROM users WHERE user_id = ?", [String(userId)]);
            if (u) await dbRun("UPDATE users SET ls_visited = 1 WHERE user_id = ?", [String(userId)]);
            else await dbRun("INSERT INTO users (user_id, balance, reg_date, ls_visited) VALUES (?, 1000, ?, 1)", [String(userId), new Date().toLocaleDateString('ru-RU')]);
        }

        let botIsAdmin = true;
        if (isRealChat) {
            try {
                const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
                const bot = members.items.find(m => m.member_id == -GROUP_ID);
                botIsAdmin = !!(bot && bot.is_admin);
            } catch(e) { botIsAdmin = false; }
            if (!botIsAdmin) {
                const ck = `noadmin_${peerId}`;
                if (!chsbNotifyCache.has(ck) || Date.now() - chsbNotifyCache.get(ck) > 60000) {
                    chsbNotifyCache.set(ck, Date.now());
                    const errKb = Keyboard.builder().inline().callbackButton({ label: '✅ Активировать', payload: { cmd: 'activate_bot' }, color: Keyboard.POSITIVE_COLOR });
                    try { await vk.api.messages.send({ peer_id: peerId, message: "⚠️ У бота нет прав администратора. Выдайте права и напишите /start", keyboard: errKb.toString(), random_id: 0, disable_mentions: 1 }); } catch(e) {}
                }
                return;
            }
        }

        // ==== СОСТОЯНИЯ АДМИНОВ ====
        if (adminStates.has(userId)) {
            const state = adminStates.get(userId);

            if (state.startsWith('support_')) {
                adminStates.delete(userId);
                if (!text) return await message.reply("❌ Отменено.");
                await dbRun("INSERT INTO reports (reporter_id, text, chat_id) VALUES (?, ?, ?)", [String(userId), text, String(peerId)]);
                const r = await dbGet("SELECT id FROM reports WHERE reporter_id = ? ORDER BY id DESC LIMIT 1", [String(userId)]);
                const adminKb = getAdminReportKb(r.id);
                const devs = await dbAll("SELECT user_id FROM staff WHERE role IN ('Разработчик','Модератор','Администратор')");
                const targets = [ADMIN_ID, ...devs.map(d => d.user_id)];
                for (const t of targets) { try { await vk.api.messages.send({ peer_id: t, message: `📩 РЕПОРТ #${r.id}\nОт: ${await getFullName(userId)}\n\n${text}`, keyboard: adminKb.toString(), random_id: 0 }); } catch(e) {} }
                return await message.reply("✅ Отправлено администрации.");
            }
            if (state.startsWith('complaint_close_reason_')) {
                const compId = state.split('_')[3]; adminStates.delete(userId);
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
                const compId = state.split('_')[2]; adminStates.delete(userId);
                const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [compId]);
                if (!comp) return await message.reply("❌ Жалоба не найдена.");
                let cmdText = text.trim();
                if (!cmdText.startsWith('/')) cmdText = '/' + cmdText;
                if (!cmdText.includes('@') && !cmdText.includes('id')) cmdText += ` @id${comp.target_id}`;
                try {
                    const fakeMessage = { id: 0, date: Math.floor(Date.now()/1000), text: cmdText, senderId: userId, peerId: Number(comp.chat_id), isChat: true, hasReplyMessage: false, replyMessage: null, attachments: [], isOutbox: false, conversationMessageId: Math.floor(Math.random()*1000000), reply: async (t, p) => { try { await vk.api.messages.send({ peer_id: Number(comp.chat_id), message: typeof t === 'string' ? t : t.message, keyboard: p?.keyboard, random_id: 0, disable_mentions: 1 }); } catch(e) {} return { id: 0 }; } };
                    await messageNewHandler(fakeMessage);
                    await dbRun("UPDATE complaints SET status = 'punished' WHERE id = ?", [compId]);
                    return await message.reply(`✅ Команда выполнена!`);
                } catch (e) { return await message.reply(`❌ Ошибка: ${e.message}`); }
            }
            if (state.startsWith('rating_')) {
                const reportId = state.split('_')[1];
                const rating = parseInt(text);
                if (isNaN(rating) || rating < 1 || rating > 10) return await message.reply("❌ Введите число 1-10.");
                adminStates.delete(userId);
                const report = await dbGet("SELECT * FROM reports WHERE id = ?", [reportId]);
                if (report) {
                    await dbRun("UPDATE reports SET rating = ? WHERE id = ?", [rating, reportId]);
                    if (rating <= 4) return await message.reply(`😔 Оценка ${rating}/10. Что не так?`, { keyboard: getBadRateKb(reportId) });
                    else { await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [reportId]); return await message.reply(`🙏 Оценка ${rating}/10!`, { keyboard: getGoodRateKb(reportId) }); }
                }
                return;
            }
            if (state.startsWith('reply_')) {
                const reportId = state.split('_')[1]; adminStates.delete(userId);
                const report = await dbGet("SELECT * FROM reports WHERE id = ?", [reportId]);
                if (report) {
                    await dbRun("UPDATE reports SET status = 'answered', reply_text = ? WHERE id = ?", [text, reportId]);
                    const replyKb = getReportRateKb(reportId);
                    // ФИКС: тегаем игрока
                    const replyMsg = `📩 Ответ Администрации для ${await getFullName(report.reporter_id)}:\n\n${text}\n\n👇 Оцените работу:`;
                    try { await vk.api.messages.send({ peer_id: Number(report.chat_id), message: replyMsg, keyboard: replyKb.toString(), random_id: 0 }); } catch(e) {}
                }
                return await message.reply("✅ Ответ отправлен.");
            }
            if (state.startsWith('punish_spam_')) {
                const targetId = state.split('_')[2];
                const days = parseInt(text);
                if (isNaN(days) || days < 1) return await message.reply("❌ Введите число дней.");
                adminStates.delete(userId);
                const until = Date.now() + days * 86400000;
                await dbRun("REPLACE INTO blacklist (user_id, reason, until) VALUES (?, ?, ?)", [String(targetId), "Спам/Флуд (3/3)", until]);
                await dbRun("DELETE FROM warnings WHERE user_id = ?", [String(targetId)]);
                const banKb = Keyboard.builder().inline().urlButton({ label: '📩 Обжалование', url: `https://vk.ru/topic-243089386_69303056` }).row().urlButton({ label: '📜 Правила', url: `https://vk.ru/topic-243089386_69454146` });
                try { await vk.api.messages.send({ peer_id: targetId, message: `⛔️ Вы заблокированы на ${days} дней.`, keyboard: banKb.toString(), random_id: 0 }); } catch(e) {}
                return await message.reply(`✅ ${await getFullName(targetId)} заблокирован на ${days} дн.`);
            }
            if (state === 'setadmin_wait') {
                adminStates.delete(userId);
                const { targetId } = await getTargetAndReason(message, 'сетадмин');
                if (!targetId) return await message.reply("❌ Не найден.");
                const kb = Keyboard.builder().inline()
                    .callbackButton({ label: 'Модератор', payload: { cmd: 'set_role', target: targetId, role: 'Модератор', author: userId }, color: Keyboard.SECONDARY_COLOR })
                    .callbackButton({ label: 'Администратор', payload: { cmd: 'set_role', target: targetId, role: 'Администратор', author: userId }, color: Keyboard.PRIMARY_COLOR }).row()
                    .callbackButton({ label: 'Тестировщик', payload: { cmd: 'set_role', target: targetId, role: 'Тестировщик', author: userId }, color: Keyboard.SECONDARY_COLOR })
                    .callbackButton({ label: 'Разработчик', payload: { cmd: 'set_role', target: targetId, role: 'Разработчик', author: userId }, color: Keyboard.NEGATIVE_COLOR });
                return await message.reply("Выберите роль:", { keyboard: kb.toString() });
            }
        }

        // ==== ВВОД СУММЫ СТАВКИ (bidStates) ====
        if (bidStates.has(userId)) {
            const bidData = bidStates.get(userId);
            if (text.startsWith('/')) {
                bidStates.delete(userId);
            } else {
                if (text.toLowerCase() === 'отмена' || text.toLowerCase() === 'отменить') {
                    bidStates.delete(userId);
                    return await message.reply("✅ Ставка отменена.");
                }
                const amount = parseAmount(text);
                if (!amount || amount <= 0) return await message.reply(`❌ Введите корректную сумму.\n📌 Пример: 5000000 или 5кк\n💡 /отмена — отменить`);
                const item = await dbGet("SELECT * FROM auction_items WHERE id = ?", [bidData.itemId]);
                if (!item || item.status !== 'active') { bidStates.delete(userId); return await message.reply("❌ Лот уже неактивен."); }
                if (String(item.seller_id) === String(userId)) { bidStates.delete(userId); return await message.reply("❌ Нельзя на свой товар."); }
                if (amount <= item.current_price) return await message.reply(`❌ Ставка должна быть больше текущей: ${formatMoney(item.current_price)}$\n\nВведите ещё раз:`);
                if (await getBalance(userId) < amount) return await message.reply(`❌ Недостаточно средств. У вас: ${formatMoney(await getBalance(userId))}$`);
                bidStates.delete(userId);
                const prevBidder = item.current_bidder;
                await dbRun("UPDATE auction_items SET current_price = ?, current_bidder = ? WHERE id = ?", [amount, String(userId), item.id]);
                await dbRun("INSERT INTO auction_bids (item_id, bidder_id, amount, created_at) VALUES (?, ?, ?, ?)", [item.id, String(userId), amount, Date.now()]);
                if (prevBidder) { try { await vk.api.messages.send({ peer_id: Number(prevBidder), message: `⚠️ Вашу ставку перебили на ${item.item_name}!\nНовая: ${formatMoney(amount)}$`, random_id: 0 }); } catch(e) {} }
                return await message.reply(`✅ Ставка принята!\n📦 ${item.item_name}\n💰 ${formatMoney(amount)}$\n⏰ ${formatTimeLeft(Math.max(0, item.ends_at - Date.now()))}`, replyParams());
            }
        }

        let cleanText = text.replace(/^\//, '').trim().toLowerCase();
        let parts = cleanText.split(/\s+/);
        let cmdWord = parts[0];

        // ==== ФИКС: заморозка и ЧС — только при командах ====
        if (userId !== ADMIN_ID) {
            const isFrozen = await dbGet("SELECT user_id FROM frozen WHERE user_id = ?", [String(userId)]);
            if (isFrozen) {
                if (text.startsWith('/')) {
                    try { await message.reply("💀 Вы заморожены в боте. Ожидайте решения администрации."); } catch(e) {}
                }
                return;
            }
        }
        if (userId !== ADMIN_ID) {
            const isBlacklisted = await dbGet("SELECT reason, until FROM blacklist WHERE user_id = ?", [String(userId)]);
            if (isBlacklisted) {
                if (isBlacklisted.until !== 0 && Date.now() > isBlacklisted.until) await dbRun("DELETE FROM blacklist WHERE user_id = ?", [String(userId)]);
                else {
                    if (text.startsWith('/')) {
                        let timeStr = isBlacklisted.until === 0 ? "НАВСЕГДА" : `до ${new Date(isBlacklisted.until).toLocaleString('ru-RU')}`;
                        const banKb = Keyboard.builder().inline().urlButton({ label: '📩 Обжалование', url: `https://vk.ru/topic-243089386_69303056` }).row().urlButton({ label: '📜 Правила', url: `https://vk.ru/topic-243089386_69454146` });
                        try { await message.reply(`😈 Вы в ЧС бота ${timeStr}.\nПричина: ${isBlacklisted.reason}`, replyParams(banKb.toString(), true)); } catch(e) {}
                    }
                    return;
                }
            }
        }

        // Мут — удаление сообщений
        if (isRealChat && userId !== ADMIN_ID) {
            const am = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
            if (am) {
                if (Date.now() < am.mute_until) {
                    try { await vk.api.messages.delete({ peer_id: peerId, cmids: [message.conversationMessageId], delete_for_all: 1 }); }
                    catch (e) { try { await vk.api.messages.delete({ message_ids: [message.id], delete_for_all: 1 }); } catch(e2) {} }
                    return;
                } else await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
            }
        }

        if (isLs && (cleanText === 'начать' || cleanText === 'меню')) {
            return await message.reply("👋 Привет! Выберите действие в клавиатуре 👇", replyParams(mainLsKb));
        }

        // ФИКС: счётчик сообщений — для всех, включая владельца
        if (isRealChat) {
            const ex = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            if (ex) await dbRun("UPDATE chat_messages SET count = count + 1 WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            else await dbRun("INSERT INTO chat_messages (peer_id, user_id, count) VALUES (?, ?, 1)", [String(peerId), String(userId)]);
        }

        if (!text.startsWith('/')) return;

        // ==== ТОЛЬКО РУССКИЕ КОМАНДЫ (+ start техническая) ====
        const validCmds = [
            'стакан','кубик','монетка','дрим','краш','рулетка','рул','автомат','блэкджек','мины',
            'топ','профиль','баланс','бизнес','бизнесы','машины','автосалон','работа','бонус','фортуна',
            'помощь','start','начать','перевод','вывести','мойбизнес','реп',
            'промолист','промо','купить','купитьбиз','чсб','разчсб','кик','обнулить','создать','пинг',
            'убрать','дом','дома','гараж','гаражи','продать','бан','мут','размут','разбан',
            'заморозить','разморозить','пр','слить','дондом','донгараж','премиум',
            'жалоба','репорт','вступить','покинуть','организации','организация','страна','страны',
            'датьдолг','мойдолг','снятьпред','купитьсим','слитьсим','ивент','открыть','слитьбиз',
            'логи','чсблист','банлист','сетадмин','деладмин','стафф','мои','кейсы','чатид','ид','тр',
            'прем','поздравить','ахелп','объявление','объявления','объявлений','награда','снестидом',
            'снестигараж','минус','кикб','купитьномера','надетьномера','снятьномера','моиномера',
            'продатьмашину','вернутьдолг','моидолги','долги','правиладолг','ревард','правила',
            'правиланомера','правилаигра','правиларепутация','правилааукцион','правилабизнес',
            'кейс','сбрось','аукцион','выставить','снять','ставка','банк','мойдом','мойгараж','чек','сс'
        ];

        if (!validCmds.includes(cmdWord)) return;

        if (isRealChat && userId !== ADMIN_ID) {
            const uc = await dbGet("SELECT ls_visited FROM users WHERE user_id = ?", [String(userId)]);
            if (!uc || uc.ls_visited !== 1) {
                const goLsKb = Keyboard.builder().inline().urlButton({ label: '💬 Написать боту', url: BOT_LS_LINK });
                return await message.reply(`⚠️ Вы не писали в ЛС бота.\n\nНапишите в ЛС бота и нажмите кнопку ниже 👇`, replyParams(goLsKb.toString(), true));
            }
        }

        let userRow = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(userId)]);
        if (!userRow) {
            const today = new Date().toLocaleDateString('ru-RU');
            await dbRun("INSERT INTO users (user_id, balance, reg_date, ls_visited) VALUES (?, 1000, ?, ?)", [String(userId), today, isLs ? 1 : 0]);
            userRow = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(userId)]);
        } else {
            let nxp = (Number(userRow.xp) || 0) + 20;
            let nlvl = Number(userRow.level) || 1;
            while (nxp >= 2000) { nxp -= 2000; nlvl++; }
            await dbRun("UPDATE users SET xp = ?, level = ? WHERE user_id = ?", [nxp, nlvl, String(userId)]);
        }

        const balance = await getBalance(userId);
        const rep = await getReputation(userId);
        const isPremium = userRow.premium_until > Date.now();
        const userRole = (await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(userId)]))?.role || 'Игрок';
        const isOwnerOrDev = userId === ADMIN_ID || userRole === 'Разработчик';
        const isAdminRole = userId === ADMIN_ID || userRole === 'Разработчик' || userRole === 'Администратор';
        const isModerator = userRole === 'Модератор';

        // ===== START =====
        if (cmdWord === 'start') {
            if (isLs) return await message.reply("👋 Привет! Выберите действие в клавиатуре 👇", replyParams(mainLsKb));
            const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
            const sender = members.items.find(m => m.member_id == userId);
            const senderIsAdmin = sender && (sender.is_admin || sender.is_owner);
            const bot = members.items.find(m => m.member_id == -GROUP_ID);
            const botHasRights = !!(bot && bot.is_admin);
            if (!senderIsAdmin && userId !== ADMIN_ID) return await message.reply("❌ Только админы беседы могут активировать бота.");
            if (!botHasRights) return await message.reply("❌ У бота нет прав администратора.");
            return await message.reply(`✅ Бот активирован!\n\n🎄 Game Zone ждёт!\n📖 /помощь`, replyParams());
        }
        if (cmdWord === 'начать') {
            if (!isLs) return await message.reply("❌ Команда /начать доступна только в личных сообщениях бота!", replyParams());
            return await message.reply("👋 Привет! Выберите действие 👇", replyParams(mainLsKb));
        }
        if (cmdWord === 'помощь') return await message.reply(`🎄 СПРАВОЧНИК КОМАНД 🎄\n\n👇 Выберите раздел:`, replyParams(getHelpKb(), true));
        if (cmdWord === 'чатид') return await message.reply(`🆔 ID этого чата: ${peerId}`, replyParams());
        if (cmdWord === 'ид') return await message.reply(`👤 Ваш ID: ${userId}\n🔗 Ссылка: vk.com/id${userId}\n🏷 Тег: @id${userId}`, replyParams());

        // ===== ПРАВИЛА =====
        if (cmdWord === 'правила') {
            return await message.reply(`📜 ПРАВИЛА СООБЩЕСТВА GAME ZONE\n\n🎯 Зачем мы здесь:\n• 💰 Зарабатывать валюту\n• 🚗 Покупать машины\n• 🏢 Строить бизнес\n• 🏠 Владеть домами и гаражами\n• 🎮 Играть в игры\n• 🎁 Получать бонусы\n\n🚫 ЗАПРЕЩЕНО:\n❌ Спам/флуд — мут 10м-3д\n❌ Оскорбления — мут до 7д\n❌ Мошенничество — ЧС бота\n❌ Реклама — бан\n❌ Спам-репорты — 1/3 → бан\n❌ Обход наказаний — бан навсегда\n❌ Конфликты — ЧС бота\n❌ Баги — сброс + бан\n\n💰 ЗА ЧТО ДЕНЬГИ:\n✅ Игры\n✅ /работа\n✅ /бизнесы\n✅ /бонус\n✅ /фортуна\n✅ Кейсы\n✅ Приглашения\n✅ Промокоды\n✅ Аукцион`, replyParams());
        }
        if (cmdWord === 'правиланомера') {
            return await message.reply(`🚘 ПРАВИЛА НОМЕРОВ\n\n📌 Что это?\nКрасивые номера для ваших машин.\n\n🛒 КУПИТЬ:\n/купитьномера [номер] [регион]\n📌 Пример: /купитьномера х777ам 95\n💰 Стоимость: 5.000.000$\n📌 Только русские буквы\n📌 Регион: ровно 2 цифры (95, 67, 97, 05, 77, 99)\n📌 Если номер занят — купить нельзя!\n\n🚗 НАДЕТЬ:\n/надетьномера [машина] [номер]\n📌 /надетьномера BMW m5 f90 х777ам 95\n\n🔧 СНЯТЬ:\n/снятьномера [номер] [регион]\n📌 /снятьномера х777ам 95\n\n📋 СПИСОК:\n/моиномера\n\n💡 ВАЖНО:\n• При продаже машины номера остаются у тебя\n• Можно перевешивать\n• 1 номер = 1 машина`, replyParams());
        }
        if (cmdWord === 'правилаигра') {
            return await message.reply(`🎮 ПРАВИЛА ИГР\n\n🪙 /монетка [орел/решка] [ставка] — ×2\n📈 /краш [автостоп] [ставка] — ×N\n🥤 /стакан [1-3] [ставка] — ×3\n🎲 /кубик [1-6] [ставка] — ×6\n🎰 /автомат [ставка] — ×2/×10\n🃏 /блэкджек [ставка] — ×2\n💎 /дрим [1-7] [ставка] — ×7\n🎡 /рулетка [цвет/число] [ставка] — ×2\n💣 /мины [ставка]\n🎡 /фортуна — раз в 24ч\n\n💰 Мин. ставка: 100$\n💡 «вб» = всё в балансе`, replyParams());
        }
        if (cmdWord === 'правиларепутация') {
            return await message.reply(`📊 ПРАВИЛА РЕПУТАЦИИ\n\n➕ /реп + (ответом) — повысить\n➖ /реп - (ответом) — понизить\n\n📌 Правила:\n• 1 раз в 24 часа на одного игрока\n• Нельзя изменить себе\n• Обычный игрок: ±1\n• Премиум: ±2\n\n💎 Что даёт:\n• Показывает статус\n• Участвует в топе\n\n🏆 /топ → Репутация`, replyParams());
        }
        if (cmdWord === 'правилааукцион') {
            return await message.reply(`🔨 ПРАВИЛА АУКЦИОНА\n\n📌 Что можно выставить:\n🚗 Машины\n🏢 Бизнесы\n📱 Сим-карты\n🚘 Номера\n\n📌 Как выставить:\n/выставить [тип] [название] [цена]\n📌 /выставить машины BMW m5 f90 5000000\n\n📌 Как снять: /снять [название]\n📌 Как поставить ставку: /ставка [название] [сумма]\n📌 Или нажмите кнопку «Ставка» под лотом в /аукцион\n\n⏱ Время аукциона: 1 час\n💰 Комиссия продавца: 5%\n\n🎯 Через 1 час: победитель получает товар, продавец — деньги −5%\n\n💡 Все аукционы: /аукцион`, replyParams());
        }
        if (cmdWord === 'правилабизнес') {
            return await message.reply(`🏢 ПРАВИЛА БИЗНЕСОВ\n\n📌 Типы и цены:\n🏪 Ларёк — 500.000$ (10 слотов в каждой локации)\n🏬 24/7 — 5.000.000$ (10 слотов)\n⛽ АЗС — 15.000.000$ (10 слотов)\n🎰 Казино — 100.000.000$ (1 слот!)\n🔧 СТО — 80.000.000$ (1 слот!)\n🛠️ Техцентр — 70.000.000$ (1 слот!)\n\n📌 Доход в день:\nЛарёк — 300.000$\n24/7 — 1.000.000$\nАЗС — 3.000.000$\nКазино — 150.000.000$\nСТО — 100.000.000$\nТехцентр — 70.000.000$\n\n⚠️ ВАЖНО:\n• Максимум 1 бизнес на игрока\n• Оплата: 15.000$/день через /банк\n• Не оплатил 3 дня после окончания срока → слетает в аукцион (старт 50кк)\n\n📖 /мойбизнес — управление`, replyParams());
        }

        // ===== НАГРАДА / БОНУС =====
        if (cmdWord === 'награда') {
            if (userRow.last_reward && (Date.now() - userRow.last_reward) < 60 * 86400000) {
                const nd = new Date(userRow.last_reward + 60 * 86400000).toLocaleDateString('ru-RU');
                return await message.reply(`❌ Вы уже получали награду.\n📅 Следующая будет доступна: ${nd}`, replyParams());
            }
            try {
                const im = await vk.api.groups.isMember({ group_id: GROUP_ID, user_id: userId });
                if (im !== 1) {
                    const sk = Keyboard.builder().inline().urlButton({ label: '📢 Подписаться', url: `https://vk.com/public${GROUP_ID}` });
                    return await message.reply(`⚠️ Награда доступна только подписчикам!\nПодпишитесь и повторите /награда`, replyParams(sk.toString(), true));
                }
            } catch(e) {}
            await updateBalance(userId, 50000000);
            const nl = (Number(userRow.level) || 1) + 50;
            const np = (userRow.premium_until > Date.now() ? userRow.premium_until : Date.now()) + 30 * 86400000;
            await dbRun("UPDATE users SET level = ?, premium_until = ?, last_reward = ? WHERE user_id = ?", [nl, np, Date.now(), String(userId)]);
            return await message.reply(`🎁 НАГРАДА ЗА ПОДПИСКУ\n\n1️⃣ 💰 50кк\n2️⃣ ⭐ 50 лвл\n3️⃣ 💎 Премиум 30 дней\n\n📅 Следующая через 60 дней.`, replyParams());
        }
        if (cmdWord === 'бонус') {
            const now = Date.now();
            const lb = userRow.last_bonus_date ? parseInt(userRow.last_bonus_date) : 0;
            if (lb > 0 && (now - lb) < 86400000) {
                return await message.reply(`🎁 Вы уже получили ежедневный бонус!\n⏳ Приходите через ${formatTimeLeft(86400000 - (now - lb))}`, replyParams());
            }
            let st = userRow.bonus_streak || 0;
            if (lb > 0 && (now - lb) > 172800000) st = 1; else st++;
            const mp = Math.floor(Math.random() * 1500000) + 500000;
            const xp = Math.floor(Math.random() * 700) + 300;
            await updateBalance(userId, mp);
            await addXP(userId, xp);
            await dbRun("UPDATE users SET last_bonus_date = ?, bonus_streak = ?, bonus_count = bonus_count + 1 WHERE user_id = ?", [String(now), st, String(userId)]);
            return await message.reply(`🎁 ЕЖЕДНЕВНЫЙ БОНУС\n\n💰 Награда: ${formatMoney(mp)}$\n⭐ Опыт: +${xp} XP\n🔥 Серия: ${st} ${st === 1 ? 'день' : (st < 5 ? 'дня' : 'дней')} подряд!`, replyParams());
        }

        // ===== АВТОСАЛОН / АУКЦИОН =====
        if (cmdWord === 'автосалон' || cmdWord === 'машины') {
            return await message.reply(`🚗 АВТОСАЛОН\n\nВыберите класс автомобиля 👇`, replyParams(getAutoClassKb(), true));
        }
        if (cmdWord === 'аукцион') {
            return await message.reply(`🔨 АУКЦИОН\n\nВыберите раздел 👇\n\n💡 /выставить, /ставка, /снять`, replyParams(getAuctionKb(userId), true));
        }

        // ===== ВЫСТАВИТЬ / СНЯТЬ / СТАВКА =====
        if (cmdWord === 'выставить') {
            if (parts.length < 4) return await message.reply(`🔨 ВЫСТАВИТЬ ТОВАР\n\n📌 Формат:\n/выставить [тип] [название] [цена]\n\n📌 Типы: машины, бизнесы, сим, номера\n\n📌 Пример: /выставить машины BMW m5 f90 5000000`, replyParams());
            const ti = parts[1].toLowerCase();
            let it = null;
            if (['машины','машина'].includes(ti)) it = 'car';
            else if (['бизнесы','бизнес'].includes(ti)) it = 'business';
            else if (['сим','симка'].includes(ti)) it = 'sim';
            else if (['номера','номер','нз'].includes(ti)) it = 'plate';
            else return await message.reply("❌ Неверный тип. Доступно: машины, бизнесы, сим, номера", replyParams());
            const price = parseAmount(parts[parts.length - 1]);
            if (!price || price <= 0) return await message.reply("❌ Укажите корректную цену.", replyParams());
            const itemName = parts.slice(2, -1).join(' ');

            if (it === 'car') {
                const cars = JSON.parse(userRow.cars || '[]');
                const idx = cars.findIndex(c => c.toLowerCase().includes(itemName.toLowerCase()));
                if (idx === -1) return await message.reply("❌ У вас нет такой машины.", replyParams());
                const fn = cars[idx]; cars.splice(idx, 1);
                await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(cars), String(userId)]);
                await dbRun("INSERT INTO auction_items (seller_id, item_type, item_name, start_price, current_price, created_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')", [String(userId), 'car', fn, price, price, Date.now(), Date.now() + 3600000]);
                return await message.reply(`✅ Машина выставлена:\n🚗 ${fn}\n💰 Старт: ${formatMoney(price)}$\n⏱ 1 час`, replyParams());
            }
            if (it === 'business') {
                const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
                const biz = bizs.find(b => { const info = getBizInfo(b); return info.data.name.toLowerCase().includes(itemName.toLowerCase()) || getBizType(b).toLowerCase().includes(itemName.toLowerCase()); });
                if (!biz) return await message.reply("❌ У вас нет такого бизнеса.", replyParams());
                const info = getBizInfo(biz);
                await dbRun("DELETE FROM businesses WHERE id = ?", [biz.id]);
                await dbRun("INSERT INTO auction_items (seller_id, item_type, item_name, start_price, current_price, created_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')", [String(userId), 'business', `${info.type}${biz.location ? ' (' + biz.location + ')' : ''}`, price, price, Date.now(), Date.now() + 3600000]);
                return await message.reply(`✅ Бизнес выставлен:\n🏢 ${info.data.name}\n💰 Старт: ${formatMoney(price)}$`, replyParams());
            }
            if (it === 'sim') {
                if (!userRow.sim_card) return await message.reply("❌ У вас нет сим-карты.", replyParams());
                const sn = userRow.sim_card;
                await dbRun("DELETE FROM sim_cards WHERE number = ?", [sn]);
                await dbRun("UPDATE users SET sim_card = NULL WHERE user_id = ?", [String(userId)]);
                await dbRun("INSERT INTO auction_items (seller_id, item_type, item_name, start_price, current_price, created_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')", [String(userId), 'sim', sn, price, price, Date.now(), Date.now() + 3600000]);
                return await message.reply(`✅ Сим-карта выставлена: ${sn}\n💰 ${formatMoney(price)}$`, replyParams());
            }
            if (it === 'plate') {
                const plates = await dbAll("SELECT plate FROM license_plates WHERE owner_id = ?", [String(userId)]);
                const plate = plates.find(p => p.plate.toLowerCase().includes(itemName.toLowerCase()));
                if (!plate) return await message.reply("❌ У вас нет такого номера.", replyParams());
                await dbRun("DELETE FROM license_plates WHERE plate = ?", [plate.plate]);
                await dbRun("INSERT INTO auction_items (seller_id, item_type, item_name, start_price, current_price, created_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')", [String(userId), 'plate', plate.plate, price, price, Date.now(), Date.now() + 3600000]);
                return await message.reply(`✅ Номер выставлен: ${plate.plate}\n💰 ${formatMoney(price)}$`, replyParams());
            }
            return;
        }
        if (cmdWord === 'снять') {
            if (parts.length < 2) return await message.reply(`❌ Формат: /снять [название]\nПример: /снять BMW m5 f90`, replyParams());
            const itemName = parts.slice(1).join(' ');
            const item = await dbGet("SELECT * FROM auction_items WHERE seller_id = ? AND status = 'active' AND item_name LIKE ?", [String(userId), `%${itemName}%`]);
            if (!item) return await message.reply("❌ Товар не найден или не ваш.", replyParams());
            if (item.current_bidder) return await message.reply("❌ На товар уже есть ставка, снять нельзя.", replyParams());
            if (item.item_type === 'car') {
                const cs = JSON.parse(userRow.cars || '[]'); cs.push(item.item_name);
                await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(cs), String(userId)]);
            } else if (item.item_type === 'business') {
                const [bt, loc] = item.item_name.split(' (');
                await dbRun("INSERT INTO businesses (user_id, biz_type, biz_name, location, level, balance, last_income, last_withdraw, paid_until, created_at) VALUES (?, ?, ?, ?, 1, 0, ?, 0, ?, ?)", [String(userId), bt, BUSINESS_TYPES[bt]?.name || bt, (loc || '').replace(')', '') || null, Date.now(), Date.now() + 30 * 86400000, Date.now()]);
            } else if (item.item_type === 'sim') {
                await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [item.item_name, String(userId)]);
                await dbRun("UPDATE users SET sim_card = ? WHERE user_id = ?", [item.item_name, String(userId)]);
            } else if (item.item_type === 'plate') {
                await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [item.item_name, String(userId)]);
            }
            await dbRun("UPDATE auction_items SET status = 'removed' WHERE id = ?", [item.id]);
            return await message.reply(`✅ Товар снят с аукциона: ${item.item_name}`, replyParams());
        }
        if (cmdWord === 'ставка') {
            if (parts.length < 3) return await message.reply(`❌ Формат: /ставка [название] [сумма]\nПример: /ставка BMW m5 f90 6000000\n\n💡 Или кнопка «Ставка» в /аукцион`, replyParams());
            const price = parseAmount(parts[parts.length - 1]);
            if (!price || price <= 0) return await message.reply("❌ Укажите сумму.", replyParams());
            const itemName = parts.slice(1, -1).join(' ');
            const item = await dbGet("SELECT * FROM auction_items WHERE status = 'active' AND item_name LIKE ?", [`%${itemName}%`]);
            if (!item) return await message.reply("❌ Товар не найден.", replyParams());
            if (String(item.seller_id) === String(userId)) return await message.reply("❌ Нельзя на свой товар.", replyParams());
            if (price <= item.current_price) return await message.reply(`❌ Ставка должна быть больше ${formatMoney(item.current_price)}$`, replyParams());
            if (balance < price) return await message.reply("❌ Недостаточно средств.", replyParams());
            const prevBidder = item.current_bidder;
            await dbRun("UPDATE auction_items SET current_price = ?, current_bidder = ? WHERE id = ?", [price, String(userId), item.id]);
            await dbRun("INSERT INTO auction_bids (item_id, bidder_id, amount, created_at) VALUES (?, ?, ?, ?)", [item.id, String(userId), price, Date.now()]);
            if (prevBidder) { try { await vk.api.messages.send({ peer_id: Number(prevBidder), message: `⚠️ Вашу ставку перебили на ${item.item_name}!\nНовая: ${formatMoney(price)}$`, random_id: 0 }); } catch(e) {} }
            return await message.reply(`✅ Ставка принята!\n💵 ${formatMoney(price)}$ на ${item.item_name}`, replyParams());
        }

        // ===== БИЗНЕСЫ =====
        if (cmdWord === 'бизнесы' || cmdWord === 'бизнес') {
            return await message.reply(`🏢 БИЗНЕСЫ\n\nВыберите тип 👇\n\n💡 Цены и доходы в кнопках`, replyParams(getBizTypesKb(userId), true));
        }
        if (cmdWord === 'мойбизнес') {
            const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (bizs.length === 0) return await message.reply(`❌ У вас нет бизнесов.\n\n💡 Купить: /бизнесы`, replyParams());
            const now = Date.now();
            let totalCanWithdraw = 0;

            if (bizs.length === 1) {
                const b = bizs[0]; const info = getBizInfo(b);
                const earned = Math.floor((now - (b.last_income || now)) * (info.data.incomePerDay / 86400000));
                const total = (b.balance || 0) + earned;
                const paidLeft = b.paid_until > now ? Math.ceil((b.paid_until - now) / 86400000) : 0;
                let paidStr;
                if (paidLeft > 0) paidStr = `✅ Оплачен на ${paidLeft} дн.`;
                else if (b.paid_until > 0) {
                    const overdue = Math.floor((now - b.paid_until) / 86400000);
                    const daysLeft = Math.max(0, 3 - overdue);
                    paidStr = `⚠️ ПРОСРОЧЕНО на ${overdue} дн. Слетит в аукцион через ${daysLeft} дн.! /банк`;
                } else paidStr = `⚠️ НЕ ОПЛАЧЕН — /банк`;
                const txt = `🏢 МОЙ БИЗНЕС\n👤 Владелец: ${await getFullName(userId)}\n\n${info.data.name}${b.location ? ' (' + b.location + ')' : ''}\n\n💪 Уровень: ${b.level || 1}/5\n📈 Доход: ${formatMoney(info.data.incomePerDay)}$/день\n💸 На балансе: ${formatMoney(total)}$\n⏰ ${paidStr}\n🆔 ID: ${b.id}\n\n💡 /банк — оплатить`;
                const kb = Keyboard.builder().inline()
                    .callbackButton({ label: '💰 Вывести', payload: { cmd: 'biz_withdraw', id: b.id, author: userId }, color: Keyboard.POSITIVE_COLOR })
                    .callbackButton({ label: '⬆️ Повысить', payload: { cmd: 'biz_upgrade', id: b.id, author: userId }, color: Keyboard.SECONDARY_COLOR }).row()
                    .callbackButton({ label: '🔥 Слить', payload: { cmd: 'biz_sell', id: b.id, author: userId }, color: Keyboard.NEGATIVE_COLOR })
                    .callbackButton({ label: '🏦 Оплатить', payload: { cmd: 'bank_pay', what: 'business', author: userId }, color: Keyboard.PRIMARY_COLOR });
                return await message.reply(txt, replyParams(kb.toString(), true));
            }
            let txt = `🏢 ВАШИ БИЗНЕСЫ (${bizs.length})\n\n`;
            for (const b of bizs) {
                const info = getBizInfo(b);
                const earned = Math.floor((now - (b.last_income || now)) * (info.data.incomePerDay / 86400000));
                const total = (b.balance || 0) + earned;
                totalCanWithdraw += total;
                const paidLeft = b.paid_until > now ? Math.ceil((b.paid_until - now) / 86400000) : 0;
                const paidStr = paidLeft > 0 ? `✅ Оплачен на ${paidLeft} дн.` : `⚠️ НЕ ОПЛАЧЕН`;
                txt += `${info.data.name}${b.location ? ' (' + b.location + ')' : ''}\n💪 Ур. ${b.level || 1}/5 | 💰 ${formatMoney(total)}$\n⏰ ${paidStr}\n🆔 ID: ${b.id}\n\n`;
            }
            txt += `💵 К выводу: ${formatMoney(totalCanWithdraw)}$`;
            const kb = Keyboard.builder().inline()
                .callbackButton({ label: `💰 Вывести всё (${formatShortMoney(totalCanWithdraw)}$)`, payload: { cmd: 'biz_withdraw_all', author: userId }, color: Keyboard.POSITIVE_COLOR }).row()
                .callbackButton({ label: '🏦 Оплатить все', payload: { cmd: 'bank_pay', what: 'business', author: userId }, color: Keyboard.PRIMARY_COLOR });
            return await message.reply(txt, replyParams(kb.toString(), true));
        }
        if (cmdWord === 'вывести') {
            const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (bizs.length === 0) return await message.reply("❌ У вас нет бизнесов.", replyParams());
            let totalE = 0; const now = Date.now();
            for (const b of bizs) {
                if (now - (b.last_withdraw || 0) < 3600000) continue;
                const info = getBizInfo(b);
                const earned = Math.floor((now - (b.last_income || now)) * (info.data.incomePerDay / 86400000));
                const total = (b.balance || 0) + earned;
                if (total > 0) { totalE += total; await dbRun("UPDATE businesses SET balance = 0, last_income = ?, last_withdraw = ? WHERE id = ?", [now, now, b.id]); }
            }
            if (totalE <= 0) return await message.reply("⏳ Вывод раз в час. Ждите.", replyParams());
            await updateBalance(userId, totalE);
            return await message.reply(`💸 Выведено: ${formatMoney(totalE)}$`, replyParams());
        }
        if (cmdWord === 'слитьбиз') {
            const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (bizs.length === 0) return await message.reply("❌ У вас нет бизнесов.", replyParams());
            let total = 0;
            for (const b of bizs) { const info = getBizInfo(b); total += Math.floor(info.data.price * 0.5); }
            await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(userId)]);
            await updateBalance(userId, total);
            return await message.reply(`🔥 Слито ${bizs.length} бизнес(ов) за ${formatMoney(total)}$`, replyParams());
        }
        // ФИКС: лимит 1 бизнес на игрока
        if (cmdWord === 'купитьбиз') {
            const bizQuery = parts.slice(1).join(' ').toLowerCase().trim();
            if (!bizQuery) return await message.reply("❌ Укажите бизнес: /купитьбиз Ларёк", replyParams());
            const anyBiz = await dbGet("SELECT COUNT(*) as c FROM businesses WHERE user_id = ?", [String(userId)]);
            if (anyBiz.c >= 1) return await message.reply(`❌ У вас уже есть бизнес! Максимум 1 бизнес на игрока.\n\n💡 Продайте существующий: /мойбизнес → 🔥 Слить`, replyParams());
            let selectedType = null;
            for (const [type, data] of Object.entries(BUSINESS_TYPES)) {
                if (type.includes(bizQuery) || data.name.toLowerCase().includes(bizQuery)) { selectedType = type; break; }
            }
            if (!selectedType) return await message.reply("❌ Такого бизнеса нет. /бизнесы", replyParams());
            const bt = BUSINESS_TYPES[selectedType];
            if (bt.canMultipleLocations) return await message.reply(`❌ Для ларьков выберите локацию через /бизнесы → 🏪 Ларьки`, replyParams());
            const cnt = await dbGet("SELECT COUNT(*) as c FROM businesses WHERE biz_type = ?", [selectedType]);
            if (cnt.c >= bt.maxSlotsPerLocation) return await message.reply(`❌ Мест нет! (${cnt.c}/${bt.maxSlotsPerLocation} занято)`, replyParams());
            if (balance < bt.price) return await message.reply(`❌ Нужно ${formatMoney(bt.price)}$`, replyParams());
            await updateBalance(userId, -bt.price);
            const paidUntil = Date.now() + 30 * 86400000;
            await dbRun("INSERT INTO businesses (user_id, biz_type, biz_name, location, level, balance, last_income, last_withdraw, paid_until, created_at) VALUES (?, ?, ?, ?, 1, 0, ?, 0, ?, ?)", [String(userId), selectedType, bt.name, null, Date.now(), paidUntil, Date.now()]);
            return await message.reply(`🎉 ПОЗДРАВЛЯЕМ С ПОКУПКОЙ БИЗНЕСА!\n\n${bt.name}\n💰 Цена: ${formatMoney(bt.price)}$\n📈 Доход: ${formatMoney(bt.incomePerDay)}$/день\n⏰ Оплачен на 30 дней\n\n⚠️ ВАЖНО: Не забывайте оплачивать!\n💡 /банк → Оплатить бизнес\n⚠️ 3 дня после окончания — бизнес слетит в аукцион!\n\n📊 Доход капает каждый день`, replyParams());
        }

        // ===== БАНК =====
        if (cmdWord === 'банк') return await message.reply(`🏦 БАНК\n\nЧто оплатить 👇\n\n💡 15,000$ / день`, replyParams(getBankKb(userId), true));
        if (cmdWord === 'мойдом') {
            const h = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'house'", [String(userId)]);
            if (!h) return await message.reply("❌ У вас нет дома.", replyParams());
            const now = Date.now();
            const paidLeft = userRow.home_paid_until > now ? Math.ceil((userRow.home_paid_until - now) / 86400000) : 0;
            const status = paidLeft > 0 ? `✅ Оплачен на ${paidLeft} дн.` : '⚠️ НЕ ОПЛАЧЕН — /банк';
            return await message.reply(`🏠 МОЙ ДОМ\n📍 Локация: ${h.location}\n🏆 Тир: Т${h.tier}\n⏰ ${status}\n\n💡 /банк — оплатить`, replyParams());
        }
        if (cmdWord === 'мойгараж') {
            const g = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'garage'", [String(userId)]);
            if (!g) return await message.reply("❌ У вас нет гаража.", replyParams());
            const now = Date.now();
            const paidLeft = userRow.garage_paid_until > now ? Math.ceil((userRow.garage_paid_until - now) / 86400000) : 0;
            const status = paidLeft > 0 ? `✅ Оплачен на ${paidLeft} дн.` : '⚠️ НЕ ОПЛАЧЕН — /банк';
            return await message.reply(`🏘️ МОЙ ГАРАЖ\n📍 Локация: ${g.location}\n🏆 Тир: Т${g.tier}\n⏰ ${status}\n\n💡 /банк — оплатить`, replyParams());
        }

        // ===== ИГРЫ =====
        const MIN_BET = 100;
        const INSUF = "У вас недостаточно средств мин ставка с 100 пожалуйста заработайте и придите играть";
        const INSUF_ALT = "У вас недостаточно средств минимальная ставка с 100 до вб";

        if (cmdWord === 'монетка') {
            let side = ["орел", "решка"].find(s => parts.includes(s));
            let betStr = parts.find(p => p !== side && p !== 'монетка'); let bet = parseAmount(betStr);
            if (!side || !betStr) return await message.reply("Для того чтобы играть а игру монетка орел/решка напишите пожалуйста /монетка решка/орел ставка например /монетка орел 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (isNaN(bet) || bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
            await updateBalance(userId, -bet);
            const res = Math.random() < 0.5 ? 'орел' : 'решка';
            const win = res === side;
            const prize = win ? bet * 2 : 0;
            if (win) await updateBalance(userId, prize);
            return await message.reply(`🪙 МОНЕТКА\n👤 ${await getFullName(userId)}\n💵 ${formatMoney(bet)}$\n🎲 ${res}\n${win ? `✅ ПОБЕДА!\n💰 +${formatMoney(prize)}$ (×2)` : `❌ ПРОИГРЫШ\n📉 -${formatMoney(bet)}$`}\n💳 ${formatMoney(await getBalance(userId))}$`, replyParams());
        }
        if (cmdWord === 'краш') {
            let autoStop, bet;
            if (parts.length === 2) { autoStop = 2.0; bet = parseAmount(parts[1]); }
            else if (parts.length >= 3) { autoStop = parseFloat(parts[1]); bet = parseAmount(parts[2]); }
            else return await message.reply("Для того чтобы играть игру краш напишите /краш ставка например: /краш 1 5000", replyParams());
            if (isNaN(autoStop) || autoStop < 1.01 || isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть игру краш напишите /краш ставка например: /краш 1 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (isNaN(bet) || bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
            await updateBalance(userId, -bet);
            const rand = Math.random(); let cp = rand > 0.03 ? Math.floor((1 / (1 - rand)) * 0.97 * 100) / 100 : 1.00;
            const win = cp >= autoStop;
            const prize = win ? Math.floor(bet * autoStop) : 0;
            if (win) await updateBalance(userId, prize);
            return await message.reply(`📈 КРАШ\n👤 ${await getFullName(userId)}\n💵 ${formatMoney(bet)}$\n🎯 ×${autoStop.toFixed(2)}\n📉 ×${cp.toFixed(2)}\n${win ? `✅ ПОБЕДА!\n💰 +${formatMoney(prize)}$` : `❌ ПРОИГРЫШ\n📉 -${formatMoney(bet)}$`}\n💳 ${formatMoney(await getBalance(userId))}$`, replyParams());
        }
        if (cmdWord === 'стакан') {
            let cup = parseInt(parts[1]) || parseInt(parts[2]); let bet = parseAmount(parts.find(p => p !== 'стакан' && !isNaN(parseInt(p)) && parseInt(p) > 3));
            if (cup < 1 || cup > 3 || isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть в игре стакан напишите /стакан цифр с 1-3 ставка например: /стакан 1 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
            await updateBalance(userId, -bet);
            const res = Math.floor(Math.random() * 3) + 1;
            const win = res === cup;
            const prize = win ? bet * 3 : 0;
            if (win) await updateBalance(userId, prize);
            return await message.reply(`🥤 СТАКАН\n👤 ${await getFullName(userId)}\n💵 ${formatMoney(bet)}$\n🎯 ${cup}\n🎲 ${res}\n${win ? `✅ ПОБЕДА!\n💰 +${formatMoney(prize)}$ (×3)` : `❌ ПРОИГРЫШ\n📉 -${formatMoney(bet)}$`}\n💳 ${formatMoney(await getBalance(userId))}$`, replyParams());
        }
        if (cmdWord === 'кубик') {
            let guess = parseInt(parts[1]) || parseInt(parts[2]); let bet = parseAmount(parts.find(p => p !== 'кубик' && !isNaN(parseInt(p)) && parseInt(p) > 6));
            if (guess < 1 || guess > 6 || isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть в игре кубик напишите /кубик цифр ставка например: /кубик 4 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
            await updateBalance(userId, -bet);
            const res = Math.floor(Math.random() * 6) + 1;
            const win = res === guess;
            const prize = win ? bet * 6 : 0;
            if (win) await updateBalance(userId, prize);
            return await message.reply(`🎲 КУБИК\n👤 ${await getFullName(userId)}\n💵 ${formatMoney(bet)}$\n🎯 ${guess}\n🎲 ${res}\n${win ? `✅ ПОБЕДА!\n💰 +${formatMoney(prize)}$ (×6)` : `❌ ПРОИГРЫШ\n📉 -${formatMoney(bet)}$`}\n💳 ${formatMoney(await getBalance(userId))}$`, replyParams());
        }
        if (cmdWord === 'автомат') {
            let bet = parseAmount(parts[1]);
            if (isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть в игре автомат напишите /автомат ставка например: /автомат 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
            await updateBalance(userId, -bet);
            const es = ['🍒', '🍋', '🍇', '💎', '7️⃣'];
            const r1 = es[Math.floor(Math.random() * 5)], r2 = es[Math.floor(Math.random() * 5)], r3 = es[Math.floor(Math.random() * 5)];
            let prize = (r1 === r2 && r2 === r3) ? bet * 10 : (r1 === r2 || r2 === r3 || r1 === r3) ? bet * 2 : 0;
            if (prize > 0) await updateBalance(userId, prize);
            return await message.reply(`🎰 АВТОМАТ\n👤 ${await getFullName(userId)}\n💵 ${formatMoney(bet)}$\n🎰 [${r1}|${r2}|${r3}]\n${prize > 0 ? `✅ ПОБЕДА!\n💰 +${formatMoney(prize)}$` : `❌ ПРОИГРЫШ\n📉 -${formatMoney(bet)}$`}\n💳 ${formatMoney(await getBalance(userId))}$`, replyParams());
        }
        if (cmdWord === 'блэкджек') {
            let bet = parseAmount(parts[1]);
            if (isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть в игре блэкджек напишите /блэкджек ставка например: /блэкджек 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
            await updateBalance(userId, -bet);
            const p = Math.floor(Math.random() * 10) + 12, d = Math.floor(Math.random() * 10) + 12;
            const win = p > d && p <= 21;
            const prize = win ? bet * 2 : 0;
            if (win) await updateBalance(userId, prize);
            return await message.reply(`🃏 БЛЭКДЖЕК\n👤 ${await getFullName(userId)}\n💵 ${formatMoney(bet)}$\n🃏 Вы: ${p}\n🃏 Дилер: ${d}\n${win ? `✅ ПОБЕДА!\n💰 +${formatMoney(prize)}$` : `❌ ПРОИГРЫШ\n📉 -${formatMoney(bet)}$`}\n💳 ${formatMoney(await getBalance(userId))}$`, replyParams());
        }
        if (cmdWord === 'дрим') {
            const guess = parseInt(parts[1]); const betStr = parts[2]; let actualBet = parseAmount(betStr);
            if (!guess || guess < 1 || guess > 7 || isNaN(actualBet) || actualBet <= 0) return await message.reply("Для того чтобы играть в игре дрим напишите /дрим цифр с 1-7 ставка например: /дрим 1 5000", replyParams());
            if (actualBet === 'ALL') actualBet = balance;
            if (actualBet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (actualBet > balance) return await message.reply(INSUF_ALT, replyParams());
            await updateBalance(userId, -actualBet);
            const res = Math.floor(Math.random() * 7) + 1;
            const win = res === guess;
            const prize = win ? actualBet * 7 : 0;
            if (win) await updateBalance(userId, prize);
            return await message.reply(`💎 ДРИМ\n👤 ${await getFullName(userId)}\n💵 ${formatMoney(actualBet)}$\n🎯 ${guess}\n🎲 ${res}\n${win ? `✅ ПОБЕДА!\n💰 +${formatMoney(prize)}$ (×7)` : `❌ ПРОИГРЫШ\n📉 -${formatMoney(actualBet)}$`}\n💳 ${formatMoney(await getBalance(userId))}$`, replyParams());
        }
        // ФИКС: рулетка — валидация
        if (cmdWord === 'рулетка' || cmdWord === 'рул') {
            if (parts.length < 3) return await message.reply("Для создания игры рулетка напишите команду затем цвет красное/черное чет/нечет ставка\nНапример: /рулетка красное 3000", replyParams());
            let choice = parts[1]; let betStr = parts[2];
            if (!isNaN(parseInt(parts[1]))) { choice = parts[2]; betStr = parts[1]; }
            let bet = parseAmount(betStr);
            const vr = ["красное","красный","кр"]; const vb = ["черное","черный","чр"]; const ve = ["чет","четное"]; const vo = ["нечет","нечетное"];
            const choiceNum = parseInt(choice);
            const isNumberChoice = !isNaN(choiceNum) && choiceNum >= 0 && choiceNum <= 36;
            const isValidChoice = vr.includes(choice.toLowerCase()) || vb.includes(choice.toLowerCase()) || ve.includes(choice.toLowerCase()) || vo.includes(choice.toLowerCase()) || isNumberChoice;
            if (!isValidChoice) {
                return await message.reply(`❌ Неверный выбор!\n\n📌 Укажите: красное / чёрное / чёт / нечёт\n📌 Или число от 0 до 36\n\n📌 Примеры:\n/рулетка красное 1000\n/рулетка черное 5000\n/рулетка 17 2000\n/рулетка чет 1000`, replyParams());
            }
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
            const res = Math.floor(Math.random() * 36) + 1;
            const rn = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
            let iw = false; let cn = rn.includes(res) ? "Красное" : "Черное"; let cc = rn.includes(res) ? 'red' : 'black';
            if (parseInt(choice) === res) iw = true;
            else if (vr.includes(choice.toLowerCase()) && rn.includes(res)) iw = true;
            else if (vb.includes(choice.toLowerCase()) && !rn.includes(res)) iw = true;
            else if (ve.includes(choice.toLowerCase()) && res % 2 === 0) iw = true;
            else if (vo.includes(choice.toLowerCase()) && res % 2 !== 0) iw = true;
            await updateBalance(userId, -bet);
            const prize = iw ? bet * 2 : 0;
            if (iw) await updateBalance(userId, prize);
            let att = null;
            try { const pb = await generateRouletteImage(res, cc); if (pb) att = (await vk.upload.messagePhoto({ source: { value: pb } })).toString(); } catch(e) {}
            const msg = `🎰 РУЛЕТКА\n👤 ${await getFullName(userId)}\n💵 ${formatMoney(bet)}$\n🎯 ${choice}\n🎲 ${res} (${cn})\n${iw ? `✅ ПОБЕДА!\n💰 +${formatMoney(prize)}$` : `❌ ПРОИГРЫШ\n📉 -${formatMoney(bet)}$`}\n💳 ${formatMoney(await getBalance(userId))}$`;
            return await message.reply({ message: msg, attachment: att || undefined, disable_mentions: 1 });
        }
        if (cmdWord === 'фортуна') {
            const ct = Math.floor(Date.now() / 1000);
            const lu = (await dbGet("SELECT last_used FROM fortune_cd WHERE user_id = ?", [String(userId)]))?.last_used || 0;
            if (ct - lu < 86400) return await message.reply(`🎡 Вы уже крутанули фортуну!\n\n⏳ Приходите через ${formatTimeLeft((86400 - (ct - lu)) * 1000)}`, replyParams());
            if (balance < MIN_BET) return await message.reply(INSUF, replyParams());
            return await message.reply(`🎡 ФОРТУНА\n\nКрутанём? 😈\n\n🎁 Награды: 1кк, 2кк, 3кк, 500 опыта, 5 лвл, 10 лвл\n\n💰 Стоимость: 100$\n⏳ Раз в 24 часа`, replyParams(getFortuneKb(), true));
        }
        if (cmdWord === 'мины') {
            let bet = parseAmount(parts[1]);
            if (isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть игру мины напишите /мины потом ставка например: /мины 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
            const gameId = String(Math.floor(Math.random() * 90000) + 10000);
            await dbRun("INSERT INTO games (game_id, user_id, bet, mines, opened, multiplier, msg_id, start_time) VALUES (?, ?, ?, '[]', '[]', 1.0, ?, 0)", [gameId, String(userId), bet, String(message.id)]);
            return await message.reply(`💣 МИНЫ\n💵 ${bet}$\n\nВыберите кол-во мин:`, replyParams(getMinesCountKb(gameId), true));
        }

        // ===== ПЕРЕВОД =====
        if (cmdWord === 'перевод') {
            if (!message.hasReplyMessage) return await message.reply("❌ Формат: /перевод [сумма] (ответом)", replyParams());
            const amount = parseAmount(parts[1]);
            if (!amount || amount === 'ALL' || amount < 50) return await message.reply("❌ Сумма от 50$", replyParams());
            if (amount > balance) return await message.reply("❌ Недостаточно", replyParams());
            await updateBalance(userId, -amount);
            await updateBalance(message.replyMessage.senderId, amount);
            return await message.reply(`💸 Переведено ${formatMoney(amount)}$ — ${await getFullName(message.replyMessage.senderId)}`, replyParams());
        }

        // ===== КУПИТЬ МАШИНУ =====
        if (cmdWord === 'купить' && parts[1] && (parts[1] === 'машина' || parts[1] === 'машину')) {
            const query = parts.slice(2).join(' ').toLowerCase().trim();
            if (!query) return await message.reply("❌ /купить машина BMW M5 F90", replyParams());
            let found = null;
            for (const c of CAR_LOW) if (c.name.toLowerCase().includes(query)) { found = c; break; }
            if (!found) for (const c of CAR_MEDIUM) if (c.name.toLowerCase().includes(query)) { found = c; break; }
            if (!found) for (const c of CAR_HIGH) if (c.name.toLowerCase().includes(query)) { found = c; break; }
            if (!found) return await message.reply("❌ Машина не найдена. /автосалон", replyParams());
            let cs = JSON.parse(userRow.cars || '[]');
            if (cs.length >= 30) return await message.reply("⚠️ 30/30 машин!", replyParams());
            if (balance < found.price) return await message.reply(`❌ Нужно ${formatMoney(found.price)}$`, replyParams());
            await updateBalance(userId, -found.price);
            cs.push(found.name);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(cs), String(userId)]);
            return await message.reply(`🎉 Куплена ${found.name} за ${formatMoney(found.price)}$!`, replyParams());
        }

        // ===== СЛИТЬ =====
        if (cmdWord === 'слить') {
            if (!parts[1]) return await message.reply("Для того чтобы слить автомобиль напишите /слить названия машин либо если хотите слить все машины то /слить все", replyParams());
            const query = parts.slice(1).join(' ').toLowerCase().trim();
            let cs = JSON.parse(userRow.cars || '[]');
            if (cs.length === 0) return await message.reply("❌ У вас нет машин.", replyParams());
            if (query === 'все' || query === 'всё') {
                let total = 0;
                for (const cn of cs) total += getCarGosPrice(cn);
                await updateBalance(userId, total);
                await dbRun("UPDATE users SET cars = '[]' WHERE user_id = ?", [String(userId)]);
                return await message.reply(`🚗 Вы успешно слили ВСЕ машины!\n💰 Получено: ${formatMoney(total)}$`, replyParams());
            }
            const idx = cs.findIndex(c => c.toLowerCase().includes(query));
            if (idx === -1) return await message.reply("❌ У вас нет такой машины.", replyParams());
            const cn = cs[idx];
            const price = getCarGosPrice(cn);
            const cid = pendingCarSellId++;
            const hasPlate = /\s*\[.*?\]\s*$/.test(cn);
            const pt = hasPlate ? cn.match(/\[(.*?)\]/)[1] : 'Нет';
            pendingCarSells.set(cid, { userId, carIndex: idx, carName: cn, price });
            return await message.reply(`🚗 ПРОДАЖА В ГОСС\n🚘 ${cn.replace(/\s*\[.*?\]\s*$/, '')}\n🔢 Номер: ${pt}\n💰 ${formatMoney(price)}$\n\n❓ Вы уверены?`, replyParams(getCarConfirmKb(cid), true));
        }
        if (cmdWord === 'продатьмашину') {
            if (parts.length < 3) return await message.reply("❌ Формат: /продатьмашину [№] [цена] (ответом)\nПример: /продатьмашину 1 5000000", replyParams());
            let tid = message.hasReplyMessage ? message.replyMessage.senderId : null;
            let cn = parseInt(parts[1]); let price = parseAmount(parts[2]);
            if (!tid && parts[3]) { tid = await resolveUserFromMessage({ hasReplyMessage: false }, parts.slice(2).join(' ')); price = parseAmount(parts[3]); }
            if (!tid || tid === userId) return await message.reply("❌ Укажите покупателя (ответом или @).", replyParams());
            if (isNaN(cn) || cn < 1 || isNaN(price) || price <= 0) return await message.reply("❌ Проверьте номер и цену.", replyParams());
            const cs = JSON.parse(userRow.cars || '[]');
            if (cn > cs.length) return await message.reply("❌ Нет машины с таким номером.", replyParams());
            const carName = cs[cn - 1];
            const s = await dbRun("INSERT INTO car_sales (seller_id, buyer_id, car_index, price, status) VALUES (?, ?, ?, ?, 'pending')", [String(userId), String(tid), cn - 1, price]);
            const sm = `🤝 ПРЕДЛОЖЕНИЕ\n👤 Продавец: ${await getFullName(userId)}\n🚗 Машина: ${carName}\n💰 Цена: ${formatMoney(price)}$`;
            try { await vk.api.messages.send({ peer_id: tid, message: sm, keyboard: getCarSaleKb(s.lastID), random_id: 0 }); } catch(e) {}
            return await message.reply(`✅ Предложение отправлено ${await getFullName(tid)} в ЛС!`, replyParams());
        }

        // ===== НОМЕРА (2 цифры регион) =====
        if (cmdWord === 'купитьномера') {
            if (!parts[1]) return await message.reply("❌ Формат: /купитьномера [номер] [регион]\nПример: /купитьномера х777ам 95", replyParams());
            const plate = parts.slice(1).join(' ');
            const pr = /^[а-яё]{1,3}\d{3}[а-яё]{2}\s?\d{2}$/i;
            if (!pr.test(plate)) return await message.reply(`❌ Неверный формат номера!\n\n📌 Пример: х777ам 95\n📌 Только русские буквы\n📌 Регион: ровно 2 цифры (95, 67, 97, 05, 77, 99)`, replyParams());
            const existing = await dbGet("SELECT owner_id FROM license_plates WHERE plate = ?", [plate]);
            if (existing) return await message.reply(`❌ Номер ${plate} уже занят другим игроком!\n\nВыберите другой номер.`, replyParams());
            const price = 5000000;
            if (balance < price) return await message.reply(`❌ Недостаточно средств!\n💰 Нужно: ${formatMoney(price)}$\n💳 У вас: ${formatMoney(balance)}$`, replyParams());
            await updateBalance(userId, -price);
            await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [plate, String(userId)]);
            return await message.reply(`✅ Номер успешно куплен!\n🚘 Ваш номер: ${plate}\n💰 Списано: ${formatMoney(price)}$\n\n💡 /надетьномера — повесить\n💡 /моиномера — список`, replyParams());
        }
        if (cmdWord === 'надетьномера') {
            if (parts.length < 3) return await message.reply("❌ Формат: /надетьномера [машина] [номер]\nПример: /надетьномера BMW m5 f90 х777ам 95", replyParams());
            let pp = [];
            const lw = parts[parts.length - 1];
            if (/^\d{2}$/.test(lw)) pp = [parts[parts.length - 2], parts[parts.length - 1]]; else pp = [parts[parts.length - 1]];
            const plate = pp.join(' ');
            const cq = parts.slice(1, parts.length - pp.length).join(' ').toLowerCase();
            const po = await dbGet("SELECT owner_id FROM license_plates WHERE plate = ?", [plate]);
            if (!po || po.owner_id !== String(userId)) return await message.reply(`❌ У вас нет номера ${plate}!\n\n💡 Купить: /купитьномера ${plate}`, replyParams());
            const cs = JSON.parse(userRow.cars || '[]');
            const ci = cs.findIndex(c => { const cl = c.replace(/\s*\[.*?\]\s*$/, '').toLowerCase(); return cl.includes(cq) || cq.includes(cl); });
            if (ci === -1) return await message.reply(`❌ У вас нет машины "${cq}" в автопарке!\n\n💡 Проверьте: /мои тачки`, replyParams());
            const already = cs.findIndex(c => c.includes(`[${plate}]`));
            if (already !== -1) return await message.reply(`❌ Номер ${plate} уже надет на другую машину!\n\n💡 Сначала снимите: /снятьномера ${plate}`, replyParams());
            const clean = cs[ci].replace(/\s*\[.*?\]\s*$/, '');
            cs[ci] = `${clean} [${plate}]`;
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(cs), String(userId)]);
            return await message.reply(`✅ Номер ${plate} успешно надет!\n🚗 Машина: ${clean}\n🔢 Номер: ${plate}\n\n💡 /мои тачки — проверить`, replyParams());
        }
        if (cmdWord === 'снятьномера') {
            if (!parts[1]) return await message.reply("❌ Формат: /снятьномера [номер] [регион]\nПример: /снятьномера х777ам 95", replyParams());
            const plate = parts.slice(1).join(' ');
            const cs = JSON.parse(userRow.cars || '[]');
            const ci = cs.findIndex(c => c.includes(`[${plate}]`));
            if (ci === -1) return await message.reply(`❌ Нет машины с номером ${plate}!\n\n💡 Проверьте: /мои тачки`, replyParams());
            const nn = cs[ci].replace(` [${plate}]`, '');
            cs[ci] = nn;
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(cs), String(userId)]);
            return await message.reply(`✅ Номер ${plate} успешно снят!\n🚗 Машина: ${nn}\n🔢 Номер: ${plate}\n\n💡 Номер остался у вас — можно повесить на другую машину`, replyParams());
        }
        if (cmdWord === 'моиномера') {
            const ps = await dbAll("SELECT plate FROM license_plates WHERE owner_id = ?", [String(userId)]);
            if (ps.length === 0) return await message.reply("❌ У вас нет купленных номеров.\n\n💡 Купить: /купитьномера х777ам 95", replyParams());
            let txt = `🚘 ВАШИ НОМЕРА (${ps.length})\n\n`;
            for (let i = 0; i < ps.length; i++) txt += `${i+1}) ${ps[i].plate}\n`;
            txt += `\n💡 /надетьномера [машина] [номер]\n💡 /снятьномера [номер]`;
            return await message.reply(txt, replyParams());
        }

        // ===== ДОЛГИ =====
        if (cmdWord === 'датьдолг') {
            if (!message.hasReplyMessage && parts.length < 4) return await message.reply("❌ Формат: /датьдолг [дней] [сумма] (ответом) или /датьдолг @ник [дней] [сумма]", replyParams());
            let tid = null, days = 0, amount = 0;
            if (message.hasReplyMessage) { tid = message.replyMessage.senderId; days = parseInt(parts[1]); amount = parseAmount(parts[2]); }
            else { tid = await resolveUserFromMessage({ hasReplyMessage: false }, parts[1]); days = parseInt(parts[2]); amount = parseAmount(parts[3]); }
            if (!tid || tid === userId) return await message.reply("❌ Укажите игрока.", replyParams());
            if (isNaN(days) || days < 1 || isNaN(amount) || amount <= 0) return await message.reply("❌ Формат: /датьдолг [дней] [сумма]", replyParams());
            if (balance < amount) return await message.reply(`❌ Недостаточно средств!\n💰 Нужно: ${formatMoney(amount)}$\n💳 У вас: ${formatMoney(balance)}$`, replyParams());
            const dd = Date.now() + days * 86400000;
            const d = await dbRun("INSERT INTO debts (lender_id, borrower_id, amount, due_date, status) VALUES (?, ?, ?, ?, 'pending')", [String(userId), String(tid), amount, dd]);
            const dm = `🤝 ПРЕДЛОЖЕНИЕ ДОЛГА\n👤 Кредитор: ${await getFullName(userId)}\n📅 Срок: ${days} дн.\n💵 Сумма: ${formatMoney(amount)}$\n\n${await getFullName(tid)}, взять долг?`;
            try { await vk.api.messages.send({ peer_id: peerId, message: dm, keyboard: getDebtKb(d.lastID), random_id: 0 }); } catch(e) {}
            return await message.reply(`✅ Предложение долга отправлено ${await getFullName(tid)}!`, replyParams());
        }
        if (cmdWord === 'вернутьдолг') {
            if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение кредитора: /вернутьдолг [сумма]", replyParams());
            const lid = message.replyMessage.senderId;
            const amount = parseAmount(parts[1]);
            if (isNaN(amount) || amount <= 0) return await message.reply("❌ Формат: /вернутьдолг [сумма]", replyParams());
            const debt = await dbGet("SELECT * FROM debts WHERE lender_id = ? AND borrower_id = ? AND status = 'active'", [String(lid), String(userId)]);
            if (!debt) return await message.reply("❌ У вас нет активного долга перед этим игроком!", replyParams());
            if (balance < amount) return await message.reply(`❌ Недостаточно средств!\n💰 Нужно: ${formatMoney(amount)}$\n💳 У вас: ${formatMoney(balance)}$`, replyParams());
            if (amount > debt.amount) return await message.reply(`❌ Нельзя вернуть больше, чем должны!\n💵 Ваш долг: ${formatMoney(debt.amount)}$`, replyParams());
            await updateBalance(userId, -amount);
            await updateBalance(lid, amount);
            if (amount === debt.amount) { await dbRun("UPDATE debts SET status = 'paid' WHERE id = ?", [debt.id]); return await message.reply(`✅ Вы полностью погасили долг перед ${await getFullName(lid)}!\n💰 Возвращено: ${formatMoney(amount)}$`, replyParams()); }
            await dbRun("UPDATE debts SET amount = amount - ? WHERE id = ?", [amount, debt.id]);
            return await message.reply(`✅ Частичный возврат!\n💰 Возвращено: ${formatMoney(amount)}$\n💵 Остаток долга: ${formatMoney(debt.amount - amount)}$`, replyParams());
        }
        if (cmdWord === 'моидолги' || cmdWord === 'мойдолг') {
            const ds = await dbAll("SELECT * FROM debts WHERE borrower_id = ? AND status = 'active'", [String(userId)]);
            if (ds.length === 0) return await message.reply("✅ У вас нет активных долгов.", replyParams());
            let txt = `💳 ВАШИ ДОЛГИ (${ds.length})\n\n`;
            for (const d of ds) txt += `▪️ ${await getFullName(d.lender_id)} — ${formatMoney(d.amount)}$ (до ${new Date(d.due_date).toLocaleDateString('ru-RU')})\n`;
            txt += `\n💡 Возврат: /вернутьдолг [сумма] (ответом кредитору)`;
            return await message.reply(txt, replyParams());
        }
        if (cmdWord === 'долги') {
            const ds = await dbAll("SELECT * FROM debts WHERE lender_id = ? AND status = 'active'", [String(userId)]);
            if (ds.length === 0) return await message.reply("✅ Вам никто не должен.", replyParams());
            let txt = `💳 ВАМ ДОЛЖНЫ (${ds.length})\n\n`;
            for (const d of ds) txt += `▪️ ${await getFullName(d.borrower_id)} — ${formatMoney(d.amount)}$ (до ${new Date(d.due_date).toLocaleDateString('ru-RU')})\n`;
            return await message.reply(txt, replyParams());
        }
        if (cmdWord === 'правиладолг') {
            return await message.reply(`📜 ПРАВИЛА ДОЛГОВ\n\n1️⃣ Долг даётся на указанный срок.\n2️⃣ Если не вернул вовремя — кредитор обращается к владельцу.\n3️⃣ Возврат: /вернутьдолг [сумма] (ответом кредитору).\n4️⃣ Мои долги: /моидолги\n5️⃣ Кто должен мне: /долги\n6️⃣ Дать долг: /датьдолг [дней] [сумма] (ответом).`, replyParams());
        }

        // ===== ДОМА / ГАРАЖИ =====
        if (cmdWord === 'дома') {
            let txt = `🏠 ДОМА\n\n`; let i = 1;
            for (const [key, data] of Object.entries(PROPERTY_DATA)) {
                const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'house'", [data.name]);
                const free = 20 - c.c;
                txt += `${i}. ${data.name} — ${formatMoney(data.housePrice)}$\n📊 Занято: ${c.c}/20 | Свободно: ${free}\n\n`;
                i++;
            }
            return await message.reply(txt + `💡 /купить дом топ [№] [Локация]\n💡 /снестидом\n💡 /мойдом`, replyParams());
        }
        if (cmdWord === 'гаражи') {
            let txt = `🏘️ ГАРАЖИ\n\n`; let i = 1;
            for (const [key, data] of Object.entries(PROPERTY_DATA)) {
                const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'garage'", [data.name]);
                const free = 20 - c.c;
                txt += `${i}. ${data.name} — ${formatMoney(data.garagePrice)}$\n📊 Занято: ${c.c}/20 | Свободно: ${free}\n\n`;
                i++;
            }
            return await message.reply(txt + `💡 /купить гараж топ [№] [Локация]\n💡 /снестигараж\n💡 /мойгараж`, replyParams());
        }
        if (cmdWord === 'купить' && (parts[1] === 'дом' || parts[1] === 'гараж')) {
            const pstr = parts[1]; const pt = pstr === 'дом' ? 'house' : 'garage';
            let tn = 0; let ln = '';
            if (parts[2] && parts[2].toLowerCase() === 'топ') { tn = parseInt(parts[3]); ln = parts.slice(4).join(' ').toLowerCase().trim(); }
            else { tn = parseInt(parts[2]); ln = parts.slice(3).join(' ').toLowerCase().trim(); }
            if (!tn || !ln) return await message.reply(`❌ Формат: /купить ${pstr} топ [№] [Локация]`, replyParams());
            const ep = await dbGet("SELECT id FROM properties WHERE owner_id = ? AND type = ?", [String(userId), pt]);
            if (ep) return await message.reply(`❌ У вас уже есть ${pstr}! Можно иметь только один.`, replyParams());
            const cr = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = ?", [ln, pt]);
            if (cr.c >= 20) return await message.reply(`❌ В локации "${ln}" больше нет свободных ${pstr} (20/20)!`, replyParams());
            let sl = null;
            for (const [k, d] of Object.entries(PROPERTY_DATA)) { if (k.includes(ln) || d.name.toLowerCase().includes(ln)) { sl = { key: k, ...d }; break; } }
            if (!sl) return await message.reply("❌ Локация не найдена.", replyParams());
            const price = pt === 'house' ? sl.housePrice : sl.garagePrice;
            if (balance < price) return await message.reply(`❌ Недостаточно монеток! Нужно ${formatMoney(price)}$`, replyParams());
            await updateBalance(userId, -price);
            await dbRun("INSERT INTO properties (type, location, tier, owner_id) VALUES (?, ?, ?, ?)", [pt, sl.name, tn, String(userId)]);
            if (pt === 'house') await dbRun("UPDATE users SET home_paid_until = ? WHERE user_id = ?", [Date.now() + 30 * 86400000, String(userId)]);
            else await dbRun("UPDATE users SET garage_paid_until = ? WHERE user_id = ?", [Date.now() + 30 * 86400000, String(userId)]);
            return await message.reply(`✅ ${pstr === 'дом' ? '🏠' : '🏘️'} Успешно куплен ${pstr}!\n📍 ${sl.name}\n🏆 Тир: Т${tn}\n💰 ${formatMoney(price)}$\n⏰ Оплачен на 30 дней`, replyParams());
        }
        if (cmdWord === 'снестидом' || cmdWord === 'снестигараж') {
            const pt = cmdWord === 'снестидом' ? 'house' : 'garage';
            const pn = cmdWord === 'снестидом' ? 'дом' : 'гараж';
            const mp = await dbGet("SELECT id, location FROM properties WHERE owner_id = ? AND type = ? ORDER BY id DESC LIMIT 1", [String(userId), pt]);
            if (!mp) return await message.reply(`❌ У вас нет ${pn} для сноса!`, replyParams());
            await dbRun("DELETE FROM properties WHERE id = ?", [mp.id]);
            const rf = pt === 'house' ? 2500000 : 500000;
            await updateBalance(userId, rf);
            return await message.reply(`🏛️ Вы снесли ${pn} в ${mp.location}!\n💰 Компенсация: ${formatMoney(rf)}$`, replyParams());
        }
        if (cmdWord === 'продать' && (parts[1] === 'дом' || parts[1] === 'гараж')) {
            const pstr = parts[1]; const pt = pstr === 'дом' ? 'house' : 'garage';
            if (!message.hasReplyMessage) return await message.reply(`❌ Ответьте на сообщение покупателя: /продать ${pstr} [сумма]`, replyParams());
            const bid = message.replyMessage.senderId; const price = parseAmount(parts[2]);
            if (!price || price < 1000) return await message.reply("❌ Укажите сумму (от 1000$).", replyParams());
            if (bid === userId) return await message.reply("❌ Нельзя продать себе.", replyParams());
            const mp = await dbGet("SELECT id, location, type FROM properties WHERE owner_id = ? AND type = ? ORDER BY id DESC LIMIT 1", [String(userId), pt]);
            if (!mp) return await message.reply(`❌ У вас нет ${pstr} для продажи!`, replyParams());
            const tr = await dbRun("INSERT INTO trades (seller_id, buyer_id, type, prop_id, price, status) VALUES (?, ?, ?, ?, ?, 'pending')", [String(userId), String(bid), pt, mp.id, price]);
            return await message.reply(`🤝 ПРЕДЛОЖЕНИЕ\n👤 Продавец: ${await getFullName(userId)}\n👤 Покупатель: ${await getFullName(bid)}\n🏠 Товар: ${pstr} (${mp.location})\n💰 Цена: ${formatMoney(price)}$`, replyParams(getTradeKb(tr.lastID), true));
        }
        if (cmdWord === 'дондом' || cmdWord === 'донгараж') {
            const pt = cmdWord === 'дондом' ? 'house' : 'garage';
            const em = cmdWord === 'дондом' ? '🏠' : '🏘️';
            const tn = cmdWord === 'дондом' ? 'ДОМОВ' : 'ГАРАЖЕЙ';
            const rows = await dbAll(`SELECT p.id, p.location, p.tier, p.owner_id as user_id FROM properties p WHERE p.type = ? AND p.tier BETWEEN 1 AND 20 ORDER BY p.tier ASC, p.id ASC LIMIT 20`, [pt]);
            if (rows.length === 0) return await message.reply(`${em} Нет ${tn.toLowerCase()} с тирами Т1-Т20.`, replyParams());
            const oids = [...new Set(rows.map(r => r.user_id))]; let oi = [];
            if (oids.length > 0) { try { oi = await vk.api.users.get({ user_ids: oids.join(',') }); } catch(e) {} }
            let txt = `${em} ТОП 20 ${tn} (Т1-Т20)\n\n`;
            const ems = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟","1️⃣1️⃣","1️⃣2️⃣","1️⃣3️⃣","1️⃣4️⃣","1️⃣5️⃣","1️⃣6️⃣","1️⃣7️⃣","1️⃣8️⃣","1️⃣9️⃣","2️⃣0️⃣"];
            for (let i = 0; i < rows.length; i++) {
                const r = rows[i]; const ui = oi.find(u => u.id == r.user_id);
                const on = ui ? `[id${ui.id}|${ui.first_name} ${ui.last_name || ''}]` : 'Неизвестно';
                txt += `${ems[i]} [ID:${r.id}] ${r.location} Т${r.tier} — ${on}\n`;
            }
            return await message.reply(txt, replyParams());
        }

        // ===== ПРОФИЛЬ =====
        if (cmdWord === 'профиль' || cmdWord === 'баланс') {
            let pid = userId;
            if (message.hasReplyMessage) pid = message.replyMessage.senderId;
            else {
                const rest = parts.slice(1).join(' ');
                const im = rest.match(/\[id(\d+)\|/i); const mm = rest.match(/@([a-zA-Z0-9._]+)/i);
                if (im) pid = parseInt(im[1]);
                else if (mm) { try { const r = await vk.api.utils.resolveScreenName({ screen_name: mm[1] }); if (r.type === 'user') pid = r.object_id; } catch(e) {} }
            }
            const pu = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(pid)]);
            if (!pu) return await message.reply("❌ Игрок не найден.", replyParams());
            const pb = await getBalance(pid); const pr = await getReputation(pid);
            const pip = pu.premium_until > Date.now();
            const pro = (await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(pid)]))?.role || 'Игрок';
            const hd = await dbGet("SELECT location, tier FROM properties WHERE owner_id = ? AND type = 'house' LIMIT 1", [String(pid)]);
            const gd = await dbGet("SELECT location, tier FROM properties WHERE owner_id = ? AND type = 'garage' LIMIT 1", [String(pid)]);
            const bc = (await dbGet("SELECT COUNT(*) as c FROM businesses WHERE user_id = ?", [String(pid)]))?.c || 0;
            const premStr = pip ? `До ${new Date(pu.premium_until).toLocaleDateString('ru-RU')}` : "Нет";
            const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(pid)]);
            const spec = sc ? sc.count : 0; const wc = pu.winter_cases || 0;
            const pc = JSON.parse(pu.cars || '[]');
            const txt = `🎄 ПРОФИЛЬ\n👤 ${await getFullName(pid)}\n\n💰 Баланс: ${formatMoney(pb)}$\n📱 Тел: ${pu.sim_card || "Нет"}\n💎 Премиум: ${premStr}\n📊 Реп: ${pr}\n⭐ Ур: ${pu.level} (${pu.xp}/2000 XP)\n📅 Рег: ${pu.reg_date || "—"}\n👑 ${pro}\n❄️ Зимних кейсов: ${wc}\n🌟 Особых кейсов: ${spec}\n🚗 Машин: ${pc.length}/30\n🏢 Бизнесов: ${bc}\n🏠 Дом: ${hd ? hd.location + ' Т' + hd.tier : "Нет"}\n🏘️ Гараж: ${gd ? gd.location + ' Т' + gd.tier : "Нет"}\n🏛️ Орг: ${pu.org || "Нет"}\n🌍 Страна: ${pu.country || "Нет"}\n🆔 ${pid}`;
            let att = null;
            try { const pb2 = await generateProfileImage(pid); if (pb2) att = (await vk.upload.messagePhoto({ source: { value: pb2 } })).toString(); } catch(e) {}
            const pkb = Keyboard.builder().inline().callbackButton({ label: '🚗 Мои тачки', payload: { cmd: 'my_cars', author: pid }, color: Keyboard.PRIMARY_COLOR });
            return await message.reply({ message: txt, attachment: att || undefined, keyboard: pkb.toString(), disable_mentions: 1 });
        }
        if (cmdWord === 'мои тачки' || (cmdWord === 'мои' && parts[1] === 'тачки') || cmdWord === 'ревард') {
            const cs = JSON.parse(userRow.cars || '[]');
            const rs = JSON.parse(userRow.reward_cars || '[]');
            if (cmdWord === 'ревард') {
                if (rs.length === 0) return await message.reply("🏆 У вас нет машин в Реварде.", replyParams());
                return await message.reply(`🏆 РЕВАРД (${rs.length}/10)\n\n${rs.map((c,i) => `${i+1}) ${c}`).join('\n')}`, replyParams());
            }
            const bk = Keyboard.builder().inline().callbackButton({ label: '🔙 Назад в профиль', payload: { cmd: 'profile_back', author: userId }, color: Keyboard.SECONDARY_COLOR });
            let txt = `🚗 ВАШ АВТОПАРК (${cs.length}/30)\n\n`;
            if (cs.length === 0) txt += "🚫 У вас нет машин.\n\n💡 /автосалон";
            else txt += cs.map((c, i) => `${i+1}) ${c}`).join('\n');
            return await message.reply(txt, replyParams(bk.toString(), true));
        }
        if ((cmdWord === 'мои' && parts[1] === 'кейсы') || cmdWord === 'кейсы') {
            const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(userId)]);
            const sp = sc ? sc.count : 0; const wc = userRow.winter_cases || 0;
            if (sp === 0 && wc === 0) return await message.reply("🎒 У вас нет кейсов.", replyParams());
            let txt = `🎒 ВАШИ КЕЙСЫ\n\n`;
            if (wc > 0) txt += `❄️ Зимний: ${wc} шт.\n`;
            if (sp > 0) txt += `🌟 Особый: ${sp} шт.\n`;
            return await message.reply(txt + `\n📦 /открыть кейс зимний\n📦 /открыть кейс особый`, replyParams());
        }
        if (cmdWord === 'топ') {
            const tt = await generateTopText('msgs', 'chat', 'pos', '', peerId);
            let ev = await dbGet("SELECT game_score, last_opened FROM winter_event WHERE user_id = ?", [String(userId)]);
            if (ev && ev.game_score < 3 && !(ev.last_opened > 0 && Date.now() < ev.last_opened + 86400000)) await dbRun("UPDATE winter_event SET game_score = game_score + 1 WHERE user_id = ?", [String(userId)]);
            return await message.reply(tt, replyParams(getTopKb(userId, 'msgs', 'chat', 'pos', true), true));
        }
        if (cmdWord === 'ивент') {
            let er = await dbGet("SELECT * FROM winter_event WHERE user_id = ?", [String(userId)]);
            if (!er) { await dbRun("INSERT INTO winter_event (user_id) VALUES (?)", [String(userId)]); er = { reps_given: 0, game_score: 0, completed: 0, last_opened: 0 }; }
            if (er.last_opened > 0 && (Date.now() < er.last_opened + 86400000)) return await message.reply(`❄️ Кейс забран!\n⏳ Через ${Math.ceil((86400000 - (Date.now() - er.last_opened)) / 3600000)} ч.`, replyParams());
            const mc = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            const cm = mc ? mc.count : 0;
            const t1 = er.reps_given >= 5; const t2 = er.game_score >= 3; const t3 = cm >= 10;
            if (t1 && t2 && t3) {
                if (er.completed !== 1) { await dbRun("UPDATE winter_event SET completed = 1 WHERE user_id = ?", [String(userId)]); return await message.reply(`🎉 ВСЕ ЗАДАНИЯ ВЫПОЛНЕНЫ!\n\n📦 Заберите подарок: /открыть кейс зимний`, replyParams()); }
                return await message.reply(`🎁 Напишите: /открыть кейс зимний`, replyParams());
            }
            const p1 = Math.min(er.reps_given, 5), p2 = Math.min(cm, 10), p3 = Math.min(er.game_score, 3);
            return await message.reply(`🎄 ЗИМНИЙ ИВЕНТ ❄️\n\n📋 Задания до 10.01.2027:\n\n1) Выдать репутацию: ${p1}/5 ${"🟩".repeat(p1)+"⬜".repeat(5-p1)}\n2) Написать 10 сообщений: ${p2}/10 ${"🟩".repeat(Math.floor(p2/2))+"⬜".repeat(5-Math.floor(p2/2))}\n3) Написать /топ 3 раза: ${p3}/3 ${"🟩".repeat(p3)+"⬜".repeat(3-p3)}\n\n💡 /открыть кейс зимний`, replyParams());
        }
        if (cmdWord === 'открыть') {
            const cn = parts.slice(1).join(' ').toLowerCase().trim();
            let amt = 1;
            if (parts.length > 2 && !isNaN(parseInt(parts[parts.length - 1]))) { amt = parseInt(parts[parts.length - 1]); if (amt > 10) amt = 10; }
            const iw = cn.includes('зимний'); const isp = cn.includes('особый');
            if (iw) {
                const er = await dbGet("SELECT completed, last_opened FROM winter_event WHERE user_id = ?", [String(userId)]);
                let wc = userRow.winter_cases || 0;
                if (wc < amt && (!er || er.completed !== 1)) return await message.reply("❌ У вас нет Зимнего кейса. Выполните /ивент.", replyParams());
                await dbRun("UPDATE users SET winter_cases = winter_cases - ? WHERE user_id = ?", [amt, String(userId)]);
                let rs = [], tL = 0, tR = 0, tP = 0, tM = 0;
                let cta = [], ca = JSON.parse(userRow.cars || '[]'), ra = JSON.parse(userRow.reward_cars || '[]');
                for (let i = 0; i < amt; i++) {
                    const p = WINTER_CASE_PRIZES[Math.floor(Math.random() * WINTER_CASE_PRIZES.length)];
                    rs.push(p.text);
                    if (p.type === 'money') tM += p.val; else if (p.type === 'level') tL += p.val; else if (p.type === 'rep') tR += p.val; else if (p.type === 'premium') tP += p.val;
                    else if (p.type === 'car') { if (ca.length + cta.length >= 30) ra.push(p.val); else cta.push(p.val); }
                }
                if (tM > 0) await updateBalance(userId, tM);
                if (tR > 0) await updateReputation(userId, tR);
                if (tL > 0) await dbRun("UPDATE users SET level = level + ? WHERE user_id = ?", [tL, String(userId)]);
                if (tP > 0) { const bt = (userRow.premium_until && userRow.premium_until > Date.now()) ? userRow.premium_until : Date.now(); await dbRun("UPDATE users SET premium_until = ? WHERE user_id = ?", [bt + tP * 86400000, String(userId)]); }
                if (cta.length > 0) await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(ca.concat(cta)), String(userId)]);
                if (ra.length > JSON.parse(userRow.reward_cars || '[]').length) await dbRun("UPDATE users SET reward_cars = ? WHERE user_id = ?", [JSON.stringify(ra), String(userId)]);
                await dbRun("UPDATE winter_event SET last_opened = ?, completed = 0, reps_given = 0, game_score = 0 WHERE user_id = ?", [Date.now(), String(userId)]);
                return await message.reply(`📦 ЗИМНИЙ КЕЙС\n\n🎁 Выпало:\n${rs.join('\n')}\n\n🎉 Поздравляем!`, replyParams());
            }
            if (isp) {
                const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(userId)]);
                if (!sc || sc.count < amt) return await message.reply(`❌ У вас нет ${amt} особых кейсов.`, replyParams());
                await dbRun("UPDATE special_cases SET count = count - ? WHERE user_id = ?", [amt, String(userId)]);
                let ca = JSON.parse(userRow.cars || '[]'), ra = JSON.parse(userRow.reward_cars || '[]');
                let rs = [], addc = 0;
                for (let i = 0; i < amt; i++) {
                    const p = SPECIAL_CASE_CARS[Math.floor(Math.random() * SPECIAL_CASE_CARS.length)];
                    rs.push(`${p.name} (госс ${formatMoney(p.sell)}$)`);
                    if (ca.length + addc >= 30) ra.push(p.name); else { ca.push(p.name); addc++; }
                }
                await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(ca), String(userId)]);
                if (ra.length > JSON.parse(userRow.reward_cars || '[]').length) await dbRun("UPDATE users SET reward_cars = ? WHERE user_id = ?", [JSON.stringify(ra), String(userId)]);
                return await message.reply(`📦 ОСОБЫЙ КЕЙС\n\n🎁 Выпало:\n${rs.join('\n')}`, replyParams());
            }
        }

        // ===== РЕПУТАЦИЯ =====
        if (cmdWord === 'реп') {
            if (parts.length < 2) return await message.reply("🔔 /реп + /реп - (ответом или @ник)", replyParams());
            const ip = parts[1] === '+'; const im = parts[1] === '-';
            if (!ip && !im) return await message.reply("🔔 Используйте + или -", replyParams());
            let tid = null;
            if (message.hasReplyMessage) tid = message.replyMessage.senderId;
            else { const ts = parts.slice(2).join(' '); const im2 = ts.match(/\[id(\d+)\|/i); const mm = ts.match(/@([a-zA-Z0-9._]+)/i); if (im2) tid = parseInt(im2[1]); else if (mm) { try { const r = await vk.api.utils.resolveScreenName({ screen_name: mm[1] }); if (r.type === 'user') tid = r.object_id; } catch(e) {} } }
            if (!tid) return await message.reply("⚠️ Укажите пользователя.", replyParams());
            if (tid === userId) return await message.reply("❌ Нельзя изменить себе.", replyParams());
            const now = Date.now();
            const rl = await dbGet("SELECT last_given FROM rep_limits WHERE user_id = ? AND target_id = ?", [String(userId), String(tid)]);
            if (rl && (now - rl.last_given) < 86400000) return await message.reply(`⛔ Вы уже меняли репутацию этого игрока!\n⏳ Через ${formatTimeLeft(86400000 - (now - rl.last_given))}`, replyParams());
            await dbRun("INSERT OR REPLACE INTO rep_limits (user_id, target_id, last_given) VALUES (?, ?, ?)", [String(userId), String(tid), now]);
            if (ip) { await updateReputation(tid, isPremium ? 2 : 1); let ev = await dbGet("SELECT * FROM winter_event WHERE user_id = ?", [String(userId)]); if (!ev) await dbRun("INSERT INTO winter_event (user_id) VALUES (?)", [String(userId)]); await dbRun("UPDATE winter_event SET reps_given = reps_given + 1 WHERE user_id = ?", [String(userId)]); }
            else await updateReputation(tid, isPremium ? -2 : -1);
            return await message.reply(`${await getFullName(userId)} ${ip ? 'повысил' : 'понизил'} репутацию ${await getFullName(tid)}, теперь ${ip ? '+' : '-'}${Math.abs(await getReputation(tid))}`, replyParams());
        }

        // ===== ПРЕМИУМ / СИМ / ОРГ =====
        if (cmdWord === 'премиум') {
            const inv = userRow.invites || 0;
            if (inv >= 50) {
                const np = (userRow.premium_until > Date.now() ? userRow.premium_until : Date.now()) + 30 * 86400000;
                await dbRun("UPDATE users SET premium_until = ?, invites = invites - 50 WHERE user_id = ?", [np, String(userId)]);
                return await message.reply(`🎉 ПОЗДРАВЛЯЕМ!\n\nВы пригласили 50 человек → Премиум на 30 дней!\nСчётчик сброшен.`, replyParams());
            }
            let st = isPremium ? `💎 Премиум до ${new Date(userRow.premium_until).toLocaleDateString('ru-RU')}\n\n` : '';
            return await message.reply(`${st}💎 ПРЕМИУМ\n\n📌 Пригласи 50 человек → Премиум 30 дней\n📊 Прогресс: ${inv}/50\n\n🎁 Что даёт:\n• х2 выигрыши\n• х2 бонусы\n• х2 репутацию`, replyParams());
        }
        if (cmdWord === 'купитьсим') {
            if (userRow.sim_card) return await message.reply(`❌ У вас уже есть сим-карта (${userRow.sim_card}).\n💡 Сначала слейте: /слитьсим`, replyParams());
            let n = parts[1];
            if (!n || n.length !== 4 || isNaN(n)) return await message.reply("❌ Формат: /купитьсим [4 цифры]\nПример: /купитьсим 7777", replyParams());
            const ex = await dbGet("SELECT owner_id FROM sim_cards WHERE number = ?", [n]);
            if (ex) return await message.reply(`❌ Номер ${n} уже занят другим игроком!\n\nВыберите другой номер.`, replyParams());
            await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [n, String(userId)]);
            await dbRun("UPDATE users SET sim_card = ? WHERE user_id = ?", [n, String(userId)]);
            return await message.reply(`📱 Сим-карта успешно куплена!\nВаш номер: ${n}`, replyParams());
        }
        if (cmdWord === 'слитьсим') {
            if (!userRow.sim_card) return await message.reply("❌ У вас нет сим-карты.", replyParams());
            await dbRun("DELETE FROM sim_cards WHERE number = ?", [userRow.sim_card]);
            await dbRun("UPDATE users SET sim_card = NULL WHERE user_id = ?", [String(userId)]);
            await updateBalance(userId, 10000);
            return await message.reply(`📱 Сим-карта слита!\n💰 Получено: 10,000$`, replyParams());
        }
        if (cmdWord === 'организации' || cmdWord === 'организация') {
            const orgs = await dbAll("SELECT o.name, o.max_slots, (SELECT COUNT(*) FROM users WHERE org = o.name) as cm FROM orgs o");
            let txt = `🏛️ ОРГАНИЗАЦИИ\n\n`;
            for (const o of orgs) txt += `▪️ ${o.name} [${o.cm}/${o.max_slots}]\n`;
            return await message.reply(txt + `\n💡 /вступить [название]`, replyParams());
        }
        if (cmdWord === 'страны' || cmdWord === 'страна') {
            const cs = await dbAll("SELECT name FROM countries");
            let txt = `🌍 СТРАНЫ\n\n`;
            for (const c of cs) txt += `▪️ ${c.name}\n`;
            return await message.reply(txt + `\n💡 /вступить [название]`, replyParams());
        }
        if (cmdWord === 'вступить') {
            let name = parts.slice(1).join(' ').trim();
            if (!name) return await message.reply("❌ Формат: /вступить [название]", replyParams());
            if (name.toLowerCase().startsWith('страна ')) name = name.slice(7).trim();
            if (name.toLowerCase().startsWith('организация ')) name = name.slice(12).trim();
            const orgs = await dbAll("SELECT * FROM orgs"); const cts = await dbAll("SELECT * FROM countries");
            const org = orgs.find(o => o.name.toLowerCase() === name.toLowerCase());
            const ctr = cts.find(c => c.name.toLowerCase() === name.toLowerCase());
            if (!org && !ctr) return await message.reply("❌ Не найдено.", replyParams());
            if (org) {
                if (userRow.org) return await message.reply("❌ Вы уже в организации.", replyParams());
                const cm = await dbGet("SELECT COUNT(*) as c FROM users WHERE org = ?", [org.name]);
                if (cm.c >= org.max_slots) return await message.reply("❌ Мест нет.", replyParams());
                await dbRun("UPDATE users SET org = ? WHERE user_id = ?", [org.name, String(userId)]);
                return await message.reply(`✅ Вступили в ${org.name}!`, replyParams());
            }
            if (ctr) {
                if (userRow.country) return await message.reply("❌ Вы уже в стране.", replyParams());
                await dbRun("UPDATE users SET country = ? WHERE user_id = ?", [ctr.name, String(userId)]);
                return await message.reply(`✅ Вступили в ${ctr.name}!`, replyParams());
            }
        }
        if (cmdWord === 'покинуть') {
            if (parts.length < 2) return await message.reply("❌ Формат: /покинуть страна | /покинуть организация", replyParams());
            const t = parts[1].toLowerCase();
            if (t === 'страна') {
                if (!userRow.country) return await message.reply("❌ Вы не в стране.", replyParams());
                await dbRun("UPDATE users SET country = NULL WHERE user_id = ?", [String(userId)]);
                return await message.reply("✅ Покинули страну!", replyParams());
            }
            if (t === 'организация') {
                if (!userRow.org) return await message.reply("❌ Вы не в организации.", replyParams());
                await dbRun("UPDATE users SET org = NULL WHERE user_id = ?", [String(userId)]);
                return await message.reply("✅ Покинули организацию!", replyParams());
            }
            return await message.reply("❌ Формат: /покинуть страна | /покинуть организация", replyParams());
        }

        // ===== ЖАЛОБА / РЕПОРТ =====
        if (cmdWord === 'жалоба') {
            if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение нарушителя: /жалоба [причина]", replyParams());
            const tid = message.replyMessage.senderId;
            const reason = parts.slice(1).join(' ') || "Причина не указана";
            const content = message.replyMessage.text || "Без текста";
            if (tid === userId) return await message.reply("❌ Нельзя пожаловаться на себя.", replyParams());
            if (tid < 0) return await message.reply("❌ Нельзя на бота.", replyParams());
            const pc = await dbGet("SELECT id FROM complaints WHERE reporter_id = ? AND status IN ('pending','in_progress')", [String(userId)]);
            if (pc && userId !== ADMIN_ID) return await message.reply("❌ Вы не можете использовать команду репорт так часто!\nОжидайте ответа.", replyParams());
            const c = await dbRun("INSERT INTO complaints (reporter_id, target_id, reason, chat_id, msg_id, content) VALUES (?, ?, ?, ?, ?, ?)", [String(userId), String(tid), reason, String(peerId), message.replyMessage.id, content]);
            const compKb = getComplaintKb(c.lastID);
            const staff = await dbAll("SELECT user_id FROM staff WHERE role IN ('Модератор','Администратор','Разработчик')");
            const targets = [ADMIN_ID, ...staff.map(s => s.user_id)];
            const ct = `📩 ЖАЛОБА №${c.lastID}\n\n👤 Отправитель: ${await getFullName(userId)}\n🚫 Нарушитель: ${await getFullName(tid)}\n📌 Причина: ${reason}\n💬 «${content}»`;
            for (const t of targets) { try { await vk.api.messages.send({ peer_id: t, message: ct, keyboard: compKb.toString(), random_id: 0 }); } catch(e) {} }
            return await message.reply(`✅ Жалоба №${c.lastID} принята и передана модераторам.`, replyParams());
        }
        if (cmdWord === 'репорт') {
            const rt = parts.slice(1).join(' ');
            if (!rt) return await message.reply(`📩 Формат: /репорт [текст жалобы]\nПример: /репорт Админ выдал неверный бан`, replyParams());
            if (userId !== ADMIN_ID) {
                const pr = await dbGet("SELECT id FROM reports WHERE reporter_id = ? AND status = 'pending'", [String(userId)]);
                if (pr) return await message.reply("❌ Вы не можете использовать команду репорт так часто!\nОжидайте ответа.", replyParams());
            }
            await dbRun("INSERT INTO reports (reporter_id, text, chat_id) VALUES (?, ?, ?)", [String(userId), rt, String(peerId)]);
            const r = await dbGet("SELECT id FROM reports WHERE reporter_id = ? ORDER BY id DESC LIMIT 1", [String(userId)]);
            const akb = getAdminReportKb(r.id);
            const devs = await dbAll("SELECT user_id FROM staff WHERE role = 'Разработчик'");
            const targets = [ADMIN_ID, ...devs.map(d => d.user_id)];
            for (const t of targets) { try { await vk.api.messages.send({ peer_id: t, message: `📩 НОВЫЙ РЕПОРТ #${r.id}\nОт: ${await getFullName(userId)}\nЧат: ${peerId}\n\n${rt}`, keyboard: akb.toString(), random_id: 0 }); } catch(e) {} }
            return await message.reply(`✅ Репорт #${r.id} отправлен администрации.\nОжидайте ответа.`, replyParams());
        }

        // ===== ПРОМОКОДЫ =====
        if (cmdWord === 'промолист') {
            const rows = await dbAll("SELECT code, amount, limit_count, used_by FROM promos");
            if (rows.length === 0) return await message.reply("❌ Нет активных промокодов.", replyParams());
            let txt = `🎁 ПРОМОКОДЫ\n\n`;
            for (const r of rows) { const uc = r.used_by ? r.used_by.split(",").length : 0; txt += `▪️ \`${r.code}\` — ${formatMoney(r.amount)}$ (${uc}/${r.limit_count})\n`; }
            return await message.reply(txt, replyParams());
        }
        if (cmdWord === 'промо') {
            if (parts.length === 2) {
                try { const im = await vk.api.groups.isMember({ group_id: GROUP_ID, user_id: userId }); if (im !== 1) { const sk = Keyboard.builder().inline().urlButton({ label: '📢 Подписаться', url: `https://vk.com/public${GROUP_ID}` }); return await message.reply("⚠️ Только подписчикам!\nПодпишитесь и повторите /промо", replyParams(sk.toString(), true)); } } catch(e) {}
                const row = await dbGet("SELECT amount, limit_count, used_by FROM promos WHERE code = ?", [parts[1]]);
                if (!row) return await message.reply("❌ Не существует.", replyParams());
                const ub = row.used_by ? row.used_by.split(",") : [];
                if (ub.length >= row.limit_count) { await dbRun("DELETE FROM promos WHERE code = ?", [parts[1]]); return await message.reply("❌ Не действителен.", replyParams()); }
                if (ub.includes(String(userId))) return await message.reply("❌ Уже активирован.", replyParams());
                ub.push(String(userId)); await updateBalance(userId, row.amount);
                if (ub.length >= row.limit_count) { await dbRun("DELETE FROM promos WHERE code = ?", [parts[1]]); return await message.reply(`✅ +${row.amount}$\n⚠️ Исчерпан.`, replyParams()); }
                await dbRun("UPDATE promos SET used_by = ? WHERE code = ?", [ub.join(","), parts[1]]);
                return await message.reply(`✅ +${row.amount}$\nОсталось: ${row.limit_count - ub.length}`, replyParams());
            }
            return await message.reply("❌ /промо [код]", replyParams());
        }

        if (cmdWord === 'пинг') { const s = Date.now(); try { await vk.api.users.get({ user_ids: userId }); } catch(e) {} return await message.reply(`🏓 Понг: ${Date.now() - s} мс`, replyParams()); }
        if (cmdWord === 'работа') return await message.reply("💼 Выберите работу:", replyParams(getWorkKb(), true));

        // ==================== АДМИН-КОМАНДЫ ====================
        if (isOwnerOrDev || isAdminRole || isModerator) {
            if (cmdWord === 'сетадмин') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец/разработчик.", replyParams());
                if (!message.hasReplyMessage && parts.length < 2) return await message.reply(`👑 ВЫДАЧА РОЛИ\n\n📌 /сетадмин @vk\n\n📌 Пример:\n/сетадмин @Mokhma.volk`, replyParams());
                adminStates.set(userId, 'setadmin_wait');
                return await message.reply("Укажите пользователя (ответом, @ или ссылкой):", replyParams());
            }
            if (cmdWord === 'деладмин') {
                if (userId !== ADMIN_ID) return await message.reply("❌ Только владелец.", replyParams());
                if (!message.hasReplyMessage && parts.length < 2) return await message.reply(`👑 СНЯТИЕ РОЛИ\n\n📌 /деладмин @vk`, replyParams());
                const { targetId } = await getTargetAndReason(message, 'деладмин');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("DELETE FROM staff WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ С ${await getFullName(targetId)} снята роль.`, replyParams());
            }
            if (cmdWord === 'стафф') {
                const staff = await dbAll("SELECT user_id, role FROM staff");
                let txt = `👑 ПЕРСОНАЛ\n\n💎 [id${ADMIN_ID}|Владелец] (Владелец)\n`;
                for (const s of staff) txt += `🔹 ${await getFullName(s.user_id)} (${s.role})\n`;
                return await message.reply(txt, replyParams());
            }
            if (cmdWord === 'пр') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'пр');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                return await message.reply(`💳 У ${await getFullName(targetId)}: ${formatShortMoney(await getBalance(targetId))}$`, replyParams());
            }
            if (cmdWord === 'выдать') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                if (!message.hasReplyMessage && parts.length < 3) return await message.reply(`💰 ВЫДАЧА ДЕНЕГ\n\n📌 /выдать [сумма] @vk\n📌 /выдать [сумма] всем`, replyParams());
                const amount = parseAmount(parts[1]);
                if (!amount || amount <= 0) return await message.reply("❌ Укажите сумму.", replyParams());
                const tq = parts.slice(2).join(' ').trim().toLowerCase();
                if (tq === 'all' || tq === 'все' || tq === 'всем' || tq === 'всем игрокам') {
                    await dbRun("UPDATE users SET balance = balance + ?", [amount]);
                    return await message.reply(`💰 Всем по ${formatMoney(amount)}$!`, replyParams());
                }
                let tid = message.hasReplyMessage ? message.replyMessage.senderId : null;
                if (!tid && tq) tid = await resolveUserFromMessage({ hasReplyMessage: false }, tq);
                if (!tid) return await message.reply("⚠️ Укажите пользователя или 'всем'.", replyParams());
                await updateBalance(tid, amount);
                return await message.reply(`💰 ${formatMoney(amount)}$ — ${await getFullName(tid)}`, replyParams());
            }
            if (cmdWord === 'кейс') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const ctype = parts[1] ? parts[1].toLowerCase() : '';
                const amount = parseInt(parts[2]) || 1;
                const tq = parts.slice(3).join(' ').trim().toLowerCase();
                if (!ctype || (ctype !== 'зимний' && ctype !== 'особый')) return await message.reply(`📦 ВЫДАЧА КЕЙСОВ\n\n📌 /кейс [зимний/особый] [кол-во] @vk\n📌 /кейс [зимний/особый] [кол-во] всем`, replyParams());
                if (tq === 'all' || tq === 'все' || tq === 'всем') {
                    const us = await dbAll("SELECT user_id FROM users WHERE user_id NOT IN (SELECT user_id FROM blacklist)");
                    for (const u of us) {
                        if (ctype === 'зимний') await dbRun("UPDATE users SET winter_cases = COALESCE(winter_cases, 0) + ? WHERE user_id = ?", [amount, u.user_id]);
                        else { const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [u.user_id]); await dbRun("REPLACE INTO special_cases (user_id, count) VALUES (?, ?)", [u.user_id, (sc ? sc.count : 0) + amount]); }
                    }
                    return await message.reply(`✅ Всем по ${amount} ${ctype} кейс(ов)!`, replyParams());
                }
                let tid = message.hasReplyMessage ? message.replyMessage.senderId : null;
                if (!tid && tq) tid = await resolveUserFromMessage({ hasReplyMessage: false }, tq);
                if (!tid) return await message.reply("⚠️ Укажите пользователя или 'всем'.", replyParams());
                if (ctype === 'зимний') await dbRun("UPDATE users SET winter_cases = COALESCE(winter_cases, 0) + ? WHERE user_id = ?", [amount, String(tid)]);
                else { const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(tid)]); await dbRun("REPLACE INTO special_cases (user_id, count) VALUES (?, ?)", [String(tid), (sc ? sc.count : 0) + amount]); }
                return await message.reply(`✅ ${await getFullName(tid)} — ${amount} ${ctype} кейс(ов)!`, replyParams());
            }
            if (cmdWord === 'сбрось') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const t = parts[1] ? parts[1].toLowerCase() : '';
                if (t !== 'all' && t !== 'все') return await message.reply(`❌ /сбрось все\n⚠️ Сбрасывает ВСЕХ!`, replyParams());
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, cars = '[]', reward_cars = '[]', sim_card = NULL, winter_cases = 0, bonus_streak = 0, bonus_count = 0, premium_until = 0, invites = 0");
                await dbRun("DELETE FROM businesses"); await dbRun("DELETE FROM properties"); await dbRun("DELETE FROM license_plates");
                await dbRun("DELETE FROM special_cases"); await dbRun("DELETE FROM sim_cards"); await dbRun("DELETE FROM chat_messages");
                await dbRun("DELETE FROM debts"); await dbRun("DELETE FROM rep_limits");
                return await message.reply(`💥 ПОЛНЫЙ СБРОС ВСЕХ!`, replyParams());
            }
            if (cmdWord === 'обнулить') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                if (!message.hasReplyMessage && parts.length < 2) return await message.reply(`💥 ОБНУЛИТЬ\n\n📌 /обнулить @vk`, replyParams());
                const tq = parts.slice(1).join(' ').trim().toLowerCase();
                if (tq === 'all' || tq === 'все') return await message.reply("❌ /сбрось все", replyParams());
                const { targetId } = await getTargetAndReason(message, 'обнулить');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, cars = '[]', reward_cars = '[]', sim_card = NULL, winter_cases = 0, bonus_streak = 0 WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM properties WHERE owner_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM license_plates WHERE owner_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM special_cases WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM sim_cards WHERE owner_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM chat_messages WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`💥 ${await getFullName(targetId)} обнулён!`, replyParams());
            }
            // ФИКС: /минус с премиумом и номерами
            if (cmdWord === 'минус') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length < 3 && !message.hasReplyMessage) return await message.reply(`💰 МИНУС\n\n📌 /минус @vk [что]\n📌 /минус @vk premium [дней]\n\n📌 Что можно:\n• репутация\n• номера\n• кейсы\n• бизнес\n• дом\n• гараж\n• машины\n• сим\n• premium [дней] — снять часть премиума\n• всё`, replyParams());
                const { targetId } = await getTargetAndReason(message, 'минус');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                const lastWord = parts[parts.length - 1].toLowerCase();
                const prevWord = parts.length >= 2 ? parts[parts.length - 2].toLowerCase() : '';
                let done = [];
                if (lastWord === 'репутация' || lastWord === 'реп') { await dbRun("UPDATE users SET reputation = 0 WHERE user_id = ?", [String(targetId)]); done.push("репутация"); }
                else if (lastWord === 'номера' || lastWord === 'нз') { await dbRun("DELETE FROM license_plates WHERE owner_id = ?", [String(targetId)]); done.push("номера"); }
                else if (lastWord === 'кейсы') { await dbRun("UPDATE users SET winter_cases = 0 WHERE user_id = ?", [String(targetId)]); await dbRun("DELETE FROM special_cases WHERE user_id = ?", [String(targetId)]); done.push("кейсы"); }
                else if (lastWord === 'бизнес') { await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(targetId)]); done.push("бизнес"); }
                else if (lastWord === 'дом') { await dbRun("DELETE FROM properties WHERE owner_id = ? AND type = 'house'", [String(targetId)]); done.push("дом"); }
                else if (lastWord === 'гараж') { await dbRun("DELETE FROM properties WHERE owner_id = ? AND type = 'garage'", [String(targetId)]); done.push("гараж"); }
                else if (lastWord === 'машины') { await dbRun("UPDATE users SET cars = '[]', reward_cars = '[]' WHERE user_id = ?", [String(targetId)]); done.push("машины"); }
                else if (lastWord === 'сим') { await dbRun("DELETE FROM sim_cards WHERE owner_id = ?", [String(targetId)]); await dbRun("UPDATE users SET sim_card = NULL WHERE user_id = ?", [String(targetId)]); done.push("сим"); }
                else if (lastWord === 'всё' || lastWord === 'все' || lastWord === 'all') {
                    await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, cars = '[]', reward_cars = '[]', sim_card = NULL, winter_cases = 0, bonus_streak = 0, premium_until = 0 WHERE user_id = ?", [String(targetId)]);
                    await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(targetId)]);
                    await dbRun("DELETE FROM properties WHERE owner_id = ?", [String(targetId)]);
                    await dbRun("DELETE FROM license_plates WHERE owner_id = ?", [String(targetId)]);
                    await dbRun("DELETE FROM special_cases WHERE user_id = ?", [String(targetId)]);
                    await dbRun("DELETE FROM sim_cards WHERE owner_id = ?", [String(targetId)]);
                    done.push("всё");
                }
                else if (prevWord === 'premium' || prevWord === 'премиум') {
                    const days = parseInt(lastWord);
                    if (!isNaN(days) && days > 0) {
                        const cur = (await dbGet("SELECT premium_until FROM users WHERE user_id = ?", [String(targetId)]))?.premium_until || 0;
                        const newUntil = Math.max(0, cur - days * 86400000);
                        await dbRun("UPDATE users SET premium_until = ? WHERE user_id = ?", [newUntil, String(targetId)]);
                        done.push(`премиум -${days} дн.`);
                    } else {
                        await dbRun("UPDATE users SET premium_until = 0 WHERE user_id = ?", [String(targetId)]);
                        done.push("премиум полностью");
                    }
                }
                else return await message.reply(`❌ Неизвестное: "${lastWord}"\n\n📌 Доступно: репутация, номера, кейсы, бизнес, дом, гараж, машины, сим, premium [дней], всё`, replyParams());
                return await message.reply(`✅ У ${await getFullName(targetId)} обнулено: ${done.join(', ')}`, replyParams());
            }
            if (cmdWord === 'тр') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                if (parts[1] !== 'реп') return await message.reply("❌ /тр реп @ник [кол-во]", replyParams());
                const { targetId } = await getTargetAndReason(message, 'тр реп');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                const amount = parseInt(parts.find(p => !isNaN(parseInt(p)) || p.startsWith('-') || p.startsWith('+')));
                if (isNaN(amount)) return await message.reply("❌ Укажите кол-во.", replyParams());
                await updateReputation(targetId, amount);
                return await message.reply(`✅ ${amount} реп — ${await getFullName(targetId)}. Теперь: ${await getReputation(targetId)}`, replyParams());
            }
            if (cmdWord === 'прем') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const tq = parts[1]; const days = parseInt(parts[2]);
                if (!tq || isNaN(days)) return await message.reply("❌ /прем @ник [дней] | /прем всем [дней]", replyParams());
                if (tq.toLowerCase() === 'всем' || tq.toLowerCase() === 'все' || tq.toLowerCase() === 'all') {
                    await dbRun("UPDATE users SET premium_until = premium_until + ? WHERE user_id NOT IN (SELECT user_id FROM blacklist)", [days * 86400000]);
                    return await message.reply(`✅ Всем Премиум ${days} дн.!`, replyParams());
                }
                const tid = await resolveUserFromMessage({ hasReplyMessage: false }, parts.slice(1).join(' '));
                if (!tid) return await message.reply("❌ Не найден.", replyParams());
                const pu = await dbGet("SELECT premium_until FROM users WHERE user_id = ?", [String(tid)]);
                const bt = (pu && pu.premium_until > Date.now()) ? pu.premium_until : Date.now();
                await dbRun("UPDATE users SET premium_until = ? WHERE user_id = ?", [bt + days * 86400000, String(tid)]);
                return await message.reply(`✅ ${await getFullName(tid)} — Премиум ${days} дн.!`, replyParams());
            }
            if (cmdWord === 'поздравить') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const theme = parts[1] ? parts[1].toLowerCase() : 'зима';
                if (theme !== 'зима' && theme !== 'нг') return await message.reply("❌ /поздравить зима всем", replyParams());
                const ts = theme === 'зима' ? "🌨️ Поздравляем с зимой! 🎄" : "🎄 С наступающим Новым Годом! ✨";
                const t = parts[2] ? parts[2].toLowerCase() : 'всем';
                if (t === 'всем' || t === 'все' || t === 'all') {
                    const us = await dbAll("SELECT user_id FROM users WHERE user_id NOT IN (SELECT user_id FROM blacklist)");
                    for (const u of us) { try { await vk.api.messages.send({ peer_id: u.user_id, message: ts, random_id: 0 }); } catch(e) {} }
                    return await message.reply("✅ Отправлено всем!", replyParams());
                }
            }
            if (cmdWord === 'кикб') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
                try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: -GROUP_ID, group_id: GROUP_ID }); return await message.reply(`✅ Бот исключён.`, replyParams()); }
                catch(e) { return await message.reply(`⚠️ ${e.message}`, replyParams()); }
            }
            if (cmdWord === 'снятьпред') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'снятьпред');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("DELETE FROM warnings WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ С ${await getFullName(targetId)} сняты предупреждения.`, replyParams());
            }
            // ФИКС: /объявление
            if (cmdWord === 'объявление' || cmdWord === 'объявления' || cmdWord === 'объявлений') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const fullText = text.replace(/^\/?(объявление|объявления|объявлений)\s*/i, '').trim();
                const atts = message.attachments && message.attachments.length > 0 ? message.attachments.map(a => a.toString()).join(',') : null;

                if (!fullText && !atts) {
                    return await message.reply(`📢 РАССЫЛКА ОБЪЯВЛЕНИЙ\n\n📌 Формат:\n/объявление [ID беседы] [текст]\n/объявление всем [текст]\n/объявление [текст] (в беседе)\n\n📌 Примеры:\n/объявление всем Текст объявления\n/объявление 2000000123 Текст\n/объявление Текст (если писать в беседе)\n\n💡 ID беседы: /чатид`, replyParams());
                }

                // Проверяем "всем"
                if (fullText.toLowerCase().startsWith('всем ') || fullText.toLowerCase().startsWith('все ')) {
                    const body = fullText.replace(/^всем\s+/i, '').trim();
                    if (!body && !atts) return await message.reply("❌ Укажите текст.", replyParams());
                    const allUsers = await dbAll("SELECT user_id FROM users");
                    const allChats = await dbAll("SELECT DISTINCT peer_id FROM chat_messages WHERE peer_id > 2000000000");
                    let sc = 0;
                    for (const u of allUsers) { try { await vk.api.messages.send({ peer_id: u.user_id, message: `📢 ОБЪЯВЛЕНИЕ:\n${body}`, attachment: atts || undefined, random_id: Math.floor(Math.random() * 1e9) }); sc++; } catch(e) {} }
                    for (const c of allChats) { try { await vk.api.messages.send({ peer_id: c.peer_id, message: `📢 ОБЪЯВЛЕНИЕ:\n${body}`, attachment: atts || undefined, random_id: Math.floor(Math.random() * 1e9) }); sc++; } catch(e) {} }
                    return await message.reply(`✅ Доставлено всем: ${sc}`, replyParams());
                }

                // Проверяем ID беседы
                const idMatch = fullText.match(/^(\d{10,})\s+(.+)$/);
                if (idMatch) {
                    const targetPeerId = idMatch[1];
                    const body = idMatch[2].trim();
                    try {
                        await vk.api.messages.send({ peer_id: Number(targetPeerId), message: `📢 ОБЪЯВЛЕНИЕ:\n${body}`, attachment: atts || undefined, random_id: Math.floor(Math.random() * 1e9) });
                        return await message.reply(`✅ Объявление отправлено в беседу ${targetPeerId}.`, replyParams());
                    } catch(e) { return await message.reply(`❌ Ошибка: ${e.message}`, replyParams()); }
                }

                // Если написал в беседе без ID — в эту беседу + всем ЛС
                if (isRealChat) {
                    try { await vk.api.messages.send({ peer_id: peerId, message: `📢 ОБЪЯВЛЕНИЕ:\n${fullText}`, attachment: atts || undefined, random_id: Math.floor(Math.random() * 1e9), disable_mentions: 1 }); } catch(e) {}
                    const allUsers = await dbAll("SELECT user_id FROM users");
                    let sc = 0;
                    for (const u of allUsers) { try { await vk.api.messages.send({ peer_id: u.user_id, message: `📢 ОБЪЯВЛЕНИЕ:\n${fullText}`, attachment: atts || undefined, random_id: Math.floor(Math.random() * 1e9) }); sc++; } catch(e) {} }
                    return await message.reply(`✅ Отправлено в беседу и ${sc} ЛС.`, replyParams());
                }

                // В ЛС без ID — только в ЛС всем
                const allUsers = await dbAll("SELECT user_id FROM users");
                let sc = 0;
                for (const u of allUsers) { try { await vk.api.messages.send({ peer_id: u.user_id, message: `📢 ОБЪЯВЛЕНИЕ:\n${fullText}`, attachment: atts || undefined, random_id: Math.floor(Math.random() * 1e9) }); sc++; } catch(e) {} }
                return await message.reply(`✅ Доставлено в ЛС: ${sc}`, replyParams());
            }
            if (cmdWord === 'заморозить') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'заморозить');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("REPLACE INTO frozen (user_id) VALUES (?)", [String(targetId)]);
                return await message.reply(`✅ Заморожен ${await getFullName(targetId)}.`, replyParams());
            }
            if (cmdWord === 'разморозить') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'разморозить');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("DELETE FROM frozen WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ Разморожен ${await getFullName(targetId)}.`, replyParams());
            }
            if (cmdWord === 'размут') {
                if (!isOwnerOrDev && !isAdminRole) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /размут @VK", replyParams());
                const { targetId } = await getTargetAndReason(message, 'размут');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (isRealChat) { try { await vk.api.messages.changeConversationMemberRestrictions({ group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'none', for: 0 }); } catch(e) {} }
                return await message.reply(`✅ С ${await getFullName(targetId)} снят мут.`, replyParams());
            }
            if (cmdWord === 'разбан') {
                if (!isOwnerOrDev && !isAdminRole) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /разбан @VK", replyParams());
                const { targetId } = await getTargetAndReason(message, 'разбан');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                let rm = false;
                const eg = await dbGet("SELECT user_id FROM blacklist WHERE user_id = ?", [String(targetId)]);
                if (eg && isOwnerOrDev) { await dbRun("DELETE FROM blacklist WHERE user_id = ?", [String(targetId)]); rm = true; }
                if (isRealChat) { const ec = await dbGet("SELECT user_id FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]); if (ec) { await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]); rm = true; } }
                if (!rm) return await message.reply("❌ Не в бан-листе.", replyParams());
                return await message.reply(`✅ Разбанен ${await getFullName(targetId)}.`, replyParams());
            }
            if (cmdWord === 'мут') {
                if (!isOwnerOrDev && !isAdminRole && !isModerator) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /мут @VK [мин] [причина]", replyParams());
                let tid = null; let args = message.text.split(' ').slice(1);
                if (message.hasReplyMessage) tid = message.replyMessage.senderId;
                else { tid = await getTargetAndReason(message, 'мут').then(r => r.targetId); args.shift(); }
                if (!tid) return await message.reply("⚠️ Не найден.", replyParams());
                if (tid === ADMIN_ID) return await message.reply("❌ Нельзя.", replyParams());
                let m = 10; let reason = "Причина не указана";
                if (args.length > 0) { for (let i = 0; i < args.length; i++) { const t = parseInt(args[i]); if (!isNaN(t) && t > 0) { m = t; args.splice(i, 1); break; } } if (args.length > 0) reason = args.join(' '); }
                const em = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(tid), String(peerId)]);
                if (em && Date.now() < em.mute_until) return await message.reply("❌ Уже замучен.", replyParams());
                const mu = Date.now() + m * 60000;
                await dbRun("REPLACE INTO mutes (user_id, peer_id, mute_until, reason) VALUES (?, ?, ?, ?)", [String(tid), String(peerId), mu, reason]);
                if (isRealChat) { try { await vk.api.messages.changeConversationMemberRestrictions({ group_id: GROUP_ID, peer_id: peerId, member_id: tid, action: 'ro', for: m * 60 }); } catch(e) {} }
                return await message.reply(`🚫 ${await getFullName(tid)} — мут ${m} мин.\n📌 ${reason}`, replyParams());
            }
            // ФИКС: /бан с днями
            if (cmdWord === 'бан') {
                if (!isOwnerOrDev && !isAdminRole && !isModerator) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply(`🔔 ФОРМАТ\n\n/бан @VK [дней] [причина]\n\n📌 Пример:\n/бан @Mokhma.volk 7 Тест\n\n💡 Дни и причина — опционально (по умолчанию навсегда)`, replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());

                const { targetId } = await getTargetAndReason(message, 'бан');
                if (!targetId) return await message.reply("⚠️ Пользователь не найден.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя забанить владельца.", replyParams());

                // Парсим дни и причину
                let days = 0; let reason = "Причина не указана";
                const args = parts.slice(1);
                const numericIdx = args.findIndex(a => /^\d+$/.test(a));
                if (numericIdx !== -1) {
                    days = parseInt(args[numericIdx]);
                    const rest = args.slice(numericIdx + 1).join(' ').trim();
                    if (rest) reason = rest;
                } else {
                    const rest = args.join(' ').trim();
                    if (rest) reason = rest;
                }

                const eb = await dbGet("SELECT reason FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (eb) return await message.reply("❌ Уже забанен в этой беседе!", replyParams());
                const until = days > 0 ? Date.now() + days * 86400000 : 0;
                await dbRun("REPLACE INTO chat_bans (user_id, peer_id, reason, until) VALUES (?, ?, ?, ?)", [String(targetId), String(peerId), reason, until]);

                let kicked = false;
                for (let i = 0; i < 5; i++) {
                    try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); kicked = true; break; }
                    catch(e) { await new Promise(r => setTimeout(r, 1000)); }
                }
                const daysStr = days > 0 ? `на ${days} дн.` : 'навсегда';
                const kickMsg = `🚫 Пользователь ${await getFullName(message.senderId)} исключил ${await getFullName(targetId)} ${daysStr} по причине: "${reason}"`;
                try { await vk.api.messages.send({ peer_id: peerId, message: kickMsg, random_id: 0, disable_mentions: 1 }); } catch(e) {}
                return await message.reply(`✅ Игрок ${await getFullName(targetId)} забанен ${daysStr} по причине: "${reason}"`, replyParams());
            }
            if (cmdWord === 'кик') {
                if (!isOwnerOrDev && !isAdminRole && !isModerator) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /кик @VK Причина", replyParams());
                const { targetId, reason } = await getTargetAndReason(message, 'кик');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя.", replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
                try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); return await message.reply(`${await getFullName(message.senderId)} исключил ${await getFullName(targetId)}.`, replyParams()); }
                catch (e) { return await message.reply(`⚠️ Не в беседе.`, replyParams()); }
            }
            if (cmdWord === 'логи') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'логи');
                if (!targetId) return await message.reply("⚠️ /логи @vk", replyParams());
                const ui = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(targetId)]);
                const cs = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(targetId)]);
                let lt = `📋 Логи [id${targetId}|Игрок]:\nБаланс: ${ui ? ui.balance : 0}\nРепутация: ${ui ? ui.reputation : 0}\nСообщений: ${cs ? cs.count : 0}\nДата рег: ${ui ? ui.reg_date : '—'}\n`;
                const fn = `logs_${targetId}_${Date.now()}.txt`; const fp = path.join(DATA_DIR, fn);
                fs.writeFileSync(fp, lt);
                try { const doc = await vk.upload.messageDocument({ peer_id: ADMIN_ID, source: { value: fs.createReadStream(fp) } }); await vk.api.messages.send({ peer_id: ADMIN_ID, message: `Логи [id${targetId}|Игрок]:`, attachment: doc.toString(), random_id: 0 }); fs.unlinkSync(fp); return await message.reply("✅ Отправлены.", replyParams()); }
                catch(e) { return await message.reply("❌ Ошибка.", replyParams()); }
            }
            if (cmdWord === 'банлист') {
                if (!isOwnerOrDev && !isAdminRole) return await message.reply("❌ Нет прав.", replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
                const bs = await dbAll("SELECT user_id, reason FROM chat_bans WHERE peer_id = ?", [String(peerId)]);
                if (bs.length === 0) return await message.reply("✅ Нет банов.", replyParams());
                let txt = `🚫 БАНЫ\n`;
                for (const b of bs) txt += `▪️ [id${b.user_id}|Игрок] — ${b.reason}\n`;
                return await message.reply(txt, replyParams());
            }
            if (cmdWord === 'чсблист') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const bs = await dbAll("SELECT user_id, reason, until FROM blacklist");
                if (bs.length === 0) return await message.reply("✅ ЧС пуст.", replyParams());
                let txt = `😈 ЧС\n`;
                for (const b of bs) { const ts = b.until === 0 ? "Навсегда" : `До ${new Date(b.until).toLocaleDateString()}`; txt += `▪️ [id${b.user_id}|Игрок] — ${b.reason} (${ts})\n`; }
                return await message.reply(txt, replyParams());
            }
            if (cmdWord === 'чсб') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /чсб @VK [дней] Причина", replyParams());
                const { targetId, reason } = await getTargetAndReason(message, 'чсб');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Себя нельзя.", replyParams());
                const eb = await dbGet("SELECT reason FROM blacklist WHERE user_id = ?", [String(targetId)]);
                if (eb) return await message.reply("❌ Уже в ЧС.", replyParams());
                let days = 0; let fr = reason;
                const pr = reason.split(' ');
                if (pr.length > 1 && !isNaN(parseInt(pr[0]))) { days = parseInt(pr[0]); fr = pr.slice(1).join(' '); }
                if (!fr) fr = "Причина не указана";
                let until = days > 0 ? Date.now() + days * 86400000 : 0;
                await dbRun("REPLACE INTO blacklist (user_id, reason, until) VALUES (?, ?, ?)", [String(targetId), fr, until]);
                return await message.reply(`✅ ${await getFullName(targetId)} в ЧС ${days > 0 ? 'на '+days+' дн.' : 'навсегда'}.\nПричина: "${fr}"`, replyParams());
            }
            if (cmdWord === 'разчсб') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'разчсб');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                await dbRun("DELETE FROM blacklist WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ Разбанен в ЧС: ${await getFullName(targetId)}.`, replyParams());
            }
            if (cmdWord === 'убрать') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const tq = cleanText.replace('убрать', '').trim().toLowerCase();
                if (tq === 'all' || tq === 'все' || tq === 'всем') { await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, bonus_streak = 0"); return await message.reply(`💥 Статы всех обнулены!`, replyParams()); }
                const { targetId } = await getTargetAndReason(message, 'убрать');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя или 'всем'.", replyParams());
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, bonus_streak = 0 WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`💥 Статы ${await getFullName(targetId)} обнулены.`, replyParams());
            }
            if (cmdWord === 'сс') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                await dbRun("DELETE FROM promos");
                return await message.reply("✅ Промокоды удалены.", replyParams());
            }
            if (cmdWord === 'создать') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 4) { const amt = parseAmount(parts[2]); const lim = parseAmount(parts[3]); if (amt > 0 && lim > 0) { await dbRun("REPLACE INTO promos (code, amount, limit_count, used_by) VALUES (?, ?, ?, '')", [parts[1], amt, lim]); return await message.reply(`✅ Промокод \`${parts[1]}\` создан!`, replyParams()); } }
                return await message.reply("❌ /создать [код] [сумма] [лимит]", replyParams());
            }
            // ФИКС: новая команда /чек
            if (cmdWord === 'чек') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец/разработчик.", replyParams());
                if (parts.length < 3) return await message.reply(`🔍 ЧЕК ИГРОКА\n\n📌 /чек @vk [что]\n\n📌 Что: бизнес, номера, машины, кейсы, премиум, всё\n\n📌 Пример: /чек @Mokhma.volk номера`, replyParams());
                const { targetId } = await getTargetAndReason(message, 'чек');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя (ответом или @).", replyParams());
                const what = parts[parts.length - 1].toLowerCase();
                const u = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(targetId)]);
                if (!u) return await message.reply("❌ Игрок не найден.", replyParams());
                let txt = `🔍 ЧЕК: ${await getFullName(targetId)}\n\n`;
                if (what === 'бизнес' || what === 'бизнесы' || what === 'всё' || what === 'все') {
                    const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(targetId)]);
                    txt += `🏢 БИЗНЕСЫ (${bizs.length}):\n`;
                    if (bizs.length === 0) txt += `  • Нет\n`;
                    else for (const b of bizs) { const info = getBizInfo(b); const paidLeft = b.paid_until > Date.now() ? Math.ceil((b.paid_until - Date.now()) / 86400000) : 0; txt += `  • ${info.data.name}${b.location ? ' (' + b.location + ')' : ''} — Ур.${b.level || 1}/5, оплата: ${paidLeft} дн.\n`; }
                    txt += `\n`;
                }
                if (what === 'номера' || what === 'нз' || what === 'всё' || what === 'все') {
                    const plates = await dbAll("SELECT plate FROM license_plates WHERE owner_id = ?", [String(targetId)]);
                    txt += `🚘 НОМЕРА (${plates.length}):\n`;
                    if (plates.length === 0) txt += `  • Нет\n`;
                    else for (const p of plates) txt += `  • ${p.plate}\n`;
                    txt += `\n`;
                }
                if (what === 'машины' || what === 'тачки' || what === 'всё' || what === 'все') {
                    const cars = JSON.parse(u.cars || '[]');
                    txt += `🚗 МАШИНЫ (${cars.length}):\n`;
                    if (cars.length === 0) txt += `  • Нет\n`;
                    else for (const c of cars) txt += `  • ${c}\n`;
                    txt += `\n`;
                }
                if (what === 'кейсы' || what === 'всё' || what === 'все') {
                    const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(targetId)]);
                    txt += `🎒 КЕЙСЫ:\n  • Зимних: ${u.winter_cases || 0}\n  • Особых: ${sc ? sc.count : 0}\n\n`;
                }
                if (what === 'премиум' || what === 'prem' || what === 'всё' || what === 'все') {
                    const premUntil = u.premium_until || 0;
                    const active = premUntil > Date.now();
                    txt += `💎 ПРЕМИУМ: ${active ? `до ${new Date(premUntil).toLocaleDateString('ru-RU')}` : 'Нет'}\n\n`;
                }
                return await message.reply(txt, replyParams());
            }
        }

        if (cmdWord === 'ахелп') {
            if (!isOwnerOrDev && !isAdminRole && !isModerator) return await message.reply("❌ Нет прав.", replyParams());
            let txt = `👑 ПАНЕЛЬ АДМИНИСТРАЦИИ\n\n`;
            if (isOwnerOrDev) txt += `💎 ВЛАДЕЛЕЦ/РАЗРАБОТЧИК:\n/сетадмин @vk\n/деладмин @vk\n/стафф\n/выдать [сумма] @vk/всем\n/кейс [зимний/особый] [кол-во] @vk/всем\n/обнулить @vk\n/сбрось все\n/минус @vk [что]\n/минус @vk premium [дней]\n/чсб @vk [дней] [причина]\n/разчсб @vk\n/тр реп @vk [кол-во]\n/прем @vk/всем [дней]\n/поздравить [зима/нг] всем\n/создать [код] [сумма] [лимит]\n/сс\n/объявление [ID] [текст] / всем\n/логи @vk\n/чсблист, /банлист\n/заморозить, /разморозить\n/убрать @vk/всем\n/пр @vk\n/чек @vk [что]\n\n`;
            if (isOwnerOrDev || isAdminRole) txt += `🔨 АДМИН:\n/бан @vk [дней] [причина]\n/разбан @vk\n/кик @vk [причина]\n/кикб\n/мут @vk [мин]\n/размут @vk\n/снятьпред @vk\n\n`;
            if (isModerator) txt += `🛡️ МОДЕРАТОР:\n/бан, /мут, /кик + жалобы\n\n`;
            txt += `⚠️ Модератор/Администратор имеют доступ только к /бан, /мут, /кик + жалобам.`;
            return await message.reply(txt, replyParams());
        }

        if ((isModerator || isAdminRole) && !isOwnerOrDev) {
            const allowed = ['бан','мут','кик','разбан','размут','жалоба','репорт','ахелп','помощь','start','начать','профиль','баланс','топ'];
            if (!allowed.includes(cmdWord)) return await message.reply(`❌ Команда недоступна.\n\n📌 Доступно: /бан, /мут, /кик + жалобы`, replyParams());
        }

        return;

    } catch (error) {
        console.error("ОШИБКА:", error);
        try { await message.reply(`⚠️ Ошибка: ${error.message}`, { disable_mentions: 1 }); } catch (e) {}
    }
};

vk.updates.on('message_new', messageNewHandler);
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

        // ===== ГЛОБАЛЬНАЯ ЗАЩИТА ОТ ЧУЖИХ КНОПОК =====
        if (payload.author && String(payload.author) !== String(userId)) {
            return await safeAnswer({ type: 'show_snackbar', text: '❌ Это меню другого игрока!' });
        }

        // ===== АКТИВАЦИЯ =====
        if (payload.cmd === 'activate_bot') {
            if (isLs) {
                await safeAnswer({ type: 'show_snackbar', text: '✅ Бот активирован!' });
                try { await vk.api.messages.edit({ peer_id: peerId, message: "✅ Бот активирован!\n\n🎄 Game Zone ждёт!\n📖 /помощь", conversation_message_id: context.conversationMessageId, keyboard: Keyboard.builder().toString() }); } catch(e) {}
                return;
            }
            let isAdmin = false; let botHasRights = false;
            try {
                const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
                const m = members.items.find(x => x.member_id == userId);
                isAdmin = m && (m.is_admin || m.is_owner);
                const bot = members.items.find(x => x.member_id == -GROUP_ID);
                botHasRights = !!(bot && bot.is_admin);
            } catch(e) {}
            if (!isAdmin && userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Вы не администратор' });
            if (!botHasRights && userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ У бота нет прав' });
            await safeAnswer({ type: 'show_snackbar', text: '✅ Бот активирован!' });
            try { await vk.api.messages.edit({ peer_id: peerId, message: "✅ Бот активирован!\n\n🎄 Game Zone ждёт!\n📖 /помощь", conversation_message_id: context.conversationMessageId, keyboard: Keyboard.builder().toString() }); } catch(e) {}
            return;
        }
        if (payload.cmd === 'decline_bot') return await safeAnswer({ type: 'show_snackbar', text: '❌ Отменено' });

        // ===== ГЛАВНОЕ МЕНЮ =====
        if (payload.cmd === 'main_menu') {
            await safeAnswer({});
            if (payload.action === 'work') return await vk.api.messages.send({ peer_id: peerId, message: "💼 Выберите работу:", keyboard: getWorkKb(), random_id: 0 });
            if (payload.action === 'profile') {
                const fakeMsg = { id: 0, date: Math.floor(Date.now()/1000), text: '/профиль', senderId: userId, peerId, isChat: !isLs, hasReplyMessage: false, replyMessage: null, attachments: [], isOutbox: false, conversationMessageId: Math.floor(Math.random()*1000000), reply: async (t, p) => { try { await vk.api.messages.send({ peer_id: peerId, message: typeof t === 'string' ? t : t.message, keyboard: p?.keyboard, attachment: t?.attachment, random_id: 0, disable_mentions: 1 }); } catch(e) {} return { id: 0 }; } };
                await messageNewHandler(fakeMsg);
                return;
            }
            if (payload.action === 'top') return await vk.api.messages.send({ peer_id: peerId, message: "Напишите /топ", random_id: 0 });
            if (payload.action === 'help') {
                if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), random_id: 0 });
                return await vk.api.messages.edit({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), conversation_message_id: context.conversationMessageId });
            }
            return;
        }

        // ===== ПРОФИЛЬ НАЗАД (без reply-клавиатуры в беседе) =====
        if (payload.cmd === 'profile_back') {
            await safeAnswer({});
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "👋 Привет! Выбери действие:", keyboard: mainLsKb.toString(), random_id: 0 });
            return await vk.api.messages.edit({ peer_id: peerId, message: "Главное меню", keyboard: Keyboard.builder().toString(), conversation_message_id: context.conversationMessageId });
        }

        // ===== МОИ ТАЧКИ =====
        if (payload.cmd === 'my_cars') {
            await safeAnswer({});
            const u = await dbGet("SELECT cars, sim_card FROM users WHERE user_id = ?", [String(userId)]);
            const cs = JSON.parse(u?.cars || '[]');
            const bk = Keyboard.builder().inline().callbackButton({ label: '🔙 Назад в профиль', payload: { cmd: 'profile_back', author: userId }, color: Keyboard.SECONDARY_COLOR });
            let txt = `🚗 ВАШ АВТОПАРК (${cs.length}/30)\n👤 ${await getFullName(userId)}\n📱 Номер: ${u?.sim_card || 'Нет'}\n\n`;
            if (cs.length === 0) txt += "🚫 У вас нет машин.\n\n💡 /автосалон";
            else txt += cs.map((c, i) => `${i+1}) ${c}`).join('\n');
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: bk.toString(), conversation_message_id: context.conversationMessageId });
        }

        // ===== HELP =====
        if (payload.cmd === 'help_start') {
            await safeAnswer({});
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), random_id: 0 });
            return await vk.api.messages.edit({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'help_menu') {
            await safeAnswer({});
            let msg = ""; const s = payload.section;
            if (s === 'games') msg = `🎮 ИГРЫ\n\n🪙 /монетка [орел/решка] [ставка] — ×2\n📈 /краш [автостоп] [ставка] — ×N\n🥤 /стакан [1-3] [ставка] — ×3\n🎲 /кубик [1-6] [ставка] — ×6\n🎰 /автомат [ставка] — ×2/×10\n🃏 /блэкджек [ставка] — ×2\n💎 /дрим [1-7] [ставка] — ×7\n🎡 /рулетка [цвет] [ставка] — ×2\n💣 /мины [ставка]\n🎡 /фортуна — раз в 24ч\n\n💰 Мин. ставка: 100$\n💡 «вб» = всё в балансе`;
            if (s === 'eco') msg = `💼 ЭКОНОМИКА\n\n💼 /работа\n🏢 /бизнесы\n💰 /мойбизнес\n🏦 /вывести\n🔥 /слитьбиз\n🎁 /бонус\n💸 /перевод [сумма] (ответом)\n\n🚗 /автосалон\n🤝 /продатьмашину [№] [цена]\n💳 /слить [название/все]\n\n📱 /купитьсим [4 цифры]\n📱 /слитьсим\n\n🏠 /снестидом\n🏘️ /снестигараж`;
            if (s === 'auto') msg = `🚗 АВТОСАЛОН\n\n/автосалон — открыть\n\n3 класса:\n• Низкий (20к-1кк)\n• Средний (600к-4.2кк)\n• Высокий (9.5кк-30кк)\n\n🛒 /купить машина [название]\n💳 /слить [название]`;
            if (s === 'auction') msg = `🔨 АУКЦИОН\n\n/аукцион — открыть\n\n📌 /выставить [тип] [название] [цена]\n📌 /снять [название]\n📌 /ставка [название] [сумма]\n📌 Или кнопка «Ставка» под лотом\n\n⏱ 1 час\n💰 Комиссия 5%\n\n📖 /правилааукцион`;
            if (s === 'bank') msg = `🏦 БАНК\n\n/банк — открыть\n\n💡 15,000$ / день\n\n🏠 /мойдом\n🏘️ /мойгараж\n\n⚠️ Неоплата 3 дня → аукцион`;
            if (s === 'biz') msg = `🏢 БИЗНЕСЫ\n\n/бизнесы — магазин\n/мойбизнес — управление\n/банк — оплатить\n\n⚠️ Максимум 1 бизнес на игрока\n📖 /правилабизнес`;
            if (s === 'houses_garages') msg = `🏠 ДОМА И ГАРАЖИ\n\n/дома — список\n/гаражи — список\n/купить дом топ [№] [Локация]\n/купить гараж топ [№] [Локация]\n/снестидом — снести\n/снестигараж — снести\n/мойдом — инфо и оплата\n/мойгараж — инфо и оплата\n\n💡 Мест: 20 в каждой локации`;
            if (s === 'debts_plates') msg = `💳 ДОЛГИ И НОМЕРА\n\n💳 /датьдолг [дней] [сумма] (ответом)\n💸 /вернутьдолг [сумма] (ответом)\n📋 /моидолги / /долги\n📜 /правиладолг\n\n🚘 /купитьномера [номер] [регион]\n🚗 /надетьномера [машина] [номер]\n🔧 /снятьномера [номер]\n📋 /моиномера\n📖 /правиланомера\n\n📌 Регион: ровно 2 цифры`;
            if (s === 'profile_reports') msg = `👤 ПРОФИЛЬ И ЖАЛОБЫ\n\n👤 /профиль\n🏆 /топ\n📊 /реп + /реп -\n💎 /премиум\n🏓 /пинг\n🆔 /чатид / /ид\n🎁 /награда\n🚗 /мои тачки\n\n📩 /жалоба [причина] (ответом)\n📩 /репорт [текст]`;
            if (s === 'rules_org') msg = `📜 ПРАВИЛА И ОРГАНИЗАЦИИ\n\n📖 /правила\n📖 /правилаигра\n📖 /правиларепутация\n📖 /правилааукцион\n📖 /правилабизнес\n📖 /правиладолг\n📖 /правиланомера\n\n🏛️ /организации\n🌍 /страны\n✅ /вступить [название]\n🚪 /покинуть страна\n🚪 /покинуть организация`;
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: msg, keyboard: getHelpBackKb(), random_id: 0 });
            return await vk.api.messages.edit({ peer_id: peerId, message: msg, keyboard: getHelpBackKb(), conversation_message_id: context.conversationMessageId });
        }

        // ===== ПОДДЕРЖКА =====
        if (payload.cmd === 'support_start') {
            await safeAnswer({});
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "📩 Связь с администрацией\n\nВыберите действие:", keyboard: supportMenuKb.toString(), random_id: 0 });
            return await vk.api.messages.edit({ peer_id: peerId, message: "📩 Связь с администрацией\n\nВыберите действие:", keyboard: supportMenuKb.toString(), conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'support_write') {
            await safeAnswer({}); adminStates.set(userId, 'support_wait');
            return await vk.api.messages.send({ peer_id: peerId, message: "✍️ Напишите вашу проблему одним сообщением.", random_id: 0 });
        }
        if (payload.cmd === 'support_back') {
            await safeAnswer({});
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "👋 Привет! Выбери действие:", keyboard: mainLsKb.toString(), random_id: 0 });
            return await vk.api.messages.edit({ peer_id: peerId, message: "👋 Привет! Выбери действие:", keyboard: mainLsKb.toString(), conversation_message_id: context.conversationMessageId });
        }

        // ===== ФОРТУНА =====
        if (payload.cmd === 'fortune_spin') {
            const ct = Math.floor(Date.now() / 1000);
            const lu = (await dbGet("SELECT last_used FROM fortune_cd WHERE user_id = ?", [String(userId)]))?.last_used || 0;
            if (ct - lu < 86400) return await safeAnswer({ type: 'show_snackbar', text: `⏳ Через ${formatTimeLeft((86400 - (ct - lu)) * 1000)}` });
            const bal = await getBalance(userId);
            if (bal < 100) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно монеток' });
            await updateBalance(userId, -100);
            await dbRun("REPLACE INTO fortune_cd (user_id, last_used) VALUES (?, ?)", [String(userId), ct]);
            const prize = FORTUNE_PRIZES[Math.floor(Math.random() * FORTUNE_PRIZES.length)];
            let pt = '';
            if (prize.type === 'money') { await updateBalance(userId, prize.val); pt = `💰 +${formatMoney(prize.val)}$`; }
            else if (prize.type === 'xp') { await addXP(userId, prize.val); pt = `⭐ +${prize.val} XP`; }
            else if (prize.type === 'level') { await dbRun("UPDATE users SET level = level + ? WHERE user_id = ?", [prize.val, String(userId)]); pt = `📈 +${prize.val} уровней`; }
            await safeAnswer({ type: 'show_snackbar', text: `🎉 ${pt}` });
            try { await vk.api.messages.edit({ peer_id: peerId, message: `🎡 ФОРТУНА\n\n🎉 ВЫИГРЫШ: ${pt}\n💳 Баланс: ${formatMoney(await getBalance(userId))}$\n⏳ Следующая через 24ч`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }

        // ===== ПРОДАЖА МАШИНЫ В ГОСС =====
        if (payload.cmd === 'car_sell_yes') {
            const id = parseInt(payload.id); const data = pendingCarSells.get(id);
            if (!data) return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (data.userId !== userId) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваша сделка' });
            pendingCarSells.delete(id);
            const u = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
            const cs = JSON.parse(u?.cars || '[]');
            if (data.carIndex >= cs.length) return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже продана' });
            cs.splice(data.carIndex, 1);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(cs), String(userId)]);
            await updateBalance(userId, data.price);
            await safeAnswer({ type: 'show_snackbar', text: `✅ +${formatMoney(data.price)}$` });
            try { await vk.api.messages.edit({ peer_id: peerId, message: `🚗 МАШИНА ПРОДАНА В ГОСС\n🚘 ${data.carName.replace(/\s*\[.*?\]\s*$/, '')}\n💰 +${formatMoney(data.price)}$\n💳 Баланс: ${formatMoney(await getBalance(userId))}$`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }
        if (payload.cmd === 'car_sell_no') {
            const id = parseInt(payload.id); const data = pendingCarSells.get(id);
            if (data) pendingCarSells.delete(id);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отменено' });
            try { await vk.api.messages.edit({ peer_id: peerId, message: `❌ Продажа отменена.`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }

        // ===== АВТОСАЛОН =====
        if (payload.cmd === 'auto_class') {
            await safeAnswer({});
            const cls = payload.cls;
            const list = cls === 'low' ? CAR_LOW : cls === 'medium' ? CAR_MEDIUM : CAR_HIGH;
            const em = cls === 'low' ? '🚗' : cls === 'medium' ? '🚙' : '🏎️';
            const nm = cls === 'low' ? 'НИЗКИЙ' : cls === 'medium' ? 'СРЕДНИЙ' : 'ВЫСОКИЙ';
            let txt = `${em} ${nm} КЛАСС\n\n`;
            for (let i = 0; i < list.length; i++) { const c = list[i]; txt += `${i+1}) ${c.name} — ${formatMoney(c.price)}$ (${c.speed} км/ч)\n`; }
            txt += `\n💡 /купить машина ${list[0].name}`;
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: getAutoBackKb(), conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'auto_back') {
            await safeAnswer({});
            return await vk.api.messages.edit({ peer_id: peerId, message: `🚗 АВТОСАЛОН\n\nВыберите класс 👇`, keyboard: getAutoClassKb(), conversation_message_id: context.conversationMessageId });
        }

        // ===== АУКЦИОН =====
        if (payload.cmd === 'auction_menu') {
            await safeAnswer({});
            return await vk.api.messages.edit({ peer_id: peerId, message: `🔨 АУКЦИОН\n\nВыберите раздел 👇\n\n💡 /выставить, /ставка, /снять`, keyboard: getAuctionKb(userId), conversation_message_id: context.conversationMessageId });
        }

        // ФИКС: ОДНО сообщение со списком, кнопка "Ставка" под каждым лотом — но через одно сообщение
        if (payload.cmd === 'auction_view') {
            await safeAnswer({});
            const type = payload.type;
            const tn = type === 'car' ? '🚗 МАШИНЫ' : type === 'business' ? '🏢 БИЗНЕСЫ' : type === 'sim' ? '📱 СИМ-КАРТЫ' : '🚘 НОМЕРА';
            const items = await dbAll("SELECT * FROM auction_items WHERE status = 'active' AND item_type = ? ORDER BY ends_at ASC LIMIT 5", [type]);

            let txt = `${tn}\n\n`;
            const kb = Keyboard.builder().inline();

            if (items.length === 0) {
                txt += `📭 Пока нет лотов.\n\n💡 /выставить [тип] [название] [цена]`;
                kb.callbackButton({ label: '🔙 Назад', payload: { cmd: 'auction_menu', author: userId }, color: Keyboard.SECONDARY_COLOR });
            } else {
                for (let i = 0; i < items.length; i++) {
                    const it = items[i];
                    const left = Math.max(0, it.ends_at - Date.now());
                    const isLeader = String(it.current_bidder) === String(userId);
                    const isMy = String(it.seller_id) === String(userId);
                    txt += `📦 ${i+1}. ${it.item_name}\n💰 ${formatMoney(it.current_price)}$ | ⏰ ${formatTimeLeft(left)}\n${isLeader ? '✅ Вы лидируете' : (it.current_bidder ? `📊 Лидер: ${await getFullName(it.current_bidder)}` : '📊 Ставок нет')}\n\n`;
                    // Кнопка под каждым лотом (макс 5 = 5 рядов, влезет в 6)
                    if (isMy) kb.callbackButton({ label: `🚫 Снять ${it.item_name}`, payload: { cmd: 'auction_unlist', itemId: it.id, author: userId }, color: Keyboard.NEGATIVE_COLOR });
                    else kb.callbackButton({ label: `💰 Ставка на ${it.item_name}`, payload: { cmd: 'auction_bid_btn', itemId: it.id, author: userId }, color: Keyboard.POSITIVE_COLOR });
                    if (i < items.length - 1) kb.row();
                }
                kb.row().callbackButton({ label: '🔙 Назад', payload: { cmd: 'auction_menu', author: userId }, color: Keyboard.SECONDARY_COLOR });
            }

            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: kb.toString(), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'auction_bid_btn') {
            const item = await dbGet("SELECT * FROM auction_items WHERE id = ?", [payload.itemId]);
            if (!item || item.status !== 'active') return await safeAnswer({ type: 'show_snackbar', text: '❌ Лот уже неактивен' });
            if (String(item.seller_id) === String(userId)) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нельзя на свой товар' });
            await safeAnswer({});
            bidStates.set(userId, { itemId: item.id, itemName: item.item_name });
            return await vk.api.messages.send({
                peer_id: peerId,
                message: `💰 СТАВКА НА ЛОТ\n📦 ${item.item_name}\n💵 Текущая ставка: ${formatMoney(item.current_price)}$\n\n✍️ Напишите сумму ставки следующим сообщением:\n📌 Минимум: ${formatMoney(item.current_price + 1)}$\n\n💡 /отмена — отменить`,
                random_id: 0, disable_mentions: 1
            });
        }

        if (payload.cmd === 'auction_unlist') {
            const item = await dbGet("SELECT * FROM auction_items WHERE id = ? AND seller_id = ?", [payload.itemId, String(userId)]);
            if (!item) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваш лот или уже снят' });
            if (item.current_bidder) return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже есть ставки' });
            if (item.item_type === 'car') { const u = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]); const cs = JSON.parse(u?.cars || '[]'); cs.push(item.item_name); await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(cs), String(userId)]); }
            else if (item.item_type === 'business') { const [bt, loc] = item.item_name.split(' ('); await dbRun("INSERT INTO businesses (user_id, biz_type, biz_name, location, level, balance, last_income, last_withdraw, paid_until, created_at) VALUES (?, ?, ?, ?, 1, 0, ?, 0, ?, ?)", [String(userId), bt, BUSINESS_TYPES[bt]?.name || bt, (loc || '').replace(')', '') || null, Date.now(), Date.now() + 30 * 86400000, Date.now()]); }
            else if (item.item_type === 'sim') { await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [item.item_name, String(userId)]); await dbRun("UPDATE users SET sim_card = ? WHERE user_id = ?", [item.item_name, String(userId)]); }
            else if (item.item_type === 'plate') { await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [item.item_name, String(userId)]); }
            await dbRun("UPDATE auction_items SET status = 'removed' WHERE id = ?", [item.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Лот снят' });
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Лот снят с аукциона: ${item.item_name}`, keyboard: getAuctionBackKb(userId), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'auction_my_bids') {
            await safeAnswer({});
            const bids = await dbAll("SELECT DISTINCT item_id FROM auction_bids WHERE bidder_id = ? ORDER BY id DESC LIMIT 10", [String(userId)]);
            let txt = `📊 МОИ СТАВКИ\n\n`;
            if (bids.length === 0) txt += "Вы ещё не делали ставок.\n\n💡 /аукцион — открыть";
            else {
                for (const b of bids) {
                    const item = await dbGet("SELECT * FROM auction_items WHERE id = ?", [b.item_id]);
                    if (!item || item.status !== 'active') continue;
                    const mb = await dbGet("SELECT MAX(amount) as m FROM auction_bids WHERE item_id = ? AND bidder_id = ?", [b.item_id, String(userId)]);
                    const win = String(item.current_bidder) === String(userId);
                    txt += `🔹 ${item.item_name}\n💰 Ваша ставка: ${formatMoney(mb?.m || 0)}$\n${win ? '✅ Вы лидируете' : '❌ Перебита'}\n\n`;
                }
            }
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: getAuctionBackKb(userId), conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'auction_my_items') {
            await safeAnswer({});
            const items = await dbAll("SELECT * FROM auction_items WHERE seller_id = ? AND status = 'active' ORDER BY ends_at DESC", [String(userId)]);
            let txt = `📦 МОИ ТОВАРЫ НА АУКЦИОНЕ\n\n`;
            if (items.length === 0) txt += "Ничего не выставлено.\n\n💡 /выставить [тип] [название] [цена]";
            else {
                for (const it of items) {
                    const left = Math.max(0, it.ends_at - Date.now());
                    txt += `🔹 ${it.item_name}\n💰 ${formatMoney(it.current_price)}$\n${it.current_bidder ? `👤 Лидер: ${await getFullName(it.current_bidder)}` : '❌ Нет ставок'}\n⏰ ${formatTimeLeft(left)}\n\n`;
                }
                txt += `💡 /снять [название]`;
            }
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: getAuctionBackKb(userId), conversation_message_id: context.conversationMessageId });
        }

        // ==================== БИЗНЕСЫ ====================
        if (payload.cmd === 'biz_menu') {
            await safeAnswer({});
            return await vk.api.messages.edit({ peer_id: peerId, message: `🏢 БИЗНЕСЫ\n\nВыберите тип 👇\n\n💡 /мойбизнес — управление`, keyboard: getBizTypesKb(userId), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'biz_shop') {
            await safeAnswer({});
            const type = payload.type;
            const bt = BUSINESS_TYPES[type];
            if (!bt) return;

            if (type === 'ларек') {
                let txt = `🏪 ЛАРЬКИ\n💰 Цена: ${formatMoney(bt.price)}$\n📈 Доход: ${formatMoney(bt.incomePerDay)}$/день\n\nВыберите локацию 👇`;
                return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: getBizLocationsKb(userId, 'ларек'), conversation_message_id: context.conversationMessageId });
            }

            const cnt = await dbGet("SELECT COUNT(*) as c FROM businesses WHERE biz_type = ?", [type]);
            const maxSlots = bt.maxSlotsPerLocation;
            const hasBiz = await dbGet("SELECT COUNT(*) as c FROM businesses WHERE user_id = ?", [String(userId)]);

            let txt = `${bt.name}\n💰 Цена: ${formatMoney(bt.price)}$\n📈 Доход: ${formatMoney(bt.incomePerDay)}$/день\n👥 Занято: ${cnt.c}/${maxSlots}\n\n`;
            if (hasBiz.c >= 1) txt += `⚠️ У вас уже есть бизнес! Максимум 1.`;
            else if (cnt.c >= maxSlots) txt += `❌ Мест нет! (${maxSlots}/${maxSlots})`;
            else txt += `💡 Купить: /купитьбиз ${bt.name}\n📌 Или кнопка ниже`;

            const kb = Keyboard.builder().inline();
            if (hasBiz.c < 1 && cnt.c < maxSlots) {
                kb.callbackButton({ label: '🛒 Купить', payload: { cmd: 'biz_buy', type, location: null, author: userId }, color: Keyboard.POSITIVE_COLOR }).row();
            }
            kb.callbackButton({ label: '🔙 Назад', payload: { cmd: 'biz_menu', author: userId }, color: Keyboard.SECONDARY_COLOR });
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: kb.toString(), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'biz_buy') {
            const type = payload.type;
            const location = payload.location || null;
            const bt = BUSINESS_TYPES[type];
            if (!bt) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка' });

            // ФИКС: "У вас уже есть бизнес"
            const anyBiz = await dbGet("SELECT COUNT(*) as c FROM businesses WHERE user_id = ?", [String(userId)]);
            if (anyBiz.c >= 1) {
                await safeAnswer({ type: 'show_snackbar', text: '❌ У вас уже есть бизнес! Максимум 1', is_alert: true });
                return await vk.api.messages.send({ peer_id: peerId, message: `❌ У вас уже есть бизнес!\n\nМаксимум 1 бизнес на игрока.\n💡 Продайте: /мойбизнес → 🔥 Слить`, random_id: 0, disable_mentions: 1 });
            }

            let cnt;
            if (location) cnt = await dbGet("SELECT COUNT(*) as c FROM businesses WHERE biz_type = ? AND location = ?", [type, location]);
            else cnt = await dbGet("SELECT COUNT(*) as c FROM businesses WHERE biz_type = ?", [type]);

            if (cnt.c >= bt.maxSlotsPerLocation) return await safeAnswer({ type: 'show_snackbar', text: `❌ Мест нет (${cnt.c}/${bt.maxSlotsPerLocation})`, is_alert: true });

            const bal = await getBalance(userId);
            if (bal < bt.price) return await safeAnswer({ type: 'show_snackbar', text: `❌ Нужно ${formatMoney(bt.price)}$`, is_alert: true });

            await updateBalance(userId, -bt.price);
            const paidUntil = Date.now() + 30 * 86400000;
            await dbRun("INSERT INTO businesses (user_id, biz_type, biz_name, location, level, balance, last_income, last_withdraw, paid_until, created_at) VALUES (?, ?, ?, ?, 1, 0, ?, 0, ?, ?)",
                [String(userId), type, bt.name, location, Date.now(), paidUntil, Date.now()]);

            await safeAnswer({ type: 'show_snackbar', text: '🎉 Бизнес куплен!' });
            return await vk.api.messages.edit({
                peer_id: peerId,
                message: `🎉 ПОЗДРАВЛЯЕМ С ПОКУПКОЙ БИЗНЕСА!\n\n${bt.name}${location ? ' (' + location + ')' : ''}\n💰 Цена: ${formatMoney(bt.price)}$\n📈 Доход: ${formatMoney(bt.incomePerDay)}$/день\n⏰ Оплачен на 30 дней (до ${new Date(paidUntil).toLocaleDateString('ru-RU')})\n\n⚠️ ВАЖНО: Не забывайте оплачивать!\n💡 /банк → Оплатить бизнес\n⚠️ 3 дня после окончания — слетит в аукцион!\n\n📊 Доход капает каждый день`,
                keyboard: "", conversation_message_id: context.conversationMessageId
            });
        }

        if (payload.cmd === 'biz_withdraw_all') {
            const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (bizs.length === 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нет бизнесов' });
            const now = Date.now();
            let totalE = 0; let skipped = 0;
            for (const b of bizs) {
                if (now - (b.last_withdraw || 0) < 3600000) { skipped++; continue; }
                const info = getBizInfo(b);
                const earned = Math.floor((now - (b.last_income || now)) * (info.data.incomePerDay / 86400000));
                const total = (b.balance || 0) + earned;
                if (total > 0) { totalE += total; await dbRun("UPDATE businesses SET balance = 0, last_income = ?, last_withdraw = ? WHERE id = ?", [now, now, b.id]); }
            }
            if (totalE <= 0) {
                if (skipped > 0) return await safeAnswer({ type: 'show_snackbar', text: '⏳ Вывод раз в час' });
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Нечего выводить' });
            }
            await updateBalance(userId, totalE);
            await safeAnswer({ type: 'show_snackbar', text: `✅ +${formatMoney(totalE)}$` });
            try { await vk.api.messages.edit({ peer_id: peerId, message: `💸 ВЫВЕДЕНО\n💰 +${formatMoney(totalE)}$\n💳 Баланс: ${formatMoney(await getBalance(userId))}$`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }

        if (payload.cmd === 'biz_withdraw') {
            const biz = await dbGet("SELECT * FROM businesses WHERE id = ? AND user_id = ?", [payload.id, String(userId)]);
            if (!biz) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваш бизнес' });
            const now = Date.now();
            if (now - (biz.last_withdraw || 0) < 3600000) return await safeAnswer({ type: 'show_snackbar', text: `⏳ Ждите ${Math.floor((3600000 - (now - (biz.last_withdraw || 0))) / 60000)} мин.` });
            const info = getBizInfo(biz);
            const earned = Math.floor((now - (biz.last_income || now)) * (info.data.incomePerDay / 86400000));
            const total = (biz.balance || 0) + earned;
            if (total <= 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Пусто' });
            await updateBalance(userId, total);
            await dbRun("UPDATE businesses SET balance = 0, last_income = ?, last_withdraw = ? WHERE id = ?", [now, now, biz.id]);
            await safeAnswer({ type: 'show_snackbar', text: `✅ +${formatMoney(total)}$` });
            return;
        }
        if (payload.cmd === 'biz_upgrade') {
            const biz = await dbGet("SELECT * FROM businesses WHERE id = ? AND user_id = ?", [payload.id, String(userId)]);
            if (!biz) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваш бизнес' });
            if ((biz.level || 1) >= 5) return await safeAnswer({ type: 'show_snackbar', text: '❌ Макс уровень' });
            const cost = (biz.level || 1) * 5000000;
            if (await getBalance(userId) < cost) return await safeAnswer({ type: 'show_snackbar', text: `❌ Нужно ${formatMoney(cost)}$` });
            await updateBalance(userId, -cost);
            await dbRun("UPDATE businesses SET level = level + 1 WHERE id = ?", [biz.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Уровень +1' });
            return;
        }
        if (payload.cmd === 'biz_sell') {
            const biz = await dbGet("SELECT * FROM businesses WHERE id = ? AND user_id = ?", [payload.id, String(userId)]);
            if (!biz) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваш бизнес' });
            const info = getBizInfo(biz);
            const sp = Math.floor(info.data.price * 0.5);
            await updateBalance(userId, sp);
            await dbRun("DELETE FROM businesses WHERE id = ?", [biz.id]);
            await safeAnswer({ type: 'show_snackbar', text: `🔥 +${formatMoney(sp)}$` });
            return;
        }

        // ==================== БАНК ====================
        if (payload.cmd === 'bank_menu') {
            await safeAnswer({});
            return await vk.api.messages.edit({ peer_id: peerId, message: `🏦 БАНК\n\nВыберите что оплатить 👇\n\n💡 15,000$ / день`, keyboard: getBankKb(userId), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'bank_pay') {
            const what = payload.what;
            const wName = what === 'house' ? '🏠 Дом' : what === 'business' ? '🏢 Бизнес' : '🏘️ Гараж';

            if (what === 'house') {
                const h = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'house'", [String(userId)]);
                if (!h) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас нет дома' });
            } else if (what === 'garage') {
                const g = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'garage'", [String(userId)]);
                if (!g) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас нет гаража' });
            } else if (what === 'business') {
                const b = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
                if (b.length === 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас нет бизнесов' });
            }

            await safeAnswer({});
            return await vk.api.messages.edit({
                peer_id: peerId,
                message: `🏦 ОПЛАТА: ${wName}\n\nВыберите срок 👇\n\n💡 15,000$/день\n📌 10 дн = 150,000$\n📌 20 дн = 300,000$\n📌 30 дн = 450,000$`,
                keyboard: getBankDaysKb(userId, what),
                conversation_message_id: context.conversationMessageId
            });
        }

        if (payload.cmd === 'bank_days') {
            const what = payload.what;
            const days = parseInt(payload.days);
            const cost = days * PAY_PER_DAY;

            if (what === 'house') {
                const h = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'house'", [String(userId)]);
                if (!h) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас нет дома' });
                if (await getBalance(userId) < cost) return await safeAnswer({ type: 'show_snackbar', text: `❌ Нужно ${formatMoney(cost)}$`, is_alert: true });
                const cur = (await dbGet("SELECT home_paid_until FROM users WHERE user_id = ?", [String(userId)]))?.home_paid_until || 0;
                const base = cur > Date.now() ? cur : Date.now();
                const nu = base + days * 86400000;
                await updateBalance(userId, -cost);
                await dbRun("UPDATE users SET home_paid_until = ? WHERE user_id = ?", [nu, String(userId)]);
                await safeAnswer({ type: 'show_snackbar', text: `✅ Дом оплачен на ${days} дн.` });
                try { await vk.api.messages.edit({ peer_id: peerId, message: `✅ ДОМ ОПЛАЧЕН\n💰 Списано: ${formatMoney(cost)}$\n📅 До: ${new Date(nu).toLocaleDateString('ru-RU')}\n\n💡 /мойдом`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
                return;
            }

            if (what === 'garage') {
                const g = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'garage'", [String(userId)]);
                if (!g) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас нет гаража' });
                if (await getBalance(userId) < cost) return await safeAnswer({ type: 'show_snackbar', text: `❌ Нужно ${formatMoney(cost)}$`, is_alert: true });
                const cur = (await dbGet("SELECT garage_paid_until FROM users WHERE user_id = ?", [String(userId)]))?.garage_paid_until || 0;
                const base = cur > Date.now() ? cur : Date.now();
                const nu = base + days * 86400000;
                await updateBalance(userId, -cost);
                await dbRun("UPDATE users SET garage_paid_until = ? WHERE user_id = ?", [nu, String(userId)]);
                await safeAnswer({ type: 'show_snackbar', text: `✅ Гараж оплачен на ${days} дн.` });
                try { await vk.api.messages.edit({ peer_id: peerId, message: `✅ ГАРАЖ ОПЛАЧЕН\n💰 Списано: ${formatMoney(cost)}$\n📅 До: ${new Date(nu).toLocaleDateString('ru-RU')}\n\n💡 /мойгараж`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
                return;
            }

            if (what === 'business') {
                const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
                if (bizs.length === 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ У вас нет бизнесов' });
                const totalCost = cost * bizs.length;
                if (await getBalance(userId) < totalCost) return await safeAnswer({ type: 'show_snackbar', text: `❌ Нужно ${formatMoney(totalCost)}$ (за ${bizs.length})`, is_alert: true });
                await updateBalance(userId, -totalCost);
                const now = Date.now();
                for (const b of bizs) {
                    const base = (b.paid_until > now) ? b.paid_until : now;
                    const nu = base + days * 86400000;
                    await dbRun("UPDATE businesses SET paid_until = ? WHERE id = ?", [nu, b.id]);
                }
                await safeAnswer({ type: 'show_snackbar', text: `✅ Бизнесы оплачены (${bizs.length} шт.)` });
                try { await vk.api.messages.edit({ peer_id: peerId, message: `✅ БИЗНЕСЫ ОПЛАЧЕНЫ\n🏢 Кол-во: ${bizs.length}\n💰 Списано: ${formatMoney(totalCost)}$\n📅 Срок: ${days} дн.\n\n💡 /мойбизнес`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
                return;
            }
            return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка' });
        }

        // ==================== ЖАЛОБЫ ====================
        if (payload.cmd === 'complaint_take') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp || comp.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже рассмотрена' });
            await dbRun("UPDATE complaints SET status = 'in_progress', reviewer_id = ? WHERE id = ?", [String(userId), payload.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Взята' });
            const akb = getComplaintActionKb(payload.id);
            const roleRow = await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(userId)]);
            const mr = roleRow ? roleRow.role : 'Модератор';
            try { await vk.api.messages.send({ peer_id: comp.chat_id, message: `⚖️ Жалоба №${payload.id} взята ${mr}ом ${await getFullName(userId)}.`, random_id: 0 }); } catch(e) {}
            const txt = `Жалоба №${payload.id}\n🚫 ${await getFullName(comp.target_id)}\n📌 ${comp.reason}\n💬 «${comp.content}»`;
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: txt, keyboard: akb, random_id: 0 });
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: akb, conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'complaint_punish') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp || comp.status !== 'in_progress') return await safeAnswer({ type: 'show_snackbar', text: '❌ Не на рассмотрении' });
            if (String(userId) !== comp.reviewer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваша жалоба' });
            await safeAnswer({}); adminStates.set(userId, `complaint_punish_${payload.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Введите команду наказания:\n📌 /мут 30 2.4 / /кик / /бан`, random_id: 0 });
        }
        if (payload.cmd === 'complaint_close_start') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не найдена' });
            if (comp.status === 'closed' || comp.status === 'punished') return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже закрыта' });
            await safeAnswer({}); adminStates.set(userId, `complaint_close_reason_${payload.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Причина закрытия жалобы №${payload.id}:`, random_id: 0 });
        }

        // ==================== ТОРГОВЛЯ ====================
        if (payload.cmd === 'trade_accept') {
            const trade = await dbGet("SELECT * FROM trades WHERE id = ?", [payload.trade_id]);
            if (!trade || trade.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== trade.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            if (await getBalance(userId) < trade.price) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно средств', is_alert: true });
            const prop = await dbGet("SELECT * FROM properties WHERE id = ? AND owner_id = ?", [trade.prop_id, trade.seller_id]);
            if (!prop) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не у продавца' });
            await updateBalance(userId, -trade.price); await updateBalance(trade.seller_id, trade.price);
            await dbRun("UPDATE properties SET owner_id = ? WHERE id = ?", [String(userId), prop.id]);
            await dbRun("UPDATE trades SET status = 'accepted' WHERE id = ?", [trade.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Куплено!' });
            try { await vk.api.messages.send({ peer_id: trade.seller_id, message: `✅ ${await getFullName(userId)} купил вашу недвижимость!`, random_id: 0 }); } catch(e) {}
            try { await vk.api.messages.edit({ peer_id: peerId, message: `✅ Куплено за ${formatMoney(trade.price)}$!`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }
        if (payload.cmd === 'trade_decline') {
            const trade = await dbGet("SELECT * FROM trades WHERE id = ?", [payload.trade_id]);
            if (!trade || trade.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== trade.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            await dbRun("UPDATE trades SET status = 'declined' WHERE id = ?", [trade.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отказ' });
            try { await vk.api.messages.send({ peer_id: trade.seller_id, message: `❌ ${await getFullName(userId)} отказался.`, random_id: 0 }); } catch(e) {}
            try { await vk.api.messages.edit({ peer_id: peerId, message: `❌ Отказ`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }

        // ==================== ДОЛГИ ====================
        if (payload.cmd === 'debt_accept') {
            const debt = await dbGet("SELECT * FROM debts WHERE id = ?", [payload.debt_id]);
            if (!debt || debt.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== debt.borrower_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            if (await getBalance(debt.lender_id) < debt.amount) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нет денег у кредитора', is_alert: true });
            await updateBalance(debt.lender_id, -debt.amount); await updateBalance(userId, debt.amount);
            await dbRun("UPDATE debts SET status = 'active' WHERE id = ?", [debt.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Взяли долг' });
            try { await vk.api.messages.send({ peer_id: debt.lender_id, message: `✅ ${await getFullName(userId)} взял ваш долг!`, random_id: 0 }); } catch(e) {}
            try { await vk.api.messages.edit({ peer_id: peerId, message: `✅ Долг ${formatMoney(debt.amount)}$\n📅 До ${new Date(debt.due_date).toLocaleDateString('ru-RU')}\n💡 /вернутьдолг [сумма]`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }
        if (payload.cmd === 'debt_decline') {
            const debt = await dbGet("SELECT * FROM debts WHERE id = ?", [payload.debt_id]);
            if (!debt || debt.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== debt.borrower_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            await dbRun("UPDATE debts SET status = 'declined' WHERE id = ?", [debt.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отказ' });
            try { await vk.api.messages.send({ peer_id: debt.lender_id, message: `❌ ${await getFullName(userId)} отказался.`, random_id: 0 }); } catch(e) {}
            try { await vk.api.messages.edit({ peer_id: peerId, message: `❌ Отказ`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }

        // ==================== ПРОДАЖА МАШИНЫ ИГРОКУ ====================
        if (payload.cmd === 'carsale_accept') {
            const sale = await dbGet("SELECT * FROM car_sales WHERE id = ?", [payload.sale_id]);
            if (!sale || sale.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== sale.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            if (await getBalance(userId) < sale.price) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно средств', is_alert: true });
            const seller = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(sale.seller_id)]);
            let scs = JSON.parse(seller.cars || '[]');
            if (sale.car_index >= scs.length) return await safeAnswer({ type: 'show_snackbar', text: '❌ Машины нет' });
            const cn = scs[sale.car_index]; scs.splice(sale.car_index, 1);
            const buyer = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
            let bcs = JSON.parse(buyer.cars || '[]');
            if (bcs.length >= 30) return await safeAnswer({ type: 'show_snackbar', text: '❌ 30/30 машин', is_alert: true });
            bcs.push(cn);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(scs), String(sale.seller_id)]);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(bcs), String(userId)]);
            await updateBalance(userId, -sale.price); await updateBalance(sale.seller_id, sale.price);
            await dbRun("UPDATE car_sales SET status = 'accepted' WHERE id = ?", [sale.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Куплено!' });
            try { await vk.api.messages.send({ peer_id: sale.seller_id, message: `✅ ${await getFullName(userId)} купил ${cn} за ${formatMoney(sale.price)}$!`, random_id: 0 }); } catch(e) {}
            try { await vk.api.messages.edit({ peer_id: peerId, message: `✅ Куплено ${cn} за ${formatMoney(sale.price)}$!`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }
        if (payload.cmd === 'carsale_decline') {
            const sale = await dbGet("SELECT * FROM car_sales WHERE id = ?", [payload.sale_id]);
            if (!sale || sale.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== sale.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            await dbRun("UPDATE car_sales SET status = 'declined' WHERE id = ?", [sale.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отказ' });
            try { await vk.api.messages.send({ peer_id: sale.seller_id, message: `❌ ${await getFullName(userId)} отказался.`, random_id: 0 }); } catch(e) {}
            try { await vk.api.messages.edit({ peer_id: peerId, message: `❌ Отказ`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }

        // ==================== ТОП ====================
        if (payload.cmd === 'top_menu' || payload.cmd === 'top_back') {
            if (String(userId) !== String(payload.author)) return await safeAnswer({ type: 'show_snackbar', text: '❌ Чужое меню' });
            let type = payload.type || 'msgs'; let scope = payload.scope || 'chat'; let repType = payload.repType || 'pos';
            let isMain = payload.isMain !== undefined ? payload.isMain : false;
            if (payload.cmd === 'top_back') { type = 'msgs'; scope = 'chat'; isMain = true; }
            try {
                const title = await generateTopText(type, scope, repType, '', peerId);
                await safeAnswer({});
                const kb = getTopKb(payload.author, type, scope, repType, isMain);
                if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: title, keyboard: kb, random_id: 0 });
                return await vk.api.messages.edit({ peer_id: peerId, message: title, keyboard: kb, conversation_message_id: context.conversationMessageId });
            } catch (err) { return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка' }); }
        }

        // ==================== РОЛИ ====================
        if (payload.cmd === 'set_role') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец' });
            await dbRun("REPLACE INTO staff (user_id, role) VALUES (?, ?)", [String(payload.target), payload.role]);
            if (payload.role === 'Разработчик' || payload.role === 'Администратор') {
                try { await vk.api.messages.send({ peer_id: Number(payload.target), message: `👑 Вам выдана роль: ${payload.role}!`, random_id: 0 }); } catch(e) {}
            }
            await safeAnswer({ type: 'show_snackbar', text: `✅ ${payload.role} выдана` });
            try { await vk.api.messages.edit({ peer_id: peerId, message: `✅ ${await getFullName(payload.target)} — ${payload.role}`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }

        // ==================== РЕПОРТЫ ====================
        if (payload.cmd === 'report_reply') {
            if (userId !== ADMIN_ID && !(await dbGet("SELECT role FROM staff WHERE user_id = ? AND role = 'Разработчик'", [String(userId)]))) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец/разработчик' });
            }
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт закрыт' });
            await safeAnswer({});
            adminStates.set(userId, `reply_${payload.report_id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Ответ для ${await getFullName(report.reporter_id)}:`, random_id: 0 });
        }
        if (payload.cmd === 'report_spam') {
            if (userId !== ADMIN_ID && !(await dbGet("SELECT role FROM staff WHERE user_id = ? AND role = 'Разработчик'", [String(userId)]))) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец/разработчик' });
            }
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт закрыт' });
            const rid = report.reporter_id;
            const w = await dbGet("SELECT count FROM warnings WHERE user_id = ?", [String(rid)]);
            let warns = w ? w.count + 1 : 1;
            const warnText = `❌ Ваш репорт отклонён как спам.\nПрошу вас не спамить, не засорять без причины.\nВам выдано предупреждение: ${warns}/3.\n\n⚠️ При 3/3 — блокировка бота.`;
            if (warns >= 3) {
                try {
                    const dkb = Keyboard.builder().inline().callbackButton({ label: '🚫 Выдать ЧС', payload: { cmd: 'report_spam_ban_start', target: rid, author: userId }, color: Keyboard.NEGATIVE_COLOR });
                    await vk.api.messages.send({ peer_id: ADMIN_ID, message: `⚠️ У ${await getFullName(rid)} накопилось 3/3 предупреждений!\nНапишите на сколько дней ограничить:`, keyboard: dkb.toString(), random_id: 0 });
                } catch(e) {}
                await dbRun("REPLACE INTO warnings (user_id, count) VALUES (?, ?)", [String(rid), warns]);
                try {
                    const bk = Keyboard.builder().inline().urlButton({ label: '📩 Обжалование', url: `https://vk.ru/topic-243089386_69303056` }).row().urlButton({ label: '📜 Правила', url: `https://vk.ru/topic-243089386_69454146` });
                    await vk.api.messages.send({ peer_id: Number(report.chat_id), message: `⛔️ Пользователь ${await getFullName(rid)} заблокирован за нарушение правил бота.`, keyboard: bk.toString(), random_id: 0 });
                } catch(e) {}
            } else {
                await dbRun("REPLACE INTO warnings (user_id, count) VALUES (?, ?)", [String(rid), warns]);
                try { await vk.api.messages.send({ peer_id: Number(report.chat_id), message: warnText, random_id: 0 }); } catch(e) {}
            }
            await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: '🚫 Спам' });
            try { await vk.api.messages.edit({ peer_id: peerId, message: `🚫 Отклонён как спам`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }
        if (payload.cmd === 'report_spam_ban_start') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец' });
            adminStates.set(userId, `punish_spam_${payload.target}`);
            await safeAnswer({ type: 'show_snackbar', text: 'Введите дни' });
            return await vk.api.messages.send({ peer_id: peerId, message: `Введите число дней блокировки для ${await getFullName(payload.target)}:`, random_id: 0 });
        }
        if (payload.cmd === 'report_rate_start') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка' });
            if (String(userId) !== report.reporter_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваш репорт' });
            if (report.rating > 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже оценено' });
            await safeAnswer({}); adminStates.set(userId, `rating_${report.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `⭐ Оценка от 1 до 10:`, random_id: 0 });
        }
        if (payload.cmd === 'report_bad_reason' || payload.cmd === 'report_good_reason') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status === 'closed') return await safeAnswer({ type: 'show_snackbar', text: '❌ Закрыт' });
            await dbRun("UPDATE reports SET status = 'closed', rate_reason = ? WHERE id = ?", [payload.reason, payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Спасибо!' });
            const isBad = payload.cmd === 'report_bad_reason';
            try { await vk.api.messages.send({ peer_id: ADMIN_ID, message: `${isBad ? '⚠️ Плохая' : '🌟 Хорошая'} оценка репорта #${report.id}!\nИгрок: ${await getFullName(report.reporter_id)}\n${payload.reason}`, random_id: 0 }); } catch(e) {}
            try { await vk.api.messages.edit({ peer_id: peerId, message: `✅ Спасибо! Репорт закрыт.`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }
        if (payload.cmd === 'report_close') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка' });
            await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Закрыт' });
            try { await vk.api.messages.edit({ peer_id: peerId, message: `✅ Репорт закрыт`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }

        // ==================== РАБОТА ====================
        if (payload.cmd === 'work_do') {
            const now = Date.now();
            const wr = await dbGet("SELECT count, last_reset FROM work_cd WHERE user_id = ?", [String(userId)]);
            let cnt = wr ? Number(wr.count) : 0; let lr = wr ? Number(wr.last_reset) : 0;
            if (now - lr >= 3600000) { cnt = 0; lr = now; }
            if (cnt >= 3) return await safeAnswer({ type: 'show_snackbar', text: '⏳ Лимит (3/ч)' });
            if (payload.type === 'Такси') {
                const u = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
                if (JSON.parse(u?.cars || '[]').length === 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нужна машина' });
            }
            await safeAnswer({}); cnt++;
            await dbRun("REPLACE INTO work_cd (user_id, count, last_reset) VALUES (?, ?, ?)", [String(userId), cnt, lr]);
            const earned = Math.floor(Math.random() * 6000) + 1000;
            await updateBalance(userId, earned);
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Работа (${payload.type}): +${formatMoney(earned)}$\nОсталось: ${3-cnt}/3`, keyboard: getWorkKb(), conversation_message_id: context.conversationMessageId });
        }

        // ==================== МИНЫ ====================
        if (payload.cmd === 'mines_set') {
            const row = await dbGet("SELECT bet FROM games WHERE game_id = ? AND user_id = ?", [String(payload.gameId), String(userId)]);
            if (!row) return await safeAnswer({ type: 'show_snackbar', text: '❌ Игра устарела' });
            const ma = [];
            while (ma.length < Number(payload.count)) { const r = Math.floor(Math.random() * 9) + 1; if (!ma.includes(r)) ma.push(r); }
            await dbRun("UPDATE games SET mines = ?, opened = '[]', multiplier = 1.0, start_time = 0 WHERE game_id = ?", [JSON.stringify(ma), String(payload.gameId)]);
            const ui = getMinesGameUI(String(payload.gameId), row.bet, Number(payload.count), ma, [], false, null, await getFullName(userId), await getBalance(userId), 0);
            await safeAnswer({});
            return await vk.api.messages.edit({ peer_id: peerId, message: ui.text, keyboard: ui.kb, conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'mines_click') {
            const row = await dbGet("SELECT bet, mines, opened, multiplier FROM games WHERE game_id = ? AND user_id = ?", [String(payload.gameId), String(userId)]);
            if (!row) return;
            const bet = row.bet; const mines = JSON.parse(row.mines); const opened = JSON.parse(row.opened); const cell = Number(payload.cell);
            if (opened.includes(cell)) return;
            opened.push(cell);
            let isLoss = false, hitCell = null, cm = 0;
            if (mines.includes(cell)) { isLoss = true; hitCell = cell; await dbRun("DELETE FROM games WHERE game_id = ?", [String(payload.gameId)]); }
            else {
                let m = 1.0; for (let i = 0; i < opened.length; i++) m *= (9 - i) / (9 - mines.length - i);
                m = Math.round(m * 0.95 * 100) / 100; cm = Math.floor(bet * m);
                if (opened.length === (9 - mines.length)) { await updateBalance(userId, cm); await dbRun("DELETE FROM games WHERE game_id = ?", [String(payload.gameId)]); isLoss = true; hitCell = -1; }
                else await dbRun("UPDATE games SET opened = ?, multiplier = ? WHERE game_id = ?", [JSON.stringify(opened), m, String(payload.gameId)]);
            }
            const bal = await getBalance(userId); const nm = await getFullName(userId);
            await safeAnswer({});
            if (isLoss) {
                const ui = getMinesGameUI(String(payload.gameId), bet, mines.length, mines, opened, true, hitCell, nm, bal);
                const t = hitCell === -1 ? `🏆 ПОБЕДА!\n+${formatMoney(cm)}$` : ui.text;
                return await vk.api.messages.edit({ peer_id: peerId, message: t, keyboard: ui.kb, conversation_message_id: context.conversationMessageId });
            } else {
                const ui = getMinesGameUI(String(payload.gameId), bet, mines.length, mines, opened, false, null, nm, bal, 0);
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
            await safeAnswer({});
            return await vk.api.messages.edit({ peer_id: peerId, message: `💰 Забрано: ${formatMoney(win)}$ (x${row.multiplier})\nБаланс: ${formatMoney(await getBalance(userId))}$`, keyboard: buildMinesKb(String(payload.gameId), opened, JSON.parse(row.mines), true, null), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'none') return await safeAnswer({});

        await safeAnswer({});
    } catch (e) {
        console.error("Callback Error:", e);
        await safeAnswer({ type: 'show_snackbar', text: '⚠️ Ошибка' });
    }
});

// ==================== СИСТЕМА ПРИГЛАШЕНИЙ И ПРОВЕРКА БАНОВ ====================
vk.updates.on('chat_invite_user', async (context) => {
    if (context.memberId > 0) {
        // ФИКС: проверка бана с текстом
        const chatBan = await dbGet("SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
        if (chatBan) {
            if (chatBan.until !== 0 && Date.now() > chatBan.until) {
                await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
            } else {
                let timeStr = chatBan.until === 0 ? "навсегда" : `на ${Math.ceil((chatBan.until - Date.now()) / 86400000)} дн.`;
                try {
                    await vk.api.messages.send({
                        peer_id: context.peerId,
                        message: `🚫 Пользователь ${await getFullName(context.memberId)} находится в блокировке в данной беседе ${timeStr}.\nПричина: ${chatBan.reason}`,
                        random_id: 0, disable_mentions: 1
                    });
                } catch(e) {}
                for (let i = 0; i < 5; i++) {
                    await new Promise(r => setTimeout(r, 1000));
                    try { await vk.api.messages.removeChatUser({ chat_id: context.peerId - 2000000000, user_id: context.memberId, group_id: GROUP_ID }); break; } catch(e) {}
                }
                return;
            }
        }

        try {
            const members = await vk.api.messages.getConversationMembers({ peer_id: context.peerId });
            const invited = members.items.find(m => m.member_id == context.memberId);
            if (invited && invited.invited_by > 0) {
                const inviterId = invited.invited_by;
                if (inviterId !== ADMIN_ID) {
                    await dbRun("UPDATE users SET invites = COALESCE(invites, 0) + 1 WHERE user_id = ?", [String(inviterId)]);
                    const ir = await dbGet("SELECT invites FROM users WHERE user_id = ?", [String(inviterId)]);
                    const inv = ir?.invites || 0;
                    if (inv >= 50) {
                        await dbRun("UPDATE users SET premium_until = ?, invites = invites - 50 WHERE user_id = ?", [Date.now() + 30 * 86400000, String(inviterId)]);
                        try { await vk.api.messages.send({ peer_id: inviterId, message: `🎉 Вы пригласили 50 чел → Премиум на 30 дней!\nСчётчик сброшен.`, random_id: 0 }); } catch(e) {}
                    } else {
                        try { await vk.api.messages.send({ peer_id: inviterId, message: `👋 Вы пригласили нового участника!\n📊 Прогресс: ${inv}/50`, random_id: 0 }); } catch(e) {}
                    }
                }
            }
        } catch(e) {}
    }
    if (String(context.memberId) === String(-GROUP_ID)) {
        let isAdmin = false;
        try { const members = await vk.api.messages.getConversationMembers({ peer_id: context.peerId }); const bot = members.items.find(m => m.member_id == -GROUP_ID || m.member_id == GROUP_ID); isAdmin = bot && bot.is_admin; } catch(e) {}
        const gt = isAdmin ? "🎄 Привет! Я Game Zone Bot. Права есть. /помощь." : "🎄 Привет! Я Game Zone Bot. Дай админку. /помощь.";
        const akb = Keyboard.builder().inline().callbackButton({ label: '✅ Активировать', payload: { cmd: 'activate_bot' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отмена', payload: { cmd: 'decline_bot' }, color: Keyboard.NEGATIVE_COLOR });
        try { await vk.api.messages.send({ peer_id: context.peerId, message: gt, keyboard: akb.toString(), random_id: 0, group_id: GROUP_ID, disable_mentions: 1 }); } catch(err) {}
    }
});

// ==================== АВТООЧИСТКА АУКЦИОНА ====================
async function processAuction() {
    try {
        const items = await dbAll("SELECT * FROM auction_items WHERE status = 'active' AND ends_at < ?", [Date.now()]);
        for (const it of items) {
            const seller = it.seller_id; const buyer = it.current_bidder; const price = it.current_price;
            if (buyer) {
                const fee = Math.floor(price * 0.05); const sg = price - fee;
                const bb = await getBalance(buyer);
                if (bb >= price) {
                    await updateBalance(buyer, -price); await updateBalance(seller, sg);
                    if (it.item_type === 'car') { const r = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(buyer)]); const ca = JSON.parse(r?.cars || '[]'); ca.push(it.item_name); await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(ca), String(buyer)]); }
                    else if (it.item_type === 'business') { const [bt, loc] = it.item_name.split(' ('); await dbRun("INSERT INTO businesses (user_id, biz_type, biz_name, location, level, balance, last_income, last_withdraw, paid_until, created_at) VALUES (?, ?, ?, ?, 1, 0, ?, 0, ?, ?)", [String(buyer), bt, BUSINESS_TYPES[bt]?.name || bt, (loc || '').replace(')', '') || null, Date.now(), Date.now() + 30 * 86400000, Date.now()]); }
                    else if (it.item_type === 'sim') { await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [it.item_name, String(buyer)]); await dbRun("UPDATE users SET sim_card = ? WHERE user_id = ?", [it.item_name, String(buyer)]); }
                    else if (it.item_type === 'plate') { await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [it.item_name, String(buyer)]); }
                    try { await vk.api.messages.send({ peer_id: Number(buyer), message: `🎉 ВЫ ВЫИГРАЛИ АУКЦИОН!\n📦 ${it.item_name}\n💰 ${formatMoney(price)}$\n✅ Товар передан!`, random_id: 0 }); } catch(e) {}
                    try { await vk.api.messages.send({ peer_id: Number(seller), message: `💰 ТОВАР ПРОДАН!\n📦 ${it.item_name}\n💵 +${formatMoney(sg)}$ (−5%)`, random_id: 0 }); } catch(e) {}
                } else {
                    if (it.item_type === 'car') { const r = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(seller)]); const ca = JSON.parse(r?.cars || '[]'); ca.push(it.item_name); await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(ca), String(seller)]); }
                    else if (it.item_type === 'sim') { await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [it.item_name, String(seller)]); }
                    else if (it.item_type === 'plate') { await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [it.item_name, String(seller)]); }
                    else if (it.item_type === 'business') { const [bt, loc] = it.item_name.split(' ('); await dbRun("INSERT INTO businesses (user_id, biz_type, biz_name, location, level, balance, last_income, last_withdraw, paid_until, created_at) VALUES (?, ?, ?, ?, 1, 0, ?, 0, ?, ?)", [String(seller), bt, BUSINESS_TYPES[bt]?.name || bt, (loc || '').replace(')', '') || null, Date.now(), Date.now() + 30 * 86400000, Date.now()]); }
                    try { await vk.api.messages.send({ peer_id: Number(seller), message: `📦 Товар "${it.item_name}" возвращён (победитель не смог оплатить).`, random_id: 0 }); } catch(e) {}
                }
            } else {
                if (it.item_type === 'car') { const r = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(seller)]); const ca = JSON.parse(r?.cars || '[]'); ca.push(it.item_name); await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(ca), String(seller)]); }
                else if (it.item_type === 'business') { const [bt, loc] = it.item_name.split(' ('); await dbRun("INSERT INTO businesses (user_id, biz_type, biz_name, location, level, balance, last_income, last_withdraw, paid_until, created_at) VALUES (?, ?, ?, ?, 1, 0, ?, 0, ?, ?)", [String(seller), bt, BUSINESS_TYPES[bt]?.name || bt, (loc || '').replace(')', '') || null, Date.now(), Date.now() + 30 * 86400000, Date.now()]); }
                else if (it.item_type === 'sim') { await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [it.item_name, String(seller)]); }
                else if (it.item_type === 'plate') { await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [it.item_name, String(seller)]); }
                try { await vk.api.messages.send({ peer_id: Number(seller), message: `📦 Товар "${it.item_name}" возвращён (нет ставок).`, random_id: 0 }); } catch(e) {}
            }
            await dbRun("UPDATE auction_items SET status = 'finished' WHERE id = ?", [it.id]);
        }
    } catch(e) { console.error("Auction cleanup:", e); }
}

// ФИКС: слёт бизнесов через 3 дня после окончания оплаты
async function processBusinesses() {
    try {
        const now = Date.now();
        const expired = await dbAll("SELECT * FROM businesses WHERE paid_until > 0 AND paid_until < ?", [now - 3 * 86400000]);
        for (const b of expired) {
            const info = getBizInfo(b);
            await dbRun("DELETE FROM businesses WHERE id = ?", [b.id]);
            await dbRun("INSERT INTO auction_items (seller_id, item_type, item_name, start_price, current_price, created_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')",
                [String(ADMIN_ID), 'business', `${info.type}${b.location ? ' (' + b.location + ')' : ''}`, 50000000, 50000000, now, now + 3600000]);
            // Уведомляем владельца
            try { await vk.api.messages.send({ peer_id: Number(b.user_id), message: `⚠️ Ваш бизнес "${info.data.name}" слетел в аукцион за неоплату (3+ дней)!`, random_id: 0 }); } catch(e) {}
            // Уведомляем админа
            try { await vk.api.messages.send({ peer_id: ADMIN_ID, message: `⚠️ Бизнес "${info.data.name}" игрока ${await getFullName(b.user_id)} слетел в аукцион.`, random_id: 0 }); } catch(e) {}
        }
    } catch(e) { console.error("Business cleanup:", e); }
}

// ==================== ЗАПУСК ====================
console.log("=========================================");
console.log("🎄 ЗАПУСК GAME ZONE BOT...");
console.log("=========================================");

vk.updates.startPolling().then(async () => {
    console.log("✅ БОТ ЗАПУЩЕН");
    await processAuction();
    await processBusinesses();
    setInterval(async () => { await processAuction(); await processBusinesses(); }, 60000);
}).catch(err => {
    console.error("❌ ОШИБКА СТАРТА:", err);
});
