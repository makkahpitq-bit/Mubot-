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

// 🚗 АВТОСАЛОН — 3 КЛАССА
const CAR_LOW = [
    { name: 'ZAZ 968', price: 20000, speed: 118 },
    { name: 'VAZ 1111 (Ока)', price: 30000, speed: 120 },
    { name: 'VAZ 2101', price: 60000, speed: 142 },
    { name: 'GAZ Volga 2410', price: 80000, speed: 170 },
    { name: 'VAZ 2106', price: 83000, speed: 160 },
    { name: 'Volkswagen Golf GTI', price: 2140000, speed: 197 },
    { name: 'VAZ 2107', price: 150000, speed: 158 },
    { name: 'VAZ 21099', price: 150000, speed: 165 },
    { name: 'VAZ 2108', price: 170000, speed: 160 },
    { name: 'VAZ 2109', price: 180000, speed: 162 },
    { name: 'VAZ 2110', price: 190000, speed: 160 },
    { name: 'VAZ 2114', price: 195000, speed: 160 },
    { name: 'VAZ 2111', price: 200000, speed: 175 },
    { name: 'VAZ 2112', price: 200000, speed: 160 },
    { name: 'VAZ 2115', price: 210000, speed: 160 },
    { name: 'Volvo 242DL', price: 250000, speed: 176 },
    { name: 'VAZ 2170 (Приора)', price: 300000, speed: 183 },
    { name: 'BMW M3 E30', price: 300000, speed: 239 },
    { name: 'Niva Urban', price: 350000, speed: 140 },
    { name: 'UAZ Hunter', price: 360000, speed: 140 },
    { name: 'Lada Granta', price: 370000, speed: 176 },
    { name: 'Mazda Sedan 3', price: 380000, speed: 218 },
    { name: 'Toyota Mark II', price: 420000, speed: 223 },
    { name: 'Mercedes-Benz W124', price: 440000, speed: 188 },
    { name: 'Jeep Grand Cherokee', price: 450000, speed: 185 },
    { name: 'Audi 100 C4', price: 520000, speed: 195 },
    { name: 'BMW M3 E36', price: 600000, speed: 235 },
    { name: 'ЛуАЗ 969', price: 600000, speed: 115 },
    { name: 'Lada Vesta Sedan', price: 700000, speed: 198 },
    { name: 'Mercedes-Benz E420 W210', price: 700000, speed: 225 },
    { name: 'Audi A6 C5', price: 1000000, speed: 215 }
];

const CAR_MEDIUM = [
    { name: 'BMW M5 E34', price: 600000, speed: 235 },
    { name: 'NISSAN SKYLINE R34', price: 680000, speed: 250 },
    { name: 'LADA VESTA SW CROSS', price: 700000, speed: 190 },
    { name: 'RENAULT LOGAN', price: 715000, speed: 175 },
    { name: 'AUDI A4', price: 750000, speed: 210 },
    { name: 'KIA RIO', price: 800000, speed: 190 },
    { name: 'BMW M5 E39', price: 800000, speed: 250 },
    { name: 'HYUNDAI SOLARIS 2021', price: 830000, speed: 193 },
    { name: 'VOLKSWAGEN POLO', price: 850000, speed: 190 },
    { name: 'SKODA RAPID 2020', price: 870000, speed: 195 },
    { name: 'MERCEDES-BENZ S600 W140', price: 900000, speed: 250 },
    { name: 'FORD FOCUS 3 SEDAN', price: 930000, speed: 200 },
    { name: 'BMW 7-SERIES E38', price: 950000, speed: 250 },
    { name: 'BMW M3 E46', price: 1050000, speed: 250 },
    { name: 'ACURA TSX', price: 1150000, speed: 240 },
    { name: 'UAZ PATRIOT', price: 1200000, speed: 150 },
    { name: 'UAZ PATRIOT PICKUP', price: 1250000, speed: 150 },
    { name: 'VOLKSWAGEN GOLF GTI', price: 1400000, speed: 250 },
    { name: 'TOYOTA CHASER TOURER V 100', price: 1400000, speed: 250 },
    { name: 'BMW X5 E53', price: 1500000, speed: 230 },
    { name: 'TOYOTA PRIUS 2018', price: 1500000, speed: 180 },
    { name: 'TOYOTA CAMRY XV55', price: 1600000, speed: 210 },
    { name: 'NISSAN QASHQAI', price: 1600000, speed: 200 },
    { name: 'NISSAN SILVIA S15', price: 1700000, speed: 250 },
    { name: 'FORD FOCUS RS', price: 1800000, speed: 250 },
    { name: 'MITSUBISHI LANCER EVO X', price: 2000000, speed: 250 },
    { name: 'BMW M5 E60', price: 2100000, speed: 250 },
    { name: 'SUBARU WRX STI', price: 2200000, speed: 250 },
    { name: 'GEELY EMGRAND 7', price: 2200000, speed: 190 },
    { name: 'TOYOTA CAMRY 3.5', price: 2400000, speed: 230 },
    { name: 'KIA K5', price: 2500000, speed: 210 },
    { name: 'SKODA OCTAVIA A7', price: 2500000, speed: 220 },
    { name: 'FORD MUSTANG GT', price: 2600000, speed: 250 },
    { name: 'TOYOTA SUPRA A80', price: 2700000, speed: 250 },
    { name: 'MERCEDES-BENZ A45 AMG', price: 2800000, speed: 250 },
    { name: 'MINI COOPER', price: 2850000, speed: 220 },
    { name: 'VOLKSWAGEN PASSAT 2021', price: 2900000, speed: 230 },
    { name: 'ALFA ROMEO GIULIA', price: 3000000, speed: 240 },
    { name: 'SUBARU LEVORG', price: 3000000, speed: 230 },
    { name: 'BMW X5M E70', price: 3200000, speed: 250 },
    { name: 'INFINITI Q60S', price: 3200000, speed: 250 },
    { name: 'LAND ROVER RANGE ROVER III', price: 3200000, speed: 220 },
    { name: 'LEXUS RC F', price: 3400000, speed: 270 },
    { name: 'VOLVO V60', price: 3500000, speed: 230 },
    { name: 'INFINITI FX50S', price: 3700000, speed: 250 },
    { name: 'XPENG P7', price: 4000000, speed: 200 },
    { name: 'NISSAN PATHFINDER 2022', price: 4200000, speed: 210 }
];

const CAR_HIGH = [
    { name: 'BMW M5 F90', price: 9500000, speed: 250 },
    { name: 'AUDI RS7 SPORTBACK', price: 9500000, speed: 250 },
    { name: 'RANGE ROVER SVR', price: 10000000, speed: 280 },
    { name: 'AUDI RS6 C7 RESTYLING', price: 10000000, speed: 250 },
    { name: 'MERCEDES-BENZ G63 AMG W463A', price: 10500000, speed: 220 },
    { name: 'PORSCHE PANAMERA TURBO S', price: 11000000, speed: 250 },
    { name: 'BMW X6M F96', price: 11500000, speed: 250 },
    { name: 'MERCEDES-AMG GT 63 S', price: 12000000, speed: 250 },
    { name: 'AUDI RS Q8', price: 12500000, speed: 250 },
    { name: 'BMW M8 COMPETITION', price: 13000000, speed: 250 },
    { name: 'MERCEDES-BENZ S-CLASS W223', price: 13500000, speed: 250 },
    { name: 'PORSCHE CAYENNE TURBO GT', price: 14000000, speed: 250 },
    { name: 'BMW XM', price: 14500000, speed: 250 },
    { name: 'MERCEDES-BENZ GLS 63 AMG', price: 15000000, speed: 250 },
    { name: 'AUDI RS e-tron GT', price: 15500000, speed: 250 },
    { name: 'BMW iX M60', price: 16000000, speed: 250 },
    { name: 'MERCEDES-BENZ EQS AMG', price: 16500000, speed: 250 },
    { name: 'PORSCHE TAYCAN TURBO S', price: 17000000, speed: 260 },
    { name: 'AUDI RS 7 SPORTBACK 2024', price: 17500000, speed: 250 },
    { name: 'BMW M5 CS', price: 18000000, speed: 250 },
    { name: 'MERCEDES-AMG SL 63', price: 18500000, speed: 250 },
    { name: 'PORSCHE 911 TURBO S', price: 19000000, speed: 250 },
    { name: 'BMW M4 CSL', price: 19500000, speed: 250 },
    { name: 'AUDI RS 6 AVANT 2024', price: 20000000, speed: 250 },
    { name: 'MERCEDES-BENZ G63 AMG 4x4²', price: 25000000, speed: 220 },
    { name: 'BMW X7 M60i', price: 22000000, speed: 250 },
    { name: 'PORSCHE CAYENNE COUPE TURBO', price: 21000000, speed: 250 },
    { name: 'AUDI Q8 V12 TDI', price: 23000000, speed: 250 },
    { name: 'MERCEDES-BENZ MAYBACH S680', price: 24000000, speed: 250 },
    { name: 'BMW ALPINA XB7', price: 26000000, speed: 250 },
    { name: 'PORSCHE PANAMERA GTS', price: 27000000, speed: 250 },
    { name: 'AUDI RS Q8 2024', price: 28000000, speed: 250 },
    { name: 'MERCEDES-AMG ONE', price: 30000000, speed: 350 },
    { name: 'BMW M8 GRAN COUPE', price: 29000000, speed: 250 }
];

// Универсальная база всех машин (для поиска госс-цены, слияния и т.п.)
const ALL_CARS = [...CAR_LOW, ...CAR_MEDIUM, ...CAR_HIGH];

function getCarClass(carName) {
    const lc = carName.toLowerCase();
    if (CAR_LOW.find(c => c.name.toLowerCase() === lc)) return 'low';
    if (CAR_MEDIUM.find(c => c.name.toLowerCase() === lc)) return 'medium';
    if (CAR_HIGH.find(c => c.name.toLowerCase() === lc)) return 'high';
    return 'unknown';
}

function getCarGosPrice(carName) {
    const clean = carName.replace(/\s*\[.*?\]\s*$/, '').trim();
    const cls = getCarClass(clean);
    if (cls === 'low') return Math.floor(Math.random() * 400000) + 100000; // 100к-500к
    if (cls === 'medium') return Math.floor(Math.random() * 1200000) + 800000; // 800к-2кк
    if (cls === 'high') return Math.floor(Math.random() * 15000000) + 5000000; // 5кк-20кк
    // Особые/кейсовые
    const SPECIAL = ['Gelik 63', 'Gelik 65', 'Grabus Mercedes Benz', 'Rols', 'BMW M5 F90 (ДПС)', 'Bugatti Veyron', 'Bugatti Chiron', 'BMW M5 f10', 'Maklaren', 'BMW f7', 'BMW f6', 'Mercedes Benz', 'Lada priora', 'Grant'];
    const spPrices = { 'Gelik 63': 5000000, 'Gelik 65': 2500000, 'Grabus Mercedes Benz': 10000000, 'Rols': 15000000, 'BMW M5 F90 (ДПС)': 50000000, 'Bugatti Veyron': 100000000, 'Bugatti Chiron': 120000000, 'BMW M5 f10': 4000000, 'Maklaren': 7500000, 'BMW f7': 10000000, 'BMW f6': 4500000, 'Mercedes Benz': 3000000, 'Lada priora': 450000, 'Grant': 500000 };
    if (spPrices[clean]) return spPrices[clean];
    return 50000000;
}

// ===== БИЗНЕСЫ НОВЫЕ =====
// Каждый тип имеет несколько локаций или слотов
const BUSINESS_TYPES = {
    'ларек': { name: '🏪 Ларёк', price: 500000, incomePerDay: 300000, maxSlotsPerLocation: 10, canMultipleLocations: true,
        locations: ['Арзамас', 'Нижегородская', 'Бусаев', 'Егоровка', 'Рублевка'] },
    '24/7': { name: '🏬 24/7', price: 5000000, incomePerDay: 1000000, maxSlotsPerLocation: 10, canMultipleLocations: false },
    'азс': { name: '⛽ АЗС', price: 15000000, incomePerDay: 3000000, maxSlotsPerLocation: 10, canMultipleLocations: false },
    'казино': { name: '🎰 Казино', price: 100000000, incomePerDay: 150000000, maxSlotsPerLocation: 1, canMultipleLocations: false },
    'сто': { name: '🔧 СТО', price: 80000000, incomePerDay: 100000000, maxSlotsPerLocation: 1, canMultipleLocations: false },
    'техцентр': { name: '🛠️ Технический центр', price: 70000000, incomePerDay: 70000000, maxSlotsPerLocation: 1, canMultipleLocations: false }
};

// Оплата дома/бизнеса/гаража: 15к/день
const PAY_PER_DAY = 15000;
const PROPERTY_DATA = {
    'нижегородская': { name: 'Нижегородская', housePrice: 5000000, garagePrice: 1000000 },
    'рублевка': { name: 'Рублевка', housePrice: 25000000, garagePrice: 5000000 },
    'егоровка': { name: 'Егоровка', housePrice: 50000000, garagePrice: 10000000 },
    'гарель': { name: 'Гарель', housePrice: 100000000, garagePrice: 20000000 }
};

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
    await dbRun("CREATE TABLE IF NOT EXISTS users (user_id TEXT PRIMARY KEY, balance INTEGER DEFAULT 1000, reputation INTEGER DEFAULT 0, xp INTEGER DEFAULT 0, level INTEGER DEFAULT 1, reg_date TEXT, bonus_count INTEGER DEFAULT 0, premium_until INTEGER DEFAULT 0, org TEXT, country TEXT, cars TEXT DEFAULT '[]', reward_cars TEXT DEFAULT '[]', last_bonus_date TEXT, bonus_streak INTEGER DEFAULT 0, sim_card TEXT, winter_cases INTEGER DEFAULT 0, invites INTEGER DEFAULT 0, last_reward INTEGER DEFAULT 0, ls_visited INTEGER DEFAULT 0, home_paid_until INTEGER DEFAULT 0, garage_paid_until INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS promos (code TEXT PRIMARY KEY, amount INTEGER, limit_count INTEGER, used_by TEXT DEFAULT '')");
    await dbRun("CREATE TABLE IF NOT EXISTS blacklist (user_id TEXT PRIMARY KEY, reason TEXT, until INTEGER DEFAULT 0)");
    await dbRun("CREATE TABLE IF NOT EXISTS chat_bans (user_id TEXT, peer_id TEXT, reason TEXT, until INTEGER DEFAULT 0, PRIMARY KEY (user_id, peer_id))");
    await dbRun("CREATE TABLE IF NOT EXISTS mutes (user_id TEXT, peer_id TEXT, mute_until INTEGER, reason TEXT, PRIMARY KEY (user_id, peer_id))");
    await dbRun("CREATE TABLE IF NOT EXISTS frozen (user_id TEXT PRIMARY KEY)");
    await dbRun("CREATE TABLE IF NOT EXISTS chat_messages (peer_id TEXT, user_id TEXT, count INTEGER DEFAULT 0, PRIMARY KEY (peer_id, user_id))");
    await dbRun("CREATE TABLE IF NOT EXISTS businesses (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, biz_type TEXT, location TEXT, level INTEGER DEFAULT 1, balance INTEGER DEFAULT 0, last_income INTEGER, last_withdraw INTEGER DEFAULT 0, paid_until INTEGER DEFAULT 0, created_at INTEGER DEFAULT 0)");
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
    await dbRun("CREATE TABLE IF NOT EXISTS auction_items (id INTEGER PRIMARY KEY AUTOINCREMENT, seller_id TEXT, item_type TEXT, item_name TEXT, start_price INTEGER, current_price INTEGER, current_bidder TEXT, created_at INTEGER, ends_at INTEGER, status TEXT DEFAULT 'active')");
    await dbRun("CREATE TABLE IF NOT EXISTS auction_bids (id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER, bidder_id TEXT, amount INTEGER, created_at INTEGER)");

    try { await dbRun("ALTER TABLE users ADD COLUMN ls_visited INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN home_paid_until INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN garage_paid_until INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN reward_cars TEXT DEFAULT '[]'"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN invites INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN last_reward INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE users ADD COLUMN winter_cases INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE chat_bans ADD COLUMN until INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE winter_event ADD COLUMN event_end_time INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE businesses ADD COLUMN paid_until INTEGER DEFAULT 0"); } catch(e) {}
    try { await dbRun("ALTER TABLE businesses ADD COLUMN location TEXT"); } catch(e) {}
    try { await dbRun("ALTER TABLE businesses ADD COLUMN biz_type TEXT"); } catch(e) {}
    try { await dbRun("ALTER TABLE businesses ADD COLUMN created_at INTEGER DEFAULT 0"); } catch(e) {}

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
    if (isLoss) { return { text: `💥 БАБАХ! ПОРАЖЕНИЕ\n👤 ${name} наступил(а) на мину!\n💣 Мин на поле: ${minesCount}\n✅ Успел(а) открыть: ${currentOpened}\n\n📉 Потеряно: -${bet} 💰\n😢 Не забрал(а): ${currentMoney} 💰 (x${currentMult})\n💳 Баланс: ${formatMoney(balance)} 💰\n\n💬 Бывает. Следующая будет твоей 🍀`, kb: buildMinesKb(gameId, opened, minesArr, true, hitCell) };
    } else { const randomPhrases = ["Выбирай клетку! Первый ход — самый волнующий 😈", "Чисто! Сапёр бы гордился 👏", "Ещё немного, и можно забирать 💸", "Осторожно, мины рядом... 💣", "Фортуна улыбается тебе 😉"]; const phrase = currentOpened === 0 ? randomPhrases[0] : randomPhrases[Math.floor(Math.random() * (randomPhrases.length - 1)) + 1];
        return { text: `💣 МИНЫ\n👤 ${name}\n💵 Ставка: ${bet} | 💣 Мин: ${minesCount}\n\n${progressBar} ${currentOpened}/${totalSafe}\n📈 Сейчас: x${currentMult.toFixed(2)} → ${currentMoney} 💰\n🎯 Следующая: x${nextMult.toFixed(2)} → ${nextMoney} 💰\n🍀 Шанс безопасной клетки: ${chance}%\n⏱ Осталось: ${timeLeft} сек.\n\n💬 ${phrase}`, kb: buildMinesKb(gameId, opened, minesArr, false, null, currentMoney) };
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
const getWorkKb = () => Keyboard.builder().inline().callbackButton({ label: '🎣 Рыбалка', payload: { cmd: 'work_do', type: 'Рыбалка' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🚕 Такси', payload: { cmd: 'work_do', type: 'Такси' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🔫 Охота', payload: { cmd: 'work_do', type: 'Охота' }, color: Keyboard.POSITIVE_COLOR }).toString();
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
const getBizKb = (bizId) => Keyboard.builder().inline().callbackButton({ label: '💰 Вывести', payload: { cmd: 'biz_withdraw', id: bizId }, color: Keyboard.POSITIVE_COLOR }).row().callbackButton({ label: '⬆️ Повысить', payload: { cmd: 'biz_upgrade', id: bizId }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🔥 Слить', payload: { cmd: 'biz_sell', id: bizId }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getComplaintKb = (complaintId) => Keyboard.builder().inline().callbackButton({ label: '⚖️ Взять', payload: { cmd: 'complaint_take', id: complaintId }, color: Keyboard.PRIMARY_COLOR }).row().callbackButton({ label: '❌ Закрыть', payload: { cmd: 'complaint_close_start', id: complaintId }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getComplaintActionKb = (complaintId) => Keyboard.builder().inline().callbackButton({ label: '🚫 Наказать', payload: { cmd: 'complaint_punish', id: complaintId }, color: Keyboard.NEGATIVE_COLOR }).row().callbackButton({ label: '📁 Закрыть', payload: { cmd: 'complaint_close_start', id: complaintId }, color: Keyboard.SECONDARY_COLOR }).toString();
const getReportRateKb = (reportId) => Keyboard.builder().inline().callbackButton({ label: '⭐ Оценить', payload: { cmd: 'report_rate_start', report_id: reportId }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Закрыть', payload: { cmd: 'report_close', report_id: reportId }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getGoodRateKb = (reportId) => Keyboard.builder().inline().callbackButton({ label: '✅ Быстро', payload: { cmd: 'report_good_reason', report_id: reportId, reason: 'Быстро ответил' }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '🤝 Помог', payload: { cmd: 'report_good_reason', report_id: reportId, reason: 'Помог' }, color: Keyboard.POSITIVE_COLOR }).row().callbackButton({ label: '❌ Закрыть', payload: { cmd: 'report_close', report_id: reportId }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getBadRateKb = (reportId) => Keyboard.builder().inline().callbackButton({ label: '⏳ Долго', payload: { cmd: 'report_bad_reason', report_id: reportId, reason: 'Долго' }, color: Keyboard.SECONDARY_COLOR }).callbackButton({ label: '🚫 Не помог', payload: { cmd: 'report_bad_reason', report_id: reportId, reason: 'Не помог' }, color: Keyboard.SECONDARY_COLOR }).row().callbackButton({ label: '❌ Закрыть', payload: { cmd: 'report_close', report_id: reportId }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getAdminReportKb = (reportId) => Keyboard.builder().inline().callbackButton({ label: '✍️ Ответить', payload: { cmd: 'report_reply', report_id: reportId }, color: Keyboard.PRIMARY_COLOR }).callbackButton({ label: '🚫 Спам', payload: { cmd: 'report_spam', report_id: reportId }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getFortuneKb = () => Keyboard.builder().inline().callbackButton({ label: '🎡 Крутить', payload: { cmd: 'fortune_spin' }, color: Keyboard.POSITIVE_COLOR }).toString();
const getCarConfirmKb = (confirmId) => Keyboard.builder().inline().callbackButton({ label: '✅ Да', payload: { cmd: 'car_sell_yes', id: String(confirmId) }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отмена', payload: { cmd: 'car_sell_no', id: String(confirmId) }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getTradeKb = (tradeId) => Keyboard.builder().inline().callbackButton({ label: '✅ Согласиться', payload: { cmd: 'trade_accept', trade_id: tradeId }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отказаться', payload: { cmd: 'trade_decline', trade_id: tradeId }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getDebtKb = (debtId) => Keyboard.builder().inline().callbackButton({ label: '✅ Согласиться', payload: { cmd: 'debt_accept', debt_id: debtId }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отказаться', payload: { cmd: 'debt_decline', debt_id: debtId }, color: Keyboard.NEGATIVE_COLOR }).toString();
const getCarSaleKb = (saleId) => Keyboard.builder().inline().callbackButton({ label: '✅ Согласиться', payload: { cmd: 'carsale_accept', sale_id: saleId }, color: Keyboard.POSITIVE_COLOR }).callbackButton({ label: '❌ Отказаться', payload: { cmd: 'carsale_decline', sale_id: saleId }, color: Keyboard.NEGATIVE_COLOR }).toString();

// Автосалон — выбор класса
const getAutoClassKb = () => Keyboard.builder().inline()
    .callbackButton({ label: '🚗 Низкий класс', payload: { cmd: 'auto_class', cls: 'low' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '🚙 Средний класс', payload: { cmd: 'auto_class', cls: 'medium' }, color: Keyboard.PRIMARY_COLOR })
    .row()
    .callbackButton({ label: '🏎️ Высокий класс', payload: { cmd: 'auto_class', cls: 'high' }, color: Keyboard.NEGATIVE_COLOR })
    .toString();

// Автосалон — назад
const getAutoBackKb = () => Keyboard.builder().inline().callbackButton({ label: '🔙 Назад', payload: { cmd: 'auto_back' }, color: Keyboard.SECONDARY_COLOR }).toString();

// Аукцион — главное меню
const getAuctionKb = () => Keyboard.builder().inline()
    .callbackButton({ label: '🚗 Машины', payload: { cmd: 'auction_view', type: 'car' }, color: Keyboard.PRIMARY_COLOR })
    .callbackButton({ label: '🏢 Бизнесы', payload: { cmd: 'auction_view', type: 'business' }, color: Keyboard.PRIMARY_COLOR })
    .row()
    .callbackButton({ label: '📱 Сим-карты', payload: { cmd: 'auction_view', type: 'sim' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '🚘 Н/з', payload: { cmd: 'auction_view', type: 'plate' }, color: Keyboard.SECONDARY_COLOR })
    .row()
    .callbackButton({ label: '📊 Мои ставки', payload: { cmd: 'auction_my_bids' }, color: Keyboard.POSITIVE_COLOR })
    .callbackButton({ label: '📦 Мои товары', payload: { cmd: 'auction_my_items' }, color: Keyboard.POSITIVE_COLOR })
    .toString();

// Аукцион — назад в меню
const getAuctionBackKb = () => Keyboard.builder().inline().callbackButton({ label: '🔙 Назад', payload: { cmd: 'auction_menu' }, color: Keyboard.SECONDARY_COLOR }).toString();

// Бизнесы — выбор типа
const getBizTypesKb = () => Keyboard.builder().inline()
    .callbackButton({ label: '🏪 Ларьки', payload: { cmd: 'biz_shop', type: 'ларек' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '🏬 24/7', payload: { cmd: 'biz_shop', type: '24/7' }, color: Keyboard.PRIMARY_COLOR })
    .row()
    .callbackButton({ label: '⛽ АЗС', payload: { cmd: 'biz_shop', type: 'азс' }, color: Keyboard.PRIMARY_COLOR })
    .callbackButton({ label: '🎰 Казино', payload: { cmd: 'biz_shop', type: 'казино' }, color: Keyboard.NEGATIVE_COLOR })
    .row()
    .callbackButton({ label: '🔧 СТО', payload: { cmd: 'biz_shop', type: 'сто' }, color: Keyboard.NEGATIVE_COLOR })
    .callbackButton({ label: '🛠️ Техцентр', payload: { cmd: 'biz_shop', type: 'техцентр' }, color: Keyboard.NEGATIVE_COLOR })
    .toString();

// Бизнесы — выбор локации (для ларьков)
const getBizLocationsKb = (type) => {
    const kb = Keyboard.builder().inline();
    const locs = BUSINESS_TYPES[type].locations;
    for (let i = 0; i < locs.length; i++) {
        kb.callbackButton({ label: locs[i], payload: { cmd: 'biz_buy', type, location: locs[i] }, color: Keyboard.PRIMARY_COLOR });
        if (i % 2 === 1 && i !== locs.length - 1) kb.row();
    }
    kb.row().callbackButton({ label: '🔙 Назад', payload: { cmd: 'biz_menu' }, color: Keyboard.SECONDARY_COLOR });
    return kb.toString();
};

// Банк — меню
const getBankKb = () => Keyboard.builder().inline()
    .callbackButton({ label: '🏠 Оплатить дом', payload: { cmd: 'bank_pay', what: 'house' }, color: Keyboard.PRIMARY_COLOR })
    .callbackButton({ label: '🏢 Оплатить бизнес', payload: { cmd: 'bank_pay', what: 'business' }, color: Keyboard.PRIMARY_COLOR })
    .row()
    .callbackButton({ label: '🏘️ Оплатить гараж', payload: { cmd: 'bank_pay', what: 'garage' }, color: Keyboard.PRIMARY_COLOR })
    .toString();

// Банк — выбор срока
const getBankDaysKb = (what) => {
    return Keyboard.builder().inline()
        .callbackButton({ label: '10 дней', payload: { cmd: 'bank_days', what, days: 10 }, color: Keyboard.PRIMARY_COLOR })
        .callbackButton({ label: '20 дней', payload: { cmd: 'bank_days', what, days: 20 }, color: Keyboard.PRIMARY_COLOR })
        .row()
        .callbackButton({ label: '30 дней', payload: { cmd: 'bank_days', what, days: 30 }, color: Keyboard.POSITIVE_COLOR })
        .row()
        .callbackButton({ label: '🔙 Назад', payload: { cmd: 'bank_menu' }, color: Keyboard.SECONDARY_COLOR })
        .toString();
};

const getHelpKb = () => Keyboard.builder().inline()
    .callbackButton({ label: '🎮 Игры', payload: { cmd: 'help_menu', section: 'games' }, color: Keyboard.PRIMARY_COLOR })
    .callbackButton({ label: '💼 Экономика', payload: { cmd: 'help_menu', section: 'eco' }, color: Keyboard.SECONDARY_COLOR }).row()
    .callbackButton({ label: '🏠 Дома', payload: { cmd: 'help_menu', section: 'houses' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '🏘️ Гаражи', payload: { cmd: 'help_menu', section: 'garages' }, color: Keyboard.SECONDARY_COLOR }).row()
    .callbackButton({ label: '👤 Профиль', payload: { cmd: 'help_menu', section: 'profile' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '📩 Жалобы', payload: { cmd: 'help_menu', section: 'reports' }, color: Keyboard.SECONDARY_COLOR }).row()
    .callbackButton({ label: '🏛️ Орг/Страны', payload: { cmd: 'help_menu', section: 'org' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '❄️ Зимний ивент', payload: { cmd: 'help_menu', section: 'winter' }, color: Keyboard.PRIMARY_COLOR }).row()
    .callbackButton({ label: '💳 Долги', payload: { cmd: 'help_menu', section: 'debts' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '🚘 Номера', payload: { cmd: 'help_menu', section: 'plates' }, color: Keyboard.SECONDARY_COLOR }).row()
    .callbackButton({ label: '🚗 Автосалон', payload: { cmd: 'help_menu', section: 'auto' }, color: Keyboard.SECONDARY_COLOR })
    .callbackButton({ label: '🔨 Аукцион', payload: { cmd: 'help_menu', section: 'auction' }, color: Keyboard.PRIMARY_COLOR }).row()
    .callbackButton({ label: '🏦 Банк', payload: { cmd: 'help_menu', section: 'bank' }, color: Keyboard.POSITIVE_COLOR })
    .callbackButton({ label: '📜 Правила', payload: { cmd: 'help_menu', section: 'rules' }, color: Keyboard.SECONDARY_COLOR }).toString();

const getHelpBackKb = () => Keyboard.builder().inline().callbackButton({ label: '🔙 Назад', payload: { cmd: 'help_start' }, color: Keyboard.SECONDARY_COLOR }).toString();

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

        // Отмечаем что юзер писал в ЛС
        if (isLs) {
            const u = await dbGet("SELECT user_id FROM users WHERE user_id = ?", [String(userId)]);
            if (u) await dbRun("UPDATE users SET ls_visited = 1 WHERE user_id = ?", [String(userId)]);
            else await dbRun("INSERT INTO users (user_id, balance, reg_date, ls_visited) VALUES (?, 1000, ?, 1)", [String(userId), new Date().toLocaleDateString('ru-RU')]);
        }

        // Проверка прав бота в беседе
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
                    const errText = "⚠️ У бота нет прав администратора. Выдайте права и напишите /start";
                    const errKb = Keyboard.builder().inline().callbackButton({ label: '✅ Активировать', payload: { cmd: 'activate_bot' }, color: Keyboard.POSITIVE_COLOR });
                    try { await vk.api.messages.send({ peer_id: peerId, message: errText, keyboard: errKb.toString(), random_id: 0, disable_mentions: 1 }); } catch(e) {}
                }
                return;
            }
        }

        // Состояния админов
        if (adminStates.has(userId)) {
            const state = adminStates.get(userId);

            if (state.startsWith('support_')) {
                adminStates.delete(userId);
                const reportText = text;
                if (!reportText) return await message.reply("❌ Отменено.");
                await dbRun("INSERT INTO reports (reporter_id, text, chat_id) VALUES (?, ?, ?)", [String(userId), reportText, String(peerId)]);
                const r = await dbGet("SELECT id FROM reports WHERE reporter_id = ? ORDER BY id DESC LIMIT 1", [String(userId)]);
                const adminKb = getAdminReportKb(r.id);
                const devs = await dbAll("SELECT user_id FROM staff WHERE role IN ('Разработчик','Модератор','Администратор')");
                const targets = [ADMIN_ID, ...devs.map(d => d.user_id)];
                for (const t of targets) {
                    try { await vk.api.messages.send({ peer_id: t, message: `📩 РЕПОРТ #${r.id}\nОт: ${await getFullName(userId)}\n\n${reportText}`, keyboard: adminKb.toString(), random_id: 0 }); } catch(e) {}
                }
                return await message.reply("✅ Отправлено администрации.");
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
                    const fakeMessage = {
                        id: 0, date: Math.floor(Date.now()/1000), text: cmdText,
                        senderId: userId, peerId: Number(comp.chat_id),
                        isChat: true, hasReplyMessage: false, replyMessage: null,
                        attachments: [], isOutbox: false, conversationMessageId: Math.floor(Math.random()*1000000),
                        reply: async (txt2, params2) => {
                            try { await vk.api.messages.send({ peer_id: Number(comp.chat_id), message: typeof txt2 === 'string' ? txt2 : txt2.message, keyboard: params2?.keyboard, random_id: 0, disable_mentions: 1 }); } catch(e) {}
                            return { id: 0 };
                        }
                    };
                    await messageNewHandler(fakeMessage);
                    await dbRun("UPDATE complaints SET status = 'punished' WHERE id = ?", [compId]);
                    return await message.reply(`✅ Команда \`${cmdText}\` выполнена!`);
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
                    if (rating <= 4) return await message.reply(`😔 Оценка ${rating}/10.\nЧто не так?`, { keyboard: getBadRateKb(reportId) });
                    else {
                        await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [reportId]);
                        return await message.reply(`🙏 Оценка ${rating}/10!`, { keyboard: getGoodRateKb(reportId) });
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
                    const replyMsg = `📩 Ответ Администрации для ${await getFullName(report.reporter_id)}:\n\n${replyText}\n\n👇 Оцените работу:`;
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
                const banKb = Keyboard.builder().inline()
                    .urlButton({ label: '📩 Обжалование', url: `https://vk.ru/topic-243089386_69303056` })
                    .row().urlButton({ label: '📜 Правила', url: `https://vk.ru/topic-243089386_69454146` });
                try { await vk.api.messages.send({ peer_id: targetId, message: `⛔️ Вы заблокированы на ${days} дней.`, keyboard: banKb.toString(), random_id: 0 }); } catch(e) {}
                return await message.reply(`✅ ${await getFullName(targetId)} заблокирован на ${days} дн.`);
            }

            if (state === 'setadmin_wait') {
                adminStates.delete(userId);
                const { targetId } = await getTargetAndReason(message, 'setadmin');
                if (!targetId) return await message.reply("❌ Не найден.");
                const kb = Keyboard.builder().inline()
                    .callbackButton({ label: 'Модератор', payload: { cmd: 'set_role', target: targetId, role: 'Модератор' }, color: Keyboard.SECONDARY_COLOR })
                    .callbackButton({ label: 'Администратор', payload: { cmd: 'set_role', target: targetId, role: 'Администратор' }, color: Keyboard.PRIMARY_COLOR })
                    .row()
                    .callbackButton({ label: 'Тестировщик', payload: { cmd: 'set_role', target: targetId, role: 'Тестировщик' }, color: Keyboard.SECONDARY_COLOR })
                    .callbackButton({ label: 'Разработчик', payload: { cmd: 'set_role', target: targetId, role: 'Разработчик' }, color: Keyboard.NEGATIVE_COLOR });
                return await message.reply("Выберите роль:", { keyboard: kb.toString() });
            }
        }

        let cleanText = text.replace(/^\//, '').trim().toLowerCase();
        let parts = cleanText.split(/\s+/);
        let cmdWord = parts[0];

        // Заморозка / ЧС
        if (userId !== ADMIN_ID) {
            const isFrozen = await dbGet("SELECT user_id FROM frozen WHERE user_id = ?", [String(userId)]);
            if (isFrozen) return await message.reply("💀 Вы заморожены.");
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
                        const banKb = Keyboard.builder().inline()
                            .urlButton({ label: '📩 Обжалование', url: `https://vk.ru/topic-243089386_69303056` })
                            .row().urlButton({ label: '📜 Правила', url: `https://vk.ru/topic-243089386_69454146` });
                        try { await vk.api.messages.send({ peer_id: peerId, message: `😈 Вы в ЧС бота ${timeStr}.\nПричина: ${isBlacklisted.reason}`, keyboard: banKb.toString(), random_id: 0, disable_mentions: 1 }); } catch(e) {}
                    }
                    return;
                }
            }
        }

        // Мут — удаление
        if (isRealChat && userId !== ADMIN_ID) {
            const activeMute = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
            if (activeMute) {
                if (Date.now() < activeMute.mute_until) {
                    try { await vk.api.messages.delete({ peer_id: peerId, cmids: [message.conversationMessageId], delete_for_all: 1 }); }
                    catch (e) { try { await vk.api.messages.delete({ message_ids: [message.id], delete_for_all: 1 }); } catch(e2) {} }
                    return;
                } else await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(userId), String(peerId)]);
            }
        }

        // "начать" без слэша в ЛС
        if (isLs && (cleanText === 'начать' || cleanText === 'меню')) {
            return await message.reply("👋 Привет! Выберите действие в клавиатуре 👇", replyParams(mainLsKb));
        }

        // Счётчик сообщений
        if (isRealChat && userId !== ADMIN_ID) {
            const existing = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            if (existing) await dbRun("UPDATE chat_messages SET count = count + 1 WHERE peer_id = ? AND user_id = ?", [String(peerId), String(userId)]);
            else await dbRun("INSERT INTO chat_messages (peer_id, user_id, count) VALUES (?, ?, 1)", [String(peerId), String(userId)]);
        }

        if (!text.startsWith('/')) return;

        // Валидные команды (с поддержкой RU/EN)
        const validCmds = [
            'стакан','кубик','монетка','дрим','краш','рулетка','рул','автомат','блэкджек','мины',
            'топ','top','профиль','profile','баланс','balance','бизнес','бизнесы','business',
            'машины','автосалон','auto','работа','work','бонус','bonus','фортуна','fortune',
            'казино','help','помощь','start','начать','transfer','перевод','pay','вывести',
            'мойбизнес','mybiz','rep','реп','промолист','promo','купить','купитьбиз','buybiz',
            'чсб','разчсб','kick','обнулить','wipe','создать','cc','ping','пинг','убрать',
            'дом','дома','гараж','гаражи','продать','бан','ban','mute','мут','unmute','размут',
            'unban','разбан','заморозить','freeze','разморозить','unfreeze','pr','sellcar','слить',
            'дондом','донгараж','premium','премиум','жалоба','report','вступить','покинуть',
            'организации','orgs','страна','страны','countries','датьдолг','give_debt','мойдолг',
            'my_debts','снятьпред','купитьсим','buy_sim','слитьсим','sell_sim','event','открыть',
            'open','слитьбиз','logs','чсблист','banlist','setadmin','deladmin','staff','мои','my',
            'кейсы','cases','chatid','id','tr','prem','поздравить','congrats','ahelp','объявление',
            'announce','объявления','объявлений','rewards','награда','sellhome','sellgarage','minus',
            'kickb','купитьномера','buy_plate','надетьномера','put_plate','снятьномера','remove_plate',
            'моиномера','my_plates','sellmycar','вернутьдолг','return_debt','моидолги','mydebts',
            'долги','debts','правиладолг','debt_rules','ревард','reward','правила','rules',
            'правиланомера','plate_rules','правилаигра','game_rules','правиларепутация','rep_rules',
            'правилааукцион','auction_rules','кейс','case','сбрось','reset_all','минус',
            'auction','аукцион','выставить','list','снять','unlist','ставка','bid',
            'bank','банк','мойдом','myhouse','мойгараж','mygarage','мойбизнес','mybiz'
        ];

        if (!validCmds.includes(cmdWord)) return;

        // Защита: не писал в ЛС бота (для обычных игроков в беседах)
        if (isRealChat && userId !== ADMIN_ID) {
            const uCheck = await dbGet("SELECT ls_visited FROM users WHERE user_id = ?", [String(userId)]);
            if (!uCheck || uCheck.ls_visited !== 1) {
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
        const isAdminRole = userId === ADMIN_ID || userRole === 'Разработчик' || userRole === 'Администратор';
        const isModerator = userRole === 'Модератор';

        // ===== /start =====
        if (cmdWord === 'start') {
            if (isLs) return await message.reply("👋 Привет! Выберите действие в клавиатуре 👇", replyParams(mainLsKb));
            const members = await vk.api.messages.getConversationMembers({ peer_id: peerId });
            const sender = members.items.find(m => m.member_id == userId);
            const senderIsAdmin = sender && (sender.is_admin || sender.is_owner);
            const bot = members.items.find(m => m.member_id == -GROUP_ID);
            const botHasRights = !!(bot && bot.is_admin);
            if (!senderIsAdmin && userId !== ADMIN_ID) return await message.reply("❌ Только админы беседы.");
            if (!botHasRights) return await message.reply("❌ У бота нет прав админа.");
            return await message.reply(`✅ Бот активирован!\n\n🎄 Добро пожаловать в Game Zone!\n📖 /help`, replyParams());
        }

        if (cmdWord === 'начать') {
            if (!isLs) return await message.reply("❌ Только в ЛС бота!", replyParams());
            return await message.reply("👋 Привет! Выберите действие в клавиатуре 👇", replyParams(mainLsKb));
        }

        // ===== /help =====
        if (cmdWord === 'help' || cmdWord === 'помощь') {
            return await message.reply(`🎄 СПРАВОЧНИК КОМАНД 🎄\n\n👇 Выберите раздел:`, replyParams(getHelpKb(), true));
        }

        if (cmdWord === 'chatid') return await message.reply(`🆔 ID чата: ${peerId}`, replyParams());
        if (cmdWord === 'id') return await message.reply(`👤 Ваш ID: ${userId}\n🔗 vk.com/id${userId}\n🏷 @id${userId}`, replyParams());

        // ==================== ПРАВИЛА ====================
        if (cmdWord === 'правила' || cmdWord === 'rules') {
            return await message.reply(`📜 ПРАВИЛА СООБЩЕСТВА GAME ZONE\n\n🎯 Зачем мы здесь:\n• 💰 Зарабатывать игровую валюту\n• 🚗 Покупать машины\n• 🏢 Строить бизнес\n• 🏠 Владеть домами и гаражами\n• 🎮 Играть в игры\n• 🎁 Получать бонусы\n\n🚫 ЧТО ЗАПРЕЩЕНО:\n\n❌ Спам и флуд — мут от 10 мин до 3 дней\n❌ Оскорбления — мут до 7 дней\n❌ Мошенничество — ЧС бота\n❌ Реклама — бан\n❌ Спам-репорты — предупреждение 1/3 → бан бота\n❌ Обход наказаний — бан навсегда\n❌ Разжигание конфликтов — ЧС бота\n❌ Использование багов — сброс + бан\n\n💰 ЗА ЧТО ПОЛУЧИТЬ ДЕНЬГИ:\n\n✅ Игры — монетка, кубик, стакан, рулетка, краш, мины, автомат, блэкджек, дрим, фортуна\n✅ Работа — /работа (3 раза/час)\n✅ Бизнес — /бизнесы\n✅ Ежедневный бонус — /bonus\n✅ Фортуна — /фортуна\n✅ Кейсы — /мои кейсы\n✅ Приглашения — /premium\n✅ Промокоды\n✅ Аукцион — /auction\n\n🎄 Приятной игры! 🎄`, replyParams());
        }

        if (cmdWord === 'правиланомера' || cmdWord === 'plate_rules') {
            return await message.reply(`🚘 ПРАВИЛА НОМЕРОВ\n\n📌 Что это?\nКрасивые номера для ваших машин.\n\n🛒 КУПИТЬ:\n/купитьномера [номер] [регион]\n📌 Пример: /купитьномера х777ам 95\n💰 5.000.000$\n📌 Только русские буквы!\n📌 Регион: 2-3 цифры (95, 67, 97, 05, 77, 99 и т.д.)\n📌 Если занят — купить нельзя\n\n🚗 НАДЕТЬ:\n/надетьномера [машина] [номер] [регион]\n📌 /надетьномера BMW m5 f90 х777ам 95\n\n🔧 СНЯТЬ:\n/снятьномера [номер] [регион]\n📌 /снятьномера х777ам 95\n\n📋 СПИСОК:\n/моиномера\n\n💡 ВАЖНО:\n• При продаже машины номера остаются у тебя\n• Можно перевешивать\n• 1 номер = 1 машина`, replyParams());
        }

        if (cmdWord === 'правилаигра' || cmdWord === 'game_rules') {
            return await message.reply(`🎮 ПРАВИЛА ИГР\n\n🪙 Монетка — угадай орёл/решка ×2\n📈 Краш — автостоп до краша ×N\n🥤 Стакан — угадай 1-3 ×3\n🎲 Кубик — угадай 1-6 ×6\n🎰 Автомат — 3 в ряд ×10, 2 в ряд ×2\n🃏 Блэкджек — больше дилера, но ≤21 ×2\n💎 Дрим — угадай 1-7 ×7\n🎡 Рулетка — цвет/число/чёт ×2\n💣 Мины — открывай клетки, забирай кэш\n🎡 Фортуна — раз в 24ч, призы 1кк-3кк\n\n💰 Мин. ставка: 100$\n💡 «вб» = всё в балансе\n⏳ КД на игры убран\n\n🎁 Все выигрыши ×2 от ставки (минимум)`, replyParams());
        }

        if (cmdWord === 'правиларепутация' || cmdWord === 'rep_rules') {
            return await message.reply(`📊 ПРАВИЛА РЕПУТАЦИИ\n\n➕ /rep + (ответом) — повысить\n➖ /rep - (ответом) — понизить\n\n📌 Правила:\n• 1 раз в 24 часа на одного игрока\n• Нельзя изменить себе\n• Обычный игрок: ±1\n• Премиум: ±2\n\n💎 Что даёт репутация:\n• Показывает вашу репутацию в обществе\n• Участвует в топе\n• Помогает в будущих обновлениях\n\n🏆 /top → «Репутация»`, replyParams());
        }

        if (cmdWord === 'правилааукцион' || cmdWord === 'auction_rules') {
            return await message.reply(`🔨 ПРАВИЛА АУКЦИОНА\n\n📌 Что можно выставить:\n🚗 Машины\n🏢 Бизнесы\n📱 Сим-карты\n🚘 Номера\n\n📌 Как выставить:\n/выставить [тип] [название] [цена]\n📌 Пример: /выставить машины BMW m5 f90 5000000\n\n📌 Как снять:\n/снять [название]\n\n📌 Как поставить ставку:\n/ставка [название] [сумма]\n\n⏱ Время аукциона: 1 час\n💰 Комиссия продавца: 5%\n\n🎯 По истечении 1 часа:\n• Победитель с макс. ставкой получает товар\n• Продавец получает деньги −5%\n• Деньги списываются автоматически\n\n⚠️ Если ставок нет — товар возвращается\n\n💡 Все аукционы: /auction`, replyParams());
        }

        // ==================== /rewards ====================
        if (cmdWord === 'rewards' || cmdWord === 'награда') {
            if (userRow.last_reward && (Date.now() - userRow.last_reward) < 60 * 86400000) {
                const nextDate = new Date(userRow.last_reward + 60 * 86400000).toLocaleDateString('ru-RU');
                return await message.reply(`❌ Вы уже получали награду.\n📅 Следующая: ${nextDate}`, replyParams());
            }
            try {
                const isMember = await vk.api.groups.isMember({ group_id: GROUP_ID, user_id: userId });
                if (isMember !== 1) {
                    const subKb = Keyboard.builder().inline().urlButton({ label: '📢 Подписаться', url: `https://vk.com/public${GROUP_ID}` });
                    return await message.reply(`⚠️ Только для подписчиков!\nПодпишитесь и повторите /rewards`, replyParams(subKb.toString(), true));
                }
            } catch(e) {}
            await updateBalance(userId, 50000000);
            const newLvl = (Number(userRow.level) || 1) + 50;
            const newPrem = (userRow.premium_until > Date.now() ? userRow.premium_until : Date.now()) + 30 * 86400000;
            await dbRun("UPDATE users SET level = ?, premium_until = ?, last_reward = ? WHERE user_id = ?", [newLvl, newPrem, Date.now(), String(userId)]);
            return await message.reply(`🎁 НАГРАДА ЗА ПОДПИСКУ\n\n1️⃣ 💰 50кк\n2️⃣ ⭐ 50 лвл\n3️⃣ 💎 Премиум 30 дней\n\n📅 Следующая через 60 дней.`, replyParams());
        }

        // ==================== /bonus ====================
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
            return await message.reply(`🎁 ЕЖЕДНЕВНЫЙ БОНУС\n\n💰 Награда: ${formatMoney(moneyPrize)}$\n⭐ Опыт: +${xpPrize} XP\n🔥 Серия: ${streak} ${streak === 1 ? 'день' : (streak < 5 ? 'дня' : 'дней')} подряд!\n\n❄️ Возвращайтесь завтра!`, replyParams());
        }

        // ==================== АВТОСАЛОН ====================
        if (cmdWord === 'автосалон' || cmdWord === 'машины' || cmdWord === 'auto') {
            return await message.reply(`🚗 АВТОСАЛОН\n\nВыберите класс автомобиля 👇`, replyParams(getAutoClassKb(), true));
        }

        // ==================== АУКЦИОН ====================
        if (cmdWord === 'auction' || cmdWord === 'аукцион') {
            return await message.reply(`🔨 АУКЦИОН\n\nВыберите раздел 👇\n\n💡 Выставить: /выставить\n💡 Ставка: /ставка\n💡 Снять: /снять`, replyParams(getAuctionKb(), true));
        }

        if (cmdWord === 'выставить' || cmdWord === 'list') {
            if (parts.length < 4) return await message.reply(`🔨 ВЫСТАВИТЬ ТОВАР\n\n📌 Формат:\n/выставить [тип] [название] [цена]\n\n📌 Типы:\n• машины\n• бизнесы\n• сим\n• номера\n\n📌 Примеры:\n/выставить машины BMW m5 f90 5000000\n/выставить номера х777ам 95 10000000\n/выставить сим 7777 500000\n/выставить бизнесы 24/7 10000000`, replyParams());

            const typeInput = parts[1].toLowerCase();
            let itemType = null;
            if (['машины', 'машина', 'car', 'cars'].includes(typeInput)) itemType = 'car';
            else if (['бизнесы', 'бизнес', 'business', 'biz'].includes(typeInput)) itemType = 'business';
            else if (['сим', 'симка', 'sim'].includes(typeInput)) itemType = 'sim';
            else if (['номера', 'номер', 'нз', 'plate', 'plates'].includes(typeInput)) itemType = 'plate';
            else return await message.reply("❌ Неверный тип. Доступно: машины, бизнесы, сим, номера");

            const price = parseAmount(parts[parts.length - 1]);
            if (!price || price <= 0) return await message.reply("❌ Укажите корректную цену.", replyParams());
            const itemName = parts.slice(2, -1).join(' ');

            // Проверки владения
            if (itemType === 'car') {
                const cars = JSON.parse(userRow.cars || '[]');
                const idx = cars.findIndex(c => c.toLowerCase().includes(itemName.toLowerCase()));
                if (idx === -1) return await message.reply("❌ У вас нет такой машины.", replyParams());
                const fullName = cars[idx];
                cars.splice(idx, 1);
                await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(cars), String(userId)]);
                await dbRun("INSERT INTO auction_items (seller_id, item_type, item_name, start_price, current_price, created_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')",
                    [String(userId), 'car', fullName, price, price, Date.now(), Date.now() + 3600000]);
                return await message.reply(`✅ Машина выставлена:\n🚗 ${fullName}\n💰 Старт: ${formatMoney(price)}$\n⏱ 1 час`, replyParams());
            }

            if (itemType === 'business') {
                const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
                const biz = bizs.find(b => (BUSINESS_TYPES[b.biz_type]?.name || '').toLowerCase().includes(itemName.toLowerCase()) || (b.biz_type || '').toLowerCase().includes(itemName.toLowerCase()));
                if (!biz) return await message.reply("❌ У вас нет такого бизнеса.", replyParams());
                await dbRun("DELETE FROM businesses WHERE id = ?", [biz.id]);
                await dbRun("INSERT INTO auction_items (seller_id, item_type, item_name, start_price, current_price, created_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')",
                    [String(userId), 'business', `${biz.biz_type} (${biz.location || '—'})`, price, price, Date.now(), Date.now() + 3600000]);
                return await message.reply(`✅ Бизнес выставлен:\n🏢 ${biz.biz_type}\n💰 Старт: ${formatMoney(price)}$\n⏱ 1 час`, replyParams());
            }

            if (itemType === 'sim') {
                if (!userRow.sim_card) return await message.reply("❌ У вас нет сим-карты.", replyParams());
                if (!itemName.includes(userRow.sim_card)) return await message.reply("❌ Сим-карта не совпадает.", replyParams());
                const simNum = userRow.sim_card;
                await dbRun("DELETE FROM sim_cards WHERE number = ?", [simNum]);
                await dbRun("UPDATE users SET sim_card = NULL WHERE user_id = ?", [String(userId)]);
                await dbRun("INSERT INTO auction_items (seller_id, item_type, item_name, start_price, current_price, created_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')",
                    [String(userId), 'sim', simNum, price, price, Date.now(), Date.now() + 3600000]);
                return await message.reply(`✅ Сим-карта выставлена:\n📱 ${simNum}\n💰 Старт: ${formatMoney(price)}$`, replyParams());
            }

            if (itemType === 'plate') {
                const plates = await dbAll("SELECT plate FROM license_plates WHERE owner_id = ?", [String(userId)]);
                const plate = plates.find(p => p.plate.toLowerCase().includes(itemName.toLowerCase()));
                if (!plate) return await message.reply("❌ У вас нет такого номера.", replyParams());
                await dbRun("DELETE FROM license_plates WHERE plate = ?", [plate.plate]);
                await dbRun("INSERT INTO auction_items (seller_id, item_type, item_name, start_price, current_price, created_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')",
                    [String(userId), 'plate', plate.plate, price, price, Date.now(), Date.now() + 3600000]);
                return await message.reply(`✅ Номер выставлен:\n🚘 ${plate.plate}\n💰 Старт: ${formatMoney(price)}$`, replyParams());
            }
            return;
        }

        if (cmdWord === 'снять' || cmdWord === 'unlist') {
            if (parts.length < 2) return await message.reply(`❌ Формат: /снять [название]\nПример: /снять BMW m5 f90`, replyParams());
            const itemName = parts.slice(1).join(' ');
            const item = await dbGet("SELECT * FROM auction_items WHERE seller_id = ? AND status = 'active' AND item_name LIKE ?", [String(userId), `%${itemName}%`]);
            if (!item) return await message.reply("❌ Товар не найден или не ваш.", replyParams());
            if (item.current_bidder) return await message.reply("❌ На товар уже есть ставка, снять нельзя.", replyParams());

            // Возврат
            if (item.item_type === 'car') {
                const cars = JSON.parse(userRow.cars || '[]'); cars.push(item.item_name);
                await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(cars), String(userId)]);
            } else if (item.item_type === 'business') {
                const [btype, loc] = item.item_name.split(' (');
                await dbRun("INSERT INTO businesses (user_id, biz_type, location, level, balance, last_income, last_withdraw, created_at, paid_until) VALUES (?, ?, ?, 1, 0, ?, 0, ?, ?)",
                    [String(userId), btype, (loc || '').replace(')', ''), Date.now(), Date.now(), Date.now() + 30 * 86400000]);
            } else if (item.item_type === 'sim') {
                await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [item.item_name, String(userId)]);
                await dbRun("UPDATE users SET sim_card = ? WHERE user_id = ?", [item.item_name, String(userId)]);
            } else if (item.item_type === 'plate') {
                await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [item.item_name, String(userId)]);
            }
            await dbRun("UPDATE auction_items SET status = 'removed' WHERE id = ?", [item.id]);
            return await message.reply(`✅ Товар снят с аукциона: ${item.item_name}`, replyParams());
        }

        if (cmdWord === 'ставка' || cmdWord === 'bid') {
            if (parts.length < 3) return await message.reply(`❌ Формат: /ставка [название] [сумма]\nПример: /ставка BMW m5 f90 6000000`, replyParams());
            const price = parseAmount(parts[parts.length - 1]);
            if (!price || price <= 0) return await message.reply("❌ Укажите сумму.", replyParams());
            const itemName = parts.slice(1, -1).join(' ');
            const item = await dbGet("SELECT * FROM auction_items WHERE status = 'active' AND item_name LIKE ?", [`%${itemName}%`]);
            if (!item) return await message.reply("❌ Товар не найден.", replyParams());
            if (String(item.seller_id) === String(userId)) return await message.reply("❌ Нельзя ставить на свой товар.", replyParams());
            if (price <= item.current_price) return await message.reply(`❌ Ставка должна быть больше ${formatMoney(item.current_price)}$`, replyParams());
            if (balance < price) return await message.reply("❌ Недостаточно средств.", replyParams());

            await dbRun("UPDATE auction_items SET current_price = ?, current_bidder = ? WHERE id = ?", [price, String(userId), item.id]);
            await dbRun("INSERT INTO auction_bids (item_id, bidder_id, amount, created_at) VALUES (?, ?, ?, ?)", [item.id, String(userId), price, Date.now()]);
            // Возврат предыдущему
            if (item.current_bidder) {
                try { await vk.api.messages.send({ peer_id: Number(item.current_bidder), message: `⚠️ Вашу ставку перебили на ${item.item_name}!\nНовая ставка: ${formatMoney(price)}$`, random_id: 0 }); } catch(e) {}
            }
            return await message.reply(`✅ Ставка принята!\n💵 ${formatMoney(price)}$ на ${item.item_name}`, replyParams());
        }

        // ==================== БИЗНЕСЫ ====================
        if (cmdWord === 'бизнесы' || cmdWord === 'бизнес' || cmdWord === 'business') {
            return await message.reply(`🏢 БИЗНЕСЫ\n\nВыберите тип 👇`, replyParams(getBizTypesKb(), true));
        }

        if (cmdWord === 'мойбизнес' || cmdWord === 'mybiz') {
            const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (bizs.length === 0) return await message.reply("❌ У вас нет бизнесов.", replyParams());
            let txt = `🏢 ВАШИ БИЗНЕСЫ (${bizs.length})\n\n`;
            for (const b of bizs) {
                const bt = BUSINESS_TYPES[b.biz_type] || { name: b.biz_type, incomePerDay: 100000 };
                const now = Date.now();
                const earned = Math.floor((now - (b.last_income || now)) * (bt.incomePerDay / 86400000));
                const total = (b.balance || 0) + earned;
                const paidLeft = b.paid_until > now ? Math.ceil((b.paid_until - now) / 86400000) : 0;
                txt += `${bt.name}${b.location ? ' (' + b.location + ')' : ''}\n`;
                txt += `💰 Баланс: ${formatMoney(total)}$\n`;
                txt += `⏰ Оплачено: ${paidLeft} дн.\n`;
                txt += `🆔 ID: ${b.id}\n\n`;
            }
            return await message.reply(txt + "💡 /bank — оплатить бизнес", replyParams());
        }

        if (cmdWord === 'вывести') {
            const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (bizs.length === 0) return await message.reply("❌ Нет бизнесов.", replyParams());
            let totalEarned = 0;
            const now = Date.now();
            for (const b of bizs) {
                if (now - (b.last_withdraw || 0) < 3600000) continue;
                const bt = BUSINESS_TYPES[b.biz_type] || { incomePerDay: 100000 };
                const earned = Math.floor((now - (b.last_income || now)) * (bt.incomePerDay / 86400000));
                const total = (b.balance || 0) + earned;
                if (total > 0) {
                    totalEarned += total;
                    await dbRun("UPDATE businesses SET balance = 0, last_income = ?, last_withdraw = ? WHERE id = ?", [now, now, b.id]);
                }
            }
            if (totalEarned <= 0) return await message.reply("⏳ Вывод раз в час. Ждите.", replyParams());
            await updateBalance(userId, totalEarned);
            return await message.reply(`💸 Выведено: ${formatMoney(totalEarned)}$`, replyParams());
        }

        if (cmdWord === 'слитьбиз') {
            const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
            if (bizs.length === 0) return await message.reply("❌ Нет бизнесов.", replyParams());
            await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(userId)]);
            await updateBalance(userId, 10000000 * bizs.length);
            return await message.reply(`🔥 Слито ${bizs.length} бизнес(ов) за ${formatMoney(10000000 * bizs.length)}$`, replyParams());
        }

        // ==================== БАНК ====================
        if (cmdWord === 'bank' || cmdWord === 'банк') {
            return await message.reply(`🏦 БАНК\n\nВыберите что оплатить 👇\n\n💡 Стоимость: 15,000$ / день\n💡 Дом/гараж/бизнес оплачивается на срок\n💡 Если не оплатить вовремя — слетает в аукцион`, replyParams(getBankKb(), true));
        }

        if (cmdWord === 'мойдом' || cmdWord === 'myhouse') {
            const house = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'house'", [String(userId)]);
            if (!house) return await message.reply("❌ У вас нет дома.", replyParams());
            const now = Date.now();
            const paidLeft = userRow.home_paid_until > now ? Math.ceil((userRow.home_paid_until - now) / 86400000) : 0;
            const status = paidLeft > 0 ? `✅ Оплачен на ${paidLeft} дн.` : '⚠️ НЕ ОПЛАЧЕН';
            return await message.reply(`🏠 МОЙ ДОМ\n\n📍 ${house.location}\n🏆 Т${house.tier}\n\n${status}\n\n💡 /bank — оплатить`, replyParams());
        }

        if (cmdWord === 'мойгараж' || cmdWord === 'mygarage') {
            const garage = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'garage'", [String(userId)]);
            if (!garage) return await message.reply("❌ У вас нет гаража.", replyParams());
            const now = Date.now();
            const paidLeft = userRow.garage_paid_until > now ? Math.ceil((userRow.garage_paid_until - now) / 86400000) : 0;
            const status = paidLeft > 0 ? `✅ Оплачен на ${paidLeft} дн.` : '⚠️ НЕ ОПЛАЧЕН';
            return await message.reply(`🏘️ МОЙ ГАРАЖ\n\n📍 ${garage.location}\n🏆 Т${garage.tier}\n\n${status}\n\n💡 /bank — оплатить`, replyParams());
        }

        // ==================== ИГРЫ (без полосок) ====================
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
            const bal = await getBalance(userId);
            return await message.reply(`🪙 МОНЕТКА\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎲 Выпало: ${res}\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×2)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`, replyParams());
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
            const rand = Math.random(); let crashPoint = rand > 0.03 ? Math.floor((1 / (1 - rand)) * 0.97 * 100) / 100 : 1.00;
            const win = crashPoint >= autoStop;
            const prize = win ? Math.floor(bet * autoStop) : 0;
            if (win) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            return await message.reply(`📈 КРАШ\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Автостоп: ×${autoStop.toFixed(2)}\n📉 Краш: ×${crashPoint.toFixed(2)}\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×${autoStop.toFixed(2)})` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`, replyParams());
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
            const bal = await getBalance(userId);
            return await message.reply(`🥤 СТАКАН\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Выбор: ${cup}\n🎲 Шарик под: ${res}\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×3)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`, replyParams());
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
            const bal = await getBalance(userId);
            return await message.reply(`🎲 КУБИК\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Выбор: ${guess}\n🎲 Выпало: ${res}\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×6)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`, replyParams());
        }

        if (cmdWord === 'автомат') {
            let bet = parseAmount(parts[1]);
            if (isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть в игре автомат напишите /автомат ставка например: /автомат 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
            await updateBalance(userId, -bet);
            const emojis = ['🍒', '🍋', '🍇', '💎', '7️⃣'];
            const r1 = emojis[Math.floor(Math.random() * 5)], r2 = emojis[Math.floor(Math.random() * 5)], r3 = emojis[Math.floor(Math.random() * 5)];
            let prize = (r1 === r2 && r2 === r3) ? bet * 10 : (r1 === r2 || r2 === r3 || r1 === r3) ? bet * 2 : 0;
            if (prize > 0) await updateBalance(userId, prize);
            const bal = await getBalance(userId);
            return await message.reply(`🎰 АВТОМАТ\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎰 [${r1}|${r2}|${r3}]\n${prize > 0 ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`, replyParams());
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
            const bal = await getBalance(userId);
            return await message.reply(`🃏 БЛЭКДЖЕК\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🃏 Вы: ${p}\n🃏 Дилер: ${d}\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×2)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`, replyParams());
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
            const bal = await getBalance(userId);
            return await message.reply(`💎 ДРИМ\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(actualBet)}$\n🎯 Выбор: ${guess}\n🎲 Выпало: ${res}\n${win ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×7)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(actualBet)}$`}\n💳 Баланс: ${formatMoney(bal)}$`, replyParams());
        }

        if (cmdWord === 'рулетка' || cmdWord === 'рул') {
            if (parts.length < 3) return await message.reply("Для создания игры рулетка напишите команду затем цвет красное/черное чет/нечет ставка\nНапример: /рулетка красное 3000", replyParams());
            let choice = parts[1]; let betStr = parts[2];
            if (!isNaN(parseInt(parts[1]))) { choice = parts[2]; betStr = parts[1]; }
            let bet = parseAmount(betStr);
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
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
            const msg = `🎰 РУЛЕТКА\n👤 ${await getFullName(userId)}\n💵 Ставка: ${formatMoney(bet)}$\n🎯 Выбор: ${choice}\n🎲 Выпало: ${res} (${cName})\n${isWin ? `✅ ПОБЕДА!\n💰 Выигрыш: +${formatMoney(prize)}$ (×2)` : `❌ ПРОИГРЫШ\n📉 Потеряно: -${formatMoney(bet)}$`}\n💳 Баланс: ${formatMoney(await getBalance(userId))}$`;
            return await message.reply({ message: msg, attachment: attachment || undefined, disable_mentions: 1 });
        }

        // ===== ФОРТУНА =====
        if (cmdWord === 'фортуна' || cmdWord === 'fortune') {
            const currentTime = Math.floor(Date.now() / 1000);
            const lastUse = (await dbGet("SELECT last_used FROM fortune_cd WHERE user_id = ?", [String(userId)]))?.last_used || 0;
            if (currentTime - lastUse < 86400) {
                const timeLeft = (86400 - (currentTime - lastUse)) * 1000;
                return await message.reply(`🎡 Вы уже крутанули фортуну!\n\n⏳ Приходите через ${formatTimeLeft(timeLeft)}`, replyParams());
            }
            if (balance < MIN_BET) return await message.reply(INSUF, replyParams());
            return await message.reply(`🎡 ФОРТУНА\n\nКрутанём? 😈\n\n🎁 Награды:\n• 1кк\n• 2кк\n• 3кк\n• 500 опыта\n• 5 лвл\n• 10 лвл\n\n💰 Стоимость: 100$\n⏳ Раз в 24 часа`, replyParams(getFortuneKb(), true));
        }

        // ===== МИНЫ =====
        if (cmdWord === 'мины') {
            let bet = parseAmount(parts[1]);
            if (isNaN(bet) || bet <= 0) return await message.reply("Для того чтобы играть игру мины напишите /мины потом ставка например: /мины 5000", replyParams());
            if (bet === 'ALL') bet = balance;
            if (bet < MIN_BET) return await message.reply(INSUF, replyParams());
            if (bet > balance) return await message.reply(INSUF_ALT, replyParams());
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

        // ===== КУПИТЬ МАШИНУ (по названию) =====
        if (cmdWord === 'купить' && parts[1] && (parts[1] === 'машина' || parts[1] === 'машину' || parts[1] === 'car')) {
            const query = parts.slice(2).join(' ').toLowerCase().trim();
            if (!query) return await message.reply("❌ Укажите название: /купить машина BMW M5 F90", replyParams());
            let found = null, cls = null;
            for (const c of CAR_LOW) if (c.name.toLowerCase().includes(query)) { found = c; cls = 'low'; break; }
            if (!found) for (const c of CAR_MEDIUM) if (c.name.toLowerCase().includes(query)) { found = c; cls = 'medium'; break; }
            if (!found) for (const c of CAR_HIGH) if (c.name.toLowerCase().includes(query)) { found = c; cls = 'high'; break; }
            if (!found) return await message.reply("❌ Машина не найдена. /автосалон", replyParams());
            let carsArr = JSON.parse(userRow.cars || '[]');
            if (carsArr.length >= 30) return await message.reply("⚠️ У вас 30/30 машин!", replyParams());
            if (balance < found.price) return await message.reply(`❌ Нужно ${formatMoney(found.price)}$`, replyParams());
            await updateBalance(userId, -found.price);
            carsArr.push(found.name);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
            return await message.reply(`🎉 Куплена ${found.name} за ${formatMoney(found.price)}$!`, replyParams());
        }

        // ===== SELLCAR =====
        if (cmdWord === 'sellcar' || cmdWord === 'слить') {
            if (!parts[1]) return await message.reply("Для того чтобы слить автомобиль напишите /sellcar названия машин либо если хотите слить все машины то /sellcar все", replyParams());
            const query = parts.slice(1).join(' ').toLowerCase().trim();
            let carsArr = JSON.parse(userRow.cars || '[]');
            if (carsArr.length === 0) return await message.reply("❌ У вас нет машин.", replyParams());
            if (query === 'все' || query === 'всё') {
                let totalSell = 0;
                for (const carName of carsArr) totalSell += getCarGosPrice(carName);
                await updateBalance(userId, totalSell);
                await dbRun("UPDATE users SET cars = '[]' WHERE user_id = ?", [String(userId)]);
                return await message.reply(`🚗 Вы успешно слили ВСЕ машины!\n💰 Получено: ${formatMoney(totalSell)}$`, replyParams());
            }
            const carIndex = carsArr.findIndex(c => c.toLowerCase().includes(query));
            if (carIndex === -1) return await message.reply("❌ У вас нет такой машины.", replyParams());
            const carName = carsArr[carIndex];
            const price = getCarGosPrice(carName);
            const confirmId = pendingCarSellId++;
            const hasPlate = /\s*\[.*?\]\s*$/.test(carName);
            const plateText = hasPlate ? carName.match(/\[(.*?)\]/)[1] : 'Нет';
            pendingCarSells.set(confirmId, { userId, carIndex, carName, price });
            return await message.reply(`🚗 ПРОДАЖА В ГОСС\n\n🚘 Машина: ${carName.replace(/\s*\[.*?\]\s*$/, '')}\n🔢 Номер: ${plateText}\n💰 Госс-цена: ${formatMoney(price)}$\n\n❓ Слить машину в госс?`, replyParams(getCarConfirmKb(confirmId), true));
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
            if (isNaN(carNum) || carNum < 1 || isNaN(price) || price <= 0) return await message.reply("❌ Проверьте номер и цену.", replyParams());
            const carsArr = JSON.parse(userRow.cars || '[]');
            if (carNum > carsArr.length) return await message.reply("❌ У вас нет машины с таким номером.", replyParams());
            const carName = carsArr[carNum - 1];
            const s = await dbRun("INSERT INTO car_sales (seller_id, buyer_id, car_index, price, status) VALUES (?, ?, ?, ?, 'pending')", [String(userId), String(targetId), carNum - 1, price]);
            const saleMsg = `🤝 ПРЕДЛОЖЕНИЕ О ПОКУПКЕ МАШИНЫ\n\n👤 Продавец: ${await getFullName(userId)}\n🚗 Машина: ${carName}\n💰 Цена: ${formatMoney(price)}$`;
            try { await vk.api.messages.send({ peer_id: targetId, message: saleMsg, keyboard: getCarSaleKb(s.lastID), random_id: 0 }); } catch(e) {}
            return await message.reply(`✅ Предложение отправлено ${await getFullName(targetId)} в ЛС!`, replyParams());
        }

        // ===== НОМЕРА =====
        if (cmdWord === 'купитьномера' || cmdWord === 'buy_plate') {
            if (!parts[1]) return await message.reply("❌ Формат: /купитьномера [номер] [регион]\nПример: /купитьномера х777ам 95", replyParams());
            let plate = parts.slice(1).join(' ');
            // Валидация: только русские буквы, регион 2-3 цифры
            const plateRegex = /^[а-яё]{1,3}\d{3}[а-яё]{2}\s?\d{2,3}$/i;
            if (!plateRegex.test(plate)) {
                return await message.reply(`❌ Неверный формат номера!\n\n📌 Пример: х777ам 95\n📌 Только русские буквы\n📌 Регион: 2-3 цифры`, replyParams());
            }
            const price = 5000000;
            const existing = await dbGet("SELECT owner_id FROM license_plates WHERE plate = ?", [plate]);
            if (existing) return await message.reply("❌ Номер уже занят!", replyParams());
            if (balance < price) return await message.reply(`❌ Недостаточно средств. Нужно ${formatMoney(price)}$`, replyParams());
            await updateBalance(userId, -price);
            await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [plate, String(userId)]);
            return await message.reply(`✅ Вы купили номер ${plate} за ${formatMoney(price)}$!`, replyParams());
        }

        if (cmdWord === 'надетьномера' || cmdWord === 'put_plate') {
            if (parts.length < 3) return await message.reply("❌ Формат: /надетьномера [машина] [номер]\nПример: /надетьномера BMW m5 f90 х777ам 95", replyParams());
            let plateParts = [];
            const lastWord = parts[parts.length - 1];
            if (/^\d{2,3}$/.test(lastWord)) plateParts = [parts[parts.length - 2], parts[parts.length - 1]];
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
            if (already !== -1) return await message.reply("❌ Номер уже на другой машине.", replyParams());
            const cleanCar = carsArr[carIndex].replace(/\s*\[.*?\]\s*$/, '');
            carsArr[carIndex] = `${cleanCar} [${plate}]`;
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
            return await message.reply(`✅ Номер ${plate} надет на ${cleanCar}!`, replyParams());
        }

        if (cmdWord === 'снятьномера' || cmdWord === 'remove_plate') {
            if (!parts[1]) return await message.reply("❌ Формат: /снятьномера [номер] [регион]", replyParams());
            let plate = parts.slice(1).join(' ');
            const carsArr = JSON.parse(userRow.cars || '[]');
            const carIndex = carsArr.findIndex(c => c.includes(`[${plate}]`));
            if (carIndex === -1) return await message.reply("❌ Нет машины с таким номером.", replyParams());
            const newName = carsArr[carIndex].replace(` [${plate}]`, '');
            carsArr[carIndex] = newName;
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
            return await message.reply(`✅ Номер ${plate} снят с ${newName}!`, replyParams());
        }

        if (cmdWord === 'моиномера' || cmdWord === 'my_plates') {
            const plates = await dbAll("SELECT plate FROM license_plates WHERE owner_id = ?", [String(userId)]);
            if (plates.length === 0) return await message.reply("❌ У вас нет номеров.", replyParams());
            let txt = "🚘 ВАШИ НОМЕРА\n\n";
            for (const p of plates) txt += `▪️ ${p.plate}\n`;
            return await message.reply(txt, replyParams());
        }

        // ===== ДОЛГИ =====
        if (cmdWord === 'датьдолг' || cmdWord === 'give_debt') {
            if (!message.hasReplyMessage && parts.length < 4) return await message.reply("❌ Формат: /датьдолг [дней] [сумма] (ответом) или /датьдолг @ник [дней] [сумма]", replyParams());
            let targetId = null, days = 0, amount = 0;
            if (message.hasReplyMessage) { targetId = message.replyMessage.senderId; days = parseInt(parts[1]); amount = parseAmount(parts[2]); }
            else {
                targetId = await resolveUserFromMessage({ hasReplyMessage: false }, parts[1]);
                days = parseInt(parts[2]); amount = parseAmount(parts[3]);
            }
            if (!targetId || targetId === userId) return await message.reply("❌ Укажите игрока.", replyParams());
            if (isNaN(days) || days < 1 || isNaN(amount) || amount <= 0) return await message.reply("❌ Неверные параметры.", replyParams());
            if (balance < amount) return await message.reply("❌ Недостаточно средств.", replyParams());
            const dueDate = Date.now() + days * 86400000;
            const d = await dbRun("INSERT INTO debts (lender_id, borrower_id, amount, due_date, status) VALUES (?, ?, ?, ?, 'pending')", [String(userId), String(targetId), amount, dueDate]);
            const debtMsg = `🤝 ПРЕДЛОЖЕНИЕ ДОЛГА\n\n👤 Кредитор: ${await getFullName(userId)}\n📅 Срок: ${days} дн.\n💵 Сумма: ${formatMoney(amount)}$`;
            try { await vk.api.messages.send({ peer_id: peerId, message: debtMsg, keyboard: getDebtKb(d.lastID), random_id: 0 }); } catch(e) {}
            return await message.reply(`✅ Предложение отправлено ${await getFullName(targetId)}!`, replyParams());
        }

        if (cmdWord === 'вернутьдолг' || cmdWord === 'return_debt') {
            if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение кредитора: /вернутьдолг [сумма]", replyParams());
            const lenderId = message.replyMessage.senderId;
            const amount = parseAmount(parts[1]);
            if (isNaN(amount) || amount <= 0) return await message.reply("❌ Формат: /вернутьдолг [сумма]", replyParams());
            const debt = await dbGet("SELECT * FROM debts WHERE lender_id = ? AND borrower_id = ? AND status = 'active'", [String(lenderId), String(userId)]);
            if (!debt) return await message.reply("❌ Нет активного долга перед этим игроком!", replyParams());
            if (balance < amount) return await message.reply("❌ Недостаточно средств!", replyParams());
            if (amount > debt.amount) return await message.reply("❌ Нельзя вернуть больше.", replyParams());
            await updateBalance(userId, -amount);
            await updateBalance(lenderId, amount);
            if (amount === debt.amount) {
                await dbRun("UPDATE debts SET status = 'paid' WHERE id = ?", [debt.id]);
                return await message.reply(`✅ Полностью погасили долг перед ${await getFullName(lenderId)}!`, replyParams());
            }
            await dbRun("UPDATE debts SET amount = amount - ? WHERE id = ?", [amount, debt.id]);
            return await message.reply(`✅ Вернули ${formatMoney(amount)}$. Остаток: ${formatMoney(debt.amount - amount)}$`, replyParams());
        }

        if (cmdWord === 'моидолги' || cmdWord === 'mydebts' || cmdWord === 'мойдолг' || cmdWord === 'my_debts') {
            const debts = await dbAll("SELECT * FROM debts WHERE borrower_id = ? AND status = 'active'", [String(userId)]);
            if (debts.length === 0) return await message.reply("✅ У вас нет активных долгов.", replyParams());
            let txt = "💳 ВАШИ ДОЛГИ\n\n";
            for (const d of debts) txt += `▪️ ${await getFullName(d.lender_id)} — ${formatMoney(d.amount)}$ (до ${new Date(d.due_date).toLocaleDateString('ru-RU')})\n`;
            return await message.reply(txt, replyParams());
        }

        if (cmdWord === 'долги' || cmdWord === 'debts') {
            const debts = await dbAll("SELECT * FROM debts WHERE lender_id = ? AND status = 'active'", [String(userId)]);
            if (debts.length === 0) return await message.reply("✅ Вам никто не должен.", replyParams());
            let txt = "💳 ВАМ ДОЛЖНЫ\n\n";
            for (const d of debts) txt += `▪️ ${await getFullName(d.borrower_id)} — ${formatMoney(d.amount)}$ (до ${new Date(d.due_date).toLocaleDateString('ru-RU')})\n`;
            return await message.reply(txt, replyParams());
        }

        if (cmdWord === 'правиладолг' || cmdWord === 'debt_rules') {
            return await message.reply(`📜 ПРАВИЛА ДОЛГОВ\n\n1️⃣ Долг на указанный срок\n2️⃣ Если не вернул — кредитор к владельцу\n3️⃣ Возврат: /вернутьдолг [сумма] (ответом)\n4️⃣ Мои долги: /моидолги\n5️⃣ Кто должен: /долги\n6️⃣ Дать: /датьдолг [дней] [сумма] (ответом)`, replyParams());
        }

        // ===== ДОМА / ГАРАЖИ =====
        if (cmdWord === 'дома') {
            let txt = "🏠 ДОМА\n\n"; let i = 1;
            for (const [key, data] of Object.entries(PROPERTY_DATA)) {
                const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'house'", [data.name]);
                txt += `${i}. ${data.name} — ${formatMoney(data.housePrice)}$ (свободно ${20 - c.c}/20)\n`; i++;
            }
            return await message.reply(txt + "\n💡 /купить дом топ [№] [Локация]\n💡 /sellhome", replyParams());
        }

        if (cmdWord === 'гаражи') {
            let txt = "🏘️ ГАРАЖИ\n\n"; let i = 1;
            for (const [key, data] of Object.entries(PROPERTY_DATA)) {
                const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'garage'", [data.name]);
                txt += `${i}. ${data.name} — ${formatMoney(data.garagePrice)}$ (свободно ${20 - c.c}/20)\n`; i++;
            }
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
            if (countRow.c >= 20) return await message.reply(`❌ В ${locationName} нет свободных ${propTypeStr} (20/20).`, replyParams());
            let selectedLoc = null;
            for (const [key, data] of Object.entries(PROPERTY_DATA)) { if (key.includes(locationName) || data.name.toLowerCase().includes(locationName)) { selectedLoc = { key, ...data }; break; } }
            if (!selectedLoc) return await message.reply("❌ Локация не найдена.", replyParams());
            const price = propType === 'house' ? selectedLoc.housePrice : selectedLoc.garagePrice;
            if (balance < price) return await message.reply(`❌ Нужно ${formatMoney(price)}$`, replyParams());
            await updateBalance(userId, -price);
            await dbRun("INSERT INTO properties (type, location, tier, owner_id) VALUES (?, ?, ?, ?)", [propType, selectedLoc.name, tierNum, String(userId)]);
            // Устанавливаем 30 дней оплаты
            if (propType === 'house') await dbRun("UPDATE users SET home_paid_until = ? WHERE user_id = ?", [Date.now() + 30 * 86400000, String(userId)]);
            else await dbRun("UPDATE users SET garage_paid_until = ? WHERE user_id = ?", [Date.now() + 30 * 86400000, String(userId)]);
            return await message.reply(`✅ Куплен ${propTypeStr} в ${selectedLoc.name} за ${formatMoney(price)}$!\n⏰ Оплачен на 30 дней`, replyParams());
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
            if (buyerId === userId) return await message.reply("❌ Нельзя себе.", replyParams());
            const myProp = await dbGet("SELECT id, location, type FROM properties WHERE owner_id = ? AND type = ? ORDER BY id DESC LIMIT 1", [String(userId), propType]);
            if (!myProp) return await message.reply(`❌ У вас нет ${propTypeStr}.`, replyParams());
            const trade = await dbRun("INSERT INTO trades (seller_id, buyer_id, type, prop_id, price, status) VALUES (?, ?, ?, ?, ?, 'pending')", [String(userId), String(buyerId), propType, myProp.id, price]);
            return await message.reply(`🤝 ПРЕДЛОЖЕНИЕ\n👤 Продавец: ${await getFullName(userId)}\n👤 Покупатель: ${await getFullName(buyerId)}\n🏠 ${propTypeStr} (${myProp.location})\n💰 ${formatMoney(price)}$`, replyParams(getTradeKb(trade.lastID), true));
        }

        if (cmdWord === 'дондом' || cmdWord === 'донгараж') {
            const propType = cmdWord === 'дондом' ? 'house' : 'garage'; const emoji = cmdWord === 'дондом' ? '🏠' : '🏘️'; const typeName = cmdWord === 'дондом' ? 'ДОМОВ' : 'ГАРАЖЕЙ';
            const rows = await dbAll(`SELECT p.id, p.location, p.tier, p.owner_id as user_id FROM properties p WHERE p.type = ? AND p.tier BETWEEN 1 AND 20 ORDER BY p.tier ASC, p.id ASC LIMIT 20`, [propType]);
            if (rows.length === 0) return await message.reply(`${emoji} Нет ${typeName.toLowerCase()} с тирами Т1-Т20.`, replyParams());
            const ownerIds = [...new Set(rows.map(r => r.user_id))]; let ownersInfo = [];
            if (ownerIds.length > 0) { try { ownersInfo = await vk.api.users.get({ user_ids: ownerIds.join(',') }); } catch(e) {} }
            let txt = `${emoji} ТОП 20 ${typeName} (Т1-Т20)\n\n`;
            const emojis = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟","1️⃣1️⃣","1️⃣2️⃣","1️⃣3️⃣","1️⃣4️⃣","1️⃣5️⃣","1️⃣6️⃣","1️⃣7️⃣","1️⃣8️⃣","1️⃣9️⃣","2️⃣0️⃣"];
            for (let i = 0; i < rows.length; i++) {
                const r = rows[i]; const uInfo = ownersInfo.find(u => u.id == r.user_id);
                const ownerName = uInfo ? `[id${uInfo.id}|${uInfo.first_name} ${uInfo.last_name || ''}]` : 'Неизвестно';
                txt += `${emojis[i]} [ID:${r.id}] ${r.location} Т${r.tier} — ${ownerName}\n`;
            }
            return await message.reply(txt, replyParams());
        }

        // ===== ПРОФИЛЬ (без "Назад", только "Мои тачки") =====
        if (cmdWord === 'профиль' || cmdWord === 'profile' || cmdWord === 'баланс' || cmdWord === 'balance') {
            let profileId = userId;
            if (message.hasReplyMessage) profileId = message.replyMessage.senderId;
            else {
                const rest = parts.slice(1).join(' ');
                const idMatch = rest.match(/\[id(\d+)\|/i); const mentionMatch = rest.match(/@([a-zA-Z0-9._]+)/i);
                if (idMatch) profileId = parseInt(idMatch[1]);
                else if (mentionMatch) { try { const res = await vk.api.utils.resolveScreenName({ screen_name: mentionMatch[1] }); if (res.type === 'user') profileId = res.object_id; } catch(e) {} }
            }
            const pUser = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(profileId)]);
            if (!pUser) return await message.reply("❌ Не найден.", replyParams());
            const pBalance = await getBalance(profileId); const pRep = await getReputation(profileId);
            const pIsPremium = pUser.premium_until > Date.now();
            const pRole = (await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(profileId)]))?.role || 'Игрок';
            const houseData = await dbGet("SELECT location, tier FROM properties WHERE owner_id = ? AND type = 'house' LIMIT 1", [String(profileId)]);
            const garageData = await dbGet("SELECT location, tier FROM properties WHERE owner_id = ? AND type = 'garage' LIMIT 1", [String(profileId)]);
            const bizCount = (await dbGet("SELECT COUNT(*) as c FROM businesses WHERE user_id = ?", [String(profileId)]))?.c || 0;
            const premStr = pIsPremium ? `До ${new Date(pUser.premium_until).toLocaleDateString('ru-RU')}` : "Нет";
            const scRow = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(profileId)]);
            const specialCount = scRow ? scRow.count : 0; const winterCount = pUser.winter_cases || 0;
            const pCars = JSON.parse(pUser.cars || '[]');

            const profText = `🎄 ПРОФИЛЬ 🎄\n👤 ${await getFullName(profileId)}\n\n💰 Баланс: ${formatMoney(pBalance)}$\n📱 Тел: ${pUser.sim_card || "Нет"}\n💎 Премиум: ${premStr}\n📊 Реп: ${pRep}\n⭐ Уровень: ${pUser.level} (${pUser.xp}/2000 XP)\n📅 Рег: ${pUser.reg_date || "—"}\n👑 Статус: ${pRole}\n❄️ Зимние кейсы: ${winterCount}\n🌟 Особые кейсы: ${specialCount}\n🚗 Машин: ${pCars.length}/30\n🏢 Бизнесов: ${bizCount}\n🏠 Дом: ${houseData ? houseData.location + ' Т' + houseData.tier : "Нет"}\n🏘️ Гараж: ${garageData ? garageData.location + ' Т' + garageData.tier : "Нет"}\n🏛️ Орг: ${pUser.org || "Нет"}\n🌍 Страна: ${pUser.country || "Нет"}\n🆔 ID: ${profileId}`;

            let attachment = null;
            try { const photoBuffer = await generateProfileImage(profileId); if (photoBuffer) attachment = (await vk.upload.messagePhoto({ source: { value: photoBuffer } })).toString(); } catch(e) {}

            // ТОЛЬКО кнопка "Мои тачки" — без "Назад"!
            const profileKb = Keyboard.builder().inline()
                .callbackButton({ label: '🚗 Мои тачки', payload: { cmd: 'my_cars', author: profileId }, color: Keyboard.PRIMARY_COLOR });

            return await message.reply({ message: profText, attachment: attachment || undefined, keyboard: profileKb.toString(), disable_mentions: 1 });
        }

        // ===== МОИ ТАЧКИ (с "Назад") =====
        if (cmdWord === 'мои тачки' || (cmdWord === 'мои' && parts[1] === 'тачки') || cmdWord === 'ревард' || cmdWord === 'reward') {
            const carsArr = JSON.parse(userRow.cars || '[]');
            const rewardArr = JSON.parse(userRow.reward_cars || '[]');
            if (cmdWord === 'ревард' || cmdWord === 'reward') {
                if (rewardArr.length === 0) return await message.reply("🏆 У вас нет машин в Реварде.", replyParams());
                return await message.reply(`🏆 РЕВАРД (${rewardArr.length}/10):\n\n${rewardArr.map((c,i) => `${i+1}) ${c}`).join('\n')}`, replyParams());
            }
            const backKb = Keyboard.builder().inline().callbackButton({ label: '🔙 Назад в профиль', payload: { cmd: 'profile_back' }, color: Keyboard.SECONDARY_COLOR });
            let txt = `🚗 АВТОПАРК (${carsArr.length}/30)\n\n`;
            if (carsArr.length === 0) txt += "🚫 Нет машин.\n\n💡 /автосалон";
            else txt += carsArr.map((c, i) => `${i+1}) ${c}`).join('\n');
            return await message.reply(txt, replyParams(backKb.toString(), true));
        }

        // ===== КЕЙСЫ =====
        if ((cmdWord === 'мои' && parts[1] === 'кейсы') || cmdWord === 'кейсы' || cmdWord === 'cases') {
            const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(userId)]);
            const specialCount = sc ? sc.count : 0; const winterCount = userRow.winter_cases || 0;
            if (specialCount === 0 && winterCount === 0) return await message.reply("🎒 У вас нет кейсов.", replyParams());
            let txt = "🎒 ВАШИ КЕЙСЫ\n\n";
            if (winterCount > 0) txt += `❄️ Зимний: ${winterCount} шт.\n`;
            if (specialCount > 0) txt += `🌟 Особый: ${specialCount} шт.\n`;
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

        // ===== EVENT / ОТКРЫТЬ =====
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
                    return await message.reply(`🎉 ВСЕ ЗАДАНИЯ ВЫПОЛНЕНЫ!\n\n/открыть кейс зимний`, replyParams());
                }
                return await message.reply(`🎁 /открыть кейс зимний`, replyParams());
            }
            const p1 = Math.min(eventRow.reps_given, 5), p2 = Math.min(currentMsgs, 10), p3 = Math.min(eventRow.game_score, 3);
            return await message.reply(`🎄 ЗИМНИЙ ИВЕНТ\n\n1) Репутация: ${p1}/5 ${"🟩".repeat(p1)+"⬜".repeat(5-p1)}\n2) Сообщения: ${p2}/10 ${"🟩".repeat(Math.floor(p2/2))+"⬜".repeat(5-Math.floor(p2/2))}\n3) /top 3 раза: ${p3}/3 ${"🟩".repeat(p3)+"⬜".repeat(3-p3)}\n\n💡 /открыть кейс зимний`, replyParams());
        }

        if (cmdWord === 'открыть' || cmdWord === 'open') {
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
                if (wCases < amount && (!eventRow || eventRow.completed !== 1)) return await message.reply("❌ Нет Зимнего кейса.", replyParams());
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
                        if (carsArr.length + carsToAdd.length >= 30) rArr.push(prize.val); else carsToAdd.push(prize.val);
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
                return await message.reply(`📦 ЗИМНИЙ КЕЙС\n\nВыпало:\n${results.join('\n')}\n\n🎉`, replyParams());
            }
            if (isSpecial) {
                const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(userId)]);
                if (!sc || sc.count < amount) return await message.reply(`❌ Нет ${amount} особых кейсов.`, replyParams());
                await dbRun("UPDATE special_cases SET count = count - ? WHERE user_id = ?", [amount, String(userId)]);
                let carsArr = JSON.parse(userRow.cars || '[]'), rArr = JSON.parse(userRow.reward_cars || '[]');
                let results = [], addedCount = 0;
                for (let i = 0; i < amount; i++) {
                    const prize = SPECIAL_CASE_CARS[Math.floor(Math.random() * SPECIAL_CASE_CARS.length)];
                    results.push(`${prize.name} (госс ${formatMoney(prize.sell)}$)`);
                    if (carsArr.length + addedCount >= 30) rArr.push(prize.name); else { carsArr.push(prize.name); addedCount++; }
                }
                await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
                if (rArr.length > JSON.parse(userRow.reward_cars || '[]').length) await dbRun("UPDATE users SET reward_cars = ? WHERE user_id = ?", [JSON.stringify(rArr), String(userId)]);
                return await message.reply(`📦 ОСОБЫЙ КЕЙС\n\nВыпало:\n${results.join('\n')}`, replyParams());
            }
        }

        // ===== РЕПУТАЦИЯ =====
        if (cmdWord === 'rep' || cmdWord === 'реп') {
            if (parts.length < 2) return await message.reply("🔔 /rep + /rep - (ответом или @ник)", replyParams());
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
            if (targetId === userId) return await message.reply("❌ Нельзя себе.", replyParams());
            const now = Date.now();
            const repLimit = await dbGet("SELECT last_given FROM rep_limits WHERE user_id = ? AND target_id = ?", [String(userId), String(targetId)]);
            if (repLimit && (now - repLimit.last_given) < 86400000) {
                const timeLeft = 86400000 - (now - repLimit.last_given);
                return await message.reply(`⛔ Уже меняли. Через ${formatTimeLeft(timeLeft)}.`);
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

        // ===== ПРЕМИУМ =====
        if (cmdWord === 'premium' || cmdWord === 'премиум') {
            const invites = userRow.invites || 0;
            if (invites >= 50) {
                const newPrem = (userRow.premium_until > Date.now() ? userRow.premium_until : Date.now()) + 30 * 86400000;
                await dbRun("UPDATE users SET premium_until = ?, invites = invites - 50 WHERE user_id = ?", [newPrem, String(userId)]);
                return await message.reply(`🎉 Вы пригласили 50 человек → Премиум на 30 дней!\nСчётчик сброшен — начинайте заново.`, replyParams());
            }
            let status = isPremium ? `💎 Премиум до ${new Date(userRow.premium_until).toLocaleDateString('ru-RU')}\n\n` : '';
            return await message.reply(`${status}💎 ПРЕМИУМ\n\nПригласи 50 человек → Премиум на 30 дней\n📊 Прогресс: ${invites}/50\n\n🎁 Что даёт:\n• х2 на выигрыши\n• х2 бонусы\n• х2 репутацию\n\n💡 Бесконечно!`, replyParams());
        }

        // ===== СИМ-КАРТЫ =====
        if (cmdWord === 'купитьсим' || cmdWord === 'buy_sim') {
            if (userRow.sim_card) return await message.reply(`❌ Уже есть (${userRow.sim_card}). /слитьсим`, replyParams());
            let n = parts[1];
            if (!n || n.length !== 4 || isNaN(n)) return await message.reply("❌ Формат: /купитьсим [4 цифры]\nПример: /купитьсим 7777", replyParams());
            const existing = await dbGet("SELECT owner_id FROM sim_cards WHERE number = ?", [n]);
            if (existing) return await message.reply(`❌ Номер ${n} занят!`, replyParams());
            await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [n, String(userId)]);
            await dbRun("UPDATE users SET sim_card = ? WHERE user_id = ?", [n, String(userId)]);
            return await message.reply(`📱 Сим-карта куплена!\nНомер: ${n}`, replyParams());
        }

        if (cmdWord === 'слитьсим' || cmdWord === 'sell_sim') {
            if (!userRow.sim_card) return await message.reply("❌ Нет сим-карты.", replyParams());
            await dbRun("DELETE FROM sim_cards WHERE number = ?", [userRow.sim_card]);
            await dbRun("UPDATE users SET sim_card = NULL WHERE user_id = ?", [String(userId)]);
            await updateBalance(userId, 10000);
            return await message.reply(`📱 Сим-карта слита за 10,000$!`, replyParams());
        }

        // ===== ОРГАНИЗАЦИИ / СТРАНЫ =====
        if (cmdWord === 'организации' || cmdWord === 'orgs') {
            const orgs = await dbAll("SELECT o.name, o.max_slots, (SELECT COUNT(*) FROM users WHERE org = o.name) as current_members FROM orgs o");
            let txt = "🏛️ ОРГАНИЗАЦИИ\n\n";
            for (const o of orgs) txt += `▪️ ${o.name} [${o.current_members}/${o.max_slots}]\n`;
            return await message.reply(txt + "\nВступить: /вступить [название]", replyParams());
        }

        if (cmdWord === 'страны' || cmdWord === 'страна' || cmdWord === 'countries') {
            const countries = await dbAll("SELECT name FROM countries");
            let txt = "🌍 СТРАНЫ\n\n";
            for (const c of countries) txt += `▪️ ${c.name}\n`;
            return await message.reply(txt + "\nВступить: /вступить [название]", replyParams());
        }

        if (cmdWord === 'вступить') {
            let name = parts.slice(1).join(' ').trim();
            if (!name) return await message.reply("❌ Формат: /вступить [название]", replyParams());
            if (name.toLowerCase().startsWith('страна ')) name = name.slice(7).trim();
            if (name.toLowerCase().startsWith('организация ')) name = name.slice(12).trim();
            const orgs = await dbAll("SELECT * FROM orgs");
            const countries = await dbAll("SELECT * FROM countries");
            const org = orgs.find(o => o.name.toLowerCase() === name.toLowerCase());
            const country = countries.find(c => c.name.toLowerCase() === name.toLowerCase());
            if (!org && !country) return await message.reply("❌ Не найдено.", replyParams());
            if (org) {
                if (userRow.org) return await message.reply("❌ Уже в орг.", replyParams());
                const currentMembers = await dbGet("SELECT COUNT(*) as c FROM users WHERE org = ?", [org.name]);
                if (currentMembers.c >= org.max_slots) return await message.reply("❌ Мест нет.", replyParams());
                await dbRun("UPDATE users SET org = ? WHERE user_id = ?", [org.name, String(userId)]);
                return await message.reply(`✅ Вступили в ${org.name}!`, replyParams());
            }
            if (country) {
                if (userRow.country) return await message.reply("❌ Уже в стране.", replyParams());
                await dbRun("UPDATE users SET country = ? WHERE user_id = ?", [country.name, String(userId)]);
                return await message.reply(`✅ Вступили в ${country.name}!`, replyParams());
            }
        }

        if (cmdWord === 'покинуть') {
            if (parts.length < 2) return await message.reply("❌ /покинуть страна | /покинуть организация", replyParams());
            const target = parts[1].toLowerCase();
            if (target === 'страна') {
                if (!userRow.country) return await message.reply("❌ Не в стране.", replyParams());
                await dbRun("UPDATE users SET country = NULL WHERE user_id = ?", [String(userId)]);
                return await message.reply("✅ Покинули страну!", replyParams());
            }
            if (target === 'организация') {
                if (!userRow.org) return await message.reply("❌ Не в организации.", replyParams());
                await dbRun("UPDATE users SET org = NULL WHERE user_id = ?", [String(userId)]);
                return await message.reply("✅ Покинули организацию!", replyParams());
            }
            return await message.reply("❌ /покинуть страна | /покинуть организация", replyParams());
        }

        // ===== ЖАЛОБА =====
        if (cmdWord === 'жалоба') {
            if (!message.hasReplyMessage) return await message.reply("❌ Ответьте на сообщение: /жалоба [причина]", replyParams());
            const targetId = message.replyMessage.senderId;
            const reason = parts.slice(1).join(' ') || "Причина не указана";
            const content = message.replyMessage.text || "Без текста";
            if (targetId === userId) return await message.reply("❌ Нельзя на себя.", replyParams());
            if (targetId < 0) return await message.reply("❌ Нельзя на бота.", replyParams());
            const pendingComp = await dbGet("SELECT id FROM complaints WHERE reporter_id = ? AND status IN ('pending','in_progress')", [String(userId)]);
            if (pendingComp && userId !== ADMIN_ID) return await message.reply("Вы не можете использовать команду репорт так часто! Ожидайте ответа.", replyParams());
            const c = await dbRun("INSERT INTO complaints (reporter_id, target_id, reason, chat_id, msg_id, content) VALUES (?, ?, ?, ?, ?, ?)", [String(userId), String(targetId), reason, String(peerId), message.replyMessage.id, content]);
            const compId = c.lastID;
            const compKb = getComplaintKb(compId);
            const staff = await dbAll("SELECT user_id FROM staff WHERE role IN ('Модератор','Администратор','Разработчик')");
            const targets = [ADMIN_ID, ...staff.map(s => s.user_id)];
            const compText = `📩 ЖАЛОБА №${compId}\n\n👤 От: ${await getFullName(userId)}\n🚫 На: ${await getFullName(targetId)}\n📌 ${reason}\n💬 «${content}»`;
            for (const t of targets) { try { await vk.api.messages.send({ peer_id: t, message: compText, keyboard: compKb.toString(), random_id: 0 }); } catch(e) {} }
            return await message.reply(`✅ Жалоба №${compId} принята.`, replyParams());
        }

        // ===== /report =====
        if (cmdWord === 'report') {
            const reportText = parts.slice(1).join(' ');
            if (!reportText) return await message.reply(`📩 Формат: /report [текст]\nПример: /report Админ выдал неверный бан`, replyParams());
            if (userId !== ADMIN_ID) {
                const pendingRep = await dbGet("SELECT id FROM reports WHERE reporter_id = ? AND status = 'pending'", [String(userId)]);
                if (pendingRep) return await message.reply("Вы не можете использовать команду репорт так часто! Ожидайте ответа.", replyParams());
            }
            await dbRun("INSERT INTO reports (reporter_id, text, chat_id) VALUES (?, ?, ?)", [String(userId), reportText, String(peerId)]);
            const r = await dbGet("SELECT id FROM reports WHERE reporter_id = ? ORDER BY id DESC LIMIT 1", [String(userId)]);
            const adminKb = getAdminReportKb(r.id);
            const devs = await dbAll("SELECT user_id FROM staff WHERE role = 'Разработчик'");
            const targets = [ADMIN_ID, ...devs.map(d => d.user_id)];
            for (const t of targets) { try { await vk.api.messages.send({ peer_id: t, message: `📩 НОВЫЙ РЕПОРТ #${r.id}\nОт: ${await getFullName(userId)}\nЧат: ${peerId}\n\n${reportText}`, keyboard: adminKb.toString(), random_id: 0 }); } catch(e) {} }
            return await message.reply(`✅ Репорт #${r.id} отправлен.`, replyParams());
        }

        // ===== ПРОМОКОДЫ =====
        if (cmdWord === 'промолист') {
            const rows = await dbAll("SELECT code, amount, limit_count, used_by FROM promos");
            if (rows.length === 0) return await message.reply("❌ Нет промокодов.", replyParams());
            let txt = "🎁 ПРОМОКОДЫ\n\n";
            for (const r of rows) { const usedCount = r.used_by ? r.used_by.split(",").length : 0; txt += `▪️ \`${r.code}\` — ${formatMoney(r.amount)}$ (${usedCount}/${r.limit_count})\n`; }
            return await message.reply(txt, replyParams());
        }

        if (cmdWord === 'promo') {
            if (parts.length === 2) {
                try { const isMember = await vk.api.groups.isMember({ group_id: GROUP_ID, user_id: userId }); if (isMember !== 1) { const subKb = Keyboard.builder().inline().urlButton({ label: '📢 Подписаться', url: `https://vk.com/public${GROUP_ID}` }); return await message.reply("⚠️ Только подписчикам!", replyParams(subKb.toString(), true)); } } catch (e) {}
                const row = await dbGet("SELECT amount, limit_count, used_by FROM promos WHERE code = ?", [parts[1]]);
                if (!row) return await message.reply("❌ Не существует.", replyParams());
                const usedBy = row.used_by ? row.used_by.split(",") : [];
                if (usedBy.length >= row.limit_count) { await dbRun("DELETE FROM promos WHERE code = ?", [parts[1]]); return await message.reply("❌ Не действителен.", replyParams()); }
                if (usedBy.includes(String(userId))) return await message.reply("❌ Уже активирован.", replyParams());
                usedBy.push(String(userId)); await updateBalance(userId, row.amount);
                if (usedBy.length >= row.limit_count) { await dbRun("DELETE FROM promos WHERE code = ?", [parts[1]]); return await message.reply(`✅ +${row.amount}$\n⚠️ Промокод исчерпан.`, replyParams()); }
                await dbRun("UPDATE promos SET used_by = ? WHERE code = ?", [usedBy.join(","), parts[1]]);
                return await message.reply(`✅ +${row.amount}$\nОсталось: ${row.limit_count - usedBy.length}`, replyParams());
            }
            return await message.reply("❌ /promo [код]", replyParams());
        }

        if (cmdWord === 'ping' || cmdWord === 'пинг') {
            const start = Date.now();
            try { await vk.api.users.get({ user_ids: userId }); } catch (e) {}
            return await message.reply(`🏓 Понг: ${Date.now() - start} мс`, replyParams());
        }

        if (cmdWord === 'работа' || cmdWord === 'work') return await message.reply("💼 Выберите работу:", replyParams(getWorkKb(), true));

        // ==================== АДМИН-КОМАНДЫ ====================
        if (isOwnerOrDev || isAdminRole || isModerator) {
            if (cmdWord === 'setadmin') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец/разработчик.", replyParams());
                if (!message.hasReplyMessage && parts.length < 2) {
                    return await message.reply(`👑 ВЫДАЧА РОЛИ\n\n📌 Формат:\n/setadmin @vk\n\n📌 Пример: /setadmin @Mokhma.volk`, replyParams());
                }
                adminStates.set(userId, 'setadmin_wait');
                return await message.reply("Укажите пользователя:", replyParams());
            }
            if (cmdWord === 'deladmin') {
                if (userId !== ADMIN_ID) return await message.reply("❌ Только владелец.", replyParams());
                if (!message.hasReplyMessage && parts.length < 2) return await message.reply(`👑 СНЯТИЕ РОЛИ\n\n📌 Формат:\n/deladmin @vk\n\n📌 Пример: /deladmin @Mokhma.volk`, replyParams());
                const { targetId } = await getTargetAndReason(message, 'deladmin');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("DELETE FROM staff WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ С ${await getFullName(targetId)} снята роль.`, replyParams());
            }
            if (cmdWord === 'staff') {
                const staff = await dbAll("SELECT user_id, role FROM staff");
                let txt = `👑 ПЕРСОНАЛ\n\n💎 [id${ADMIN_ID}|Владелец] (Владелец)\n`;
                for (const s of staff) txt += `🔹 ${await getFullName(s.user_id)} (${s.role})\n`;
                return await message.reply(txt, replyParams());
            }
            if (cmdWord === 'pay') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец/разработчик.", replyParams());
                if (!message.hasReplyMessage && parts.length < 3) return await message.reply(`💰 ВЫДАЧА ДЕНЕГ\n\n📌 Формат:\n/pay [сумма] @vk\n/pay [сумма] all`, replyParams());
                const amount = parseAmount(parts[1]);
                if (!amount || amount <= 0) return await message.reply("❌ Укажите сумму.", replyParams());
                const targetQuery = parts.slice(2).join(' ').trim().toLowerCase();
                if (targetQuery === 'all' || targetQuery === 'все' || targetQuery === 'всем') {
                    await dbRun("UPDATE users SET balance = balance + ?", [amount]);
                    return await message.reply(`💰 Выдано всем по ${formatMoney(amount)}$!`, replyParams());
                }
                let targetId = message.hasReplyMessage ? message.replyMessage.senderId : null;
                if (!targetId && targetQuery) targetId = await resolveUserFromMessage({ hasReplyMessage: false }, targetQuery);
                if (!targetId) return await message.reply("⚠️ Укажите пользователя или all.", replyParams());
                await updateBalance(targetId, amount);
                return await message.reply(`💰 Выдано ${formatMoney(amount)}$ — ${await getFullName(targetId)}!`, replyParams());
            }
            if (cmdWord === 'кейс' || cmdWord === 'case') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец/разработчик.", replyParams());
                const caseType = parts[1] ? parts[1].toLowerCase() : '';
                const amount = parseInt(parts[2]) || 1;
                const targetQuery = parts.slice(3).join(' ').trim().toLowerCase();
                if (!caseType || (caseType !== 'зимний' && caseType !== 'особый')) {
                    return await message.reply(`📦 ВЫДАЧА КЕЙСОВ\n\n📌 Формат:\n/кейс [зимний/особый] [кол-во] @vk\n/кейс [зимний/особый] [кол-во] all\n\n📌 Пример:\n/кейс зимний 5 @Mokhma.volk\n/кейс особый 3 all`, replyParams());
                }
                const isAll = targetQuery === 'all' || targetQuery === 'все' || targetQuery === 'всем';
                if (isAll) {
                    const users = await dbAll("SELECT user_id FROM users WHERE user_id NOT IN (SELECT user_id FROM blacklist)");
                    for (const u of users) {
                        if (caseType === 'зимний') await dbRun("UPDATE users SET winter_cases = COALESCE(winter_cases, 0) + ? WHERE user_id = ?", [amount, u.user_id]);
                        else { const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [u.user_id]); await dbRun("REPLACE INTO special_cases (user_id, count) VALUES (?, ?)", [u.user_id, (sc ? sc.count : 0) + amount]); }
                    }
                    return await message.reply(`✅ Всем выдано по ${amount} ${caseType} кейс(ов)!`, replyParams());
                }
                let targetId = null;
                if (message.hasReplyMessage) targetId = message.replyMessage.senderId;
                else if (targetQuery) targetId = await resolveUserFromMessage({ hasReplyMessage: false }, targetQuery);
                if (!targetId) return await message.reply("⚠️ Укажите пользователя или all.", replyParams());
                if (caseType === 'зимний') await dbRun("UPDATE users SET winter_cases = COALESCE(winter_cases, 0) + ? WHERE user_id = ?", [amount, String(targetId)]);
                else { const sc = await dbGet("SELECT count FROM special_cases WHERE user_id = ?", [String(targetId)]); await dbRun("REPLACE INTO special_cases (user_id, count) VALUES (?, ?)", [String(targetId), (sc ? sc.count : 0) + amount]); }
                return await message.reply(`✅ ${await getFullName(targetId)} выдано ${amount} ${caseType} кейс(ов)!`, replyParams());
            }
            if (cmdWord === 'сбрось' || cmdWord === 'reset_all') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец/разработчик.", replyParams());
                const target = parts[1] ? parts[1].toLowerCase() : '';
                if (target !== 'all' && target !== 'все') return await message.reply(`❌ Формат: /сбрось all\n⚠️ Сбрасывает ВСЕХ игроков!`, replyParams());
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, cars = '[]', reward_cars = '[]', sim_card = NULL, winter_cases = 0, bonus_streak = 0, bonus_count = 0, premium_until = 0, invites = 0");
                await dbRun("DELETE FROM businesses");
                await dbRun("DELETE FROM properties");
                await dbRun("DELETE FROM license_plates");
                await dbRun("DELETE FROM special_cases");
                await dbRun("DELETE FROM sim_cards");
                await dbRun("DELETE FROM chat_messages");
                await dbRun("DELETE FROM debts");
                await dbRun("DELETE FROM rep_limits");
                return await message.reply(`💥 ПОЛНЫЙ СБРОС ВСЕХ ВЫПОЛНЕН!`, replyParams());
            }
            if (cmdWord === 'обнулить' || cmdWord === 'wipe') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец/разработчик.", replyParams());
                if (!message.hasReplyMessage && parts.length < 2) return await message.reply(`💥 ОБНУЛИТЬ ИГРОКА\n\n📌 Формат: /обнулить @vk\n\n📌 Обнуляет ВСЁ: баланс, репутацию, машины, бизнесы, дома, номера, кейсы, топ`, replyParams());
                const targetQuery = parts.slice(1).join(' ').trim().toLowerCase();
                if (targetQuery === 'all') return await message.reply("❌ /сбрось all", replyParams());
                const { targetId } = await getTargetAndReason(message, 'обнулить');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                // Владелец может обнулить даже себя!
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, cars = '[]', reward_cars = '[]', sim_card = NULL, winter_cases = 0, bonus_streak = 0 WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM businesses WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM properties WHERE owner_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM license_plates WHERE owner_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM special_cases WHERE user_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM sim_cards WHERE owner_id = ?", [String(targetId)]);
                await dbRun("DELETE FROM chat_messages WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`💥 ${await getFullName(targetId)} полностью обнулён!`, replyParams());
            }
            if (cmdWord === 'minus' || cmdWord === 'минус') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец/разработчик.", replyParams());
                if (parts.length < 3 && !message.hasReplyMessage) return await message.reply(`💰 МИНУС\n\n📌 Формат: /minus @vk [что]\n\n📌 Что: репутация, номера, кейсы, бизнес, дом, гараж, машины, сим, всё\n\n📌 Пример: /minus @Mokhma.volk репутация`, replyParams());
                const { targetId } = await getTargetAndReason(message, 'minus');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                // Владелец может минусовать даже себя!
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
                    done.push("всё");
                } else return await message.reply(`❌ Неизвестное: "${what}"`, replyParams());
                return await message.reply(`✅ У ${await getFullName(targetId)} обнулено: ${done.join(', ')}`, replyParams());
            }
            if (cmdWord === 'tr') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец/разработчик.", replyParams());
                if (parts[1] !== 'реп') return await message.reply("❌ /tr реп @ник [кол-во]", replyParams());
                const { targetId } = await getTargetAndReason(message, 'tr реп');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                const amount = parseInt(parts.find(p => !isNaN(parseInt(p)) || p.startsWith('-') || p.startsWith('+')));
                if (isNaN(amount)) return await message.reply("❌ Укажите кол-во.", replyParams());
                await updateReputation(targetId, amount);
                return await message.reply(`✅ Выдано ${amount} реп — ${await getFullName(targetId)}. Теперь: ${await getReputation(targetId)}`, replyParams());
            }
            if (cmdWord === 'prem') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец.", replyParams());
                const targetQuery = parts[1]; const days = parseInt(parts[2]);
                if (!targetQuery || isNaN(days)) return await message.reply("❌ /prem @ник [дней] | /prem all [дней]", replyParams());
                if (targetQuery.toLowerCase() === 'all' || targetQuery.toLowerCase() === 'все') {
                    await dbRun("UPDATE users SET premium_until = premium_until + ? WHERE user_id NOT IN (SELECT user_id FROM blacklist)", [days * 86400000]);
                    return await message.reply(`✅ Всем Премиум на ${days} дн.!`, replyParams());
                }
                const targetId = await resolveUserFromMessage({ hasReplyMessage: false }, parts.slice(1).join(' '));
                if (!targetId) return await message.reply("❌ Не найден.", replyParams());
                const pUser = await dbGet("SELECT premium_until FROM users WHERE user_id = ?", [String(targetId)]);
                const baseTime = (pUser && pUser.premium_until > Date.now()) ? pUser.premium_until : Date.now();
                await dbRun("UPDATE users SET premium_until = ? WHERE user_id = ?", [baseTime + days * 86400000, String(targetId)]);
                return await message.reply(`✅ ${await getFullName(targetId)} — Премиум ${days} дн.!`, replyParams());
            }
            if (cmdWord === 'поздравить' || cmdWord === 'congrats') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец.", replyParams());
                const theme = parts[1] ? parts[1].toLowerCase() : 'зима';
                if (theme !== 'зима' && theme !== 'нг') return await message.reply("❌ /поздравить зима all", replyParams());
                const textToSend = theme === 'зима' ? "🌨️ Поздравляем с зимой! 🎄" : "🎄 С наступающим Новым Годом! ✨";
                const target = parts[2] ? parts[2].toLowerCase() : 'all';
                if (target === 'all' || target === 'все') {
                    const users = await dbAll("SELECT user_id FROM users WHERE user_id NOT IN (SELECT user_id FROM blacklist)");
                    for (const u of users) { try { await vk.api.messages.send({ peer_id: u.user_id, message: textToSend, random_id: 0 }); } catch(e) {} }
                    return await message.reply("✅ Отправлено всем!", replyParams());
                }
            }
            if (cmdWord === 'kickb') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец.", replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
                try {
                    await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: -GROUP_ID, group_id: GROUP_ID });
                    return await message.reply(`✅ Бот исключён.`, replyParams());
                } catch(e) { return await message.reply(`⚠️ ${e.message}`, replyParams()); }
            }
            if (cmdWord === 'снятьпред') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'снятьпред');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("DELETE FROM warnings WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ С ${await getFullName(targetId)} сняты предупреждения.`, replyParams());
            }
            if (cmdWord === 'объявление' || cmdWord === 'announce' || cmdWord === 'объявления' || cmdWord === 'объявлений') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец.", replyParams());
                const txt = text.replace(/^\/?(объявление|объявления|объявлений|announce)\s*/i, '').trim();
                const attachments = message.attachments && message.attachments.length > 0 ? message.attachments.map(a => a.toString()).join(',') : null;
                if (!txt && !attachments) return await message.reply("❌ Введите текст или прикрепите фото.", replyParams());
                const allUsers = await dbAll("SELECT user_id FROM users");
                const allChats = await dbAll("SELECT DISTINCT peer_id FROM chat_messages WHERE peer_id > 2000000000");
                let sentCount = 0;
                for (const u of allUsers) {
                    try { await vk.api.messages.send({ peer_id: u.user_id, message: txt ? `📢 ОБЪЯВЛЕНИЕ:\n${txt}` : '📢 ОБЪЯВЛЕНИЕ', attachment: attachments || undefined, random_id: Math.floor(Math.random() * 1000000000) }); sentCount++; } catch(e) {}
                }
                for (const c of allChats) {
                    try { await vk.api.messages.send({ peer_id: c.peer_id, message: txt ? `📢 ОБЪЯВЛЕНИЕ:\n${txt}` : '📢 ОБЪЯВЛЕНИЕ', attachment: attachments || undefined, random_id: Math.floor(Math.random() * 1000000000) }); sentCount++; } catch(e) {}
                }
                return await message.reply(`✅ Доставлено: ${sentCount}`, replyParams());
            }
            if (cmdWord === 'pr') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'pr');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                const bal = await getBalance(targetId);
                return await message.reply(`💳 У ${await getFullName(targetId)}: ${formatShortMoney(bal)}$`, replyParams());
            }
            if (cmdWord === 'заморозить' || cmdWord === 'freeze') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец.", replyParams());
                const { targetId } = await getTargetAndReason(message, cmdWord);
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("REPLACE INTO frozen (user_id) VALUES (?)", [String(targetId)]);
                return await message.reply(`✅ ${await getFullName(targetId)} заморожен.`, replyParams());
            }
            if (cmdWord === 'разморозить' || cmdWord === 'unfreeze') {
                if (!isOwnerOrDev) return await message.reply("❌ Только владелец.", replyParams());
                const { targetId } = await getTargetAndReason(message, cmdWord);
                if (!targetId) return await message.reply("⚠️ Укажите пользователя.", replyParams());
                await dbRun("DELETE FROM frozen WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`✅ ${await getFullName(targetId)} разморожен.`, replyParams());
            }
            if (cmdWord === 'unmute' || cmdWord === 'размут') {
                if (!isOwnerOrDev && !isAdminRole) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /unmute @VK", replyParams());
                const { targetId } = await getTargetAndReason(message, cmdWord);
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                await dbRun("DELETE FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (isRealChat) { try { await vk.api.messages.changeConversationMemberRestrictions({ group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'none', for: 0 }); } catch(e) {} }
                return await message.reply(`✅ С ${await getFullName(targetId)} снят мут.`, replyParams());
            }
            if (cmdWord === 'unban' || cmdWord === 'разбан') {
                if (!isOwnerOrDev && !isAdminRole) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /unban @VK", replyParams());
                const { targetId } = await getTargetAndReason(message, cmdWord);
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                let removed = false;
                const eg = await dbGet("SELECT user_id FROM blacklist WHERE user_id = ?", [String(targetId)]);
                if (eg && isOwnerOrDev) { await dbRun("DELETE FROM blacklist WHERE user_id = ?", [String(targetId)]); removed = true; }
                if (isRealChat) { const ec = await dbGet("SELECT user_id FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]); if (ec) { await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]); removed = true; } }
                if (!removed) return await message.reply("❌ Не в бан-листе.", replyParams());
                return await message.reply(`✅ Разбанен ${await getFullName(targetId)}.`, replyParams());
            }
            if (cmdWord === 'mute' || cmdWord === 'мут') {
                if (!isOwnerOrDev && !isAdminRole && !isModerator) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /mute @VK [мин] [причина]", replyParams());
                let targetId = null; let args = message.text.split(' ').slice(1);
                if (message.hasReplyMessage) targetId = message.replyMessage.senderId;
                else { targetId = await getTargetAndReason(message, 'mute').then(r => r.targetId); args.shift(); }
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя.", replyParams());
                let m = 10; let reason = "Причина не указана";
                if (args.length > 0) {
                    for (let i = 0; i < args.length; i++) { const t = parseInt(args[i]); if (!isNaN(t) && t > 0) { m = t; args.splice(i, 1); break; } }
                    if (args.length > 0) reason = args.join(' ');
                }
                const em = await dbGet("SELECT mute_until FROM mutes WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (em && Date.now() < em.mute_until) return await message.reply("❌ Уже замучен.", replyParams());
                const mu = Date.now() + m * 60000;
                await dbRun("REPLACE INTO mutes (user_id, peer_id, mute_until, reason) VALUES (?, ?, ?, ?)", [String(targetId), String(peerId), mu, reason]);
                if (isRealChat) { try { await vk.api.messages.changeConversationMemberRestrictions({ group_id: GROUP_ID, peer_id: peerId, member_id: targetId, action: 'ro', for: m * 60 }); } catch(e) {} }
                return await message.reply(`🚫 ${await getFullName(targetId)} — мут ${m} мин.\n📌 ${reason}`, replyParams());
            }
            if (cmdWord === 'бан' || cmdWord === 'ban') {
                if (!isOwnerOrDev && !isAdminRole && !isModerator) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /ban @VK Причина", replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
                const { targetId, reason } = await getTargetAndReason(message, cmdWord === 'бан' ? 'бан' : 'ban');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя.", replyParams());
                const eb = await dbGet("SELECT reason FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(targetId), String(peerId)]);
                if (eb) return await message.reply("❌ Уже забанен.", replyParams());
                await dbRun("REPLACE INTO chat_bans (user_id, peer_id, reason, until) VALUES (?, ?, ?, 0)", [String(targetId), String(peerId), reason]);
                let kicked = false;
                for (let i = 0; i < 5; i++) {
                    try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); kicked = true; break; }
                    catch(e) { await new Promise(r => setTimeout(r, 1000)); }
                }
                if (kicked) {
                    try { await vk.api.messages.send({ peer_id: peerId, message: `🚫 ${await getFullName(targetId)} забанен.\nПричина: ${reason}`, random_id: 0, disable_mentions: 1 }); } catch(e) {}
                    return await message.reply(`✅ Забанен и исключён!`, replyParams());
                }
                return await message.reply(`⚠️ Не удалось кикнуть. Запись в базе создана.`, replyParams());
            }
            if (cmdWord === 'kick') {
                if (!isOwnerOrDev && !isAdminRole && !isModerator) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 1 && !message.hasReplyMessage) return await message.reply("🔔 /kick @VK Причина", replyParams());
                const { targetId, reason } = await getTargetAndReason(message, 'kick');
                if (!targetId) return await message.reply("⚠️ Не найден.", replyParams());
                if (targetId === ADMIN_ID) return await message.reply("❌ Нельзя.", replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
                try { await vk.api.messages.removeChatUser({ chat_id: peerId - 2000000000, user_id: targetId, group_id: GROUP_ID }); return await message.reply(`${await getFullName(message.senderId)} исключил ${await getFullName(targetId)}.`, replyParams()); }
                catch (e) { return await message.reply(`⚠️ Не в беседе.`, replyParams()); }
            }
            if (cmdWord === 'logs') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const { targetId } = await getTargetAndReason(message, 'logs');
                if (!targetId) return await message.reply("⚠️ /logs @vk", replyParams());
                const uinfo = await dbGet("SELECT * FROM users WHERE user_id = ?", [String(targetId)]);
                const chatStats = await dbGet("SELECT count FROM chat_messages WHERE peer_id = ? AND user_id = ?", [String(peerId), String(targetId)]);
                let logText = `📋 Логи [id${targetId}|Игрок]:\nБаланс: ${uinfo ? uinfo.balance : 0}\nРепутация: ${uinfo ? uinfo.reputation : 0}\nСообщений: ${chatStats ? chatStats.count : 0}\nДата рег: ${uinfo ? uinfo.reg_date : '—'}\n`;
                const fn = `logs_${targetId}_${Date.now()}.txt`; const fp = path.join(DATA_DIR, fn);
                fs.writeFileSync(fp, logText);
                try {
                    const doc = await vk.upload.messageDocument({ peer_id: ADMIN_ID, source: { value: fs.createReadStream(fp) } });
                    await vk.api.messages.send({ peer_id: ADMIN_ID, message: `Логи [id${targetId}|Игрок]:`, attachment: doc.toString(), random_id: 0 });
                    fs.unlinkSync(fp);
                    return await message.reply("✅ Логи отправлены.", replyParams());
                } catch(e) { return await message.reply("❌ Ошибка.", replyParams()); }
            }
            if (cmdWord === 'banlist') {
                if (!isOwnerOrDev && !isAdminRole) return await message.reply("❌ Нет прав.", replyParams());
                if (!isRealChat) return await message.reply("❌ Только в беседе.", replyParams());
                const bans = await dbAll("SELECT user_id, reason FROM chat_bans WHERE peer_id = ?", [String(peerId)]);
                if (bans.length === 0) return await message.reply("✅ Нет банов.", replyParams());
                let txt = `🚫 БАНЫ\n`;
                for (const b of bans) txt += `▪️ [id${b.user_id}|Игрок] — ${b.reason}\n`;
                return await message.reply(txt, replyParams());
            }
            if (cmdWord === 'чсблист') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                const bans = await dbAll("SELECT user_id, reason, until FROM blacklist");
                if (bans.length === 0) return await message.reply("✅ ЧС пуст.", replyParams());
                let txt = `😈 ЧС БОТА\n`;
                for (const b of bans) { const ts = b.until === 0 ? "Навсегда" : `До ${new Date(b.until).toLocaleDateString()}`; txt += `▪️ [id${b.user_id}|Игрок] — ${b.reason} (${ts})\n`; }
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
                const targetQuery = cleanText.replace('убрать', '').trim().toLowerCase();
                if (targetQuery === 'all' || targetQuery === 'все' || targetQuery === 'всем') {
                    await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, bonus_streak = 0");
                    return await message.reply(`💥 Статы всех обнулены!`, replyParams());
                }
                const { targetId } = await getTargetAndReason(message, 'убрать');
                if (!targetId) return await message.reply("⚠️ Укажите пользователя или 'all'.", replyParams());
                await dbRun("UPDATE users SET balance = 0, reputation = 0, xp = 0, level = 1, bonus_streak = 0 WHERE user_id = ?", [String(targetId)]);
                return await message.reply(`💥 Статы ${await getFullName(targetId)} обнулены.`, replyParams());
            }
            if (cmdWord === 'cc') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                await dbRun("DELETE FROM promos");
                return await message.reply("✅ Промокоды удалены.", replyParams());
            }
            if (cmdWord === 'создать') {
                if (!isOwnerOrDev) return await message.reply("❌ Нет прав.", replyParams());
                if (parts.length === 4) { const amt = parseAmount(parts[2]); const lim = parseAmount(parts[3]); if (amt > 0 && lim > 0) { await dbRun("REPLACE INTO promos (code, amount, limit_count, used_by) VALUES (?, ?, ?, '')", [parts[1], amt, lim]); return await message.reply(`✅ Промокод \`${parts[1]}\` создан!`, replyParams()); } }
                return await message.reply("❌ /создать [код] [сумма] [лимит]", replyParams());
            }
        }

        // ===== AHELP =====
        if (cmdWord === 'ahelp') {
            if (!isOwnerOrDev && !isAdminRole && !isModerator) return await message.reply("❌ Нет прав.", replyParams());
            let txt = `👑 ПАНЕЛЬ АДМИНИСТРАЦИИ\n\n`;
            if (isOwnerOrDev) {
                txt += `💎 ВЛАДЕЛЕЦ/РАЗРАБОТЧИК:\n/setadmin @vk\n/deladmin @vk\n/staff\n/pay [сумма] @vk/all\n/кейс [зимний/особый] [кол-во] @vk/all\n/обнулить @vk\n/сбрось all\n/minus @vk [что]\n/чсб @vk [дней] [причина]\n/разчсб @vk\n/tr реп @vk [кол-во]\n/prem @vk/all [дней]\n/поздравить [зима/нг] all\n/создать [код] [сумма] [лимит]\n/cc\n/объявление [текст]\n/logs @vk\n/чсблист\n/banlist\n/заморозить @vk\n/разморозить @vk\n/убрать @vk/all\n/pr @vk\n\n`;
            }
            if (isOwnerOrDev || isAdminRole) {
                txt += `🔨 АДМИН:\n/ban @vk [причина]\n/unban @vk\n/kick @vk [причина]\n/kickb\n/mute @vk [мин]\n/unmute @vk\n/снятьпред @vk\n\n`;
            }
            if (isModerator) {
                txt += `🛡️ МОДЕРАТОР:\n/ban, /mute, /kick + жалобы\n\n`;
            }
            txt += `⚠️ Модератор и Администратор имеют доступ только к /ban, /mute, /kick + рассмотрению жалоб.`;
            return await message.reply(txt, replyParams());
        }

        // Модератор/Админ — если команда не из их списка
        if ((isModerator || isAdminRole) && !isOwnerOrDev) {
            const allowedMod = ['ban','бан','mute','мут','kick','unban','разбан','unmute','размут','жалоба','report','ahelp','help','помощь','start','начать','профиль','profile','баланс','balance','топ','top'];
            if (!allowedMod.includes(cmdWord)) {
                return await message.reply(`❌ Эта команда недоступна для вашей роли.\n\n📌 Доступно: /ban, /mute, /kick + рассмотрение жалоб`, replyParams());
            }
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

        // Проверка чужих кнопок
        const ownerCmds = ['main_menu','help_start','help_menu','support_start','support_write','support_back','my_cars','profile_back'];
        if (ownerCmds.includes(payload.cmd) && payload.author && String(payload.author) !== String(userId)) {
            return await safeAnswer({ type: 'show_snackbar', text: '❌ Это меню другого игрока!' });
        }

        // ===== АКТИВАЦИЯ =====
        if (payload.cmd === 'activate_bot') {
            if (isLs) {
                await safeAnswer({ type: 'show_snackbar', text: '✅ Бот активирован!' });
                try { await vk.api.messages.edit({ peer_id: peerId, message: "✅ Бот активирован!\n\n🎄 Добро пожаловать в Game Zone!\n📖 /help", conversation_message_id: context.conversationMessageId, keyboard: Keyboard.builder().toString() }); } catch(e) {}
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
            if (!isAdmin && userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Вы не администратор беседы!' });
            if (!botHasRights && userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ У бота нет прав админа!' });
            await safeAnswer({ type: 'show_snackbar', text: '✅ Бот активирован!' });
            try { await vk.api.messages.edit({ peer_id: peerId, message: "✅ Бот активирован!\n\n🎄 Добро пожаловать!\n📖 /help", conversation_message_id: context.conversationMessageId, keyboard: Keyboard.builder().toString() }); } catch(e) {}
            return;
        }

        if (payload.cmd === 'decline_bot') { await safeAnswer({ type: 'show_snackbar', text: '❌ Отменено' }); return; }

        // ===== ГЛАВНОЕ МЕНЮ =====
        if (payload.cmd === 'main_menu') {
            await safeAnswer();
            if (payload.action === 'work') return await vk.api.messages.send({ peer_id: peerId, message: "💼 Выберите работу:", keyboard: getWorkKb(), random_id: 0 });
            if (payload.action === 'profile') {
                const fakeMsg = { id: 0, date: Math.floor(Date.now()/1000), text: '/профиль', senderId: userId, peerId, isChat: !isLs, hasReplyMessage: false, replyMessage: null, attachments: [], isOutbox: false, conversationMessageId: Math.floor(Math.random()*1000000), reply: async (t, p) => { try { await vk.api.messages.send({ peer_id: peerId, message: typeof t === 'string' ? t : t.message, keyboard: p?.keyboard, attachment: t?.attachment, random_id: 0, disable_mentions: 1 }); } catch(e) {} return { id: 0 }; } };
                await messageNewHandler(fakeMsg);
                return;
            }
            if (payload.action === 'top') return await vk.api.messages.send({ peer_id: peerId, message: "Напишите /топ", random_id: 0 });
            if (payload.action === 'help') {
                if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), random_id: 0 });
                else return await vk.api.messages.edit({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), conversation_message_id: context.conversationMessageId });
            }
        }

        // ===== ПРОФИЛЬ НАЗАД =====
        if (payload.cmd === 'profile_back') {
            await safeAnswer();
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "👋 Привет! Выбери действие:", keyboard: mainLsKb.toString(), random_id: 0 });
            return await vk.api.messages.edit({ peer_id: peerId, message: "Главное меню:", keyboard: mainLsKb.toString(), conversation_message_id: context.conversationMessageId });
        }

        // ===== МОИ ТАЧКИ (редактирование профиля) =====
        if (payload.cmd === 'my_cars') {
            await safeAnswer();
            const u = await dbGet("SELECT cars, sim_card FROM users WHERE user_id = ?", [String(userId)]);
            const carsArr = JSON.parse(u?.cars || '[]');
            const backKb = Keyboard.builder().inline()
                .callbackButton({ label: '🔙 Назад в профиль', payload: { cmd: 'profile_back' }, color: Keyboard.SECONDARY_COLOR });
            let txt = `🚗 АВТОПАРК (${carsArr.length}/30)\n👤 ${await getFullName(userId)}\n📱 Номер: ${u?.sim_card || 'Нет'}\n\n`;
            if (carsArr.length === 0) txt += "🚫 У вас нет машин.\n\n💡 /автосалон";
            else txt += carsArr.map((c, i) => `${i+1}) ${c}`).join('\n');
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: backKb.toString(), conversation_message_id: context.conversationMessageId });
        }

        // ===== HELP =====
        if (payload.cmd === 'help_start') {
            await safeAnswer();
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: "📖 Выберите раздел:", keyboard: getHelpKb(), conversation_message_id: context.conversationMessageId });
        }

        if (payload.cmd === 'help_menu') {
            await safeAnswer();
            let msg = "";
            const s = payload.section;
            if (s === 'games') msg = `🎮 ИГРЫ\n\n🪙 /монетка [орел/решка] [ставка]\n📈 /краш [автостоп] [ставка]\n🥤 /стакан [1-3] [ставка]\n🎲 /кубик [1-6] [ставка]\n🎰 /автомат [ставка]\n🃏 /блэкджек [ставка]\n💎 /дрим [1-7] [ставка]\n🎡 /рулетка [цвет/число] [ставка]\n💣 /мины [ставка]\n🎡 /фортуна — раз в день\n\n💰 Мин. ставка: 100$\n💡 «вб» = всё`;
            if (s === 'eco') msg = `💼 ЭКОНОМИКА\n\n💼 /работа — Рыбалка/Такси/Охота\n🏢 /бизнесы — купить бизнес\n💰 /мойбизнес — управление\n🏦 /вывести — забрать доход\n🔥 /слитьбиз — продать\n🎁 /bonus — ежедневный бонус\n💸 /transfer [сумма] (ответом)\n\n🚗 /автосалон — магазин машин\n🤝 /sellmycar [№] [цена] — продать игроку\n💳 /sellcar [название/все] — слить в госс\n\n📱 /купитьсим [4 цифры]\n📱 /слитьсим\n\n🏠 /sellhome — снести дом\n🏘️ /sellgarage — снести гараж`;
            if (s === 'auto') msg = `🚗 АВТОСАЛОН\n\n/автосалон — открыть магазин\n\n🚗 3 класса:\n• Низкий (20к - 1кк)\n• Средний (600к - 4.2кк)\n• Высокий (9.5кк - 30кк)\n\n🛒 Покупка: /купить машина [название]\n💳 Слить в госс: /sellcar [название]\n\n💡 Госс-цена зависит от класса:\n• Низкий: 100к-500к\n• Средний: 800к-2кк\n• Высокий: 5кк-20кк`;
            if (s === 'auction') msg = `🔨 АУКЦИОН\n\n/auction — открыть\n\n📌 Выставить:\n/выставить [тип] [название] [цена]\n📌 Пример:\n/выставить машины BMW M5 F90 5000000\n\n📌 Снять: /снять [название]\n📌 Ставка: /ставка [название] [сумма]\n\n⏱ 1 час на товар\n💰 Комиссия 5%\n\n📖 /правилааукцион — подробно`;
            if (s === 'bank') msg = `🏦 БАНК\n\n/bank — меню банка\n\n💡 Стоимость: 15,000$ / день\n\n🏠 /мойдом — инфо о доме\n🏘️ /мойгараж — инфо о гараже\n\n⚠️ Если не платить 20 дней — слетает в аукцион\n💡 Срок оплаты: 10 / 20 / 30 дней`;
            if (s === 'profile') msg = `👤 ПРОФИЛЬ\n\n👤 /профиль — профиль\n🏆 /топ — топ игроков\n📊 /rep + (ответом) — повысить\n📊 /rep - (ответом) — понизить\n💎 /premium — инфо\n🏓 /ping — пинг\n🆔 /chatid / /id\n🎁 /rewards — награда за подписку\n🚗 /мои тачки — автопарк\n🚘 /моиномера — номера`;
            if (s === 'reports') msg = `📩 ЖАЛОБЫ\n\n/жалоба [причина] (ответом) — жалоба на игрока\n/report [текст] — репорт\n\n⚠️ 1 активный репорт\n⚠️ 3 спам-репорта → бан`;
            if (s === 'org') msg = `🏛️ ОРГАНИЗАЦИИ / СТРАНЫ\n\n🏛️ /организации\n🌍 /страны\n✅ /вступить [название]\n🚪 /покинуть страна\n🚪 /покинуть организация`;
            if (s === 'winter') msg = `❄️ ЗИМНИЙ ИВЕНТ ❄️\n\n🎄 /event — задания\n📦 /открыть кейс зимний\n📦 /открыть кейс особый\n🎒 /мои кейсы\n\n🎁 Призы:\n50кк / 100кк / Prem 7д / 30 реп / 100 лвл / Lada priora / Grant / 50 лвл / 200кк / 20кк`;
            if (s === 'debts') msg = `💳 ДОЛГИ\n\n💵 /датьдолг [дней] [сумма] (ответом)\n💸 /вернутьдолг [сумма] (ответом)\n📋 /моидолги\n📋 /долги\n📜 /правиладолг`;
            if (s === 'plates') msg = `🚘 НОМЕРА\n\n🛒 /купитьномера [номер] [регион]\n📌 /купитьномера х777ам 95\n💰 5.000.000$\n\n🚗 /надетьномера [машина] [номер]\n🔧 /снятьномера [номер]\n📋 /моиномера\n📖 /правиланомера`;
            if (s === 'houses') {
                let txt = `🏠 ДОМА\n\n`;
                for (const [k, d] of Object.entries(PROPERTY_DATA)) {
                    const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'house'", [d.name]);
                    txt += `📍 ${d.name} — ${formatMoney(d.housePrice)}$ (${c.c}/20)\n`;
                }
                msg = txt + `\n💡 /купить дом топ [№] [Локация]\n💡 /sellhome\n💡 /продать дом [сумма] (ответом)\n💡 /мойдом — инфо и оплата`;
            }
            if (s === 'garages') {
                let txt = `🏘️ ГАРАЖИ\n\n`;
                for (const [k, d] of Object.entries(PROPERTY_DATA)) {
                    const c = await dbGet("SELECT COUNT(*) as c FROM properties WHERE location = ? AND type = 'garage'", [d.name]);
                    txt += `📍 ${d.name} — ${formatMoney(d.garagePrice)}$ (${c.c}/20)\n`;
                }
                msg = txt + `\n💡 /купить гараж топ [№] [Локация]\n💡 /sellgarage\n💡 /продать гараж [сумма] (ответом)\n💡 /мойгараж — инфо и оплата`;
            }
            if (s === 'rules') msg = `📜 ПРАВИЛА\n\n📖 /правила — общие правила\n📖 /правилаигра — игры\n📖 /правиларепутация — репутация\n📖 /правилааукцион — аукцион\n📖 /правиладолг — долги\n📖 /правиланомера — номера`;
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: msg, keyboard: getHelpBackKb(), random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: msg, keyboard: getHelpBackKb(), conversation_message_id: context.conversationMessageId });
        }

        // ===== ПОДДЕРЖКА =====
        if (payload.cmd === 'support_start') {
            await safeAnswer();
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "📩 Связь с администрацией\n\nВыберите действие:", keyboard: supportMenuKb.toString(), random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: "📩 Связь с администрацией\n\nВыберите действие:", keyboard: supportMenuKb.toString(), conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'support_write') {
            await safeAnswer(); adminStates.set(userId, 'support_wait');
            return await vk.api.messages.send({ peer_id: peerId, message: "✍️ Напишите вашу проблему одним сообщением.", random_id: 0 });
        }
        if (payload.cmd === 'support_back') {
            await safeAnswer();
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: "👋 Привет! Выбери действие:", keyboard: mainLsKb.toString(), random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: "👋 Привет! Выбери действие:", keyboard: mainLsKb.toString(), conversation_message_id: context.conversationMessageId });
        }

        // ===== ФОРТУНА =====
        if (payload.cmd === 'fortune_spin') {
            const currentTime = Math.floor(Date.now() / 1000);
            const lastUse = (await dbGet("SELECT last_used FROM fortune_cd WHERE user_id = ?", [String(userId)]))?.last_used || 0;
            if (currentTime - lastUse < 86400) {
                const timeLeft = (86400 - (currentTime - lastUse)) * 1000;
                await safeAnswer({ type: 'show_snackbar', text: `⏳ Через ${formatTimeLeft(timeLeft)}` });
                return;
            }
            const bal = await getBalance(userId);
            if (bal < 100) { await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно монеток' }); return; }
            await updateBalance(userId, -100);
            await dbRun("REPLACE INTO fortune_cd (user_id, last_used) VALUES (?, ?)", [String(userId), currentTime]);
            const prize = FORTUNE_PRIZES[Math.floor(Math.random() * FORTUNE_PRIZES.length)];
            let prizeText = '';
            if (prize.type === 'money') { await updateBalance(userId, prize.val); prizeText = `💰 +${formatMoney(prize.val)}$`; }
            else if (prize.type === 'xp') { await addXP(userId, prize.val); prizeText = `⭐ +${prize.val} XP`; }
            else if (prize.type === 'level') { await dbRun("UPDATE users SET level = level + ? WHERE user_id = ?", [prize.val, String(userId)]); prizeText = `📈 +${prize.val} уровней`; }
            await safeAnswer({ type: 'show_snackbar', text: `🎉 ${prizeText}` });
            try { await vk.api.messages.edit({ peer_id: peerId, message: `🎡 ФОРТУНА\n\n🎉 ВЫ ВЫИГРАЛИ:\n\n${prizeText}\n\n💳 Баланс: ${formatMoney(await getBalance(userId))}$\n⏳ Следующая через 24 часа`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            return;
        }

        // ===== ПРОДАЖА МАШИНЫ (Да/Нет) =====
        if (payload.cmd === 'car_sell_yes') {
            const id = parseInt(payload.id); const data = pendingCarSells.get(id);
            if (!data) return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже неактуально' });
            if (data.userId !== userId) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваша сделка' });
            pendingCarSells.delete(id);
            const u = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
            const carsArr = JSON.parse(u?.cars || '[]');
            if (data.carIndex >= carsArr.length) { await safeAnswer({ type: 'show_snackbar', text: '❌ Машина уже продана' }); return; }
            carsArr.splice(data.carIndex, 1);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(carsArr), String(userId)]);
            await updateBalance(userId, data.price);
            await safeAnswer({ type: 'show_snackbar', text: `✅ +${formatMoney(data.price)}$` });
            try { await vk.api.messages.edit({ peer_id: peerId, message: `🚗 МАШИНА ПРОДАНА В ГОСС\n\n🚘 ${data.carName.replace(/\s*\[.*?\]\s*$/, '')}\n💰 +${formatMoney(data.price)}$\n💳 Баланс: ${formatMoney(await getBalance(userId))}$`, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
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
            await safeAnswer();
            const cls = payload.cls;
            const list = cls === 'low' ? CAR_LOW : cls === 'medium' ? CAR_MEDIUM : CAR_HIGH;
            const emoji = cls === 'low' ? '🚗' : cls === 'medium' ? '🚙' : '🏎️';
            const clsName = cls === 'low' ? 'НИЗКИЙ' : cls === 'medium' ? 'СРЕДНИЙ' : 'ВЫСОКИЙ';
            let txt = `${emoji} ${clsName} КЛАСС\n\n`;
            for (let i = 0; i < list.length; i++) {
                const c = list[i];
                txt += `${i+1}) ${c.name} — ${formatMoney(c.price)}$ (${c.speed} км/ч)\n`;
            }
            txt += `\n💡 Купить: /купить машина [название]\n📌 Пример: /купить машина ${list[0].name}`;
            const backKb = getAutoBackKb();
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: backKb, conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'auto_back') {
            await safeAnswer();
            return await vk.api.messages.edit({
                peer_id: peerId,
                message: `🚗 АВТОСАЛОН\n\nВыберите класс 👇`,
                keyboard: getAutoClassKb(),
                conversation_message_id: context.conversationMessageId
            });
        }

        // ===== АУКЦИОН =====
        if (payload.cmd === 'auction_menu') {
            await safeAnswer();
            return await vk.api.messages.edit({
                peer_id: peerId,
                message: `🔨 АУКЦИОН\n\nВыберите раздел 👇\n\n💡 /выставить, /ставка, /снять`,
                keyboard: getAuctionKb(),
                conversation_message_id: context.conversationMessageId
            });
        }
        if (payload.cmd === 'auction_view') {
            await safeAnswer();
            const type = payload.type;
            const typeName = type === 'car' ? '🚗 МАШИНЫ' : type === 'business' ? '🏢 БИЗНЕСЫ' : type === 'sim' ? '📱 СИМ-КАРТЫ' : '🚘 НОМЕРА';
            const items = await dbAll("SELECT * FROM auction_items WHERE status = 'active' AND item_type = ? ORDER BY ends_at ASC", [type]);
            let txt = `${typeName}\n\n`;
            if (items.length === 0) txt += "Пока пусто.\n\n💡 /выставить [тип] [название] [цена]";
            else {
                for (let i = 0; i < items.length; i++) {
                    const it = items[i];
                    const left = Math.max(0, it.ends_at - Date.now());
                    txt += `${i+1}) ${it.item_name}\n💰 ${formatMoney(it.current_price)}$\n⏰ ${formatTimeLeft(left)}\n👤 Продавец: ${await getFullName(it.seller_id)}\n\n`;
                }
                txt += `💡 /ставка [название] [сумма]`;
            }
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: getAuctionBackKb(), conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'auction_my_bids') {
            await safeAnswer();
            const bids = await dbAll("SELECT DISTINCT item_id FROM auction_bids WHERE bidder_id = ? ORDER BY id DESC LIMIT 20", [String(userId)]);
            let txt = `📊 МОИ СТАВКИ\n\n`;
            if (bids.length === 0) txt += "Вы ещё не делали ставок.";
            else {
                for (const b of bids) {
                    const item = await dbGet("SELECT * FROM auction_items WHERE id = ?", [b.item_id]);
                    if (!item || item.status !== 'active') continue;
                    const myBid = await dbGet("SELECT MAX(amount) as m FROM auction_bids WHERE item_id = ? AND bidder_id = ?", [b.item_id, String(userId)]);
                    const win = String(item.current_bidder) === String(userId);
                    txt += `${item.item_name}\n💰 Ваша: ${formatMoney(myBid?.m || 0)}$\n${win ? '✅ Лидируете' : '❌ Перебита'}\n\n`;
                }
            }
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: getAuctionBackKb(), conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'auction_my_items') {
            await safeAnswer();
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
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: getAuctionBackKb(), conversation_message_id: context.conversationMessageId });
        }

        // ===== БИЗНЕСЫ =====
        if (payload.cmd === 'biz_menu') {
            await safeAnswer();
            return await vk.api.messages.edit({
                peer_id: peerId,
                message: `🏢 БИЗНЕСЫ\n\nВыберите тип 👇\n\n💡 /мойбизнес — управление\n💡 /bank — оплатить`,
                keyboard: getBizTypesKb(),
                conversation_message_id: context.conversationMessageId
            });
        }
        if (payload.cmd === 'biz_shop') {
            await safeAnswer();
            const type = payload.type;
            const bt = BUSINESS_TYPES[type];
            if (!bt) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка' });

            if (type === 'ларек') {
                let txt = `🏪 ЛАРЬКИ\n\nЦена: ${formatMoney(bt.price)}$\nДоход: ${formatMoney(bt.incomePerDay)}$/день\nСлотов: 10 в каждой локации\n\nВыберите локацию 👇`;
                return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: getBizLocationsKb('ларек'), conversation_message_id: context.conversationMessageId });
            }

            // Для остальных — показываем счётчик и кнопку "Купить"
            const cnt = await dbGet("SELECT COUNT(*) as c FROM businesses WHERE biz_type = ?", [type]);
            const maxSlots = bt.maxSlotsPerLocation;
            let txt = `${bt.name}\n\n💰 Цена: ${formatMoney(bt.price)}$\n📈 Доход: ${formatMoney(bt.incomePerDay)}$/день\n👥 Слоты: ${cnt.c}/${maxSlots}\n\n`;
            if (cnt.c >= maxSlots) txt += `❌ Мест нет! Все ${maxSlots} слотов заняты.`;
            else txt += `💡 Купить: /купитьбиз ${bt.name}\n📌 Или нажмите кнопку ниже`;

            const kb = Keyboard.builder().inline();
            if (cnt.c < maxSlots) {
                kb.callbackButton({ label: '🛒 Купить', payload: { cmd: 'biz_buy', type, location: null }, color: Keyboard.POSITIVE_COLOR }).row();
            }
            kb.callbackButton({ label: '🔙 Назад', payload: { cmd: 'biz_menu' }, color: Keyboard.SECONDARY_COLOR });
            return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: kb.toString(), conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'biz_buy') {
            await safeAnswer();
            const type = payload.type;
            const location = payload.location || null;
            const bt = BUSINESS_TYPES[type];
            if (!bt) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка' });

            // Проверка слотов
            let cnt;
            if (location) {
                cnt = await dbGet("SELECT COUNT(*) as c FROM businesses WHERE biz_type = ? AND location = ?", [type, location]);
            } else {
                cnt = await dbGet("SELECT COUNT(*) as c FROM businesses WHERE biz_type = ?", [type]);
            }
            if (cnt.c >= bt.maxSlotsPerLocation) {
                await safeAnswer({ type: 'show_snackbar', text: '❌ Мест нет!' });
                return;
            }

            const bal = await getBalance(userId);
            if (bal < bt.price) {
                await safeAnswer({ type: 'show_snackbar', text: `❌ Недостаточно средств (${formatMoney(bt.price)}$)` });
                return;
            }

            await updateBalance(userId, -bt.price);
            const paidUntil = Date.now() + 30 * 86400000;
            await dbRun("INSERT INTO businesses (user_id, biz_type, location, level, balance, last_income, last_withdraw, paid_until, created_at) VALUES (?, ?, ?, 1, 0, ?, 0, ?, ?)",
                [String(userId), type, location || null, Date.now(), paidUntil, Date.now()]);

            await safeAnswer({ type: 'show_snackbar', text: `✅ Куплено!` });
            try {
                await vk.api.messages.edit({
                    peer_id: peerId,
                    message: `🎉 БИЗНЕС КУПЛЕН\n\n${bt.name}${location ? ' (' + location + ')' : ''}\n💰 Оплачено: ${formatMoney(bt.price)}$\n📈 Доход: ${formatMoney(bt.incomePerDay)}$/день\n⏰ Оплачен на 30 дней\n\n💡 /мойбизнес — управление\n💡 /bank — продлить`,
                    keyboard: "",
                    conversation_message_id: context.conversationMessageId
                });
            } catch(e) {}
            return;
        }

        // ===== БАНК =====
        if (payload.cmd === 'bank_menu') {
            await safeAnswer();
            return await vk.api.messages.edit({
                peer_id: peerId,
                message: `🏦 БАНК\n\nВыберите что оплатить 👇\n\n💡 15,000$ / день`,
                keyboard: getBankKb(),
                conversation_message_id: context.conversationMessageId
            });
        }
        if (payload.cmd === 'bank_pay') {
            await safeAnswer();
            const what = payload.what;
            const whatName = what === 'house' ? '🏠 Дом' : what === 'business' ? '🏢 Бизнес' : '🏘️ Гараж';

            // Проверка есть ли что оплачивать
            if (what === 'house') {
                const h = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'house'", [String(userId)]);
                if (!h) { await safeAnswer({ type: 'show_snackbar', text: '❌ Нет дома' }); return; }
            } else if (what === 'garage') {
                const g = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'garage'", [String(userId)]);
                if (!g) { await safeAnswer({ type: 'show_snackbar', text: '❌ Нет гаража' }); return; }
            } else if (what === 'business') {
                const b = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
                if (b.length === 0) { await safeAnswer({ type: 'show_snackbar', text: '❌ Нет бизнесов' }); return; }
            }

            return await vk.api.messages.edit({
                peer_id: peerId,
                message: `🏦 ОПЛАТА: ${whatName}\n\nВыберите срок 👇\n\n💡 15,000$ / день\n📌 10 дней = 150,000$\n📌 20 дней = 300,000$\n📌 30 дней = 450,000$`,
                keyboard: getBankDaysKb(what),
                conversation_message_id: context.conversationMessageId
            });
        }
        if (payload.cmd === 'bank_days') {
            await safeAnswer();
            const what = payload.what;
            const days = parseInt(payload.days);
            const cost = days * PAY_PER_DAY;
            const bal = await getBalance(userId);
            if (bal < cost) {
                await safeAnswer({ type: 'show_snackbar', text: `❌ Нужно ${formatMoney(cost)}$` });
                return;
            }

            let ok = false;
            let msg = '';
            if (what === 'house') {
                const h = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'house'", [String(userId)]);
                if (!h) { await safeAnswer({ type: 'show_snackbar', text: '❌ Нет дома' }); return; }
                const cur = (await dbGet("SELECT home_paid_until FROM users WHERE user_id = ?", [String(userId)]))?.home_paid_until || 0;
                const base = cur > Date.now() ? cur : Date.now();
                const newUntil = base + days * 86400000;
                await updateBalance(userId, -cost);
                await dbRun("UPDATE users SET home_paid_until = ? WHERE user_id = ?", [newUntil, String(userId)]);
                msg = `✅ Дом оплачен на ${days} дней!\n💸 Списано: ${formatMoney(cost)}$\n📅 Оплачен до: ${new Date(newUntil).toLocaleDateString('ru-RU')}`;
                ok = true;
            } else if (what === 'garage') {
                const g = await dbGet("SELECT * FROM properties WHERE owner_id = ? AND type = 'garage'", [String(userId)]);
                if (!g) { await safeAnswer({ type: 'show_snackbar', text: '❌ Нет гаража' }); return; }
                const cur = (await dbGet("SELECT garage_paid_until FROM users WHERE user_id = ?", [String(userId)]))?.garage_paid_until || 0;
                const base = cur > Date.now() ? cur : Date.now();
                const newUntil = base + days * 86400000;
                await updateBalance(userId, -cost);
                await dbRun("UPDATE users SET garage_paid_until = ? WHERE user_id = ?", [newUntil, String(userId)]);
                msg = `✅ Гараж оплачен на ${days} дней!\n💸 Списано: ${formatMoney(cost)}$\n📅 Оплачен до: ${new Date(newUntil).toLocaleDateString('ru-RU')}`;
                ok = true;
            } else if (what === 'business') {
                const bizs = await dbAll("SELECT * FROM businesses WHERE user_id = ?", [String(userId)]);
                if (bizs.length === 0) { await safeAnswer({ type: 'show_snackbar', text: '❌ Нет бизнесов' }); return; }
                const costPerBiz = cost * bizs.length;
                if (bal < costPerBiz) {
                    await safeAnswer({ type: 'show_snackbar', text: `❌ Нужно ${formatMoney(costPerBiz)}$ (за ${bizs.length} биз.)` });
                    return;
                }
                await updateBalance(userId, -costPerBiz);
                const now = Date.now();
                for (const b of bizs) {
                    const base = (b.paid_until > now) ? b.paid_until : now;
                    const newUntil = base + days * 86400000;
                    await dbRun("UPDATE businesses SET paid_until = ? WHERE id = ?", [newUntil, b.id]);
                }
                msg = `✅ Все бизнесы (${bizs.length}) оплачены на ${days} дней!\n💸 Списано: ${formatMoney(costPerBiz)}$`;
                ok = true;
            }
            if (ok) {
                await safeAnswer({ type: 'show_snackbar', text: '✅ Оплачено!' });
                try { await vk.api.messages.edit({ peer_id: peerId, message: msg, keyboard: "", conversation_message_id: context.conversationMessageId }); } catch(e) {}
            }
            return;
        }

        // ===== ЖАЛОБЫ =====
        if (payload.cmd === 'complaint_take') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp || comp.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже рассмотрена' });
            await dbRun("UPDATE complaints SET status = 'in_progress', reviewer_id = ? WHERE id = ?", [String(userId), payload.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Взята' });
            const actionKb = getComplaintActionKb(payload.id);
            const roleRow = await dbGet("SELECT role FROM staff WHERE user_id = ?", [String(userId)]);
            const modRole = roleRow ? roleRow.role : 'Модератор';
            try { await vk.api.messages.send({ peer_id: comp.chat_id, message: `⚖️ Жалоба №${payload.id} взята ${modRole}ом ${await getFullName(userId)}.`, random_id: 0 }); } catch(e) {}
            const txt = `Жалоба №${payload.id}\n\n🚫 ${await getFullName(comp.target_id)}\n📌 ${comp.reason}\n💬 «${comp.content}»`;
            if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: txt, keyboard: actionKb, random_id: 0 });
            else return await vk.api.messages.edit({ peer_id: peerId, message: txt, keyboard: actionKb, conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'complaint_punish') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp || comp.status !== 'in_progress') return await safeAnswer({ type: 'show_snackbar', text: '❌ Не на рассмотрении' });
            if (String(userId) !== comp.reviewer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваша жалоба' });
            await safeAnswer(); adminStates.set(userId, `complaint_punish_${payload.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Введите команду наказания:\n📌 /mute 30 2.4 / /kick / /ban`, random_id: 0 });
        }
        if (payload.cmd === 'complaint_close_start') {
            const comp = await dbGet("SELECT * FROM complaints WHERE id = ?", [payload.id]);
            if (!comp) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не найдена' });
            if (comp.status === 'closed' || comp.status === 'punished') return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже закрыта' });
            await safeAnswer(); adminStates.set(userId, `complaint_close_reason_${payload.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Причина закрытия жалобы №${payload.id}:`, random_id: 0 });
        }

        // ===== ТОРГОВЛЯ ДОМ/ГАРАЖ =====
        if (payload.cmd === 'trade_accept') {
            const trade = await dbGet("SELECT * FROM trades WHERE id = ?", [payload.trade_id]);
            if (!trade || trade.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== trade.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            if (await getBalance(userId) < trade.price) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно' });
            const prop = await dbGet("SELECT * FROM properties WHERE id = ? AND owner_id = ?", [trade.prop_id, trade.seller_id]);
            if (!prop) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не у продавца' });
            await updateBalance(userId, -trade.price); await updateBalance(trade.seller_id, trade.price);
            await dbRun("UPDATE properties SET owner_id = ? WHERE id = ?", [String(userId), prop.id]);
            await dbRun("UPDATE trades SET status = 'accepted' WHERE id = ?", [trade.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Куплено!' });
            try { await vk.api.messages.send({ peer_id: trade.seller_id, message: `✅ ${await getFullName(userId)} купил вашу недвижимость!`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Куплено за ${formatMoney(trade.price)}$!`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'trade_decline') {
            const trade = await dbGet("SELECT * FROM trades WHERE id = ?", [payload.trade_id]);
            if (!trade || trade.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== trade.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            await dbRun("UPDATE trades SET status = 'declined' WHERE id = ?", [trade.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отказ' });
            try { await vk.api.messages.send({ peer_id: trade.seller_id, message: `❌ ${await getFullName(userId)} отказался.`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `❌ Отказ`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ===== ДОЛГИ =====
        if (payload.cmd === 'debt_accept') {
            const debt = await dbGet("SELECT * FROM debts WHERE id = ?", [payload.debt_id]);
            if (!debt || debt.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== debt.borrower_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            if (await getBalance(debt.lender_id) < debt.amount) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нет денег у кредитора' });
            await updateBalance(debt.lender_id, -debt.amount); await updateBalance(userId, debt.amount);
            await dbRun("UPDATE debts SET status = 'active' WHERE id = ?", [debt.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Взяли долг' });
            try { await vk.api.messages.send({ peer_id: debt.lender_id, message: `✅ ${await getFullName(userId)} взял ваш долг!`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Долг ${formatMoney(debt.amount)}$\n📅 Вернуть до ${new Date(debt.due_date).toLocaleDateString('ru-RU')}\n💡 /вернутьдолг [сумма]`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'debt_decline') {
            const debt = await dbGet("SELECT * FROM debts WHERE id = ?", [payload.debt_id]);
            if (!debt || debt.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== debt.borrower_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            await dbRun("UPDATE debts SET status = 'declined' WHERE id = ?", [debt.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отказ' });
            try { await vk.api.messages.send({ peer_id: debt.lender_id, message: `❌ ${await getFullName(userId)} отказался.`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `❌ Отказ`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ===== ПРОДАЖА МАШИНЫ =====
        if (payload.cmd === 'carsale_accept') {
            const sale = await dbGet("SELECT * FROM car_sales WHERE id = ?", [payload.sale_id]);
            if (!sale || sale.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== sale.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            if (await getBalance(userId) < sale.price) return await safeAnswer({ type: 'show_snackbar', text: '❌ Недостаточно' });
            const seller = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(sale.seller_id)]);
            let sellerCars = JSON.parse(seller.cars || '[]');
            if (sale.car_index >= sellerCars.length) return await safeAnswer({ type: 'show_snackbar', text: '❌ Машины нет' });
            const carName = sellerCars[sale.car_index]; sellerCars.splice(sale.car_index, 1);
            const buyer = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
            let buyerCars = JSON.parse(buyer.cars || '[]');
            if (buyerCars.length >= 30) return await safeAnswer({ type: 'show_snackbar', text: '❌ 30/30 машин' });
            buyerCars.push(carName);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(sellerCars), String(sale.seller_id)]);
            await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(buyerCars), String(userId)]);
            await updateBalance(userId, -sale.price); await updateBalance(sale.seller_id, sale.price);
            await dbRun("UPDATE car_sales SET status = 'accepted' WHERE id = ?", [sale.id]);
            await safeAnswer({ type: 'show_snackbar', text: '✅ Куплено!' });
            try { await vk.api.messages.send({ peer_id: sale.seller_id, message: `✅ ${await getFullName(userId)} купил ${carName} за ${formatMoney(sale.price)}$!`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Куплено ${carName} за ${formatMoney(sale.price)}$!`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'carsale_decline') {
            const sale = await dbGet("SELECT * FROM car_sales WHERE id = ?", [payload.sale_id]);
            if (!sale || sale.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Неактуально' });
            if (String(userId) !== sale.buyer_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не вам' });
            await dbRun("UPDATE car_sales SET status = 'declined' WHERE id = ?", [sale.id]);
            await safeAnswer({ type: 'show_snackbar', text: '❌ Отказ' });
            try { await vk.api.messages.send({ peer_id: sale.seller_id, message: `❌ ${await getFullName(userId)} отказался.`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `❌ Отказ`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ===== ТОП =====
        if (payload.cmd === 'top_menu' || payload.cmd === 'top_back') {
            if (String(userId) !== String(payload.author)) return await safeAnswer({ type: 'show_snackbar', text: '❌ Чужое меню' });
            let type = payload.type || 'msgs'; let scope = payload.scope || 'chat'; let repType = payload.repType || 'pos';
            let isMain = payload.isMain !== undefined ? payload.isMain : false;
            if (payload.cmd === 'top_back') { type = 'msgs'; scope = 'chat'; isMain = true; }
            try {
                const title = await generateTopText(type, scope, repType, '', peerId);
                await safeAnswer();
                const kb = getTopKb(payload.author, type, scope, repType, isMain);
                if (isLs) return await vk.api.messages.send({ peer_id: peerId, message: title, keyboard: kb, random_id: 0 });
                else return await vk.api.messages.edit({ peer_id: peerId, message: title, keyboard: kb, conversation_message_id: context.conversationMessageId });
            } catch (err) { return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка' }); }
        }

        // ===== РОЛИ =====
        if (payload.cmd === 'set_role') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец' });
            await dbRun("REPLACE INTO staff (user_id, role) VALUES (?, ?)", [String(payload.target), payload.role]);
            if (payload.role === 'Разработчик' || payload.role === 'Администратор') {
                try { await vk.api.messages.send({ peer_id: Number(payload.target), message: `👑 Вам выдана роль: ${payload.role}!`, random_id: 0 }); } catch(e) {}
            }
            await safeAnswer({ type: 'show_snackbar', text: `✅ ${payload.role} выдана` });
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ ${await getFullName(payload.target)} — ${payload.role}`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ===== РЕПОРТЫ =====
        if (payload.cmd === 'report_reply') {
            if (userId !== ADMIN_ID && !(await dbGet("SELECT role FROM staff WHERE user_id = ? AND role = 'Разработчик'", [String(userId)]))) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец/разработчик' });
            }
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт закрыт' });
            await safeAnswer(); adminStates.set(userId, `reply_${payload.report_id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `✍️ Ответ для ${await getFullName(report.reporter_id)}:`, random_id: 0 });
        }
        if (payload.cmd === 'report_spam') {
            if (userId !== ADMIN_ID && !(await dbGet("SELECT role FROM staff WHERE user_id = ? AND role = 'Разработчик'", [String(userId)]))) {
                return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец/разработчик' });
            }
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status !== 'pending') return await safeAnswer({ type: 'show_snackbar', text: '❌ Репорт закрыт' });
            const reporterId = report.reporter_id;
            const w = await dbGet("SELECT count FROM warnings WHERE user_id = ?", [String(reporterId)]);
            let warns = w ? w.count + 1 : 1;
            const warnText = `❌ Ваш репорт отклонён как спам.\nПрошу не спамить и не засорять без причины.\nПредупреждение: ${warns}/3.\n\n⚠️ При 3/3 — автоматическая блокировка бота.`;
            if (warns >= 3) {
                try {
                    const daysKb = Keyboard.builder().inline().callbackButton({ label: '🚫 Выдать ЧС', payload: { cmd: 'report_spam_ban_start', target: reporterId }, color: Keyboard.NEGATIVE_COLOR });
                    await vk.api.messages.send({ peer_id: ADMIN_ID, message: `⚠️ У ${await getFullName(reporterId)} накопился 3/3 предупреждений!\nНапишите на сколько дней ограничить:`, keyboard: daysKb.toString(), random_id: 0 });
                } catch(e) {}
                await dbRun("REPLACE INTO warnings (user_id, count) VALUES (?, ?)", [String(reporterId), warns]);
                try {
                    const banKb = Keyboard.builder().inline()
                        .urlButton({ label: '📩 Обжалование', url: `https://vk.ru/topic-243089386_69303056` })
                        .row().urlButton({ label: '📜 Правила', url: `https://vk.ru/topic-243089386_69454146` });
                    await vk.api.messages.send({ peer_id: Number(report.chat_id), message: `⛔️ Пользователь ${await getFullName(reporterId)} заблокирован за нарушение правил бота.`, keyboard: banKb.toString(), random_id: 0 });
                } catch(e) {}
            } else {
                await dbRun("REPLACE INTO warnings (user_id, count) VALUES (?, ?)", [String(reporterId), warns]);
                try { await vk.api.messages.send({ peer_id: Number(report.chat_id), message: warnText, random_id: 0 }); } catch(e) {}
            }
            await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Спам' });
            return await vk.api.messages.edit({ peer_id: peerId, message: `🚫 Отклонён как спам`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'report_spam_ban_start') {
            if (userId !== ADMIN_ID) return await safeAnswer({ type: 'show_snackbar', text: '❌ Только владелец' });
            adminStates.set(userId, `punish_spam_${payload.target}`);
            await safeAnswer({ type: 'show_snackbar', text: 'Введите дни в чат' });
            return await vk.api.messages.send({ peer_id: peerId, message: `Введите число дней блокировки для ${await getFullName(payload.target)}:`, random_id: 0 });
        }
        if (payload.cmd === 'report_rate_start') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка' });
            if (String(userId) !== report.reporter_id) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваш репорт' });
            if (report.rating > 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Уже оценено' });
            await safeAnswer(); adminStates.set(userId, `rating_${report.id}`);
            return await vk.api.messages.send({ peer_id: peerId, message: `⭐ Оценка от 1 до 10:`, random_id: 0 });
        }
        if (payload.cmd === 'report_bad_reason' || payload.cmd === 'report_good_reason') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report || report.status === 'closed') return await safeAnswer({ type: 'show_snackbar', text: '❌ Закрыт' });
            await dbRun("UPDATE reports SET status = 'closed', rate_reason = ? WHERE id = ?", [payload.reason, payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Спасибо!' });
            const isBad = payload.cmd === 'report_bad_reason';
            try { await vk.api.messages.send({ peer_id: ADMIN_ID, message: `${isBad ? '⚠️ Плохая' : '🌟 Хорошая'} оценка репорта #${report.id}!\nИгрок: ${await getFullName(report.reporter_id)}\n${payload.reason}`, random_id: 0 }); } catch(e) {}
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Спасибо! Репорт закрыт.`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'report_close') {
            const report = await dbGet("SELECT * FROM reports WHERE id = ?", [payload.report_id]);
            if (!report) return await safeAnswer({ type: 'show_snackbar', text: '❌ Ошибка' });
            await dbRun("UPDATE reports SET status = 'closed' WHERE id = ?", [payload.report_id]);
            await safeAnswer({ type: 'show_snackbar', text: 'Закрыт' });
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Репорт закрыт`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ===== БИЗНЕС (кнопки withdraw/upgrade/sell) =====
        if (payload.cmd === 'biz_withdraw') {
            const biz = await dbGet("SELECT * FROM businesses WHERE id = ? AND user_id = ?", [payload.id, String(userId)]);
            if (!biz) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваш бизнес' });
            const now = Date.now();
            if (now - (biz.last_withdraw || 0) < 3600000) {
                return await safeAnswer({ type: 'show_snackbar', text: `⏳ Ждите ${Math.floor((3600000 - (now - (biz.last_withdraw || 0))) / 60000)} мин.` });
            }
            const bt = BUSINESS_TYPES[biz.biz_type] || { incomePerDay: 100000 };
            const earned = Math.floor((now - (biz.last_income || now)) * (bt.incomePerDay / 86400000));
            const total = (biz.balance || 0) + earned;
            if (total <= 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Пусто' });
            await updateBalance(userId, total);
            await dbRun("UPDATE businesses SET balance = 0, last_income = ?, last_withdraw = ? WHERE id = ?", [now, now, biz.id]);
            await safeAnswer({ type: 'show_snackbar', text: `✅ Выведено ${formatMoney(total)}$` });
            return await vk.api.messages.edit({ peer_id: peerId, message: `💸 Выведено: ${formatMoney(total)}$`, keyboard: "", conversation_message_id: context.conversationMessageId });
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
            return await vk.api.messages.edit({ peer_id: peerId, message: `🏢 Уровень повышен! ${(biz.level || 1) + 1}/5`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }
        if (payload.cmd === 'biz_sell') {
            const biz = await dbGet("SELECT * FROM businesses WHERE id = ? AND user_id = ?", [payload.id, String(userId)]);
            if (!biz) return await safeAnswer({ type: 'show_snackbar', text: '❌ Не ваш бизнес' });
            const bt = BUSINESS_TYPES[biz.biz_type] || { price: 100000 };
            const sellPrice = Math.floor(bt.price * 0.5);
            await updateBalance(userId, sellPrice);
            await dbRun("DELETE FROM businesses WHERE id = ?", [biz.id]);
            await safeAnswer({ type: 'show_snackbar', text: `🔥 +${formatMoney(sellPrice)}$` });
            return await vk.api.messages.edit({ peer_id: peerId, message: `🔥 Бизнес слит за ${formatMoney(sellPrice)}$`, keyboard: "", conversation_message_id: context.conversationMessageId });
        }

        // ===== РАБОТА =====
        if (payload.cmd === 'work_do') {
            const now = Date.now();
            const workRow = await dbGet("SELECT count, last_reset FROM work_cd WHERE user_id = ?", [String(userId)]);
            let count = workRow ? Number(workRow.count) : 0; let lastReset = workRow ? Number(workRow.last_reset) : 0;
            if (now - lastReset >= 3600000) { count = 0; lastReset = now; }
            if (count >= 3) return await safeAnswer({ type: 'show_snackbar', text: '⏳ Лимит (3/ч)' });
            if (payload.type === 'Такси') {
                const u = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(userId)]);
                if (JSON.parse(u?.cars || '[]').length === 0) return await safeAnswer({ type: 'show_snackbar', text: '❌ Нужна машина' });
            }
            await safeAnswer(); count++;
            await dbRun("REPLACE INTO work_cd (user_id, count, last_reset) VALUES (?, ?, ?)", [String(userId), count, lastReset]);
            const earned = Math.floor(Math.random() * 6000) + 1000;
            await updateBalance(userId, earned);
            return await vk.api.messages.edit({ peer_id: peerId, message: `✅ Работа (${payload.type}): +${formatMoney(earned)}$\nОсталось: ${3-count}/3`, keyboard: getWorkKb(), conversation_message_id: context.conversationMessageId });
        }

        // ===== МИНЫ =====
        if (payload.cmd === 'mines_set') {
            const row = await dbGet("SELECT bet FROM games WHERE game_id = ? AND user_id = ?", [String(payload.gameId), String(userId)]);
            if (!row) return await safeAnswer({ type: 'show_snackbar', text: '❌ Игра устарела' });
            const minesArr = [];
            while (minesArr.length < Number(payload.count)) { const r = Math.floor(Math.random() * 9) + 1; if (!minesArr.includes(r)) minesArr.push(r); }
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

        if (payload.cmd === 'none') { await safeAnswer(); return; }

        await safeAnswer();
    } catch (e) {
        console.error("Callback Error:", e);
        await safeAnswer({ type: 'show_snackbar', text: '⚠️ Ошибка' });
    }
});

// ==================== СИСТЕМА ПРИГЛАШЕНИЙ И ПРОВЕРКА БАНОВ ====================
vk.updates.on('chat_invite_user', async (context) => {
    if (context.memberId > 0) {
        const chatBan = await dbGet("SELECT reason, until FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
        if (chatBan) {
            if (chatBan.until !== 0 && Date.now() > chatBan.until) {
                await dbRun("DELETE FROM chat_bans WHERE user_id = ? AND peer_id = ?", [String(context.memberId), String(context.peerId)]);
            } else {
                try { await vk.api.messages.send({ peer_id: context.peerId, message: `🚫 ${await getFullName(context.memberId)} в блокировке.\nПричина: ${chatBan.reason}`, random_id: 0, disable_mentions: 1 }); } catch(e) {}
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
                        try { await vk.api.messages.send({ peer_id: inviterId, message: `🎉 Вы пригласили 50 человек → Премиум на 30 дней!\nСчётчик сброшен — можно снова.`, random_id: 0 }); } catch(e) {}
                    } else {
                        try { await vk.api.messages.send({ peer_id: inviterId, message: `👋 Вы пригласили нового участника!\n📊 Прогресс: ${inv}/50`, random_id: 0 }); } catch(e) {}
                    }
                }
            }
        } catch(e) {}
    }

    if (String(context.memberId) === String(-GROUP_ID)) {
        let isAdmin = false;
        try {
            const members = await vk.api.messages.getConversationMembers({ peer_id: context.peerId });
            const bot = members.items.find(m => m.member_id == -GROUP_ID || m.member_id == GROUP_ID);
            isAdmin = bot && bot.is_admin;
        } catch(e) {}
        const greetText = isAdmin ? "🎄 Привет! Я Game Zone Bot. Права есть. /help." : "🎄 Привет! Я Game Zone Bot. Дай админку. /help.";
        const actKb = Keyboard.builder().inline()
            .callbackButton({ label: '✅ Активировать', payload: { cmd: 'activate_bot' }, color: Keyboard.POSITIVE_COLOR })
            .callbackButton({ label: '❌ Отмена', payload: { cmd: 'decline_bot' }, color: Keyboard.NEGATIVE_COLOR });
        try { await vk.api.messages.send({ peer_id: context.peerId, message: greetText, keyboard: actKb.toString(), random_id: 0, group_id: GROUP_ID, disable_mentions: 1 }); } catch(err) {}
    }
});

// ==================== АВТООЧИСТКА АУКЦИОНА ====================
async function processAuction() {
    try {
        const items = await dbAll("SELECT * FROM auction_items WHERE status = 'active' AND ends_at < ?", [Date.now()]);
        for (const it of items) {
            if (it.current_bidder) {
                // Победитель
                const buyer = it.current_bidder;
                const seller = it.seller_id;
                const price = it.current_price;
                const fee = Math.floor(price * 0.05);
                const sellerGets = price - fee;

                const buyerBal = await getBalance(buyer);
                if (buyerBal >= price) {
                    await updateBalance(buyer, -price);
                    await updateBalance(seller, sellerGets);

                    // Передать товар
                    if (it.item_type === 'car') {
                        const bRow = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(buyer)]);
                        const bCars = JSON.parse(bRow?.cars || '[]');
                        bCars.push(it.item_name);
                        await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(bCars), String(buyer)]);
                    } else if (it.item_type === 'business') {
                        const [btype, loc] = it.item_name.split(' (');
                        await dbRun("INSERT INTO businesses (user_id, biz_type, location, level, balance, last_income, last_withdraw, paid_until, created_at) VALUES (?, ?, ?, 1, 0, ?, 0, ?, ?)",
                            [String(buyer), btype, (loc || '').replace(')', '') || null, Date.now(), Date.now() + 30 * 86400000, Date.now()]);
                    } else if (it.item_type === 'sim') {
                        await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [it.item_name, String(buyer)]);
                        await dbRun("UPDATE users SET sim_card = ? WHERE user_id = ?", [it.item_name, String(buyer)]);
                    } else if (it.item_type === 'plate') {
                        await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [it.item_name, String(buyer)]);
                    }

                    try { await vk.api.messages.send({ peer_id: Number(buyer), message: `🎉 ВЫ ВЫИГРАЛИ АУКЦИОН!\n\n📦 Товар: ${it.item_name}\n💰 Цена: ${formatMoney(price)}$\n✅ Товар передан!`, random_id: 0 }); } catch(e) {}
                    try { await vk.api.messages.send({ peer_id: Number(seller), message: `💰 ВАШ ТОВАР ПРОДАН!\n\n📦 ${it.item_name}\n💵 Получено: ${formatMoney(sellerGets)}$ (−5% комиссия)`, random_id: 0 }); } catch(e) {}
                } else {
                    // Не хватило денег — вернуть продавцу
                    if (it.item_type === 'car') {
                        const sRow = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(seller)]);
                        const sCars = JSON.parse(sRow?.cars || '[]');
                        sCars.push(it.item_name);
                        await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(sCars), String(seller)]);
                    }
                }
            } else {
                // Нет ставок — вернуть продавцу
                const seller = it.seller_id;
                if (it.item_type === 'car') {
                    const sRow = await dbGet("SELECT cars FROM users WHERE user_id = ?", [String(seller)]);
                    const sCars = JSON.parse(sRow?.cars || '[]');
                    sCars.push(it.item_name);
                    await dbRun("UPDATE users SET cars = ? WHERE user_id = ?", [JSON.stringify(sCars), String(seller)]);
                } else if (it.item_type === 'business') {
                    const [btype, loc] = it.item_name.split(' (');
                    await dbRun("INSERT INTO businesses (user_id, biz_type, location, level, balance, last_income, last_withdraw, paid_until, created_at) VALUES (?, ?, ?, 1, 0, ?, 0, ?, ?)",
                        [String(seller), btype, (loc || '').replace(')', '') || null, Date.now(), Date.now() + 30 * 86400000, Date.now()]);
                } else if (it.item_type === 'sim') {
                    await dbRun("INSERT INTO sim_cards (number, owner_id) VALUES (?, ?)", [it.item_name, String(seller)]);
                } else if (it.item_type === 'plate') {
                    await dbRun("INSERT INTO license_plates (plate, owner_id) VALUES (?, ?)", [it.item_name, String(seller)]);
                }
                try { await vk.api.messages.send({ peer_id: Number(seller), message: `📦 Ваш товар "${it.item_name}" не был продан (нет ставок) и возвращён.`, random_id: 0 }); } catch(e) {}
            }
            await dbRun("UPDATE auction_items SET status = 'finished' WHERE id = ?", [it.id]);
        }
    } catch(e) { console.error("Auction cleanup error:", e); }
}

// ==================== АВТООЧИСТКА БИЗНЕСОВ ====================
async function processBusinesses() {
    try {
        const now = Date.now();
        const expired = await dbAll("SELECT * FROM businesses WHERE paid_until > 0 AND paid_until < ?", [now - 20 * 86400000]);
        for (const b of expired) {
            const bt = BUSINESS_TYPES[b.biz_type] || { name: b.biz_type };
            await dbRun("DELETE FROM businesses WHERE id = ?", [b.id]);
            await dbRun("INSERT INTO auction_items (seller_id, item_type, item_name, start_price, current_price, created_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')",
                [String(ADMIN_ID), 'business', `${b.biz_type}${b.location ? ' (' + b.location + ')' : ''}`, 50000000, 50000000, now, now + 3600000]);
            try { await vk.api.messages.send({ peer_id: Number(b.user_id), message: `⚠️ Ваш бизнес "${bt.name}" слетел в аукцион за неоплату (20+ дней)!`, random_id: 0 }); } catch(e) {}
        }
    } catch(e) { console.error("Business cleanup error:", e); }
}

// ==================== ЗАПУСК ====================
console.log("=========================================");
console.log("🎄 ЗАПУСК GAME ZONE BOT...");
console.log("=========================================");

vk.updates.startPolling().then(async () => {
    console.log("✅ БОТ ЗАПУЩЕН");
    console.log("=========================================");
    // При старте чистим
    await processAuction();
    await processBusinesses();
    // Каждые 60 сек проверяем аукцион + бизнесы
    setInterval(async () => {
        await processAuction();
        await processBusinesses();
    }, 60000);
}).catch(err => {
    console.error("❌ ОШИБКА СТАРТА:", err);
});
