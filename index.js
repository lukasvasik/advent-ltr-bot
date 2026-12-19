import 'dotenv/config';
import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  AttachmentBuilder,
  PermissionFlagsBits
} from 'discord.js';

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ─────────────────────────────────────────────
// Cesty k souborům
// ─────────────────────────────────────────────
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_PATH = path.join(__dirname, 'calendar.json');
const TOKENS_PATH = path.join(__dirname, 'tokens.json');
const PROCESSED_PATH = path.join(__dirname, 'processed.json');

// ─────────────────────────────────────────────
// NASTAVENÍ SERVERU (ID kanálů a rolí)
// ─────────────────────────────────────────────
const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

// Kanály pro zakázky (TrucksBook + TruckyApp)
const CH_JOBS_1 = process.env.JOBS_CHANNEL_ID || '1149900706543833208';
const CH_JOBS_2 = process.env.TRUCKY_CHANNEL_ID || '1392644970438983720';
const JOB_CHANNELS = [CH_JOBS_1, CH_JOBS_2].filter(Boolean);

// Hlavní kanály eventu
const DEFAULT_ROUTES_CHANNEL_ID = process.env.ROUTES_CHANNEL_ID || '1576719356895957012';             // Denní trasy
const LIVE_LEADERBOARD_CHANNEL_ID = process.env.LIVE_LEADERBOARD_CHANNEL_ID || '1576719446653800669'; // TOP 25
const SHOP_CHANNEL_ID = process.env.SHOP_CHANNEL_ID || '1576719387367575745';                         // Pingiho obchod
const ADMIN_LOG_CHANNEL_ID = process.env.ADMIN_LOG_CHANNEL_ID || '1578905091602124910';               // Admin log
const BACKUP_CHANNEL_ID = process.env.BACKUP_CHANNEL_ID || '1579147399396462693';                     // Zálohy (každých 10 min)
const TICKET_CHANNEL_ID = process.env.TICKET_CHANNEL_ID || '1225533050616676544';                     // Ticket kanál

// Volitelné kanály z .env
const EVENT_LOG_CHANNEL_ID = process.env.EVENT_LOG_CHANNEL_ID || '1576719555974140076';     // Hlášky Grinch/Santa/Konvoj/Anti-cheat/HH
const PINGI_QUIZ_CHANNEL_ID = process.env.PINGI_QUIZ_CHANNEL_ID || null;   // Kanál pro Pingiho otázky

// Role
const ADMIN_ROLE_ID = process.env.ADMIN_ROLE_ID || '1131740494356037756';               // Ping role při výhře DLC / anti-cheat
const XMAS_TRUCKER_ROLE_ID = process.env.XMAS_TRUCKER_ROLE_ID || '1578910709880848404'; // Obchod: XMAS TRUCKER 26 (50 silver)

// Role pro Achievementy
const ACHIEVEMENT_ROLES = {
  adventHaul:         '1579151992507334807', // 5 odvezených tras v různé dny
  winterOwl:          '1579150708157059202', // Zimní Sova (23:00–05:00)
  pingiHead:          '1579150693980307569', // Pingiho Hlava (10 správných odpovědí)
  xmasCrew:           '1579150862448726118', // Vánoční Parta (10 konvojových bonusů)
  devilsBrotherInLaw: '1579247093892259911'  // Čertův švagr (10 kusů uhlí od čerta)
};

// Vánoční logo, banner Pingiho obchodu & finální banner
const CHRISTMAS_LOGO_URL = 'https://i.imgur.com/WjdwnFR.png';
const PINGI_THUMBNAIL_URL = CHRISTMAS_LOGO_URL;
const PINGI_SHOP_BANNER_URL = 'https://i.imgur.com/wAqwER2.jpeg';
const EVENT_FINISH_IMAGE = 'https://i.imgur.com/ohl017W.png';

// Herní hodnoty a intervaly
const BRAND_COLOR = 0xFF2C57;
const CONVOY_WINDOW_MS = 2 * 60 * 1000;      // 2 minuty rozestup pro Vánoční konvoj
const CONVOY_BONUS_SILVER = 5;               // Odměna za konvoj
const DUPLICATE_WINDOW_MS = 5 * 60 * 1000;   // 5 minut křížová ochrana proti duplikátům (TB + TruckyApp)
const MIN_VALID_KM = 100;                    // Anti-cheat limit (pod 100 km = podezření na teleportaci)
const GIFT_GAME_COST = 5;                    // Vstupné do Hledání dárků (2 dárky = 3×, 3 dárky = 5×)
const REINDEER_BET_COST = 10;                // Sázka do Vánočních dostihů sobů
const REINDEER_COOLDOWN_MS = 10 * 60 * 1000; // 10 minut pauza mezi dostihy
const BACKUP_INTERVAL_MS = 10 * 60 * 1000;   // 10 minut interval automatických záloh
const PINGI_QUIZ_REWARD_SILVER = 5;          // Odměna za Pingiho otázku / přesmyčku
const HAPPY_HOUR_CHANCE = 0.15;              // 15 % šance na každé ze 2 denních oken (max 2× denně)

// ─────────────────────────────────────────────
// VLASTNÍ EMOJI (:silvercoin: a :goldencoin:)
// ─────────────────────────────────────────────
let SILVER_EMOJI = '🥈';
let GOLD_EMOJI = '🥇';
let SILVER_EMOJI_ID = process.env.SILVER_EMOJI_ID || null;
let GOLD_EMOJI_ID = process.env.GOLD_EMOJI_ID || null;

const S = () => SILVER_EMOJI;
const G = () => GOLD_EMOJI;

async function resolveCustomEmojis() {
  try {
    if (GUILD_ID) {
      const guild = await client.guilds.fetch(GUILD_ID).catch(() => null);
      if (guild) await guild.emojis.fetch().catch(() => {});
    }
    const silver = SILVER_EMOJI_ID
      ? client.emojis.cache.get(SILVER_EMOJI_ID)
      : client.emojis.cache.find(e => e.name.toLowerCase() === 'silvercoin');
    const gold = GOLD_EMOJI_ID
      ? client.emojis.cache.get(GOLD_EMOJI_ID)
      : client.emojis.cache.find(e => e.name.toLowerCase() === 'goldencoin');

    if (silver) {
      SILVER_EMOJI = silver.toString();
      SILVER_EMOJI_ID = silver.id;
    }
    if (gold) {
      GOLD_EMOJI = gold.toString();
      GOLD_EMOJI_ID = gold.id;
    }
    console.log(`🪙 Načtené vlastní emoji: Silver=${SILVER_EMOJI}, Gold=${GOLD_EMOJI}`);
  } catch (err) {
    console.warn('Nepodařilo se načíst vlastní emoji:', err.message);
  }
}

// ─────────────────────────────────────────────
// KOLO ŠTĚSTÍ – GIF, LIMITY FONDU & OBRÁZKY VÝHER
// ─────────────────────────────────────────────
// Tip: Nahraj GIF na Imgur a vlož sem přímý odkaz končící na .gif
const WHEEL_SPIN_GIF = 'https://i.ibb.co/nsmHRD4P/Gemini-Generated-Gif-k83x5sk83x5sk83x.gif';
const WHEEL_SPIN_DURATION_MS = 3500;

const WHEEL_LIMITS = {
  map_dlc: 2,
  tuning_dlc: 5
};

const WHEEL_RESULT_IMAGES = {
  map_dlc: '',
  tuning_dlc: '',
  paint_dlc: '',
  gold_10: '',
  gold_5: '',
  gold_1: '',
  silver_25: '',
  silver_10: '',
  coal: ''
};

if (!TOKEN) throw new Error('❌ DISCORD_TOKEN chybí.');
if (!CLIENT_ID) console.warn('⚠️ CLIENT_ID chybí.');
if (!GUILD_ID) console.warn('⚠️ GUILD_ID chybí.');

// ─────────────────────────────────────────────
// ČAS V PRAZE (v prosinci vždy CET = UTC+1)
// ─────────────────────────────────────────────
function getCetDate(ms = Date.now()) {
  return new Date(ms + 60 * 60 * 1000);
}
function getCetHour(ms = Date.now()) {
  return getCetDate(ms).getUTCHours();
}
function formatBackupStamp(ms = Date.now()) {
  const d = getCetDate(ms);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}_${hh}-${min}`;
}

// ─────────────────────────────────────────────
// ADVENT 2026: ROUTES – 24 dní (7.12. 18:00 – 31.12. 18:00 CET)
// ─────────────────────────────────────────────
const YEAR = 2026;
const EVENT_START = Date.UTC(YEAR, 11, 7, 17, 0, 0);  // 7.12.2026 18:00 CET = 17:00 UTC
const EVENT_END   = Date.UTC(YEAR, 11, 31, 17, 0, 0); // 31.12.2026 18:00 CET = 17:00 UTC

const ROUTES = [
  { day: 1,  from: "Klagenfurt", to: "Bratislava", distance: "360 km", silver: 3, gold: 0, activeImage: "https://i.imgur.com/K1hEJya.png", expiredImage: "https://i.imgur.com/eQtlw3l.png", mapUrl: "https://i.imgur.com/z8qCE7f.png" },
  { day: 2,  from: "Paříž",      to: "Londýn",     distance: "420 km", silver: 1, gold: 1, activeImage: "https://i.imgur.com/5a4kbtB.png", expiredImage: "https://i.imgur.com/ihPF1np.png", mapUrl: "https://i.imgur.com/UfQyMFA.png" },
  { day: 3,  from: "Antverpy",   to: "Groningen",  distance: "368 km", silver: 2, gold: 0, activeImage: "https://i.imgur.com/vvMS5rp.png", expiredImage: "https://i.imgur.com/oGkxaYv.png", mapUrl: "https://i.imgur.com/tSWYpHD.png" },
  { day: 4,  from: "Mnichov",    to: "Curych",     distance: "413 km", silver: 3, gold: 0, activeImage: "https://i.imgur.com/t8XYIeg.png", expiredImage: "https://i.imgur.com/VvYwNwE.png", mapUrl: "https://i.imgur.com/n0iP1Uy.png" },
  { day: 5,  from: "Linec",      to: "Vratislav",  distance: "455 km", silver: 1, gold: 1, activeImage: "https://i.imgur.com/NgvWvQo.png", expiredImage: "https://i.imgur.com/NnJ5NZu.png", mapUrl: "https://i.imgur.com/hQq4r0o.png" },
  { day: 6,  from: "Lucemburk",  to: "Eindhoven",  distance: "317 km", silver: 2, gold: 0, activeImage: "https://i.imgur.com/3AeZMEv.png", expiredImage: "https://i.imgur.com/5F4D6PX.png", mapUrl: "https://i.imgur.com/Yn430Vc.png" },
  { day: 7,  from: "Rostock",    to: "Osnabrück",  distance: "407 km", silver: 3, gold: 0, activeImage: "https://i.imgur.com/dSGwDvF.png", expiredImage: "https://i.imgur.com/QyxOYRg.png", mapUrl: "https://i.imgur.com/R6s7h5F.png" },
  { day: 8,  from: "Bern",       to: "Mannheim",   distance: "407 km", silver: 0, gold: 1, activeImage: "https://i.imgur.com/2sfSVXn.png", expiredImage: "https://i.imgur.com/ewDHuOH.png", mapUrl: "https://i.imgur.com/gVul0T9.png" },
  { day: 9,  from: "Cardiff",    to: "Grimsby",    distance: "377 km", silver: 3, gold: 0, activeImage: "https://i.imgur.com/w2rUSoc.png", expiredImage: "https://i.imgur.com/kehZlEJ.png", mapUrl: "https://i.imgur.com/UOBQ5Aw.png" },
  { day: 10, from: "Hannover",   to: "Norimberk",  distance: "412 km", silver: 0, gold: 1, activeImage: "https://i.imgur.com/vcGwKcg.png", expiredImage: "https://i.imgur.com/Me7gymh.png", mapUrl: "https://i.imgur.com/mCBdZNm.png" },
  { day: 11, from: "Dortmund",   to: "Berlín",     distance: "467 km", silver: 1, gold: 1, activeImage: "https://i.imgur.com/18gwZ0O.png", expiredImage: "https://i.imgur.com/pmv7lAQ.png", mapUrl: "https://i.imgur.com/GAyL6IP.png" },
  { day: 12, from: "Duisburg",   to: "Calais",     distance: "395 km", silver: 3, gold: 0, activeImage: "https://i.imgur.com/yrxgxDs.png", expiredImage: "https://i.imgur.com/0j0ERMY.png", mapUrl: "https://i.imgur.com/ipJTjRG.png" },
  { day: 13, from: "Plymouth",   to: "Dover",      distance: "452 km", silver: 2, gold: 1, activeImage: "https://i.imgur.com/0TnFdYF.png", expiredImage: "https://i.imgur.com/kSyiqwu.png", mapUrl: "https://i.imgur.com/r26Pxxj.png" },
  { day: 14, from: "Janov",      to: "Lyon",       distance: "498 km", silver: 4, gold: 0, activeImage: "https://i.imgur.com/NipP9lx.png", expiredImage: "https://i.imgur.com/A72XvL7.png", mapUrl: "https://i.imgur.com/zpZGwEl.png" },
  { day: 15, from: "Graz",       to: "Brno",       distance: "288 km", silver: 2, gold: 0, activeImage: "https://i.imgur.com/PMHvSwA.png", expiredImage: "https://i.imgur.com/NNyCdWZ.png", mapUrl: "https://i.imgur.com/VM4Jm1Z.png" },
  { day: 16, from: "Aberdeen",   to: "Carlisle",   distance: "380 km", silver: 3, gold: 0, activeImage: "https://i.imgur.com/4bPTCzN.png", expiredImage: "https://i.imgur.com/t0kbfai.png", mapUrl: "https://i.imgur.com/BR020nO.png" },
  { day: 17, from: "Brusel",     to: "Kassel",     distance: "351 km", silver: 2, gold: 0, activeImage: "https://i.imgur.com/EYKnOq2.png", expiredImage: "https://i.imgur.com/w9YqEOp.png", mapUrl: "https://i.imgur.com/h3qeeMe.png" },
  { day: 18, from: "Bratislava", to: "Praha",      distance: "308 km", silver: 3, gold: 1, activeImage: "https://i.imgur.com/9mEKWEY.png", expiredImage: "https://i.imgur.com/KwVTWqi.png", mapUrl: "https://i.imgur.com/rgv5SzT.png" },
  { day: 19, from: "Praha",      to: "Magdeburg",  distance: "418 km", silver: 2, gold: 0, activeImage: "https://i.imgur.com/aP45OlI.png", expiredImage: "https://i.imgur.com/CWw8PcY.png", mapUrl: "https://i.imgur.com/u3vfBRr.png" },
  { day: 20, from: "Amsterdam",  to: "Kolín",      distance: "322 km", silver: 3, gold: 0, activeImage: "https://i.imgur.com/YslBqAA.png", expiredImage: "https://i.imgur.com/P3GkdQx.png", mapUrl: "https://i.imgur.com/jY5KvIk.png" },
  { day: 21, from: "Manchester", to: "Edinburgh",  distance: "357 km", silver: 3, gold: 0, activeImage: "https://i.imgur.com/BHka57R.png", expiredImage: "https://i.imgur.com/PDzEpfA.png", mapUrl: "https://i.imgur.com/tGMZqo2.png" },
  { day: 22, from: "Salzburg",   to: "Verona",     distance: "490 km", silver: 1, gold: 2, activeImage: "https://i.imgur.com/vMeys9K.png", expiredImage: "https://i.imgur.com/X4hnBu4.png", mapUrl: "https://i.imgur.com/5G2Nznd.png" },
  { day: 23, from: "Štětín",     to: "Vratislav",  distance: "340 km", silver: 2, gold: 0, activeImage: "https://i.imgur.com/iDZys7Y.png", expiredImage: "https://i.imgur.com/tmlPVR9.png", mapUrl: "https://i.imgur.com/4rMpMcq.png" },
  { day: 24, from: "Štrasburk",  to: "Miláno",     distance: "457 km", silver: 2, gold: 1, activeImage: "https://i.imgur.com/sEXcy7t.png", expiredImage: "https://i.imgur.com/IGay4XW.png", mapUrl: "https://i.imgur.com/q3FxpSk.png" }
];

// ─────────────────────────────────────────────
// PINGIHO OBCHOD – položky (bez stackování aktivních položek)
// ─────────────────────────────────────────────
const SHOP_ITEMS = {
  zimni_pneu: {
    id: 'zimni_pneu',
    emoji: '❄️',
    name: '❄️ Zimní pneumatiky',
    menuLabel: 'Zimní pneumatiky — 30 stříbrných',
    menuDesc: '+100 % stříbrných na 24h + ochrana před kalamitou a náledím.',
    price: 30,
    desc: '+100 % základních stříbrných z eventových zakázek na 24 hodin + ochrana před Sněhovou kalamitou a Náledím. *(Nelze stackovat.)*'
  },
  sane: {
    id: 'sane',
    emoji: '⏰',
    name: '⏰ Sáně na poslední chvíli',
    menuLabel: 'Sáně na poslední chvíli — 10 stříbrných',
    menuDesc: 'Jednorázově prodlouží čas na denní trasu o +2 hodiny.',
    price: 10,
    desc: 'Jednorázově prodlouží čas na dokončení denní trasy o +2 hodiny (do 20:00). *(Max 1 aktivní kus.)*'
  },
  ctyrlistek: {
    id: 'ctyrlistek',
    emoji: '🍀',
    name: '🍀 Čtyřlístek štěstí',
    menuLabel: 'Čtyřlístek štěstí — 25 stříbrných',
    menuDesc: '2× šance na výhru DLC a zlatých při příštím /kolo.',
    price: 25,
    desc: 'Jednorázově zdvojnásobí šanci na výhru DLC a zlatých žetonů při příštím zatočení v /kolo. *(Max 1 aktivní kus.)*'
  },
  talisman: {
    id: 'talisman',
    emoji: '🛡️',
    name: '🛡️ Ochranný Talisman',
    menuLabel: 'Ochranný Talisman — 20 stříbrných',
    menuDesc: 'Jednorázová ochrana před Grinchem/Trollem (max 1 ks).',
    price: 20,
    desc: 'Jednorázově tě ochrání před Grinchem nebo Trollem na cestě. *(Max 1 aktivní kus – další lze koupit až po rozbití.)*'
  },
  hh_tip: {
    id: 'hh_tip',
    emoji: '🔮',
    name: '🔮 Tajný tip na Happy Hour',
    menuLabel: 'Odhalit nejbližší Happy Hour — 5 stříbrných',
    menuDesc: 'Pingi ti soukromě prozradí přesný čas příští Happy Hour.',
    price: 5,
    desc: 'Pingi ti tajně (jen pro tvé oči) prozradí přesné datum a čas nejbližší vánoční Happy Hour.'
  },
  trucker_role: {
    id: 'trucker_role',
    emoji: '🎅',
    name: '🎅 XMAS TRUCKER 26',
    menuLabel: 'Role XMAS TRUCKER 26 — 50 stříbrných',
    menuDesc: 'Speciální vánoční role na našem Discord serveru.',
    price: 50,
    desc: 'Speciální vánoční role na Discordu.'
  }
};

// ─────────────────────────────────────────────
// 400 VÁNOČNÍCH OTÁZEK + 30 MĚST PRO PINGIHO
// ─────────────────────────────────────────────
const RAW_CHRISTMAS_QUESTIONS = `
Jaký symbol se má objevit v rozkrojeném jablku pro zdraví?~hvězdička|hvězda
Jaké zvíře uvidí ten, kdo se na Štědrý den postí?~zlaté prasátko|prasátko|zlaté prase|prase
Kolik svíček má tradiční adventní věnec?~4|čtyři
Jaký kov se lije do vody na Štědrý večer?~olovo
Z čeho se dělají štědrovečerní lodičky se svíčkou?~ořech|skořápka|vlašský ořech
Pod jakou rostlinou se o Vánocích líbá?~jmelí
Jak se jmenuje větev třešně řezaná 4. prosince?~barborka
Co se dává do peněženky z kapra pro dostatek peněz?~šupina
Co házejí svobodné dívky přes rameno pro věštění svatby?~bota|střevíc|pantofel
Kdo podle české tradice nosí dárky na Štědrý večer?~ježíšek
Kterého prosince se slaví Štědrý den?~24|24.|24.12|24.12.|24. prosince
Jak se jmenuje první svátek vánoční (25. prosince)?~boží hod|boží hod vánoční
Kdo má svátek 26. prosince?~štěpán
Kdy chodí v Česku Mikuláš s čertem a andělem?~5|5.|5.12|5.12.|5. prosince
Jaká liturgická barva patří k adventu?~fialová
Který svátek 6. ledna končí vánoční období?~tři králové|svátek tří králů
Jaká jsou tři jména Tří králů?~kašpar melichar baltazar
Jak se jmenuje mše v noci ze 24. na 25. prosince?~půlnoční|půlnoční mše
Jak se jmenuje 4. adventní neděle?~zlatá|zlatá neděle
Jak se jmenuje 1. adventní neděle?~železná|železná neděle
Jak se jmenuje 2. adventní neděle?~bronzová|bronzová neděle
Jak se jmenuje 3. adventní neděle?~stříbrná|stříbrná neděle
Co znamená latinské slovo 'adventus'?~příchod
Jak se jmenuje vyobrazení narození Ježíše s figurkami?~betlém|jesličky
Jaké tři dary přinesli Tři králové Ježíškovi?~zlato kadidlo myrha|zlato myrha kadidlo
Jakou barvu má svíčka na 3. adventní neděli (Gaudete)?~růžová
Co se podle pověry nemá dělat během štědrovečerní večeře?~vstávat od stolu|vstávat|odejít od stolu
Proč se u štědrovečerního stolu prostírá jeden talíř navíc?~pro pocestného|pro hosta|pro tuláka|pro nečekaného hosta
Jaká písmena se píší křídou na dveře na Tři králové?~k m b|k+m+b
Která světice chodila v bílém 13. prosince a kontrolovala pořádek?~lucie|svatá lucie
Co se dává pod ubrus na Štědrý den pro hojnost?~peníze|mince|šupina
Co znamená, když lodička ze skořápky dopluje doprostřed mísy?~cestování|cesta|odejde z domu
Co znamená, když se v rozkrojeném jablku objeví křížek?~nemoc|smrt|neštěstí
Kdo chodí s Mikulášem kromě anděla?~čert|čerti
Na co zvoní rodiče, když už je u stromečku naděleno?~zvonek|zvoneček
Jaký stromek se nejčastěji zdobí v Česku?~smrk|jedle|borovice
Kdy se podle tradice odstrojuje vánoční stromeček?~na tři krále|6. ledna|6.1.
Jak se jmenuje slavný mechanický betlém v Třebechovicích?~proboštův betlém|třebechovický betlém
Jakou větvičku si lidé věší nad dveře pro štěstí?~jmelí
Jaká barva jmelí se nejčastěji prodává jako nabarvená?~zlatá|zelená
Kolik dní trvá advent nejvíce?~28
Jak se jmenuje den před Štědrým dnem (23. prosince)?~štědrý předvečer|23. prosince
Které domácí zvíře mělo podle pověry o půlnoci mluvit lidskou řečí?~dobytek|kráva|kůň|zvířata
Jaký hudební nástroj často drží andělé na vánočních ozdobách?~trubka|harfa|housle
Co se tradičně věší na špičku vánočního stromečku?~hvězda|špička
Z jakého materiálu jsou nejznámější české vánoční ozdoby ze Dvora Králové?~sklo
Jak se říká prskající drátěné tyčince, která se zapaluje u stromečku?~prskavka
Co si děti píší Ježíškovi před Vánocemi?~dopis|přání|seznam přání
Jak se jmenuje předvánoční kalendář s 24 okénky?~adventní kalendář
Který měsíc je v roce poslední a patří Vánocům?~prosinec
Která ryba je nejtradičnější na českém štědrovečerním stole?~kapr
Jaká příloha se v Česku nejčastěji podává ke smaženému kaprovi?~bramborový salát|salát
Jak se jmenuje staročeské vánoční jídlo z krup a hub?~kuba|černý kuba
Jak se jmenuje sladké pletené vánoční pečivo?~vánočka
Které cukroví má tvar půlměsíce a obaluje se ve vanilkovém cukru?~vanilkové rohlíčky|rohlíčky
Jaké cukroví se slepuje marmeládou a posypává cukrem?~linecké|linecké cukroví
Jak se jinak říká cukroví 'včelí úly'?~vosí hnízda
Z jakého přírodního sladidla se pečou tradiční perníčky?~med
Jaký horký alkoholický nápoj z vína a koření voní na trzích?~svařák|svařené víno
Jak se jmenuje sladký vánoční likér ze žloutků a rumu?~vaječňák|vaječný koňak|vaječný likér
Jaké koření připomíná hvězdičku a dává se do svařáku?~badyán
Která polévka se tradičně podává na Štědrý večer?~rybí|rybí polévka
Jak se jmenuje cukroví připomínající medvědí tlapky?~pracny|medvědí tlapky
Jaké sušené ovoce se tradičně dává do vánočky?~rozinky|hrozinky
Jak se jmenuje německé vánoční pečivo obalené v cukru?~štola|vánoční štola
Jak se jmenuje italská vysoká vánoční bábovka?~panettone
Jaké koření v podobě sušených poupat se píchá do pomerančů?~hřebíček
Jaká voňavá kůra tropického stromu patří do perníčků?~skořice
Která drůbež se jí na Vánoce v USA a Británii místo kapra?~krocan|krůta
Jaká je hlavní ingredience cukroví zvaného kokosky?~kokos
Jaký horký nápoj s rumem, čajem a kořením se pije na trzích?~punč
Z čeho se dělá tradiční bílá poleva na zdobení perníčků?~bílek a cukr|bílková|cukr a bílek
Jaká omáčka se tradičně podává k rybě na černo?~švestková|povidlová|černá omáčka
Co se v Česku často smaží místo kapra pro ty, co nejedí ryby?~řízek|vinná klobása
Jak se jmenuje stočená masová specialita, která se peče na Vánoce?~vinná klobása
Z jakých ořechů se nejčastěji pečou vanilkové rohlíčky?~vlašské|vlašský ořech|lískové
Jaké malé kuličky z piškotů, kakaa a rumu jsou nepečeným cukrovím?~rumové kuličky|rafaelo
Jaké cukroví má uprostřed marmeládu a jmenuje se podle rakouského města?~linecké|linecké koláčky
Jaké bílé cukroví se peče jen z bílků a cukru?~sněhové pusinky|pusinky
Jaká zelenina nesmí chybět v klasickém bramborovém salátu kromě brambor?~mrkev|hrášek|okurka|cibule|celer
Jaké sladké ovoce se dává do křížal?~jablko|hruška|švestka
Z kolika pramenů se nejčastěji plete klasická česká vánočka?~9|devět|6|šest
Co se dává do těsta perníčků, aby nakynuly?~jedlá soda|prášek do pečiva|kypřicí prášek
Jaký ořech se tradičně dává na vršek vánočky před pečením?~mandle
Jak se jmenuje sladký bílý krém z medu a ořechů prodávaný na trzích?~turecký med
Jak se jmenuje horký nápoj z rumu a horké vody s citronem?~grog
Které zelené koření se někdy přidává do vánočního punče a perníku?~kardamom|anýz
Jak se jmenuje cukroví z odpalovaného těsta plněné krémem?~věnečky|větrníky
Jaký tuk se tradičně používá do poctivého vánočního cukroví?~máslo
Co se jí na Štědrý den v Polsku jako polévka z červené řepy?~boršč
Jaký dezert se tradičně zapaluje rumem v Británii?~vánoční pudink|pudink
Jak se jmenuje francouzský vánoční dort ve tvaru polena?~vánoční poleno|buche de noel
Která ryba se kromě kapra v Česku často dává na štědrovečerní stůl?~losos|pstruh|candát|filé
Jak se jmenuje kulaté cukroví z ořechů s krémem a čokoládovou polevou?~išelské dortíčky|išelky
Jaké ovoce z tropů voní o Vánocích v každé domácnosti?~mandarinka|pomeranč
Co se dává dovnitř vosích hnízd kromě krému?~piškot
Jak se říká ořechovému cukroví pečenému ve formičkách ve tvaru skořápek?~ořechy|plněné ořechy
Který teplý nealkoholický nápoj z jablek se pije na trzích?~horký mošt|mošt|jablečný mošt
Jak se jmenuje sladké pečivo z lístkového těsta s jablky a skořicí?~štrúdl|závin
Jaký nápoj se tradičně pije o půlnoci na Silvestra?~šampaňské|sekt|bohemia sekt
Jak se jmenuje slavná pohádka z roku 1973 s Libuší Šafránkovou?~tři oříšky pro popelku|popelka
Jak se jmenoval kůň Popelky v Třech oříšcích?~jurášek
Jak se jmenovala sova v Třech oříšcích pro Popelku?~rozárka
Jak se jmenuje hlavní dětský hrdina filmu Sám doma?~kevin|kevin mccallister
Do kterého města letěla rodina v prvním díle Sám doma?~paříž|paris
Jak se jmenuje zelený chlupatý tvor, který chtěl ukrást Vánoce?~grinch
Jak se jmenoval anděl v pohádce Anděl Páně?~petronel
Jak se jmenoval čert v pohádce Anděl Páně?~uriáš
Z jakého filmu je hláška 'Kde udělali soudruzi z NDR chybu'?~pelíšky
Jak se jmenovala hlavní dívka v pohádce Mrazík?~nastěnka
Jak se jmenoval nápadník Nastěnky v pohádce Mrazík?~ivánek|ivan
Jakou věc chtěl Máchal vrátit v pohádce S čerty nejsou žerty?~kabát|kožich
Jak se jmenuje animovaný film o vlaku na severní pól?~polární expres|polar express
Kdo v Byl jednou jeden král řekl, že má krále rád jako sůl?~maruška
Jak se jmenuje pohádka s princeznou Krasomilou a králem Miroslavem?~pyšná princezna
Jakou přezdívku měli zloději Harry a Marv v Sám doma 1?~mokří banditi
Která herečka hrála princeznu Ladu se zlatou hvězdou?~marie kyselková|kyselková
Jak se jmenoval pes Grinche?~max
V jaké pohádce hraje čert Janek a mlynářův syn Petr?~s čerty nejsou žerty
Jak se jmenuje pohádka s princeznou Jasněnkou?~o princezně jasněnce a létajícím ševci|jasněnka
Jak se jmenuje město, kde se odehrává Sám doma 2?~new york
Jakou barvu šatů měla Popelka na plese v Třech oříšcích?~růžová|bílá
Kdo hrál prince v Třech oříšcích pro Popelku?~pavel trávníček|trávníček
Jak se jmenovala zlá sestra Nastěnky v Mrazíkovi?~marfuša
V jakém domku bydlela Baba Jaga v Mrazíkovi?~na kuří nožce|chaloupka na kuří nožce
Kdo hrál krále Já I. v pohádce Byl jednou jeden král?~jan werich|werich
Kdo hrál čerta Uriáše v Anděl Páně?~jiří dvořák|dvořák
Kdo hrál anděla Petronela v Anděl Páně?~ivan trojan|trojan
Jak se jmenuje pohádka, kde kovář Mikeš hledá siláky?~o statečném kováři
Jak se jmenuje pohádka, kde hraje hlavní roli čert Bonifác?~čertí brko
Jaký vánoční akční film s Brucem Willisem se odehrává v mrakodrapu Nakatomi?~smrtonosná past|die hard
Jak se jmenuje romantický vánoční film s Hughem Grantem (Love Actually)?~láska nebeská
Jak se jmenuje animovaná pohádka od Disneyho se sestrami Elsou a Annou?~ledové království|frozen
Jak se jmenuje veselý sněhulák z Ledového království?~olaf
Jak se jmenuje sob z Ledového království?~sven
Ve které pohádce zpívají 'Dělání, dělání, všechny smutky zahání'?~princové jsou na draka
Z jaké pohádky je písnička 'Není nutno, aby bylo přímo veselo'?~tři veteráni
Jaké tři kouzelné věci dostali vojáci v Třech veteránech?~klobouk harfička měšec|cylindr harfa měšec
Kdo hrál tatínka Šebka v Pelíškách?~miroslav donutil|donutil
Kdo hrál tatínka Krause v Pelíškách?~jiří kodet|kodet
Jaký předmět se rozpustil v horkém kafi v Pelíškách?~lžička|nerozbitná lžička|umělohmotná lžička
Jak se jmenuje film z roku 1982 'S tebou mě baví...'?~svět|s tebou mě baví svět
Kam odjeli tátové s dětmi v komedii S tebou mě baví svět?~na hory|do beskydu|beskydy|na chalupu
Jak se jmenuje pohádka s princeznou Arabelou a kouzelným prstenem?~arabela
Jak se jmenoval zlý čaroděj v Arabele?~rumburak
Která pohádka má v názvu 'Šíleně smutná...'?~princezna|šíleně smutná princezna
Kdo hrál šíleně smutnou princeznu?~helena vondráčková|vondráčková
Kdo hrál prince Václava v Šíleně smutné princezně?~václav neckář|neckář
Jak se jmenuje pohádka, kde se čerti váží na váze hříšníků?~s čerty nejsou žerty
Jak se jmenuje zlá macecha v S čerty nejsou žerty?~dorota máchalová|máchalová
Jak se jmenuje pohádka s vodníkem a čertíkem z mlýna?~princezna ze mlejna
Jak se jmenuje hlavní hrdinka v Princezně ze mlejna?~eliška
Jak se jmenuje mládenec z Princezny ze mlejna?~jindřich
Který režisér natočil Princeznu ze mlejna a Z pekla štěstí?~zdeněk troška|troška
Jak se jmenuje hlavní postava v americkém filmu Vánoční skřítek (Elf)?~buddy
Jak se jmenuje lakomec z Dickensovy Vánoční koledy?~scrooge|ebenezer scrooge|vydřigroš
Kolik duchů navštívilo lakomce Scrooge ve Vánoční koledě?~4|čtyři|3|tři
Jak se jmenuje česká pohádka o Plaváčkovi a třech zlatých vlasech?~tři zlaté vlasy děda vševěda
Jakou známou větou končí většina českých pohádek ('Zazvonil zvonec a ...')?~pohádky je konec
Jak se jmenuje vánoční animák na Netflixu o pošťákovi a výrobci hraček?~klaus
Jak se jmenuje rakouská koleda začínající 'Tichá noc, svatá noc'?~tichá noc|silent night
Doplň koledu: 'Půjdem spolu do Betléma, dujdaj, dujdaj, ...'~dujdaj dá|dá
Jak se jmenuje sob Santa Clause s červeným nosem?~rudolf|rudolph
Která zpěvačka nazpívala 'All I Want for Christmas Is You'?~mariah carey|carey
Která skupina nazpívala hit 'Last Christmas'?~wham|wham!
Kdo složil Českou mši vánoční ('Hej, mistře')?~jakub jan ryba|ryba
Ve které oblasti ve Finsku má sídlo Santa Claus?~laponsko|rovaniemi
Jak se jmenuje dědeček, který nosí dárky v Rusku?~děda mráz
Jak se jmenují alpské rohaté příšery v Rakousku?~krampus
Jak se jmenuje čarodějnice nosící dárky v Itálii?~befana|la befana
Kudy vstupuje Santa Claus do domu?~komínem|komín
Co nechávají americké děti u stromečku Santovi?~mléko a sušenky|sušenky|mléko|cookies
Doplň koledu: 'Nesem vám noviny, poslouchejte, z betlémské krajiny, ...'~pozor dejte
Jak se anglicky řekne píseň 'Rolničky, rolničky'?~jingle bells
Kolik sobů táhne sáně Santa Clause včetně Rudolfa?~9|devět
Ve kterém městě se podle Bible narodil Ježíš?~betlém
Který zpěvák nazpíval slavnou píseň 'Půlnoční'?~václav neckář|neckář
Kdo nazpíval českou 'Purpuru' s Jiřím Šlitrem?~jiří suchý|suchý
Kdo pomáhá Santa Clausovi v dílně na hračky?~skřítci|elfové|elf|skřítek
Který svatý inspiroval postavu Santa Clause?~mikuláš|svatý mikuláš
Doplň koledu: 'Narodil se Kristus Pán, ...'~veselme se
Doplň koledu: 'Štědrej večer nastal, ...'~koledy přichystal
Doplň koledu: 'Jak jsi krásné, neviňátko, ...'~vprostřed bídy nebožátko
Který český zpěvák nazpíval 'Vánoce, Vánoce přicházejí'?~karel gott|gott
Jak se jmenuje zpěvák z kapely Wham!, který nazpíval Last Christmas?~george michael
Který britský zpěvák nazpíval vánoční hit 'Driving Home for Christmas'?~chris rea
Který kanadský zpěvák je známý slavným vánočním albem 'Christmas'?~michael bublé|bublé
Jak se jmenuje klasický vánoční balet od Čajkovského?~louskáček
Jak se jmenuje vnučka Dědy Mráze?~sněhurka
Které zvíře zahřívá jesličky v Betlémě?~osel|vůl|ovečka
Jak se jmenovala matka Ježíše?~marie|panna marie
Jak se jmenoval pěstoun (otec) Ježíše?~josef|svatý josef
Který anděl zvěstoval Marii narození Ježíše?~gabriel|archanděl gabriel
Který král chtěl podle Bible najít novorozeného Ježíše?~herodes
Doplň hit Jana Ledeckého: 'Sliby se maj plnit ...'~o vánocích
Kdo zpívá vánoční píseň 'Vánoční' s Richardem Krajčem (Kryštof)?~karel gott|gott
Která česká zpěvačka nazpívala album 'Bílé Vánoce'?~lucie bílá|bílá
Doplň anglickou koledu: 'We Wish You a Merry ...'~christmas
Doplň píseň: 'Štěstí, zdraví, pokoj svatý ...'~vinšujeme vám
Jaký hudební nástroj doprovází pastýře v koledě 'Pásli ovce valaši'?~dudy|fujara|píšťalka
Jak se jmenuje slavná píseň Johna Lennona 'Happy Xmas (...)'?~war is over
Jak se jmenuje skupina, která nazpívala 'Merry Xmas Everybody'?~slade
Jaká píseň od Binga Crosbyho je nejprodávanějším singlem historie ('White ...')?~christmas|white christmas
Který zpěvák nazpíval 'Feliz Navidad'?~jose feliciano|feliciano
Co znamená španělsky 'Feliz Navidad'?~veselé vánoce|šťastné vánoce
Co znamená německy 'Frohe Weihnachten'?~veselé vánoce
Co znamená francouzsky 'Joyeux Noël'?~veselé vánoce
Jak se jmenuje finský Santa Claus?~joulupukki
Jak se říká Santa Clausovi ve Velké Británii?~father christmas
Kdo nosí dárky dětem v Nizozemsku 5. prosince?~sinterklaas
Jaké barvy má tradičně oblek Santa Clause?~červená a bílá|červená
Jak se jmenuje slavná reklama s červeným vánočním kamionem?~coca cola|cocacola
Co má Santa Claus přes rameno plné dárků?~pytel
Čím jezdí Santa Claus po obloze?~sáně|saně
Jaký zvuk dělá Santa Claus, když se směje?~ho ho ho|hohoho
Kolik cípů má každá skutečná sněhová vločka?~6|šest
Jak se nazývá den kolem 21. prosince, kdy je nejkratší den?~zimní slunovrat|slunovrat
Jaká je v Česku minimální hloubka dezénu zimních pneu u osobáku (v mm)?~4|4 mm|čtyři
Jak se nazývá poslední den v roce (31. prosince)?~silvestr
Z jaké země pochází tradice zdobení vánočního stromečku?~německo
Který jehličnan se nejčastěji kupuje jako stromeček a nepíchá tolik?~jedle|kavkazská jedle
Jak se říká neviditelnému ledu na silnici v zimě?~černý led|náledí
Která barva je nejvíc spojena se Santa Clausem?~červená
Co se nejčastěji používá k posypu zasněžených dálnic?~sůl|posypová sůl
Jaká je teplota bodu mrazu vody ve stupních Celsia?~0|nula
Jak se jmenuje známý vánoční květ s červenými listy?~vánoční hvězda|poinsettie
Jak se jmenuje největší hora České republiky?~sněžka
Které pohoří je nejvyšší v Evropě (pokud nepočítáme Kavkaz)?~alpy
Jak se nazývá sesuv velké masy sněhu ze svahu?~lavina
Jak se jmenuje obydlí ze sněhových kvádrů, které staví Inuité?~iglú
Který pták neumí létat, ale skvěle plave v ledové vodě?~tučňák
Na kterém pólu žijí lední medvědi?~severní|severní pól|arktida
Na kterém pólu žijí tučňáci?~jižní|jižní pól|antarktida
Jak se říká zimnímu spánku medvědů nebo ježků?~hibernace
Jak se jmenuje barevný světelný úkaz na zimní obloze na severu?~polární záře|aurora
Jak se říká zmrzlé vodě visící ze střechy jako špička?~rampouch
Jak se říká silnému zimnímu větru se sněhem?~vánice|sněhová bouře|blizzard
Jaký zimní ptáček má typickou červenou hruď?~hýl|hýl obecný|červenka
Která jehličnatá dřevina na zimu opadává?~modřín
Jak se jmenuje nejchladnější kontinent na Zemi?~antarktida
Jaký měsíc je v Česku statisticky nejchladnější?~leden
Jak se říká bílé vrstvě ledu, která se ráno udělá na autě a trávě?~jinovatka|námraza|mráz
Jaká je teplota varu vody, když si v zimě vaříš čaj (ve °C)?~100|sto
Které zvíře táhne psí spřežení na severu?~husky|malamut|pes
Jak se jmenuje bílý medvěd žijící v Arktidě?~lední medvěd
Co se stane s vodou, když zmrzne – zvětší nebo zmenší objem?~zvětší
Jak se jmenuje věda, která zkoumá počasí?~meteorologie
Jakou barvu má ve skutečnosti kůže pod bílou srstí ledního medvěda?~černá
Jak se říká bílému zajíci, který v zimě mění barvu srsti?~zajíc bělák|bělák
Který živočich si na zimu schovává oříšky do dutin stromů?~veverka
Jak se nazývá nejsevernější bod Země?~severní pól
Jaké je chemické označení vody, ze které vzniká sníh?~h2o
Jak se říká ledovému dešti, který okamžitě namrzá na silnici?~ledovka
Jaký je nejvyšší vrchol Alp?~mont blanc
Jak se jmenuje zimní období bez slunce za polárním kruhem?~polární noc
Který strom má šišky, které rostou směrem nahoru?~jedle
Který strom má dlouhé jehlice po dvou ve svazečku?~borovice
Jak se jmenuje stroj, který upravuje lyžařské sjezdovky?~rolba
Jak se jmenuje bílý krystalický prášek padající z mraků v zimě?~sníh
Jaký předmět se používá na odhrnování sněhu z chodníku?~lopata|hrablo
Co se dává na boty při chůzi po zledovatělých horách?~mačky|nesmeky
Jak se říká hromadě navátého sněhu u silnice?~závěj
Jaké roční období nastává po zimě?~jaro
Jaké roční období předchází zimě?~podzim
Který den v prosinci začíná astronomická zima?~21|21.|21.12|21. prosince
V jakém státě se slaví Vánoce v létě na pláži?~austrálie|nový zéland
Které město v Německu je proslulé jedním z nejstarších vánočních trhů (Christkindlesmarkt)?~norimberk
V jaké zemi lidé na Vánoce tradičně jedí kuře z KFC?~japonsko
Ve kterém městě stojí slavný vánoční strom před Rockefellerovým centrem?~new york
Kde se v roce 1818 poprvé zpívala koleda Tichá noc (země)?~rakousko
Která země daruje každý rok Londýnu vánoční strom na Trafalgar Square?~norsko
Kdy se slaví pravoslavné Vánoce podle juliánského kalendáře?~7. ledna|7.1.|7
Jak se jmenuje tradiční španělská vánoční loterie s obří výhrou?~el gordo
Co dělají lidé ve Španělsku o půlnoci na Silvestra při každém úderu zvonu?~jí hrozny|hroznové víno|12 hroznů
Kdy dostávají dárky děti ve Španělsku nejčastěji?~na tři krále|6. ledna
Jak se jmenuje židovský svátek světel slavící se v prosinci?~chanuka
Jak se jmenuje svícen používaný o svátku Chanuka?~menora|chanukija
V které zemi se o Vánocích schovávají košťata kvůli čarodějnicím?~norsko
V které zemi se na vánoční stromeček věší ozdoba okurky (Weihnachtsgurke)?~německo|usa
Ve kterém městě stojí slavný velký vánoční strom na Staroměstském náměstí?~praha
Jaká barva je typická pro skotský vánoční kostkovaný vzor (tartan)?~červená|zelená
Ve které zemi vznikly v 19. století první vánoční pohlednice?~anglie|velká británie|británie
Během které války proběhlo slavné vánoční příměří v roce 1914?~první světová|1. světová
Jaký sport si zahráli vojáci při vánočním příměří v roce 1914?~fotbal
Jak se jmenuje slavné město ve Francii zvané 'hlavní město Vánoc'?~štrasburk|strasbourg
V jakém století se v Česku rozšířily vánoční stromečky?~19|19. století
V jakém českém městě byl v roce 1924 postaven první veřejný vánoční strom republiky?~brno
Jak se jmenuje spisovatel, který stál za prvním vánočním stromem v Brně?~rudolf těsnohlídek|těsnohlídek
Jak se jmenuje slavný vánoční trh ve Vídni před radnicí?~christkindlmarkt|rathausplatz
Které polské město má slavné vánoční trhy na Hlavním náměstí (Rynek Główny)?~krakov
Jak se jmenuje tradiční švédská vánoční koza ze slámy?~gävle|vánoční koza|julbocken
Kdy se ve Švédsku slaví svátek svaté Lucie?~13. prosince|13.12.
Jaký svátek se slaví v USA a Británii 26. prosince?~boxing day
Co si lidé v Británii tradičně tahají u štědrovečerního stolu (praskací trubička)?~cracker|christmas cracker
Co bývá uvnitř britského Christmas cracker kromě vtipu?~papírová koruna|koruna|dáreček
Jak se říká polskému Štědrému večeru?~wigilia
Kolik chodů má tradiční polská štědrovečerní večeře?~12|dvanáct
Co si Poláci lámou před večeří na Štědrý večer?~oplatka|oplatek
Jak se jmenuje tradiční slovenská vánoční polévka z kysaného zelí?~kapustnica
Která země má vánoční trpaslíky jménem Nisse?~dánsko|norsko
Jak se jmenuje vánoční postava v Islandu (13 bratrů)?~yule lads|jólasveinar
Která americká firma pomohla ve 30. letech zpopularizovat dnešní podobu Santa Clause?~coca cola|cocacola
Který anglický spisovatel napsal novelu Vánoční koleda?~charles dickens|dickens
Který dánský pohádkář napsal pohádku Děvčátko se sirkami?~hans christian andersen|andersen
Jak se jmenuje hlavní město Laponska ve Finsku?~rovaniemi
Jak se jmenuje slavný vánoční trh v Drážďanech?~striezelmarkt
Co znamená zkratka 'Xmas'?~vánoce|christmas
Které písmeno řecké abecedy představuje 'X' ve slově Xmas?~chí|chi
Kdy začíná církevní rok?~první adventní neděli|1. adventní neděle|adventem
Jak se jmenuje starý římský zimní svátek, ze kterého vychází část vánočních zvyků?~saturnálie
Ve které zemi je tradicí půst na Štědrý den až do první hvězdy?~polsko|česko|slovensko
Jak se jmenuje slavná hvězda, která vedla Tři krále?~betlémská hvězda
V jakém roce se narodil Ježíš podle našeho letopočtu (přibližně)?~0|1
Kolik dní je mezi Štědrým dnem a Silvestrem?~7|sedm
Jak se jmenuje první den nového roku (1. ledna)?~nový rok
Ve kterém roce vyšla hra Euro Truck Simulator 2?~2012
Jak se jmenuje český výrobce hry Euro Truck Simulator 2?~scs software|scs
Jak se nazývá každoroční vánoční event od SCS Software na World of Trucks?~christmas winterland|winterland|christmas event
Jak se jmenuje náš firemní tučňák, který v tomto eventu vede vánoční obchod?~pingi
Která dvě města v ETS2 tvoří nejslavnější a nejucpanější silnici na TruckersMP?~calais duisburg|duisburg calais
Která švédská značka kamionů má ve znaku gryfa?~scania
Která švédská značka kamionů má ve znaku šipku v kruhu?~volvo
Která německá značka kamionů má ve znaku třícípou hvězdu?~mercedes|mercedes benz
Která německá značka kamionů má ve znaku lva?~man
Která nizozemská značka kamionů se skládá ze tří písmen?~daf
Která italská značka kamionů vyrábí model S-Way a Stralis?~iveco
Která francouzská značka kamionů má ve znaku kosočtverec?~renault
Jak se jmenuje nejznámější česká značka nákladních aut z Kopřivnice?~tatra
Jaká je maximální povolená rychlost kamionu na českých dálnicích (v km/h)?~80
Jaká je maximální povolená rychlost na serveru Simulation 1 v TruckersMP (v km/h)?~110
Jak se jmenuje zařízení v kamionu, které zaznamenává dobu jízdy a odpočinku?~tachograf
Jak se říká brzdě na převodovce kamionu, která šetří běžné brzdy z kopce?~retardér|motorová brzda
Jak se jmenuje kapalina na snižování emisí u dieselových kamionů?~adblue
Co musí řidič nasadit na kola kamionu při extrémním sněhu v horách?~sněhové řetězy|řetězy
Jaký je v ETS2 nejznámější model kamionu značky Mercedes-Benz?~actros
Jaký je nejsilnější sériový model Volvo v ETS2 (řada)?~fh|fh16
Jak se jmenuje nová řada kamionů DAF oceněná jako Truck of the Year?~xg|xg+|xf
Jak se jmenuje multiplayerová modifikace pro ETS2 a ATS?~truckersmp|tmp
Jak se jmenuje americký bratr hry Euro Truck Simulator 2?~american truck simulator|ats
Které DLC pro ETS2 přidává Česko, Polsko a Slovensko?~going east
Které DLC pro ETS2 přidává Dánsko, Norsko a Švédsko?~scandinavia|skandinávie
Které DLC pro ETS2 přidává Španělsko a Portugalsko?~iberia
Které DLC pro ETS2 přidává Řecko?~greece|řecko
Které DLC pro ETS2 přidává Chorvatsko, Srbsko a Bosnu?~west balkans|západní balkán
Které DLC pro ETS2 přidává Itálii?~italia|itálie
Které DLC pro ETS2 přidává Francii?~vive la france|francie
Jak se jmenuje aplikace na logování zakázek z ETS2 kromě TruckyApp?~trucksbook
Kolik kilometrů má zhruba celá trasa z Prahy do Brna po D1?~200|205|210
Jaké označení má hlavní česká dálnice spojující Prahu a Brno?~d1
Který horský průsmyk v Alpách spojuje Rakousko a Itálii?~brenner|brennerský průsmyk
Který slavný podmořský tunel spojuje Francii a Velkou Británii?~eurotunel|kanál la manche
Na které straně silnice se jezdí ve Velké Británii?~vlevo|levé|nalevo
Jakou barvu mají v Česku dálniční značky?~zelená
Jakou barvu mají dálniční značky v Německu?~modrá
Jak se říká dlouhému kamionu se dvěma návěsy (např. ve Skandinávii)?~hct|double|silniční vlak
Jak se jmenuje část tahače, kde řidič spí?~kabina|spací kabina|lůžko
Jaké světlo na střeše kamionu bliká oranžově při nadrozměrném nákladu?~maják
Jaká je nejčastější barva pistole na naftu na čerpací stanici?~černá
Co znamená zkratka VTC ve světě ETS2?~virtual trucking company|virtuální firma
Jak se jmenuje systém proti zablokování kol při brzdění na ledu?~abs
Jaká je v Česku maximální délka klasického kamionu s návěsem (v metrech)?~16.5|16,5
Kolik hodin může řidič kamionu v EU běžně řídit bez přestávky?~4.5|4,5
Jak dlouhou přestávku musí mít řidič kamionu po 4,5 hodinách jízdy (v minutách)?~45
Který známý německý výrobce návěsů má ve znaku slona?~schmitz|schmitz cargobull
Který výrobce návěsů používá v ETS2 logo s korunkou?~krone
Jak se jmenuje český výrobce návěsů a nástaveb ze Senice na Hané?~panav|schwarzmüller
Jaká barva je hlavní firemní barva našeho eventu (#FF2C57)?~růžová|červená|karmínová
Jak se jmenuje slavný alpský tunel ve Švýcarsku dlouhý téměř 17 km?~gotthard|gotthardský tunel
Které město v Polsku je známé obřím přístavem u Baltského moře?~gdaňsk|štětín|gdyně
Které město v Nizozemsku má největší námořní přístav v Evropě?~rotterdam
Který zimní sport se hraje na ledě s pukem a hokejkou?~hokej|lední hokej
Který zimní sport spojuje běh na lyžích a střelbu z malorážky?~biatlon
Jak se jmenuje olympijský sport na ledě s kameny a košťaty?~curling
Jaké prkno se používá na sjíždění sjezdovky bokem?~snowboard
Jak se jmenuje česká olympijská vítězka na snowboardu i lyžích?~ester ledecká|ledecká
Jak se jmenuje slavná česká rychlobruslařka?~martina sáblíková|sáblíková
V jakém sportu soutěží skokani na můstku v Harrachově?~skoky na lyžích
Jak se jmenuje známý 50km závod na běžkách v Jizerských horách?~jizerská 50|jizerská padesátka
Jak se jmenuje tradiční český zimní nápoj z horkého mléka a kakaa?~kakao|horká čokoláda
Co se tradičně jí v Česku na Nový rok 1. ledna pro peníze?~čočka
Jaká drůbež se podle pověry nemá jíst na Nový rok, aby neuletělo štěstí?~kuře|drůbež|kachna|husa
Co se o půlnoci na Silvestra odpaluje na oblohu?~ohňostroj|rachejtle|pyrotechnika
Kolik dní má přestupný rok?~366
Kolik dní má běžný rok?~365
Kolik dní má měsíc prosinec?~31
Jak se jmenuje pohádková bytost ze sněhu s mrkví místo nosu?~sněhulák
Z kolika koulí se nejčastěji staví sněhulák?~3|tři
Co má sněhulák nejčastěji na hlavě místo čepice?~hrnec|kyblík|klobouk
Jaký teplý kus oblečení se nosí v zimě kolem krku?~šála
Jak se říká rukavicím, kde jsou všechny prsty pohromadě kromě palce?~palčáky
Jak se jmenuje zimní čepice s kuličkou nahoře?~kulich
Jaký dřevěný dopravní prostředek používají děti na kopci ve sněhu?~sáňky|sáně|boby
Jak se jmenuje nejznámější český večerníček o dvou medvědech od Kolína?~pojďte pane budeme si hrát
Jak se jmenuje město v Česku proslulé výrobou tradičních perníků?~pardubice
Jak se jmenuje známý vánoční závod otužilců ve Vltavě v Praze?~memoriál alfreda nikodéma|otužilci
Které znamení zvěrokruhu začíná 22. prosince?~kozoroh
Které znamení zvěrokruhu končí 21. prosince?~střelec
Jak se jmenuje nejdelší noc v roce?~zimní slunovrat
Jaký dárek dostane zlobivé dítě od čerta místo sladkostí?~uhlí|brambory
Co si lidé přejí přesně o půlnoci 1. ledna?~šťastný nový rok|pf
`;

const CHRISTMAS_QUESTIONS = RAW_CHRISTMAS_QUESTIONS
  .trim()
  .split('\n')
  .map(line => {
    const [q, ans] = line.split('~');
    return { q, a: ans.split('|') };
  });

const ANAGRAM_CITIES = [
  { name: "Praha", answers: ["praha", "prague"] }, { name: "Brno", answers: ["brno"] }, { name: "Ostrava", answers: ["ostrava"] }, { name: "Bratislava", answers: ["bratislava"] }, { name: "Berlín", answers: ["berlin", "berlín"] },
  { name: "Hamburk", answers: ["hamburk", "hamburg"] }, { name: "Mnichov", answers: ["mnichov", "munich"] }, { name: "Duisburg", answers: ["duisburg"] }, { name: "Calais", answers: ["calais"] }, { name: "Amsterdam", answers: ["amsterdam"] },
  { name: "Rotterdam", answers: ["rotterdam"] }, { name: "Paříž", answers: ["pariz", "paříž", "paris"] }, { name: "Štrasburk", answers: ["strasburk", "štrasburk", "strasbourg"] }, { name: "Lyon", answers: ["lyon"] }, { name: "Milán", answers: ["milan", "milán", "milano"] },
  { name: "Benátky", answers: ["benatky", "benátky", "venice"] }, { name: "Lublaň", answers: ["lublan", "lublaň", "ljubljana"] }, { name: "Budapešť", answers: ["budapest", "budapešť"] }, { name: "Vídeň", answers: ["viden", "vídeň", "vienna"] }, { name: "Salzburg", answers: ["salzburg", "salcburk"] },
  { name: "Frankfurt", answers: ["frankfurt"] }, { name: "Kodaň", answers: ["kodan", "kodaň", "copenhagen"] }, { name: "Londýn", answers: ["londyn", "londýn", "london"] }, { name: "Varšava", answers: ["varsava", "varšava", "warsaw"] }, { name: "Krakov", answers: ["krakov", "krakow"] },
  { name: "Poznaň", answers: ["poznan", "poznaň"] }, { name: "Štětín", answers: ["stetin", "štětín", "szczecin"] }, { name: "Brusel", answers: ["brusel", "brussels"] }, { name: "Lucemburk", answers: ["lucemburk", "luxembourg"] }, { name: "Innsbruck", answers: ["innsbruck"] }
];

// ─────────────────────────────────────────────
// ADVENT – časová okna (Den 1 = 7.12. 18:00 CET)
// ─────────────────────────────────────────────
function getWindow(day) {
  const start = Date.UTC(YEAR, 11, 6 + day, 17, 0, 0);
  const end   = Date.UTC(YEAR, 11, 7 + day, 17, 0, 0);
  return { start, end };
}

function loadConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return null;
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
}

function getTodaysDay(nowMs) {
  for (const r of ROUTES) {
    const { start, end } = getWindow(r.day);
    if (nowMs >= start && nowMs < end) return r.day;
  }
  return null;
}

function buildEmbed(route, state) {
  const { start, end } = getWindow(route.day);
  const st = new Date(start);
  const en = new Date(end);

  const timeText = `${st.getUTCDate()}.12. ${String(st.getUTCHours() + 1).padStart(2, '0')}:00 – ${en.getUTCDate()}.12. ${String(en.getUTCHours() + 1).padStart(2, '0')}:00`;

  let description = "";
  let imageUrl = "";
  const color = state === "ACTIVE" ? BRAND_COLOR : 0x555555;

  if (state === "ACTIVE") {
    const rewardParts = [];
    if (route.gold > 0) rewardParts.push(`${G()} ${route.gold}`);
    if (route.silver > 0) rewardParts.push(`${S()} ${route.silver}`);
    const rewardStr = rewardParts.length ? rewardParts.join(' + ') : '—';

    description =
      `**Trasa je právě AKTIVNÍ!** *(uznává se v obou směrech, Reálná statistika = 2× základ)*\n\n` +
      `**Trasa:** ${route.from} ↔ ${route.to}\n` +
      `**Orientační délka:** ${route.distance}\n` +
      `**Základní odměna:** ${rewardStr}\n` +
      `**Čas:** ${timeText}\n\n` +
      `Klikni na tlačítko níže a otevři si mapu trasy 👇`;
    imageUrl = route.activeImage;
  } else {
    description =
      `**Tato vánoční trasa už je UKONČENÁ.**\n` +
      `Žetony za ni už nezískáš, ale mapu si stále můžeš prohlédnout tlačítkem níže.`;
    imageUrl = route.expiredImage;
  }

  return {
    title: `🎄 Adventní kalendář 2026 – Den #${route.day}`,
    description,
    color,
    footer: {
      text: `LTR Adventní kalendář 2026 • Den ${route.day} z ${ROUTES.length}`,
      icon_url: CHRISTMAS_LOGO_URL
    },
    thumbnail: {
      url: CHRISTMAS_LOGO_URL
    },
    image: { url: imageUrl }
  };
}

function buildRouteButton(route, state) {
  const isExpired = state === "EXPIRED";
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`route_map_${route.day}`)
        .setLabel(isExpired ? "🔒 Trasa je neaktivní (Zobrazit mapu)" : "🗺️ Zobrazit mapu trasy")
        .setStyle(isExpired ? ButtonStyle.Secondary : ButtonStyle.Primary)
    )
  ];
}

function normalizeLocation(raw) {
  if (!raw) return '';
  let s = String(raw).trim();
  s = s.replace(/^<a?:[^>]+>\s*/, '');
  s = s.replace(/^:[^:\s]+:\s*/, '');
  s = s.replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '');
  s = s.replace(/^[^A-Za-zÀ-ž]+/, '');
  return s.trim();
}

// ─────────────────────────────────────────────
// Normalizace měst + aliasy pro všech 24 tras
// ─────────────────────────────────────────────
const CITY_SYNONYMS = {
  'klagenfurt': 'klagenfurt', 'klagenfurt am worthersee': 'klagenfurt', 'celovec': 'klagenfurt',
  'bratislava': 'bratislava', 'pressburg': 'bratislava',
  'paris': 'paris', 'pariz': 'paris',
  'london': 'london', 'londyn': 'london', 'londres': 'london',
  'antwerp': 'antwerp', 'antverpy': 'antwerp', 'antwerpen': 'antwerp', 'anvers': 'antwerp',
  'groningen': 'groningen',
  'munich': 'munich', 'munchen': 'munich', 'mnichov': 'munich',
  'zurich': 'zurich', 'zuerich': 'zurich', 'zurych': 'zurich', 'curych': 'zurich',
  'linz': 'linz', 'linec': 'linz',
  'wroclaw': 'wroclaw', 'breslau': 'wroclaw', 'vratislav': 'wroclaw',
  'luxembourg': 'luxembourg', 'luxemburg': 'luxembourg', 'lucemburk': 'luxembourg',
  'eindhoven': 'eindhoven',
  'rostock': 'rostock',
  'osnabruck': 'osnabruck', 'osnabrueck': 'osnabruck',
  'bern': 'bern', 'berne': 'bern',
  'mannheim': 'mannheim',
  'cardiff': 'cardiff',
  'grimsby': 'grimsby',
  'hannover': 'hannover', 'hanover': 'hannover',
  'nuremberg': 'nuremberg', 'nurnberg': 'nuremberg', 'nuernberg': 'nuremberg', 'norimberk': 'nuremberg',
  'dortmund': 'dortmund',
  'berlin': 'berlin', 'berlín': 'berlin',
  'duisburg': 'duisburg',
  'calais': 'calais',
  'plymouth': 'plymouth',
  'dover': 'dover',
  'genoa': 'genoa', 'genova': 'genoa', 'janov': 'genoa',
  'lyon': 'lyon',
  'graz': 'graz', 'styrsky hradec': 'graz', 'st hradec': 'graz',
  'brno': 'brno', 'brunn': 'brno',
  'aberdeen': 'aberdeen',
  'carlisle': 'carlisle',
  'brussels': 'brussels', 'bruxelles': 'brussels', 'brussel': 'brussels', 'brusel': 'brussels',
  'kassel': 'kassel',
  'praha': 'prague', 'prague': 'prague', 'prag': 'prague',
  'magdeburg': 'magdeburg',
  'amsterdam': 'amsterdam', 'amsterodam': 'amsterdam',
  'cologne': 'cologne', 'kolin': 'cologne', 'kolín': 'cologne', 'koln': 'cologne', 'köln': 'cologne', 'koln am rhein': 'cologne', 'kolin nad rynem': 'cologne',
  'manchester': 'manchester',
  'edinburgh': 'edinburgh',
  'salzburg': 'salzburg', 'salcburk': 'salzburg',
  'verona': 'verona',
  'szczecin': 'szczecin', 'stettin': 'szczecin', 'stetin': 'szczecin',
  'strasbourg': 'strasbourg', 'strasburg': 'strasbourg', 'strassburg': 'strasbourg', 'strasburk': 'strasbourg', 'štrasburk': 'strasbourg',
  'milan': 'milan', 'milano': 'milan', 'milán': 'milan'
};

function normalizeCityName(raw) {
  if (!raw) return '';
  let base = String(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[øØ]/g, 'o')
    .replace(/[łŁ]/g, 'l')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (!base) return '';
  if (CITY_SYNONYMS[base]) return CITY_SYNONYMS[base];

  for (const [key, canonical] of Object.entries(CITY_SYNONYMS)) {
    let keyNorm = key
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[øØ]/g, 'o')
      .replace(/[łŁ]/g, 'l')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

    if (!keyNorm) continue;
    if (base === keyNorm || base.endsWith(keyNorm) || (base.includes(keyNorm) && keyNorm.length >= 3)) {
      return canonical;
    }
  }
  return base;
}

function cityMatches(tbValue, expected) {
  const a = normalizeCityName(tbValue);
  const b = normalizeCityName(expected);
  if (!a || !b) return false;
  return a === b;
}

// ─────────────────────────────────────────────
// UNIVERZÁLNÍ EXTRAKCE ZAKÁZKY (TRUCKSBOOK + TRUCKYAPP + REÁLNÁ STATISTIKA)
// ─────────────────────────────────────────────
function extractJobDataFromEmbed(embed) {
  if (!embed) return null;

  let driver = embed.author?.name ? String(embed.author.name).trim() : null;
  if (!driver && embed.fields?.length > 0) {
    const driverField = embed.fields.find(f =>
      f.name && typeof f.name === 'string' &&
      /(řidič|ridic|driver)/i.test(f.name)
    );
    if (driverField?.value) driver = String(driverField.value).trim();
  }
  if (!driver && embed.title) {
    driver = String(embed.title).replace(/#\d+/g, '').trim();
  }
  if (!driver) return null;

  // Zrušené / opuštěné zakázky z TruckyApp se nepočítají
  if (embed.title && /job\s+(cancel|abandon)/i.test(embed.title)) return null;

  // TruckyApp: sloučený formát pole, např. název "🗺️ Calais to Duisburg", hodnota "407 km"
  let truckyRoute = null;
  for (const f of embed.fields || []) {
    const nm = String(f.name || '').trim();
    const rm = nm.match(/^[^A-Za-zÀ-ž]*([A-Za-zÀ-ž][^\n]*?)\s+to\s+([A-Za-zÀ-ž][^\n]*?)\s*$/iu);
    const kv = String(f.value || '').match(/^\s*([\d\s.,]+?)\s*(km|mi)\b/i);
    if (rm && kv) {
      truckyRoute = { from: normalizeLocation(rm[1]), to: normalizeLocation(rm[2]), num: kv[1], unit: kv[2] };
      break;
    }
  }

  const fromField = truckyRoute ? null : embed.fields?.find(f => f.name && /(odkud|from|source|start)/i.test(f.name));
  const toField   = truckyRoute ? null : embed.fields?.find(f => f.name && /(kam|to|destination|end)/i.test(f.name));

  let rawOrigin = truckyRoute ? truckyRoute.from : (fromField?.value ? normalizeLocation(fromField.value) : '');
  let rawDest   = truckyRoute ? truckyRoute.to   : (toField?.value   ? normalizeLocation(toField.value)   : '');

  const allText = [
    embed.title,
    embed.description,
    embed.footer?.text,
    ...(embed.fields?.map(f => `${f.name}\n${f.value}`) || [])
  ].filter(Boolean).join('\n');

  if (!rawOrigin) {
    const m = allText.match(/(?:Odkud|From|Source)\s*[:\n]\s*(?:[\u{1F1E6}-\u{1F1FF}]{2}\s*)?(.+?)(?:\r?\n|$)/iu);
    if (m) rawOrigin = normalizeLocation(m[1]);
  }
  if (!rawDest) {
    const m = allText.match(/(?:Kam|To|Destination)\s*[:\n]\s*(?:[\u{1F1E6}-\u{1F1FF}]{2}\s*)?(.+?)(?:\r?\n|$)/iu);
    if (m) rawDest = normalizeLocation(m[1]);
  }

  if (!rawOrigin || !rawDest) return null;

  let km = null;
  const kmMatch =
    allText.match(/(?:Uznaná vzdálenost|Uznana vzdalenost|Distance|Driven Distance|Vzdálenost|Vzdialenosť|Trajet|Strecke|Przejechany dystans)\s*[:\n]?\s*([\d\s.,]+)\s*(km|mi)/im) ||
    allText.match(/(?:^|\s)([\d\s.,]{1,8})\s*(km|mi)(?:\s|$)/i);

  if (truckyRoute) {
    let numStr = truckyRoute.num.replace(/\s+/g, '');
    numStr = /,\d{3}$/.test(numStr) ? numStr.replace(',', '') : numStr.replace(',', '.');
    const parsedT = Number(numStr);
    if (!Number.isNaN(parsedT) && parsedT >= 0) {
      km = truckyRoute.unit.toLowerCase() === 'mi' ? Math.round(parsedT * 1.60934) : Math.round(parsedT);
    }
  } else if (kmMatch) {
    const parsed = Number(kmMatch[1].replace(/\s+/g, '').replace(',', '.'));
    if (!Number.isNaN(parsed) && parsed >= 0) {
      km = kmMatch[2].toLowerCase().includes('mi') ? Math.round(parsed * 1.60934) : Math.round(parsed);
    }
  }

  const hasRaceLabel = /(závodní|zavodni|\brace\b|\bracing\b)/i.test(allText);
  const hasRealLabel = /(reálná|realna|realistická|realisticka|realistic|\breal\b|real miles|real stats)/i.test(allText);
  let maxSpeed = null;
  const speedMatch = allText.match(/(?:Max\.?\s*rychlost|Max\.?\s*speed|Top\s*speed|Maximální rychlost)\s*[:\n]?\s*(\d+)\s*(km\/h|mph)/im);
  if (speedMatch) {
    const sVal = Number(speedMatch[1]);
    if (!Number.isNaN(sVal)) {
      maxSpeed = speedMatch[2].toLowerCase().includes('mph') ? Math.round(sVal * 1.60934) : sVal;
    }
  }

  let isReal = false;
  if (hasRealLabel && !hasRaceLabel) {
    isReal = true;
  } else if (!hasRaceLabel && maxSpeed !== null && maxSpeed <= 100) {
    isReal = true;
  }

  const titleText = embed.title || '';
  const jobIdMatch = titleText.match(/#(\d+)/) || allText.match(/#(\d+)/);
  const jobId = jobIdMatch ? `job_${jobIdMatch[1]}` : null;

  return { driver, rawOrigin, rawDest, km, jobId, isReal, maxSpeed };
}

// ─────────────────────────────────────────────
// ŽETONY, UHLÍ, INVENTÁŘ, STREAKY A ACHIEVEMENTY (tokens.json)
// ─────────────────────────────────────────────
function loadTokens() {
  try {
    if (!fs.existsSync(TOKENS_PATH)) return {};
    return JSON.parse(fs.readFileSync(TOKENS_PATH, 'utf8'));
  } catch (err) {
    console.error('Chyba při čtení tokens.json:', err);
    return {};
  }
}

function saveTokens(tokensObj) {
  try {
    fs.writeFileSync(TOKENS_PATH, JSON.stringify(tokensObj, null, 2), 'utf8');
  } catch (err) {
    console.error('Chyba při zápisu tokens.json:', err);
  }
}

let tokens = loadTokens();

function ensureUserFields(entry) {
  if (entry.coal == null) entry.coal = 0;
  if (!entry.stats) entry.stats = { totalJobs: 0, totalKm: 0, routes: {} };
  if (entry.stats.quizCorrect == null) entry.stats.quizCorrect = 0;
  if (entry.stats.convoyCount == null) entry.stats.convoyCount = 0;
  if (!Array.isArray(entry.stats.uniqueDays)) entry.stats.uniqueDays = [];
  if (entry.stats.currentStreak == null) entry.stats.currentStreak = 0;
  if (entry.stats.bestStreak == null) entry.stats.bestStreak = 0;
  if (entry.stats.lastRouteDay == null) entry.stats.lastRouteDay = 0;

  if (!entry.boosts) {
    entry.boosts = { winterTiresUntil: 0, lateSleigh: 0, clover: 0, talisman: 0, lastHhTipStart: 0 };
  }
  if (entry.boosts.lastHhTipStart == null) entry.boosts.lastHhTipStart = 0;

  if (!entry.achievements) {
    entry.achievements = { adventHaul: false, winterOwl: false, pingiHead: false, xmasCrew: false, devilsBrotherInLaw: false };
  }
  if (entry.achievements.devilsBrotherInLaw == null) entry.achievements.devilsBrotherInLaw = false;

  if (!entry.streakMilestones) {
    entry.streakMilestones = { s3: false, s7: false, s14: false, s24: false };
  }
}

function ensureTbEntry(tbName) {
  const existingKey = findExistingTbKey(tbName);
  const key = existingKey || tbName;
  if (!tokens[key]) {
    tokens[key] = { tbName: key, discordId: null, silver: 0, gold: 0, coal: 0 };
  }
  ensureUserFields(tokens[key]);
  return tokens[key];
}

function findExistingTbKey(tbNickInput) {
  if (!tbNickInput) return null;
  const target = tbNickInput.trim().toLowerCase();
  for (const key of Object.keys(tokens)) {
    if (key.trim().toLowerCase() === target) return key;
  }
  return null;
}

function getPrimaryTbForDiscordUser(discordId) {
  const match = Object.entries(tokens).find(([, data]) => data.discordId === discordId);
  if (!match) return null;
  ensureUserFields(match[1]);
  return { tbName: match[0], entry: match[1] };
}

function addTokens(tbName, silver, gold) {
  if (!tbName) return;
  const entry = ensureTbEntry(tbName);
  entry.silver = Math.max(0, entry.silver + silver);
  entry.gold = Math.max(0, entry.gold + gold);
  saveTokens(tokens);
}

function addCoal(tbName, amount = 1) {
  if (!tbName) return;
  const entry = ensureTbEntry(tbName);
  entry.coal = Math.max(0, (entry.coal || 0) + amount);
  saveTokens(tokens);
}

function getTokensForDiscordUser(discordId, onlyNick = null) {
  let totalSilver = 0, totalGold = 0, totalCoal = 0, totalJobs = 0, totalKm = 0;
  const details = [];

  for (const [tbName, data] of Object.entries(tokens)) {
    if (onlyNick ? tbName === onlyNick : data.discordId === discordId) {
      ensureUserFields(data);
      totalSilver += data.silver;
      totalGold += data.gold;
      totalCoal += data.coal || 0;
      totalJobs += data.stats.totalJobs || 0;
      totalKm += data.stats.totalKm || 0;
      details.push({ tbName, silver: data.silver, gold: data.gold, coal: data.coal || 0, boosts: data.boosts, stats: data.stats, achievements: data.achievements });
    }
  }
  return { totalSilver, totalGold, totalCoal, details, totalJobs, totalKm };
}

function getFavoriteRouteForDiscordUser(discordId, onlyNick = null) {
  let bestRoute = null, bestJobs = 0;
  for (const [tbName, data] of Object.entries(tokens)) {
    if (onlyNick ? tbName !== onlyNick : data.discordId !== discordId) continue;
    if (!data.stats?.routes) continue;
    for (const [routeKey, rStats] of Object.entries(data.stats.routes)) {
      if ((rStats.jobs || 0) > bestJobs) {
        bestJobs = rStats.jobs;
        bestRoute = routeKey;
      }
    }
  }
  return { routeKey: bestRoute, jobs: bestJobs };
}

function buildRouteKey(from, to) {
  return `${normalizeCityName(from) || from} -> ${normalizeCityName(to) || to}`;
}

function capitalizeCity(name) {
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : "";
}

function formatRouteKey(key) {
  if (!key) return "";
  const [from, to] = key.split("->").map(p => p.trim());
  return `${capitalizeCity(from)} → ${capitalizeCity(to)}`;
}

function recordJobStats(tbName, from, to, extractedKm) {
  const entry = ensureTbEntry(tbName);
  const stats = entry.stats;
  const routeKey = buildRouteKey(from, to);

  let km = extractedKm;
  if (km == null) {
    const routeDef = ROUTES.find(r =>
      (cityMatches(from, r.from) && cityMatches(to, r.to)) ||
      (cityMatches(from, r.to) && cityMatches(to, r.from))
    );
    if (routeDef?.distance) {
      const m = String(routeDef.distance).match(/(\d[\d\s]*)/);
      if (m) km = Number(m[1].replace(/\s+/g, ''));
    }
  }
  if (!Number.isFinite(km)) km = 0;

  stats.totalJobs += 1;
  stats.totalKm += km;
  if (!stats.routes[routeKey]) stats.routes[routeKey] = { jobs: 0, totalKm: 0 };
  stats.routes[routeKey].jobs += 1;
  stats.routes[routeKey].totalKm += km;
  saveTokens(tokens);
}

// ─────────────────────────────────────────────
// PŘÍSNÝ AUTO-LINK (99,9 % JISTOTA – ZACHOVÁVÁ ČÍSLA!)
// ─────────────────────────────────────────────
function stripClanTagsAndClean(raw) {
  if (!raw) return { clean: '', digits: '' };
  let s = String(raw)
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\|.*$/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();

  const digits = s.replace(/[^0-9]/g, '');
  return { clean: s, digits };
}

function isStrictNameMatch(tbRaw, discordRaw) {
  const a = stripClanTagsAndClean(tbRaw);
  const b = stripClanTagsAndClean(discordRaw);
  if (!a.clean || !b.clean || a.clean.length < 3 || b.clean.length < 3) return false;
  if (a.digits !== b.digits) return false;
  if (a.clean === b.clean) return true;

  if (a.clean.length >= 6 && b.clean.length >= 6 && Math.abs(a.clean.length - b.clean.length) <= 1) {
    if (levenshtein(a.clean, b.clean) <= 1) return true;
  }
  return false;
}

async function tryAutoLinkTbToDiscord(tbName) {
  if (!GUILD_ID || !tbName) return;
  const entry = ensureTbEntry(tbName);
  if (entry.discordId) return;

  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    await guild.members.fetch();

    const matches = guild.members.cache.filter(member => {
      if (member.user.bot) return false;
      return isStrictNameMatch(entry.tbName, member.displayName) ||
             isStrictNameMatch(entry.tbName, member.user.username) ||
             (member.user.globalName && isStrictNameMatch(entry.tbName, member.user.globalName));
    });

    if (matches.size === 1) {
      const member = matches.first();
      entry.discordId = member.id;
      saveTokens(tokens);
      console.log(`🤝 STRICT AUTO-LINK: "${entry.tbName}" -> ${member.user.tag}`);
      await sendAdminLog(`🤝 **Auto-link (99,9 %):** Nick **${entry.tbName}** byl automaticky propojen s <@${member.id}> (${member.displayName}).`);
      await syncEarnedRolesForUser(entry.tbName);
    }
  } catch (err) {
    console.warn(`AUTO-LINK chyba (${tbName}):`, err.message);
  }
}

// ─────────────────────────────────────────────
// PŘIDĚLOVÁNÍ ROLÍ PRO ACHIEVEMENTY & STREAKY
// ─────────────────────────────────────────────
async function grantAchievementRole(discordId, roleId, achievementLabel) {
  if (!discordId || !roleId || !GUILD_ID) return;
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const member = await guild.members.fetch(discordId);
    if (!member.roles.cache.has(roleId)) {
      await member.roles.add(roleId, `Achievement: ${achievementLabel} (Advent 2026)`);
      await sendAdminLog(`🏅 **Role za achievement přidělena:** <@${discordId}> získal roli **${achievementLabel}**.`);
    }
  } catch (err) {
    console.warn(`Nelze přidělit roli ${achievementLabel}:`, err.message);
    await sendAdminLog(`⚠️ **Chyba při přidělování role ${achievementLabel}** pro <@${discordId}>: \`${err.message}\``);
  }
}

async function checkAndGrantAchievementsAndStreaks(tbName, routeDay, jobTs, isLive = true) {
  const entry = ensureTbEntry(tbName);
  const uTag = entry.discordId ? `<@${entry.discordId}>` : `**${entry.tbName}**`;

  if (routeDay && !entry.stats.uniqueDays.includes(routeDay)) {
    entry.stats.uniqueDays.push(routeDay);
    entry.stats.uniqueDays.sort((a, b) => a - b);

    if (entry.stats.lastRouteDay === routeDay - 1) {
      entry.stats.currentStreak += 1;
    } else if (routeDay > entry.stats.lastRouteDay) {
      entry.stats.currentStreak = 1;
    }
    entry.stats.lastRouteDay = Math.max(entry.stats.lastRouteDay, routeDay);
    if (entry.stats.currentStreak > entry.stats.bestStreak) {
      entry.stats.bestStreak = entry.stats.currentStreak;
    }
    saveTokens(tokens);

    const st = entry.stats.currentStreak;
    if (st >= 3 && !entry.streakMilestones.s3) {
      entry.streakMilestones.s3 = true;
      addTokens(entry.tbName, 5, 0);
      if (isLive) await sendEventLog(`🔥 **3denní série!** ${uTag} odjel 3 adventní dny v řadě a získává bonus **+5 ${S()}**!`);
    }
    if (st >= 7 && !entry.streakMilestones.s7) {
      entry.streakMilestones.s7 = true;
      addTokens(entry.tbName, 0, 1);
      if (isLive) await sendEventLog(`🔥 **7denní série!** ${uTag} jede týden v kuse a získává bonus **+1 ${G()}**!`);
    }
    if (st >= 14 && !entry.streakMilestones.s14) {
      entry.streakMilestones.s14 = true;
      addTokens(entry.tbName, 0, 2);
      if (isLive) await sendEventLog(`🔥 **14denní série!** ${uTag} nezastavil už dva týdny a bere **+2 ${G()}**!`);
    }
    if (st >= 24 && !entry.streakMilestones.s24) {
      entry.streakMilestones.s24 = true;
      addTokens(entry.tbName, 0, 5);
      if (isLive) await sendEventLog(`🏆 **LEGENDÁRNÍ 24DENNÍ SÉRIE!** ${uTag} odjel všechny dny eventu v řadě a bere **+5 ${G()}**!`);
    }
  }

  if (!entry.achievements.adventHaul && entry.stats.uniqueDays.length >= 5) {
    entry.achievements.adventHaul = true;
    saveTokens(tokens);
    await grantAchievementRole(entry.discordId, ACHIEVEMENT_ROLES.adventHaul, 'Advent Haul');
    if (isLive) await sendEventLog(`🚛 **Achievement odemčen – Advent Haul!** ${uTag} odjel trasy v 5 různých dnech a získává roli **Advent Haul**!`);
  }

  if (jobTs && !entry.achievements.winterOwl) {
    const cetHour = getCetHour(jobTs);
    if (cetHour >= 23 || cetHour < 5) {
      entry.achievements.winterOwl = true;
      addTokens(entry.tbName, 10, 0);
      await grantAchievementRole(entry.discordId, ACHIEVEMENT_ROLES.winterOwl, 'Zimní Sova');
      if (isLive) await sendEventLog(`🦉 **Achievement odemčen – Zimní Sova!** ${uTag} jezdí v noci (${cetHour}:00) a získává roli **Zimní Sova** + **+10 ${S()}**!`);
    }
  }

  if (!entry.achievements.pingiHead && entry.stats.quizCorrect >= 10) {
    entry.achievements.pingiHead = true;
    addTokens(entry.tbName, 0, 1);
    await grantAchievementRole(entry.discordId, ACHIEVEMENT_ROLES.pingiHead, 'Pingiho Hlava');
    await sendEventLog(`🧠 **Achievement odemčen – Pingiho Hlava!** ${uTag} správně odpověděl už 10× v Pingiho kvízu a získává roli **Pingiho Hlava** + **+1 ${G()}**!`);
  }

  if (!entry.achievements.xmasCrew && entry.stats.convoyCount >= 10) {
    entry.achievements.xmasCrew = true;
    addTokens(entry.tbName, 0, 1);
    await grantAchievementRole(entry.discordId, ACHIEVEMENT_ROLES.xmasCrew, 'Vánoční Parta');
    await sendEventLog(`🚚 **Achievement odemčen – Vánoční Parta!** ${uTag} odjel 10 společných konvojových zakázek a získává roli **Vánoční Parta** + **+1 ${G()}**!`);
  }

  if (!entry.achievements.devilsBrotherInLaw && (entry.coal || 0) >= 10) {
    entry.achievements.devilsBrotherInLaw = true;
    addTokens(entry.tbName, 0, 1);
    await grantAchievementRole(entry.discordId, ACHIEVEMENT_ROLES.devilsBrotherInLaw, 'Čertův švagr');
    await sendEventLog(`🪨 **Achievement odemčen – Čertův švagr!** ${uTag} nasbíral už **10 kusů uhlí** od čerta a získává roli **Čertův švagr** + **+1 ${G()}**!`);
  }
}

async function syncEarnedRolesForUser(tbName) {
  const entry = ensureTbEntry(tbName);
  if (!entry.discordId) return;
  if (entry.achievements.adventHaul)         await grantAchievementRole(entry.discordId, ACHIEVEMENT_ROLES.adventHaul, 'Advent Haul');
  if (entry.achievements.winterOwl)          await grantAchievementRole(entry.discordId, ACHIEVEMENT_ROLES.winterOwl, 'Zimní Sova');
  if (entry.achievements.pingiHead)          await grantAchievementRole(entry.discordId, ACHIEVEMENT_ROLES.pingiHead, 'Pingiho Hlava');
  if (entry.achievements.xmasCrew)           await grantAchievementRole(entry.discordId, ACHIEVEMENT_ROLES.xmasCrew, 'Vánoční Parta');
  if (entry.achievements.devilsBrotherInLaw) await grantAchievementRole(entry.discordId, ACHIEVEMENT_ROLES.devilsBrotherInLaw, 'Čertův švagr');
}

// ─────────────────────────────────────────────
// OCHRANA PROTI DUPLIKÁTŮM (TB + TRUCKYAPP)
// ─────────────────────────────────────────────
function loadProcessed() {
  try {
    if (!fs.existsSync(PROCESSED_PATH)) return { messages: {}, jobIds: {}, recentDeliveries: [] };
    const raw = JSON.parse(fs.readFileSync(PROCESSED_PATH, 'utf8'));
    if (!raw.messages) return { messages: raw, jobIds: {}, recentDeliveries: [] };
    if (!raw.jobIds) raw.jobIds = {};
    if (!raw.recentDeliveries) raw.recentDeliveries = [];
    return raw;
  } catch {
    return { messages: {}, jobIds: {}, recentDeliveries: [] };
  }
}

function saveProcessed(data) {
  try {
    fs.writeFileSync(PROCESSED_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Chyba zápisu processed.json:', err);
  }
}

let processed = loadProcessed();

// Čistá pomocná vrstva jen pro duplikáty TB + TruckyApp
// (buildRouteKey a checkConvoyBonus pro Vánoční konvoj zůstávají beze změny)
function buildCanonicalPairKey(from, to) {
  const a = normalizeCityName(from) || String(from || '').trim().toLowerCase();
  const b = normalizeCityName(to) || String(to || '').trim().toLowerCase();
  if (!a || !b) return '';
  return [a, b].sort().join(' <-> ');
}

function getDeliveryPairKey(d) {
  if (!d) return '';
  if (d.pairKey) return d.pairKey;
  if (!d.routeKey) return '';
  const parts = String(d.routeKey).split('->').map(s => s.trim());
  if (parts.length !== 2) return '';
  return buildCanonicalPairKey(parts[0], parts[1]);
}

function isCrossAppDuplicate(driverNorm, pairKey, ts) {
  if (!driverNorm || !pairKey) return false;
  return processed.recentDeliveries.some(d =>
    d.driverNorm === driverNorm &&
    getDeliveryPairKey(d) === pairKey &&
    Math.abs(ts - d.ts) <= DUPLICATE_WINDOW_MS
  );
}

function isDuplicateJob(messageId, jobId, driver, from, to, ts) {
  if (processed.messages[messageId]) return 'message_id';
  if (jobId && processed.jobIds[jobId]) return 'job_id';

  const driverNorm = stripClanTagsAndClean(driver).clean;
  const pairKey = buildCanonicalPairKey(from, to);

  if (isCrossAppDuplicate(driverNorm, pairKey, ts)) return 'cross_app_window';
  return null;
}

function markJobProcessed(messageId, jobId, driver, from, to, ts) {
  processed.messages[messageId] = true;
  if (jobId) processed.jobIds[jobId] = true;

  processed.recentDeliveries.push({
    driverNorm: stripClanTagsAndClean(driver).clean,
    routeKey: buildRouteKey(from, to),
    pairKey: buildCanonicalPairKey(from, to),
    ts
  });

  if (processed.recentDeliveries.length > 5000) {
    processed.recentDeliveries = processed.recentDeliveries.slice(-4000);
  }

  saveProcessed(processed);
}

// ─────────────────────────────────────────────
// DETEKCE KONVOJE (paměť posledních 2 minut)
// ─────────────────────────────────────────────
const recentLiveJobs = [];

async function checkConvoyBonus(tbName, routeKey, ts) {
  const cutoff = ts - CONVOY_WINDOW_MS;
  while (recentLiveJobs.length > 0 && recentLiveJobs[0].ts < cutoff) {
    recentLiveJobs.shift();
  }

  const peers = recentLiveJobs.filter(j => j.routeKey === routeKey && j.tbName !== tbName);
  const currentJob = { tbName, routeKey, ts, convoyRewarded: false };
  recentLiveJobs.push(currentJob);

  if (peers.length === 0) return;

  const rewardedNames = [];
  addTokens(tbName, CONVOY_BONUS_SILVER, 0);
  currentJob.convoyRewarded = true;
  const currEntry = ensureTbEntry(tbName);
  currEntry.stats.convoyCount += 1;
  saveTokens(tokens);
  rewardedNames.push(currEntry.discordId ? `<@${currEntry.discordId}>` : `**${tbName}**`);
  await checkAndGrantAchievementsAndStreaks(tbName, null, null, true);

  for (const peer of peers) {
    if (!peer.convoyRewarded) {
      addTokens(peer.tbName, CONVOY_BONUS_SILVER, 0);
      peer.convoyRewarded = true;
      const peerEntry = ensureTbEntry(peer.tbName);
      peerEntry.stats.convoyCount += 1;
      saveTokens(tokens);
      rewardedNames.push(peerEntry.discordId ? `<@${peerEntry.discordId}>` : `**${peer.tbName}**`);
      await checkAndGrantAchievementsAndStreaks(peer.tbName, null, null, true);
    }
  }

  await sendEventLog(
    `🎄 **Vánoční konvoj!**\n` +
    `Řidiči ${rewardedNames.join(', ')} dokončili společně trasu **${formatRouteKey(routeKey)}** (do 2 minut od sebe) a každý získává bonus **+${CONVOY_BONUS_SILVER} ${S()}**!`
  );
}

// ─────────────────────────────────────────────
// NÁHODNÉ EVENTY NA CESTÁCH (30 % šance u live zakázek)
// ─────────────────────────────────────────────
async function rollRoadEvent(tbName, nowMs) {
  if (Math.random() > 0.30) return { invalidated: false };

  const entry = ensureTbEntry(tbName);
  const userTag = entry.discordId ? `<@${entry.discordId}>` : `**${entry.tbName}**`;
  const hasWinterTires = entry.boosts.winterTiresUntil > nowMs;

  const roll = Math.random() * 100;

  if (roll < 25) {
    addTokens(entry.tbName, 10, 0);
    await sendEventLog(`🎅 **Setkání se Santou!** ${userTag} potkal Santu na odpočívadle a dostal bonus **+10 ${S()}**!`);
    return { invalidated: false };
  }

  if (roll < 35) {
    addTokens(entry.tbName, 0, 1);
    await sendEventLog(`✨ **Vánoční zázrak!** ${userTag} chytil prázdnou dálnici a zelenou vlnu — získává **+1 ${G()}** navíc!`);
    return { invalidated: false };
  }

  if (roll < 50) {
    const pkgRoll = Math.random();
    if (pkgRoll < 0.40) {
      entry.boosts.talisman += 1;
      saveTokens(tokens);
      await sendEventLog(`📦 **Zapomenutý balíček!** ${userTag} našel u benzínky balíček a v něm **1× 🛡️ Ochranný Talisman**!`);
    } else if (pkgRoll < 0.80) {
      entry.boosts.winterTiresUntil = Math.max(entry.boosts.winterTiresUntil, nowMs) + 24 * 60 * 60 * 1000;
      saveTokens(tokens);
      await sendEventLog(`📦 **Zapomenutý balíček!** ${userTag} našel u benzínky **❄️ Zimní pneumatiky na 24 hodin zdarma**!`);
    } else {
      const goldWon = Math.random() < 0.7 ? 1 : 2;
      addTokens(entry.tbName, 0, goldWon);
      await sendEventLog(`📦 **Zapomenutý balíček!** ${userTag} rozbalil nalezený dárek a našel v něm **+${goldWon} ${G()}**!`);
    }
    return { invalidated: false };
  }

  if (roll < 68) {
    if (hasWinterTires) {
      await sendEventLog(`🌨️ **Sněhová kalamita!** ${userTag} vjel do závějí, ale díky **❄️ Zimním pneumatikám** projel bez ztráty!`);
    } else {
      addTokens(entry.tbName, -6, 0);
      await sendEventLog(`🌨️ **Sněhová kalamita!** ${userTag} zapadl v závěji, odtahovka ho stála **6 ${S()}**.`);
    }
    return { invalidated: false };
  }

  if (roll < 85) {
    if (hasWinterTires) {
      await sendEventLog(`🧊 **Náledí na dálnici!** ${userTag} to udržel na silnici díky **❄️ Zimním pneumatikám** — žádná ztráta!`);
    } else {
      addTokens(entry.tbName, -5, 0);
      await sendEventLog(`🧊 **Náledí na dálnici!** ${userTag} sklouzl do příkopu a přišel o **5 ${S()}**.`);
    }
    return { invalidated: false };
  }

  if (roll < 96) {
    if (entry.boosts.talisman > 0) {
      entry.boosts.talisman -= 1;
      saveTokens(tokens);
      await sendEventLog(`🚗 **Troll v protisměru!** ${userTag} málem přišel o zakázku, ale **🛡️ Ochranný Talisman** ho zachránil!`);
      return { invalidated: false };
    }
    await sendEventLog(`🚗 **Troll v protisměru!** ${userTag} potkal Skodu v protisměru — tato zakázka byla **zneplatněna** a nedostaneš za ni odměnu!`);
    return { invalidated: true };
  }

  if (entry.boosts.talisman > 0) {
    entry.boosts.talisman -= 1;
    saveTokens(tokens);
    await sendEventLog(`😈 **Přepadl tě Grinch!** Chtěl ukrást všechny stříbrné uživateli ${userTag}, ale **🛡️ Ochranný Talisman** ho zahnal!`);
    return { invalidated: false };
  }

  const stolen = entry.silver;
  entry.silver = 0;
  saveTokens(tokens);
  await sendEventLog(
    `😈 **Přepadl tě GRINCH!** ${userTag} neměl Ochranný Talisman a Grinch mu vybral celou spací kabinu — ukradl **${stolen} ${S()}**! *(Zlaté zůstaly v bezpečí.)*`
  );
  return { invalidated: false };
}

// ─────────────────────────────────────────────
// DISCORD BOT – setup, Happy Hour & Zálohy (každých 10 min)
// ─────────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent
  ]
});

let config = loadConfig() || {};
if (!config.channelId) config.channelId = DEFAULT_ROUTES_CHANNEL_ID;
if (!config.messages) config.messages = {};
if (config.lastPublishedDay == null) config.lastPublishedDay = 0;
if (config.liveLeaderboardMessageId === undefined) config.liveLeaderboardMessageId = null;
if (config.shopMessageId === undefined) config.shopMessageId = null;
if (config.eventFinishedAnnounced === undefined) config.eventFinishedAnnounced = false;
if (config.lastBackupAt === undefined) config.lastBackupAt = 0;
if (!config.wheelWon) config.wheelWon = { map_dlc: 0, tuning_dlc: 0, paint_dlc: 0 };

function ensureHappyHourSchedule() {
  if (Array.isArray(config.happyHours) && config.happyHoursGenerated) return;

  const schedule = [];
  for (let d = 7; d <= 31; d++) {
    if (Math.random() < HAPPY_HOUR_CHANCE) {
      const h1 = 10 + Math.floor(Math.random() * 5);
      const start = Date.UTC(YEAR, 11, d, h1, 0, 0);
      if (start >= EVENT_START && start < EVENT_END) {
        schedule.push({ start, end: start + 60 * 60 * 1000, announced: false });
      }
    }
    if (Math.random() < HAPPY_HOUR_CHANCE) {
      const h2 = 17 + Math.floor(Math.random() * 4);
      const start = Date.UTC(YEAR, 11, d, h2, 0, 0);
      if (start >= EVENT_START && start < EVENT_END) {
        schedule.push({ start, end: start + 60 * 60 * 1000, announced: false });
      }
    }
  }
  schedule.sort((a, b) => a.start - b.start);
  config.happyHours = schedule;
  config.happyHoursGenerated = true;
  saveConfig(config);
  console.log(`⚡ Vygenerován harmonogram Happy Hour: celkem ${schedule.length} oken za celý event.`);
}
ensureHappyHourSchedule();

function getActiveHappyHour(nowMs = Date.now()) {
  return (config.happyHours || []).find(h => nowMs >= h.start && nowMs < h.end) || null;
}

function getNextHappyHour(nowMs = Date.now()) {
  return (config.happyHours || []).find(h => h.start > nowMs) || null;
}

async function checkHappyHourAnnouncements() {
  const now = Date.now();
  let changed = false;
  for (const h of config.happyHours || []) {
    if (!h.announced && now >= h.start && now < h.end) {
      h.announced = true;
      changed = true;
      const endUnix = Math.floor(h.end / 1000);
      await sendEventLog(
        `⚡ **VÁNOČNÍ HAPPY HOUR PRÁVĚ ZAČALA!** ⚡\n` +
        `Všechny eventové zakázky dokončené do <t:${endUnix}:t> (<t:${endUnix}:R>) dostávají bonus **+100 % základních ${S()}**! 🚚❄️`,
        { pingEveryone: true }
      );
      await sendAdminLog(`⚡ **Happy Hour aktivní:** běží do <t:${endUnix}:t>.`);
    }
  }
  if (changed) saveConfig(config);
}

async function runPeriodicBackupIfDue() {
  if (!BACKUP_CHANNEL_ID) return;
  if (backupsPaused) return; // po selhané automatické obnově nechceme přepsat dobrou zálohu prázdnými daty
  const now = Date.now();
  if (now - (config.lastBackupAt || 0) < BACKUP_INTERVAL_MS) return;

  try {
    const ch = await client.channels.fetch(BACKUP_CHANNEL_ID);
    if (!ch || !ch.isTextBased()) return;

    const stamp = formatBackupStamp(now);
    const files = [];
    if (fs.existsSync(TOKENS_PATH)) files.push(new AttachmentBuilder(TOKENS_PATH, { name: `tokens-${stamp}.json` }));
    if (fs.existsSync(CONFIG_PATH)) files.push(new AttachmentBuilder(CONFIG_PATH, { name: `calendar-${stamp}.json` }));
    if (fs.existsSync(PROCESSED_PATH)) files.push(new AttachmentBuilder(PROCESSED_PATH, { name: `processed-${stamp}.json` }));

    if (files.length > 0) {
      await ch.send({
        content: `💾 **Automatická záloha (${stamp.replace('_', ' ')} CET)** • Řidičů: **${Object.keys(tokens).length}**`,
        files
      });
    }
    config.lastBackupAt = now;
    saveConfig(config);
  } catch (err) {
    console.warn('Chyba při 10min záloze:', err.message);
  }
}

// ─────────────────────────────────────────────
// OBNOVA ZÁLOHY (automaticky z kanálu záloh + ručně přes /admin-restore)
// ─────────────────────────────────────────────
const AUTO_RESTORE_ENABLED = (process.env.AUTO_RESTORE_BACKUP || 'true').toLowerCase() !== 'false';
const FORCE_RESTORE_ON_START = (process.env.FORCE_RESTORE_ON_START || 'false').toLowerCase() === 'true';
const BACKUP_SCAN_PAGES = 5; // 5 × 100 zpráv zpětně
let backupsPaused = false;

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

// Pozná, jaký soubor to je (podle obsahu, a když to nejde, podle názvu)
function detectBackupKind(obj, fileName = '') {
  const n = String(fileName).toLowerCase();
  if (isPlainObject(obj)) {
    if ('channelId' in obj || 'lastPublishedDay' in obj || 'happyHours' in obj || 'shopMessageId' in obj) return 'calendar';
    if ('jobIds' in obj || 'recentDeliveries' in obj) return 'processed';
    const vals = Object.values(obj);
    if (vals.length > 0 && vals.every(v => isPlainObject(v) && ('silver' in v || 'gold' in v || 'tbName' in v))) return 'tokens';
    if (isPlainObject(obj.messages)) {
      const mv = Object.values(obj.messages);
      if (mv.length > 0 && mv.every(v => typeof v === 'boolean')) return 'processed';
    }
    if (vals.length > 0 && vals.every(v => typeof v === 'boolean')) return 'processed'; // starý formát processed.json
  }
  if (n.includes('tokens')) return 'tokens';
  if (n.includes('calendar')) return 'calendar';
  if (n.includes('processed')) return 'processed';
  return null;
}

function validateBackupPart(kind, data) {
  if (!isPlainObject(data)) return `${kind}: soubor není JSON objekt`;
  if (kind === 'tokens') {
    for (const [key, v] of Object.entries(data)) {
      if (!isPlainObject(v)) return `tokens: záznam "${key}" nemá správný formát`;
    }
  }
  return null;
}

function applyConfigDefaults(cfg) {
  if (!cfg.channelId) cfg.channelId = DEFAULT_ROUTES_CHANNEL_ID;
  if (!isPlainObject(cfg.messages)) cfg.messages = {};
  if (cfg.lastPublishedDay == null) cfg.lastPublishedDay = 0;
  if (cfg.liveLeaderboardMessageId === undefined) cfg.liveLeaderboardMessageId = null;
  if (cfg.shopMessageId === undefined) cfg.shopMessageId = null;
  if (cfg.eventFinishedAnnounced === undefined) cfg.eventFinishedAnnounced = false;
  if (cfg.lastBackupAt === undefined) cfg.lastBackupAt = 0;
  if (!cfg.wheelWon) cfg.wheelWon = { map_dlc: 0, tuning_dlc: 0, paint_dlc: 0 };
  return cfg;
}

function normalizeProcessedData(raw) {
  if (!raw.messages) return { messages: raw, jobIds: {}, recentDeliveries: [] }; // starý formát
  if (!raw.jobIds) raw.jobIds = {};
  if (!raw.recentDeliveries) raw.recentDeliveries = [];
  return raw;
}

// Vrátí { tokens?, calendar?, processed? } z libovolného nahraného JSONu
// (souhrnný soubor {tokens,calendar,processed} NEBO jeden ze tří samostatných souborů)
function parseBackupInput(obj, fileName = '') {
  const parts = {};
  const wrapperKeys = ['tokens', 'calendar', 'processed'];
  const isWrapper = isPlainObject(obj) &&
    wrapperKeys.some(k => isPlainObject(obj[k]) && !('silver' in obj[k]) && !('tbName' in obj[k])) &&
    !('channelId' in obj) && !('jobIds' in obj) && !('silver' in obj);
  if (isWrapper) {
    for (const k of wrapperKeys) if (isPlainObject(obj[k])) parts[k] = obj[k];
    return parts;
  }
  const kind = detectBackupKind(obj, fileName);
  if (!kind) throw new Error(`Nepoznal jsem typ souboru "${fileName || 'bez názvu'}" (čekám tokens / calendar / processed).`);
  parts[kind] = obj;
  return parts;
}

async function downloadJsonAttachment(att) {
  const res = await fetch(att.url);
  if (!res.ok) throw new Error(`Stažení "${att.name}" selhalo (HTTP ${res.status}).`);
  const text = (await res.text()).replace(/^\uFEFF/, '');
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Soubor "${att.name}" není platný JSON.`);
  }
}

function mergeParts(target, extra) {
  for (const k of ['tokens', 'calendar', 'processed']) {
    if (extra[k] && !target[k]) target[k] = extra[k];
  }
}

async function partsFromMessage(msg) {
  const parts = {};
  for (const att of msg.attachments.values()) {
    if (!/\.json$/i.test(att.name || '')) continue;
    const obj = await downloadJsonAttachment(att);
    mergeParts(parts, parseBackupInput(obj, att.name));
  }
  return parts;
}

// Najde nejnovější zálohu od bota (zpráva, která obsahuje tokens-*.json)
async function findLatestBackupMessage(ch) {
  let before;
  for (let page = 0; page < BACKUP_SCAN_PAGES; page++) {
    const batch = await ch.messages.fetch(before ? { limit: 100, before } : { limit: 100 });
    if (!batch.size) break;
    const sorted = [...batch.values()].sort((a, b) => b.createdTimestamp - a.createdTimestamp);
    for (const m of sorted) {
      if (!m.author?.bot) continue;
      const hasTokens = [...m.attachments.values()].some(a => /^tokens-.*\.json$/i.test(a.name || ''));
      if (hasTokens) return m;
    }
    before = sorted[sorted.length - 1].id;
  }
  return null;
}

function describeParts(parts) {
  const lines = [];
  if (parts.tokens) {
    const entries = Object.values(parts.tokens);
    const silver = entries.reduce((s, e) => s + (Number(e.silver) || 0), 0);
    const gold = entries.reduce((s, e) => s + (Number(e.gold) || 0), 0);
    lines.push(`• **tokens** – řidičů: **${entries.length}**, součet ${S()} **${silver}** / ${G()} **${gold}**`);
  }
  if (parts.calendar) {
    lines.push(`• **calendar** – poslední zveřejněný den: **${parts.calendar.lastPublishedDay ?? 0}**, uložených zpráv: **${Object.keys(parts.calendar.messages || {}).length}**`);
  }
  if (parts.processed) {
    const p = normalizeProcessedData(JSON.parse(JSON.stringify(parts.processed)));
    lines.push(`• **processed** – zpracovaných zpráv: **${Object.keys(p.messages || {}).length}**`);
  }
  return lines.join('\n');
}

function snapshotCurrentFiles() {
  try {
    const dir = path.join(__dirname, 'pre-restore');
    fs.mkdirSync(dir, { recursive: true });
    const stamp = formatBackupStamp();
    for (const [name, p] of [['tokens', TOKENS_PATH], ['calendar', CONFIG_PATH], ['processed', PROCESSED_PATH]]) {
      if (fs.existsSync(p)) fs.copyFileSync(p, path.join(dir, `${name}-${stamp}.json`));
    }
  } catch (err) {
    console.warn('Nepodařilo se uložit pojistnou kopii před obnovou:', err.message);
  }
}

// Přepíše data v paměti (objekty se mění "na místě", takže zůstávají platné všechny odkazy) i soubory na disku
function applyBackupParts(parts) {
  if (parts.tokens) {
    const fresh = JSON.parse(JSON.stringify(parts.tokens));
    for (const k of Object.keys(tokens)) delete tokens[k];
    for (const [key, entry] of Object.entries(fresh)) {
      if (!entry.tbName) entry.tbName = key;
      if (typeof entry.silver !== 'number') entry.silver = Number(entry.silver) || 0;
      if (typeof entry.gold !== 'number') entry.gold = Number(entry.gold) || 0;
      if (entry.discordId === undefined) entry.discordId = null;
      ensureUserFields(entry);
      tokens[key] = entry;
    }
    saveTokens(tokens);
  }
  if (parts.calendar) {
    const fresh = applyConfigDefaults(JSON.parse(JSON.stringify(parts.calendar)));
    for (const k of Object.keys(config)) delete config[k];
    Object.assign(config, fresh);
    saveConfig(config);
  }
  if (parts.processed) {
    const fresh = normalizeProcessedData(JSON.parse(JSON.stringify(parts.processed)));
    for (const k of Object.keys(processed)) delete processed[k];
    Object.assign(processed, fresh);
    saveProcessed(processed);
  }
}

// Po nasazení: když bot nemá žádná data (tokens.json chybí/je prázdný), načte poslední zálohu z kanálu záloh.
async function autoRestoreFromBackupChannel() {
  if (!AUTO_RESTORE_ENABLED || !BACKUP_CHANNEL_ID) return false;
  const hasData = Object.keys(tokens).length > 0;
  if (hasData && !FORCE_RESTORE_ON_START) return false;

  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const ch = await client.channels.fetch(BACKUP_CHANNEL_ID);
      if (!ch || !ch.isTextBased()) throw new Error('Kanál záloh nelze číst.');
      const msg = await findLatestBackupMessage(ch);
      if (!msg) {
        await sendAdminLog(`⚠️ **Obnova zálohy:** v <#${BACKUP_CHANNEL_ID}> jsem nenašel žádnou zálohu s \`tokens-*.json\`. Bot startuje s prázdnými daty.`);
        return false;
      }
      const parts = await partsFromMessage(msg);
      for (const kind of ['tokens', 'calendar', 'processed']) {
        if (!parts[kind]) continue;
        const problem = validateBackupPart(kind, parts[kind]);
        if (problem) throw new Error(problem);
      }
      if (!parts.tokens) throw new Error('Ve zprávě se zálohou chybí tokens soubor.');

      snapshotCurrentFiles();
      applyBackupParts(parts);
      console.log(`♻️ Záloha obnovena ze zprávy ${msg.id}.`);
      await sendAdminLog(
        `♻️ **Automatická obnova zálohy** ze zprávy ${msg.url} (<t:${Math.floor(msg.createdTimestamp / 1000)}:f>):\n${describeParts(parts)}`
      );
      return true;
    } catch (err) {
      lastErr = err;
      console.warn(`Auto-obnova zálohy – pokus ${attempt}/3 selhal:`, err.message);
      await new Promise(r => setTimeout(r, 3000 * attempt));
    }
  }

  // Nepovedlo se – pozastavíme zálohování, aby prázdná data nepřebila dobrou zálohu v kanálu
  backupsPaused = true;
  await sendAdminLog(
    `❌ **Automatická obnova zálohy selhala:** \`${lastErr?.message}\`\n` +
    `⏸️ Automatické zálohování je **pozastavené**, dokud zálohu neobnovíš ručně přes \`/admin-restore\` (nebo nerestartuješ bota).`
  );
  return false;
}

async function sendEventLog(content, { pingEveryone = false } = {}) {
  const targetChannelId = EVENT_LOG_CHANNEL_ID || CH_JOBS_1;
  if (!targetChannelId) return;
  try {
    const ch = await client.channels.fetch(targetChannelId);
    if (ch && ch.isTextBased()) {
      await ch.send(pingEveryone
        ? { content: `@everyone\n${content}`, allowedMentions: { parse: ['everyone'] } }
        : { content, allowedMentions: { parse: [] } });
    }
  } catch (err) {
    console.warn('Nemohu poslat event log:', err.message);
  }
}

async function sendAdminLog(content) {
  if (!ADMIN_LOG_CHANNEL_ID) return;
  try {
    const ch = await client.channels.fetch(ADMIN_LOG_CHANNEL_ID);
    if (ch && ch.isTextBased()) await ch.send({ content });
  } catch (err) {
    console.warn('Nemohu poslat admin log:', err.message);
  }
}

// ─────────────────────────────────────────────
// PINGIHO OBCHOD – trvalý embed s rozbalovací nabídkou & bannerem
// ─────────────────────────────────────────────
function buildPingiShopPayload() {
  const itemLines = Object.values(SHOP_ITEMS)
    .map(item => `**${item.name}** — **${item.price} ${S()}**\n${item.desc}`)
    .join('\n\n');

  const embed = {
    title: "🐧 Pingiho vánoční obchod 2026",
    description:
      `*„Čau řidiči! Já jsem tučňák Pingi a mám pro tebe pořádnou zimní výbavu na silnice. Stačí si vybrat v rozbalovací nabídce níže a hned ti to přibalím do kabiny!“*\n\n` +
      itemLines +
      `\n\n**🎁 Vánoční dárek kolegovi** — **15 ${S()}**\n` +
      `Chceš někomu udělat radost? Použij příkaz \`/darek @uzivatel\` a Pingi mu doručí **10–25 ${S()}** nebo **1 ${G()}**!`,
    color: BRAND_COLOR,
    thumbnail: { url: PINGI_THUMBNAIL_URL },
    footer: {
      text: "🐧 Pingiho obchod • Nákupy jsou soukromé a ihned se aktivují",
      icon_url: CHRISTMAS_LOGO_URL
    }
  };

  if (PINGI_SHOP_BANNER_URL) embed.image = { url: PINGI_SHOP_BANNER_URL };

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId('pingi_shop_select')
    .setPlaceholder('Vyber položku k nákupu nebo zkontroluj stav.')
    .addOptions(
      ...Object.values(SHOP_ITEMS).map(item =>
        new StringSelectMenuOptionBuilder()
          .setLabel(item.menuLabel)
          .setDescription(item.menuDesc)
          .setValue(item.id)
          .setEmoji(item.emoji)
      ),
      new StringSelectMenuOptionBuilder()
        .setLabel('Můj stav žetonů & inventář')
        .setDescription('Zobrazí tvůj aktuální počet žetonů, sérii a achievementy.')
        .setValue('balance')
        .setEmoji(GOLD_EMOJI_ID || '💰')
    );

  const row = new ActionRowBuilder().addComponents(selectMenu);
  return { embeds: [embed], components: [row] };
}

// ─────────────────────────────────────────────
// DOHLEDÁNÍ EXISTUJÍCÍCH ZPRÁV BOTA (aby se po obnově / ztrátě ID nezakládaly duplicity)
// ─────────────────────────────────────────────
async function resolvePersistentMessage(channel, storedId, matcher, scanLimit = 100) {
  if (storedId) {
    try {
      const m = await channel.messages.fetch(storedId);
      if (m && m.author?.id === client.user.id) return m;
    } catch {}
  }
  try {
    const batch = await channel.messages.fetch({ limit: scanLimit });
    const found = [...batch.values()]
      .filter(m => m.author?.id === client.user.id && matcher(m))
      .sort((a, b) => b.createdTimestamp - a.createdTimestamp);
    return found[0] || null;
  } catch {
    return null;
  }
}

function embedTitleOf(m) {
  return String(m.embeds?.[0]?.title || '');
}

function isRouteMessage(m, day) {
  return embedTitleOf(m).endsWith(`Den #${day}`) && embedTitleOf(m).includes('Adventní kalendář');
}

// Report o zpětném doplnění zakázek do Admin Logu (s pingem admin role)
async function sendBackfillReport(title, result, triggeredBy = null) {
  if (!ADMIN_LOG_CHANNEL_ID) return;
  try {
    const ch = await client.channels.fetch(ADMIN_LOG_CHANNEL_ID);
    if (!ch || !ch.isTextBased()) return;
    const ping = ADMIN_ROLE_ID ? `<@&${ADMIN_ROLE_ID}> ` : '';
    const details = result.details || [];
    const shown = details.slice(0, 12).map(d =>
      `• **${d.driver}** — ${d.from} ↔ ${d.to} (Den #${d.day}${d.km != null ? `, ${d.km} km` : ''}${d.isReal ? ', reálná' : ''}): ` +
      `+${d.silver} ${S()}${d.gold ? ` +${d.gold} ${G()}` : ''}`
    );
    if (details.length > shown.length) shown.push(`… a dalších **${details.length - shown.length}**`);

    let content =
      `${ping}📊 **${title}**${triggeredBy ? ` (spustil ${triggeredBy})` : ''}\n` +
      `Prohlédnuto zpráv: **${result.scanned}** • doplněno odměn: **${result.rewarded}** • ` +
      `duplikátů: **${result.duplicates}** • zamítnuto (< ${MIN_VALID_KM} km): **${result.suspicious}**` +
      (shown.length ? `\n${shown.join('\n')}` : '');
    if (content.length > 1900) content = content.slice(0, 1890) + '…';

    await ch.send({
      content,
      allowedMentions: ADMIN_ROLE_ID ? { roles: [ADMIN_ROLE_ID] } : { parse: [] }
    });
  } catch (err) {
    console.warn('Nemohu poslat report o zpětném doplnění:', err.message);
  }
}

async function ensureShopMessage() {
  if (!SHOP_CHANNEL_ID) return;
  try {
    const channel = await client.channels.fetch(SHOP_CHANNEL_ID);
    if (!channel || !channel.isTextBased()) return;

    const payload = buildPingiShopPayload();

    const existingShop = await resolvePersistentMessage(channel, config.shopMessageId, m => embedTitleOf(m).includes('Pingiho vánoční obchod'));
    if (existingShop) {
      try {
        await existingShop.edit(payload);
        if (config.shopMessageId !== existingShop.id) {
          config.shopMessageId = existingShop.id;
          saveConfig(config);
        }
        return;
      } catch {}
    }

    const newMsg = await channel.send(payload);
    config.shopMessageId = newMsg.id;
    saveConfig(config);
    console.log(`🐧 Pingiho obchod publikován v kanálu ${SHOP_CHANNEL_ID}.`);
  } catch (err) {
    console.warn('Chyba při publikování Pingiho obchodu:', err.message);
  }
}

// ─────────────────────────────────────────────
// MINIHRA 1: 🎁 HLEDÁNÍ DÁRKŮ (4×4, 3 dárky, 2 Grinchové, 11× sníh)
// ─────────────────────────────────────────────
const activeGiftGames = new Map();

function createGiftBoard() {
  const cells = ['gift', 'gift', 'gift', 'grinch', 'grinch', ...Array(11).fill('empty')];
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return cells;
}

function buildGiftGamePayload(game, statusText, finished = false) {
  const rows = [];
  for (let r = 0; r < 4; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 4; c++) {
      const idx = r * 4 + c;
      const isOpened = game.opened.has(idx);
      const cell = game.cells[idx];

      let emoji = '❓';
      let style = ButtonStyle.Secondary;

      if (isOpened || finished) {
        if (cell === 'gift') {
          emoji = '🎁';
          style = isOpened ? ButtonStyle.Success : ButtonStyle.Secondary;
        } else if (cell === 'grinch') {
          emoji = '😈';
          style = isOpened ? ButtonStyle.Danger : ButtonStyle.Secondary;
        } else {
          emoji = '❄️';
          style = ButtonStyle.Secondary;
        }
      }

      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`gift_click_${game.id}_${idx}`)
          .setEmoji(emoji)
          .setStyle(style)
          .setDisabled(finished || isOpened)
      );
    }
    rows.push(row);
  }

  const canCashout = !finished && game.foundGifts === 2;
  const cashoutRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`gift_cashout_${game.id}`)
      .setLabel(canCashout ? `💰 Vybrat výhru (${GIFT_GAME_COST * 3} stříbrných)` : `🎁 Nalezeno dárků: ${game.foundGifts} / 3`)
      .setStyle(canCashout ? ButtonStyle.Success : ButtonStyle.Primary)
      .setDisabled(!canCashout)
  );
  rows.push(cashoutRow);

  const embed = {
    title: '🎁 Hledání dárků pod stromečkem',
    description:
      `Hráč: <@${game.userId}> | Vklad: **${GIFT_GAME_COST} ${S()}**\n` +
      `Najdi **2 dárky** pro **3× vklad (${GIFT_GAME_COST * 3} ${S()})** nebo všechny **3 dárky** pro **5× vklad (${GIFT_GAME_COST * 5} ${S()})**.\n` +
      `Pozor na **2 Grinche 😈** – kliknutí na Grinche okamžitě ukončí hru!\n\n` +
      statusText,
    thumbnail: { url: CHRISTMAS_LOGO_URL },
    footer: { text: 'LTR Vánoční Event 2026', icon_url: CHRISTMAS_LOGO_URL },
    color: finished ? (game.won ? 0x00C851 : 0xCC0000) : BRAND_COLOR
  };

  return { embeds: [embed], components: rows };
}

// ─────────────────────────────────────────────
// MINIHRA 2: 🦌 VÁNOČNÍ DOSTIHY SOBŮ (sázky 45s + živý průběh)
// ─────────────────────────────────────────────
const REINDEER_RACERS = [
  { id: 'rudolf',  name: 'Rudolf',  emoji: '🔴' },
  { id: 'blitzen', name: 'Blitzen', emoji: '⚡' },
  { id: 'comet',   name: 'Comet',   emoji: '☄️' },
  { id: 'dasher',  name: 'Dasher',  emoji: '💨' }
];
const TRACK_LENGTH = 12;
let activeReindeerRace = null;
let lastReindeerRaceEnd = 0;

function renderReindeerTrack(positions) {
  return REINDEER_RACERS.map(r => {
    const pos = Math.min(TRACK_LENGTH, positions[r.id] || 0);
    const left = '· '.repeat(pos);
    const right = ' ·'.repeat(Math.max(0, TRACK_LENGTH - pos));
    const icon = pos >= TRACK_LENGTH ? '🏆' : '🦌';
    return `${r.emoji} **${r.name.padEnd(7, ' ')}** |${left}${icon}${right}| 🏁`;
  }).join('\n');
}

function buildReindeerBettingPayload(race) {
  const totalBets = race.bets.size;
  const totalPot = totalBets * REINDEER_BET_COST;

  const betSummary = REINDEER_RACERS.map(r => {
    const bettors = [];
    for (const [uid, b] of race.bets.entries()) {
      if (b.reindeerId === r.id) bettors.push(`<@${uid}>`);
    }
    return `${r.emoji} **${r.name}** — ${bettors.length ? bettors.join(', ') : '_nikdo_'}`;
  }).join('\n');

  const embed = {
    title: '🦌 Vánoční dostihy sobů – Sázky otevřeny!',
    description:
      `*„Sobi jsou na startovní čáře! Klikni na svého favorita a vsaď **${REINDEER_BET_COST} ${S()}** — vítězové si rozdělí celý bank!“*\n\n` +
      `⏳ **Start závodu:** <t:${race.startUnix}:R>\n` +
      `💰 **Aktuální bank:** **${totalPot} ${S()}** *(vsazeno ${totalBets}×)*\n\n` +
      `**Sázky hráčů:**\n${betSummary}`,
    thumbnail: { url: CHRISTMAS_LOGO_URL },
    footer: { text: `Sázka ${REINDEER_BET_COST} stříbrných • 1 sázka na hráče`, icon_url: CHRISTMAS_LOGO_URL },
    color: BRAND_COLOR
  };

  const row = new ActionRowBuilder().addComponents(
    ...REINDEER_RACERS.map(r =>
      new ButtonBuilder()
        .setCustomId(`reindeer_bet_${race.id}_${r.id}`)
        .setLabel(`${r.name} (${REINDEER_BET_COST})`)
        .setEmoji(r.emoji)
        .setStyle(ButtonStyle.Primary)
    )
  );

  return { embeds: [embed], components: [row] };
}

async function runReindeerRace(raceId) {
  const race = activeReindeerRace;
  if (!race || race.id !== raceId) return;

  if (race.bets.size === 0) {
    activeReindeerRace = null;
    lastReindeerRaceEnd = Date.now();
    await race.message.edit({
      embeds: [{
        title: '🦌 Vánoční dostihy sobů – Zrušeno',
        description: '*„Nikdo si nevsadil ani korunu, tak jsem soby poslal zpátky do teplé stáje!“* 🐧❄️',
        thumbnail: { url: CHRISTMAS_LOGO_URL },
        footer: { text: 'LTR Vánoční Event 2026', icon_url: CHRISTMAS_LOGO_URL },
        color: 0x555555
      }],
      components: []
    }).catch(() => {});
    return;
  }

  const positions = { rudolf: 0, blitzen: 0, comet: 0, dasher: 0 };
  const totalPot = race.bets.size * REINDEER_BET_COST;

  const disabledRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('reindeer_running')
      .setLabel('🦌 Závod právě probíhá!')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(true)
  );

  await race.message.edit({
    embeds: [{
      title: '🦌 Vánoční dostihy sobů – ODSTARTOVÁNO!',
      description: `💰 **Bank v sázce:** **${totalPot} ${S()}**\n\n${renderReindeerTrack(positions)}`,
      thumbnail: { url: CHRISTMAS_LOGO_URL },
      footer: { text: 'Sleduj závod živě!', icon_url: CHRISTMAS_LOGO_URL },
      color: BRAND_COLOR
    }],
    components: [disabledRow]
  }).catch(() => {});

  let winner = null;
  while (!winner) {
    await new Promise(res => setTimeout(res, 2000));

    const candidates = [];
    for (const r of REINDEER_RACERS) {
      const step = 1 + Math.floor(Math.random() * 3);
      positions[r.id] += step;
      if (positions[r.id] >= TRACK_LENGTH) {
        candidates.push({ racer: r, score: positions[r.id] });
      }
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => b.score - a.score);
      winner = candidates[0].racer;
    }

    await race.message.edit({
      embeds: [{
        title: winner ? `🏆 Vítězem dostihů je ${winner.emoji} ${winner.name}!` : '🦌 Vánoční dostihy sobů – Závod běží!',
        description: `💰 **Bank v sázce:** **${totalPot} ${S()}**\n\n${renderReindeerTrack(positions)}`,
        thumbnail: { url: CHRISTMAS_LOGO_URL },
        footer: { text: winner ? 'Závod dokončen!' : 'Sleduj závod živě!', icon_url: CHRISTMAS_LOGO_URL },
        color: winner ? 0xFFD700 : BRAND_COLOR
      }],
      components: winner ? [] : [disabledRow]
    }).catch(() => {});
  }

  const winningBettors = [];
  for (const [uid, b] of race.bets.entries()) {
    if (b.reindeerId === winner.id) winningBettors.push({ uid, tbName: b.tbName });
  }

  let resultText = '';
  if (winningBettors.length > 0) {
    const prizePerWinner = (race.bets.size === 1 && winningBettors.length === 1)
      ? REINDEER_BET_COST * 2
      : Math.max(REINDEER_BET_COST + 5, Math.ceil(totalPot / winningBettors.length));

    for (const w of winningBettors) {
      addTokens(w.tbName, prizePerWinner, 0);
    }
    const mentions = winningBettors.map(w => `<@${w.uid}>`).join(', ');
    resultText = `🎉 **Gratulujeme vítězům:** ${mentions}!\nKaždý si odnáší **+${prizePerWinner} ${S()}**!`;
  } else {
    resultText = `🐧 **Pingi:** Tentokrát na soba **${winner.emoji} ${winner.name}** nikdo nevsadil — celý bank **${totalPot} ${S()}** propadá do Pingiho pokladny!`;
  }

  activeReindeerRace = null;
  lastReindeerRaceEnd = Date.now();

  await race.channel.send({
    embeds: [{
      title: `🏆 Výsledky Vánočních dostihů sobů`,
      description: `První proběhl cílem **${winner.emoji} ${winner.name}**!\n\n${resultText}`,
      thumbnail: { url: CHRISTMAS_LOGO_URL },
      footer: { text: 'Další dostihy zase za 10 minut!', icon_url: CHRISTMAS_LOGO_URL },
      color: 0xFFD700
    }]
  }).catch(() => {});
}

// ─────────────────────────────────────────────
// MINIHRA 3: 🐧 PINGIHO OTÁZKY (noční klid 23:00–08:00 + odhalení odpovědi)
// ─────────────────────────────────────────────
let activePingiQuiz = null;
let quizRevealTimer = null;

function normalizeQuizText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemCzechWord(w) {
  if (w.length <= 3) return w;
  const dim = w.replace(/(ecek|icka|icku|icky|icko|cek|cka|cku|cky|cko|atko|atka|atku)$/i, 'c');
  if (dim !== w && dim.length >= 3) return dim;

  const suffixes = [
    'ami', 'emi', 'ama', 'ema', 'ych', 'ymi', 'imu', 'eho', 'emu',
    'ou', 'ek', 'ik', 'ka', 'ku', 'ky', 'ko', 'ce', 'ci', 'cu', 'em', 'um', 'im', 'ym', 'es', 'as', 'is',
    'a', 'e', 'i', 'o', 'u', 'y'
  ];
  for (const suf of suffixes) {
    if (w.endsWith(suf) && w.length - suf.length >= 3) {
      return w.slice(0, -suf.length);
    }
  }
  return w;
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function isQuizAnswerCorrect(userRaw, validAnswers) {
  const userNorm = normalizeQuizText(userRaw);
  if (!userNorm) return false;
  const userStems = userNorm.split(' ').map(stemCzechWord).join(' ');

  for (const ans of validAnswers) {
    const ansNorm = normalizeQuizText(ans);
    if (!ansNorm) continue;

    if (userNorm === ansNorm) return true;
    if (ansNorm.length <= 2) continue;

    const ansStems = ansNorm.split(' ').map(stemCzechWord).join(' ');
    if (userStems === ansStems) return true;

    const maxDist = ansNorm.length >= 12 ? 2 : (ansNorm.length >= 5 ? 1 : 0);
    if (maxDist > 0) {
      if (levenshtein(userNorm, ansNorm) <= maxDist) return true;
      if (levenshtein(userStems, ansStems) <= maxDist) return true;
    }
  }
  return false;
}

function scrambleWord(word) {
  const letters = word.replace(/\s+/g, '').toUpperCase().split('');
  let scrambled = letters.join('');
  for (let tries = 0; tries < 10 && scrambled === word.replace(/\s+/g, '').toUpperCase(); tries++) {
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    scrambled = letters.join('');
  }
  return letters.join(' ');
}

async function launchPingiQuiz(overrideChannelId = null, isManual = false) {
  const targetChannelId = overrideChannelId || PINGI_QUIZ_CHANNEL_ID;
  if (!targetChannelId) return;

  if (!isManual) {
    const cetHour = getCetHour();
    if (cetHour >= 23 || cetHour < 8) return;
    if (activePingiQuiz && Date.now() < activePingiQuiz.expiresAt) return;
  }

  try {
    const channel = await client.channels.fetch(targetChannelId);
    if (!channel || !channel.isTextBased()) return;

    if (quizRevealTimer) {
      clearTimeout(quizRevealTimer);
      quizRevealTimer = null;
    }

    const isAnagram = Math.random() < 0.30;
    const durationMs = 25 * 60 * 1000;
    const quizId = Date.now().toString(36);
    let embed;

    if (isAnagram) {
      const city = ANAGRAM_CITIES[Math.floor(Math.random() * ANAGRAM_CITIES.length)];
      const scrambled = scrambleWord(city.name);
      activePingiQuiz = {
        id: quizId,
        type: 'anagram',
        answersNormalized: city.answers.map(normalizeQuizText),
        displayAnswer: city.name,
        channelId: targetChannelId,
        expiresAt: Date.now() + durationMs
      };
      embed = {
        title: '🐧 Pingiho bleskovka – Poznej město!',
        description:
          `*„Zabloudil jsem v zimní vánici! Kdo první rozluští tuhle přesmyčku evropského města z ETS2, dostane **+${PINGI_QUIZ_REWARD_SILVER} ${S()}**!“*\n\n` +
          `🗺️ **\`${scrambled}\`**\n\n` +
          `Napiš správný název města přímo sem do chatu!`,
        thumbnail: { url: CHRISTMAS_LOGO_URL },
        footer: { text: '🐧 Pingiho kvíz • Odpověz přímo do chatu', icon_url: CHRISTMAS_LOGO_URL },
        color: 0x00F7FF
      };
    } else {
      const item = CHRISTMAS_QUESTIONS[Math.floor(Math.random() * CHRISTMAS_QUESTIONS.length)];
      activePingiQuiz = {
        id: quizId,
        type: 'trivia',
        answersNormalized: item.a.map(normalizeQuizText),
        displayAnswer: item.a[0],
        channelId: targetChannelId,
        expiresAt: Date.now() + durationMs
      };
      embed = {
        title: '🐧 Pingiho vánoční otázka!',
        description:
          `*„Mám tu pro vás rychlou vánoční otázku! Kdo první napíše správnou odpověď do chatu, bere **+${PINGI_QUIZ_REWARD_SILVER} ${S()}**!“*\n\n` +
          `❓ **${item.q}**`,
        thumbnail: { url: CHRISTMAS_LOGO_URL },
        footer: { text: '🐧 Pingiho kvíz • Odpověz přímo do chatu', icon_url: CHRISTMAS_LOGO_URL },
        color: BRAND_COLOR
      };
    }

    await channel.send({ embeds: [embed] });

    quizRevealTimer = setTimeout(async () => {
      if (activePingiQuiz && activePingiQuiz.id === quizId) {
        const expired = activePingiQuiz;
        activePingiQuiz = null;
        try {
          const ch = await client.channels.fetch(expired.channelId);
          if (ch && ch.isTextBased()) {
            await ch.send(`🐧 **Pingi:** Nikdo to nestihl! Správná odpověď byla **${expired.displayAnswer}**. Zkuste štěstí u další otázky! ❄️`);
          }
        } catch {}
      }
    }, durationMs);
  } catch (err) {
    console.warn('Chyba při spouštění Pingiho otázky:', err.message);
  }
}

// ─────────────────────────────────────────────
// Slash commandy – definice
// ─────────────────────────────────────────────
const commands = [
  new SlashCommandBuilder().setName("setup").setDescription("Nastaví kanál pro adventní kalendář 2026."),
  new SlashCommandBuilder()
    .setName("zetony")
    .setDescription("Ukáže stav žetonů, uhlí, série, achievementů a boostů (tvůj nebo jiného hráče).")
    .addUserOption(o => o.setName("hrac").setDescription("Volitelné: jiný hráč (Discord uživatel s propojeným účtem)").setRequired(false))
    .addStringOption(o => o.setName("nick").setDescription("Volitelné: nick z TrucksBooku / TruckyApp (i nepropojený)").setRequired(false)),
  new SlashCommandBuilder()
    .setName("smenarna")
    .setDescription("Smění stříbrné žetony na zlaté (kurz 5 stříbrných = 1 zlatý, jednosměrná).")
    .addIntegerOption(o => o.setName("zlate").setDescription("Kolik zlatých chceš získat (1 zlatý = 5 stříbrných)").setRequired(true).setMinValue(1)),
  new SlashCommandBuilder().setName("kolo").setDescription("Zatoč malým kolem štěstí za 50 stříbrných (šance na DLC a zlaté žetony)."),
  new SlashCommandBuilder().setName("darky").setDescription("🎁 Hledání dárků za 5 stříbrných – najdi 2 dárky (3×) nebo 3 dárky (5×)!"),
  new SlashCommandBuilder().setName("dostihy").setDescription("🦌 Spustí Vánoční dostihy sobů! Vsaď si 10 stříbrných na svého favorita."),
  new SlashCommandBuilder()
    .setName("darek")
    .setDescription("Pošle kolegovi 🎁 Vánoční dárek za 15 stříbrných (obdrží 10–25 stříbrných nebo 1 zlatý).")
    .addUserOption(o => o.setName("uzivatel").setDescription("Komu chceš dárek poslat?").setRequired(true)),
  new SlashCommandBuilder()
    .setName("preview")
    .setDescription("Náhled adventní trasy pro konkrétní den.")
    .addIntegerOption(o => o.setName("den").setDescription("Číslo dne (1–24)").setRequired(true).setMinValue(1).setMaxValue(24)),
  new SlashCommandBuilder()
    .setName("leaderboard")
    .setDescription("Zobrazí žebříček řidičů – zlaté žetony, kilometry, zakázky nebo uhlí od čerta.")
    .addIntegerOption(o => o.setName("strana").setDescription("Číslo strany").setRequired(false).setMinValue(1))
    .addStringOption(o =>
      o.setName("typ").setDescription("Typ žebříčku").addChoices(
        { name: "Zlaté žetony", value: "tokens" },
        { name: "Kilometry", value: "km" },
        { name: "Počet zakázek", value: "jobs" },
        { name: "Uhlí od čerta", value: "coal" }
      ).setRequired(false)
    ),
  new SlashCommandBuilder()
    .setName("link")
    .setDescription("Propojí tvůj Discord účet s TB / TruckyApp nickem.")
    .addStringOption(o => o.setName("tb_nick").setDescription("Tvůj nick na TrucksBooku / TruckyApp").setRequired(true)),
  new SlashCommandBuilder()
    .setName("admin-link")
    .setDescription("ADMIN: ručně propojí Discord uživatele s nickem.")
    .addUserOption(o => o.setName("uzivatel").setDescription("Discord uživatel").setRequired(true))
    .addStringOption(o => o.setName("tb_nick").setDescription("Nick").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("unlink")
    .setDescription("ADMIN: odstraní propojení nicku s Discord účtem.")
    .addStringOption(o => o.setName("tb_nick").setDescription("Nick").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("publish_day")
    .setDescription("ADMIN: ručně zveřejní vybraný adventní den v tomto kanálu.")
    .addIntegerOption(o => o.setName("den").setDescription("Číslo dne (1–24)").setRequired(true).setMinValue(1).setMaxValue(24))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("pingi-otazka")
    .setDescription("ADMIN: okamžitě spustí jednu Pingiho vánoční otázku nebo přesmyčku v tomto kanálu.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("analyzovat")
    .setDescription("ADMIN: projde historii zakázek (TB + TruckyApp) a doplní chybějící žetony.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("fullanalyze")
    .setDescription("ADMIN: kompletně přepočítá žetony a statistiky od začátku eventu (RESET!).")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("admin-dump")
    .setDescription("ADMIN: exportuje tokens.json se žetony.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("losovani-export")
    .setDescription("ADMIN: vygeneruje .txt seznam pro Wheel of Names (1 jméno za každý zlatý žeton).")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("admin-test")
    .setDescription("ADMIN: kompletní diagnostika a problikání všech komponent bota.")
    .addBooleanOption(o =>
      o.setName("vizualni_ukazky")
        .setDescription("Zobrazit i náhledy tras, finálního banneru a GIFu kola? (výchozí: Ano)")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("posledni-zakazka")
    .setDescription("ADMIN: zobrazí poslední odjetou zakázku, kterou bot přečetl z TrucksBooku i TruckyApp.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("addpoints")
    .setDescription("ADMIN: ručně přidá zlaté, stříbrné žetony nebo uhlí uživateli.")
    .addUserOption(o => o.setName("uzivatel").setDescription("Discord uživatel").setRequired(true))
    .addIntegerOption(o => o.setName("zlate").setDescription("Počet zlatých žetonů").setRequired(false))
    .addIntegerOption(o => o.setName("stribrne").setDescription("Počet stříbrných žetonů").setRequired(false))
    .addIntegerOption(o => o.setName("uhli").setDescription("Počet kusů uhlí od čerta").setRequired(false))
    .addStringOption(o => o.setName("tb_nick").setDescription("Volitelné: konkrétní nick").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("analyzovat-trucky")
    .setDescription("ADMIN: zpětně projde jen kanál TruckyApp a doplní neuznané zakázky (TrucksBook data se nemění).")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName("admin-restore")
    .setDescription("ADMIN: obnoví zálohu (bez příloh = nejnovější záloha z kanálu záloh).")
    .addAttachmentOption(o => o.setName("soubor").setDescription("Souhrnný JSON ({tokens,calendar,processed}) nebo jeden ze 3 souborů").setRequired(false))
    .addAttachmentOption(o => o.setName("tokens").setDescription("tokens-*.json").setRequired(false))
    .addAttachmentOption(o => o.setName("calendar").setDescription("calendar-*.json").setRequired(false))
    .addAttachmentOption(o => o.setName("processed").setDescription("processed-*.json").setRequired(false))
    .addStringOption(o => o.setName("zprava_id").setDescription("ID zprávy se zálohou v kanálu záloh (výchozí: nejnovější)").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
].map(c => c.toJSON());

const rest = new REST({ version: '10' }).setToken(TOKEN);

async function registerCommands() {
  try {
    await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
    console.log("✅ Slash commandy pro rok 2026 zaregistrovány.");
  } catch (e) {
    console.error("Chyba při registraci commandů:", e);
  }
}

// ─────────────────────────────────────────────
// Hledání trasy & Analýza historie
// ─────────────────────────────────────────────
function findMatchingRoute(from, to, ts, entry) {
  for (const r of ROUTES) {
    const matchCities =
      (cityMatches(from, r.from) && cityMatches(to, r.to)) ||
      (cityMatches(from, r.to) && cityMatches(to, r.from));

    if (!matchCities) continue;

    const { start, end } = getWindow(r.day);
    if (ts >= start && ts < end) return { route: r, usedLateSleigh: false };

    if (entry && entry.boosts.lateSleigh > 0 && ts >= end && ts < end + 2 * 60 * 60 * 1000) {
      return { route: r, usedLateSleigh: true };
    }
  }
  return null;
}

async function runHistoryAnalysis(isFullReset = false, channelIds = JOB_CHANNELS) {
  if (isFullReset) {
    tokens = {};
    saveTokens(tokens);
    processed = { messages: {}, jobIds: {}, recentDeliveries: [] };
    saveProcessed(processed);
  }

  let scanned = 0, rewarded = 0, duplicates = 0, suspicious = 0;
  const details = [];

  const allMessages = [];
  for (const chId of channelIds) {
    const channel = await client.channels.fetch(chId).catch(() => null);
    if (!channel || !channel.isTextBased()) continue;

    let lastId = null;
    let stop = false;
    while (!stop) {
      const fetched = await channel.messages.fetch({ limit: 100, before: lastId ?? undefined }).catch(() => new Map());
      if (fetched.size === 0) break;

      const msgs = Array.from(fetched.values());
      for (const msg of msgs) {
        if (msg.createdTimestamp < EVENT_START) {
          stop = true;
          break;
        }
        allMessages.push(msg);
      }
      lastId = msgs[msgs.length - 1].id;
    }
  }

  allMessages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

  for (const message of allMessages) {
    scanned++;
    if (!message.embeds?.length) continue;
    const ts = message.createdTimestamp || Date.now();

    for (const embed of message.embeds) {
      const job = extractJobDataFromEmbed(embed);
      if (!job) continue;

      const dupReason = isDuplicateJob(message.id, job.jobId, job.driver, job.rawOrigin, job.rawDest, ts);
      if (dupReason) {
        duplicates++;
        continue;
      }

      const match = findMatchingRoute(job.rawOrigin, job.rawDest, ts, null);
      if (!match) continue;

      if (job.km !== null && job.km < MIN_VALID_KM) {
        suspicious++;
        markJobProcessed(message.id, job.jobId, job.driver, job.rawOrigin, job.rawDest, ts);
        continue;
      }

      recordJobStats(job.driver, job.rawOrigin, job.rawDest, job.km);
      await tryAutoLinkTbToDiscord(job.driver);

      const silverMult = 1 + (job.isReal ? 1 : 0) + (getActiveHappyHour(ts) ? 1 : 0);
      const goldMult = job.isReal ? 2 : 1;
      addTokens(job.driver, match.route.silver * silverMult, match.route.gold * goldMult);
      await checkAndGrantAchievementsAndStreaks(job.driver, match.route.day, ts, false);

      markJobProcessed(message.id, job.jobId, job.driver, job.rawOrigin, job.rawDest, ts);
      rewarded++;
      details.push({
        driver: job.driver, from: job.rawOrigin, to: job.rawDest, day: match.route.day,
        km: job.km, isReal: job.isReal,
        silver: match.route.silver * silverMult, gold: match.route.gold * goldMult, url: message.url
      });
    }
  }

  return { scanned, rewarded, duplicates, suspicious, details };
}

function resolveTbKey(nick) {
  if (!nick) return null;
  const wanted = String(nick).trim().toLowerCase();
  const wantedClean = stripClanTagsAndClean(nick).clean;
  for (const key of Object.keys(tokens)) {
    if (key.toLowerCase() === wanted) return key;
  }
  for (const key of Object.keys(tokens)) {
    if (wantedClean && stripClanTagsAndClean(key).clean === wantedClean) return key;
  }
  return null;
}

function buildUserStatusEmbed(discordId, onlyNick = null, label = null) {
  const { totalSilver, totalGold, totalCoal, details, totalJobs, totalKm } = getTokensForDiscordUser(discordId, onlyNick);
  if (details.length === 0) return null;

  const lines = details.map(d => `• **${d.tbName}** — ${G()} ${d.gold} | ${S()} ${d.silver} | 🪨 ${d.coal}`);
  const { routeKey, jobs } = getFavoriteRouteForDiscordUser(discordId, onlyNick);

  const primary = details[0];
  const now = Date.now();
  const boostLines = [];
  if (primary.boosts.winterTiresUntil > now) {
    const hrs = Math.ceil((primary.boosts.winterTiresUntil - now) / (1000 * 60 * 60));
    boostLines.push(`❄️ Zimní pneumatiky (zbývá ~${hrs} h)`);
  }
  if (primary.boosts.lateSleigh > 0) boostLines.push(`⏰ Sáně na poslední chvíli: **${primary.boosts.lateSleigh}×**`);
  if (primary.boosts.clover > 0) boostLines.push(`🍀 Čtyřlístek štěstí: **${primary.boosts.clover}×**`);
  if (primary.boosts.talisman > 0) boostLines.push(`🛡️ Ochranný Talisman: **${primary.boosts.talisman}×**`);

  const ach = primary.achievements;
  const achLines = [
    `${ach.adventHaul ? '✅' : '⬜'} **Advent Haul** (${primary.stats.uniqueDays.length}/5 různých dnů)`,
    `${ach.winterOwl ? '✅' : '⬜'} **🦉 Zimní Sova** (zakázka 23:00–05:00)`,
    `${ach.pingiHead ? '✅' : '⬜'} **🧠 Pingiho Hlava** (${primary.stats.quizCorrect}/10 kvízů)`,
    `${ach.xmasCrew ? '✅' : '⬜'} **🚚 Vánoční Parta** (${primary.stats.convoyCount}/10 konvojů)`,
    `${ach.devilsBrotherInLaw ? '✅' : '⬜'} **🪨 Čertův švagr** (${totalCoal}/10 uhlí)`
  ];

  let statsText =
    `🚚 Zakázky v eventu: **${totalJobs}**\n` +
    `🧭 Ujeté kilometry: **${totalKm} km**\n` +
    `🔥 Denní série: **${primary.stats.currentStreak} dní** *(nejlepší: ${primary.stats.bestStreak})*\n`;
  if (routeKey && jobs > 0) statsText += `⭐ Nejčastější trasa: **${formatRouteKey(routeKey)}** (**${jobs}×**)\n`;

  return {
    title: label ? `💰 Stav žetonů, série & achievementy (2026) – ${label}` : "💰 Stav žetonů, série & achievementy (2026)",
    description:
      `${G()} Zlaté (do finální točky & žebříčku): **${totalGold}**\n` +
      `${S()} Stříbrné (na obchod, směnárnu & hry): **${totalSilver}**\n` +
      `🪨 Uhlí od čerta: **${totalCoal} ks**\n\n` +
      statsText +
      `\n🏅 **Achievementy:**\n${achLines.join('\n')}` +
      `\n\n🎒 **Aktivní boosty & inventář:**\n` +
      (boostLines.length ? boostLines.join('\n') : '_Žádné aktivní boosty_') +
      `\n\nRozpis nicků:\n${lines.join('\n')}`,
    thumbnail: { url: CHRISTMAS_LOGO_URL },
    footer: { text: 'LTR Adventní kalendář 2026', icon_url: CHRISTMAS_LOGO_URL },
    color: BRAND_COLOR
  };
}

// ─────────────────────────────────────────────
// INTERAKCE: Rozbalovací obchod (bez stackování) + Tlačítka + Slash commandy
// ─────────────────────────────────────────────
client.on("interactionCreate", async interaction => {
  // 1) ROZBALOVACÍ MENU – PINGIHO OBCHOD
  if (interaction.isStringSelectMenu() && interaction.customId === 'pingi_shop_select') {
    const selected = interaction.values[0];
    interaction.message?.edit(buildPingiShopPayload()).catch(() => {});

    if (selected === 'balance') {
      const embed = buildUserStatusEmbed(interaction.user.id);
      if (!embed) {
        return interaction.reply({ content: "🐧 **Pingi:** Ještě tě neznám! Propoj si nejdřív svůj nick pomocí `/link`.", ephemeral: true });
      }
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    const item = SHOP_ITEMS[selected];
    if (!item) return;

    const primary = getPrimaryTbForDiscordUser(interaction.user.id);
    if (!primary) {
      return interaction.reply({ content: "🐧 **Pingi:** Nejdřív si propoj svůj účet přes `/link`, ať vím, komu to mám připsat!", ephemeral: true });
    }

    const now = Date.now();

    // ZÁKAZ STACKOVÁNÍ AKTIVNÍCH POLOŽEK
    if (selected === 'zimni_pneu' && primary.entry.boosts.winterTiresUntil > now) {
      const expUnix = Math.floor(primary.entry.boosts.winterTiresUntil / 1000);
      return interaction.reply({
        content: `🐧 **Pingi:** **❄️ Zimní pneumatiky** už máš nazuté! Vyprší ti <t:${expUnix}:R> — nové si můžeš koupit až potom.`,
        ephemeral: true
      });
    }
    if (selected === 'sane' && primary.entry.boosts.lateSleigh > 0) {
      return interaction.reply({
        content: `🐧 **Pingi:** **⏰ Sáně na poslední chvíli** už máš připravené v kabině! Další si můžeš koupit až po jejich využití.`,
        ephemeral: true
      });
    }
    if (selected === 'ctyrlistek' && primary.entry.boosts.clover > 0) {
      return interaction.reply({
        content: `🐧 **Pingi:** **🍀 Čtyřlístek štěstí** už máš u sebe pro příští \`/kolo\`! Další můžeš koupit až po zatočení.`,
        ephemeral: true
      });
    }
    if (selected === 'talisman' && primary.entry.boosts.talisman > 0) {
      return interaction.reply({
        content: `🐧 **Pingi:** **🛡️ Ochranný Talisman** už tě chrání! Další si můžeš koupit až ve chvíli, kdy se ti tenhle rozbije při útoku Grinche nebo Trolla.`,
        ephemeral: true
      });
    }

    if (selected === 'hh_tip') {
      const activeHH = getActiveHappyHour(now);
      if (activeHH) {
        const endUnix = Math.floor(activeHH.end / 1000);
        return interaction.reply({
          content: `🐧 **Pingi:** Počkej, teď nic neplať! **Happy Hour běží PRÁVĚ TEĎ** až do <t:${endUnix}:t> (<t:${endUnix}:R>)! Rychle za volant! 🚚⚡`,
          ephemeral: true
        });
      }
      const nextHH = getNextHappyHour(now);
      if (!nextHH) {
        return interaction.reply({
          content: `🐧 **Pingi:** Letos už žádná další Happy Hour v kalendáři nezbývá, nic jsem ti nestrhl!`,
          ephemeral: true
        });
      }
      if (primary.entry.boosts.lastHhTipStart === nextHH.start) {
        const startUnix = Math.floor(nextHH.start / 1000);
        return interaction.reply({
          content: `🐧 **Pingi:** Tenhle tip už jsi ode mě slyšel (nic nestrhávám)! Nejbližší Happy Hour začne **<t:${startUnix}:F>** (<t:${startUnix}:R>).`,
          ephemeral: true
        });
      }
      if (primary.entry.silver < item.price) {
        return interaction.reply({
          content: `🐧 **Pingi:** Na tajný tip potřebuješ **${item.price} ${S()}**, máš zatím **${primary.entry.silver} ${S()}**.`,
          ephemeral: true
        });
      }
      addTokens(primary.tbName, -item.price, 0);
      primary.entry.boosts.lastHhTipStart = nextHH.start;
      saveTokens(tokens);
      const startUnix = Math.floor(nextHH.start / 1000);
      return interaction.reply({
        content:
          `🔮 **Pingi ti pošeptal tajemství (za ${item.price} ${S()}):**\n` +
          `Nejbližší **Vánoční Happy Hour** začne přesně **<t:${startUnix}:F>** (<t:${startUnix}:R>) a potrvá 1 hodinu!\n` +
          `*Pssst, nech si to pro sebe! Zbývá ti: **${primary.entry.silver} ${S()}**.*`,
        ephemeral: true
      });
    }

    if (primary.entry.silver < item.price) {
      return interaction.reply({
        content: `🐧 **Pingi:** Promiň, ale na **${item.name}** ti chybí stříbrné! Stojí **${item.price} ${S()}**, ty máš **${primary.entry.silver} ${S()}**.`,
        ephemeral: true
      });
    }

    if (selected === 'trucker_role') {
      if (!XMAS_TRUCKER_ROLE_ID) {
        return interaction.reply({ content: "🐧 **Pingi:** Roli **XMAS TRUCKER 26** ještě admini nenastavili.", ephemeral: true });
      }
      try {
        const member = await interaction.guild.members.fetch(interaction.user.id);
        if (member.roles.cache.has(XMAS_TRUCKER_ROLE_ID)) {
          return interaction.reply({ content: "🐧 **Pingi:** Roli **🎅 XMAS TRUCKER 26** už přece máš!", ephemeral: true });
        }
        await member.roles.add(XMAS_TRUCKER_ROLE_ID, 'Zakoupeno v Pingiho obchodě za 50 stříbrných');
        await sendAdminLog(`🎅 **Role zakoupena (Pingiho obchod):** ${interaction.user} (**${primary.tbName}**) si koupil roli **XMAS TRUCKER 26** za 50 ${S()}.`);
      } catch (err) {
        await sendAdminLog(`⚠️ **Chyba při přidělování role XMAS TRUCKER 26** pro ${interaction.user}: \`${err.message}\``);
        return interaction.reply({ content: `❌ Nepodařilo se přidělit roli: ${err.message}`, ephemeral: true });
      }
    }

    addTokens(primary.tbName, -item.price, 0);
    if (selected === 'zimni_pneu') primary.entry.boosts.winterTiresUntil = now + 24 * 60 * 60 * 1000;
    else if (selected === 'sane') primary.entry.boosts.lateSleigh = 1;
    else if (selected === 'ctyrlistek') primary.entry.boosts.clover = 1;
    else if (selected === 'talisman') primary.entry.boosts.talisman = 1;
    saveTokens(tokens);

    return interaction.reply({
      content: `🐧 **Pingi:** Díky za nákup! **${item.name}** za **${item.price} ${S()}** je teď v tvé kabině.\nZbývá ti: **${primary.entry.silver} ${S()}**. Šťastnou cestu! 🚚❄️`,
      ephemeral: true
    });
  }

  // 2) TLAČÍTKA (Mapy tras + Hledání dárků + Dostihy sobů)
  if (interaction.isButton()) {
    if (interaction.customId.startsWith('reindeer_bet_')) {
      const parts = interaction.customId.split('_');
      const raceId = parts[2];
      const reindeerId = parts[3];

      if (!activeReindeerRace || activeReindeerRace.id !== raceId || !activeReindeerRace.bettingOpen) {
        return interaction.reply({ content: '⏰ Sázky do tohoto dostihu jsou už uzavřené!', ephemeral: true });
      }
      if (activeReindeerRace.bets.has(interaction.user.id)) {
        const existing = REINDEER_RACERS.find(r => r.id === activeReindeerRace.bets.get(interaction.user.id).reindeerId);
        return interaction.reply({
          content: `ℹ️ V tomto závodě už máš vsazeno na **${existing?.emoji} ${existing?.name}**!`,
          ephemeral: true
        });
      }

      const primary = getPrimaryTbForDiscordUser(interaction.user.id);
      if (!primary) {
        return interaction.reply({ content: '❌ Nejdřív si propoj svůj účet přes `/link`!', ephemeral: true });
      }
      if (primary.entry.silver < REINDEER_BET_COST) {
        return interaction.reply({
          content: `❌ Sázka stojí **${REINDEER_BET_COST} ${S()}**, ale máš jen **${primary.entry.silver} ${S()}**.`,
          ephemeral: true
        });
      }

      addTokens(primary.tbName, -REINDEER_BET_COST, 0);
      activeReindeerRace.bets.set(interaction.user.id, { reindeerId, tbName: primary.tbName });

      const chosen = REINDEER_RACERS.find(r => r.id === reindeerId);
      await interaction.reply({
        content: `🦌 Vsadil jsi **${REINDEER_BET_COST} ${S()}** na soba **${chosen.emoji} ${chosen.name}**! Zbývá ti **${primary.entry.silver} ${S()}**.`,
        ephemeral: true
      });
      await activeReindeerRace.message.edit(buildReindeerBettingPayload(activeReindeerRace)).catch(() => {});
      return;
    }

    if (interaction.customId.startsWith('route_map_')) {
      const day = Number(interaction.customId.replace('route_map_', ''));
      const route = ROUTES.find(r => r.day === day);
      if (!route) return interaction.reply({ content: '❌ Mapa pro tento den nebyla nalezena.', ephemeral: true });

      const { start, end } = getWindow(route.day);
      const now = Date.now();
      const isExpired = now >= end;
      const isUpcoming = now < start;

      const statusNote = isExpired
        ? `⚠️ **Tato trasa je již neaktivní** (ukončena) – za její odjetí už nezískáš žetony.\n\n`
        : isUpcoming
          ? `⏳ **Tato trasa ještě nezačala.**\n\n`
          : `✅ **Trasa je aktuálně aktivní** *(lze jet v obou směrech, Reálná = 2×)*!\n\n`;

      const rewardParts = [];
      if (route.gold > 0) rewardParts.push(`${G()} ${route.gold}`);
      if (route.silver > 0) rewardParts.push(`${S()} ${route.silver}`);

      return interaction.reply({
        embeds: [{
          title: `🗺️ Mapa trasy – Den #${route.day} (${route.from} ↔ ${route.to})`,
          description: `${statusNote}**Orientační délka:** ${route.distance} | **Základní odměna:** ${rewardParts.join(' + ')}`,
          thumbnail: { url: CHRISTMAS_LOGO_URL },
          footer: { text: `LTR Adventní kalendář 2026 • Den ${route.day}`, icon_url: CHRISTMAS_LOGO_URL },
          image: { url: route.mapUrl },
          color: isExpired ? 0x555555 : BRAND_COLOR
        }],
        ephemeral: true
      });
    }

    if (interaction.customId.startsWith('gift_click_') || interaction.customId.startsWith('gift_cashout_')) {
      const parts = interaction.customId.split('_');
      const action = parts[1];
      const gameId = parts[2];
      const game = activeGiftGames.get(gameId);

      if (!game) return interaction.reply({ content: '⏰ Tahle hra už skončila nebo vypršela.', ephemeral: true });
      if (interaction.user.id !== game.userId) return interaction.reply({ content: '❌ Tohle není tvoje hra! Spusť si vlastní přes `/darky`.', ephemeral: true });

      if (action === 'cashout') {
        if (game.foundGifts < 2) return interaction.reply({ content: '❌ Vybrat výhru můžeš až při 2 nalezených dárcích.', ephemeral: true });
        const prize = GIFT_GAME_COST * 3;
        addTokens(game.tbName, prize, 0);
        game.won = true;
        activeGiftGames.delete(gameId);
        await interaction.update(buildGiftGamePayload(game, `✅ **Vybral jsi výhru!** Získáváš **+${prize} ${S()}** (3× vklad)!`, true));
        await interaction.channel?.send(`🎁 **Hledání dárků:** ${interaction.user} našel 2 dárky, včas vybral výhru a bere **+${prize} ${S()}**!`).catch(() => {});
        return;
      }

      const idx = Number(parts[3]);
      if (game.opened.has(idx)) return interaction.deferUpdate();
      game.opened.add(idx);

      const cell = game.cells[idx];
      if (cell === 'grinch') {
        game.won = false;
        activeGiftGames.delete(gameId);
        await interaction.update(buildGiftGamePayload(game, `😈 **BUM! Narazil jsi na Grinche!** Hra končí a přicházíš o vklad **${GIFT_GAME_COST} ${S()}**.`, true));
        await interaction.channel?.send(`😈 **Hledání dárků:** ${interaction.user} narazil pod stromečkem na Grinche a přišel o **${GIFT_GAME_COST} ${S()}**!`).catch(() => {});
        return;
      }

      if (cell === 'gift') {
        game.foundGifts += 1;
        if (game.foundGifts >= 3) {
          const prize = GIFT_GAME_COST * 5;
          addTokens(game.tbName, prize, 0);
          game.won = true;
          activeGiftGames.delete(gameId);
          await interaction.update(buildGiftGamePayload(game, `🎉 **JACKPOT! Našel jsi všechny 3 dárky!** Získáváš **+${prize} ${S()}** (5× vklad)!`, true));
          await interaction.channel?.send(`🎉 **Hledání dárků – JACKPOT!** ${interaction.user} našel všechny 3 dárky a vyhrál **+${prize} ${S()}**!`).catch(() => {});
          return;
        }
        const msg = game.foundGifts === 2
          ? `🎁 **Našel jsi 2. dárek!** Můžeš si vybrat **${GIFT_GAME_COST * 3} ${S()}**, nebo risknout hledání 3. dárku za **${GIFT_GAME_COST * 5} ${S()}**!`
          : `🎁 **Super! Našel jsi 1. dárek!** Pokračuj v hledání...`;
        return interaction.update(buildGiftGamePayload(game, msg, false));
      }

      return interaction.update(buildGiftGamePayload(game, `❄️ **Jen sníh...** Zkus další políčko!`, false));
    }
    return;
  }

  // 3) SLASH COMMANDY
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "setup") {
    config.channelId = interaction.channel.id;
    saveConfig(config);
    await sendAdminLog(`⚙️ **SETUP:** ${interaction.user} nastavil adventní kanál na <#${interaction.channel.id}>.`);
    return interaction.reply({
      content: "📌 Kanál pro adventní kalendář 2026 byl uložen.\nBot bude od 7.12. do 31.12. publikovat okénka každý den v 18:00.",
      ephemeral: true
    });
  }

  if (interaction.commandName === "zetony") {
    const targetUser = interaction.options.getUser("hrac");
    const targetNick = interaction.options.getString("nick");

    if (targetNick) {
      const key = resolveTbKey(targetNick);
      const embedByNick = key ? buildUserStatusEmbed(null, key, key) : null;
      if (!embedByNick) {
        return interaction.reply({ content: `❌ Nick **${targetNick}** jsem v eventu nenašel.`, ephemeral: true });
      }
      return interaction.reply({
        content: `📣 ${interaction.user} si zobrazil stav hráče **${key}**:`,
        embeds: [embedByNick],
        allowedMentions: { parse: [] }
      });
    }

    if (targetUser && targetUser.id !== interaction.user.id) {
      const embedOther = buildUserStatusEmbed(targetUser.id, null, targetUser.username);
      if (!embedOther) {
        return interaction.reply({ content: `❌ ${targetUser} nemá propojený žádný účet (zkus zadat jeho nick).`, ephemeral: true, allowedMentions: { parse: [] } });
      }
      return interaction.reply({
        content: `📣 ${interaction.user} si zobrazil stav hráče ${targetUser}:`,
        embeds: [embedOther],
        allowedMentions: { parse: [] }
      });
    }

    const embed = buildUserStatusEmbed(interaction.user.id);
    if (!embed) return interaction.reply({ content: `${interaction.user}, nemáš propojený žádný účet. Použij nejdřív \`/link\`.` });
    return interaction.reply({ content: `📣 ${interaction.user}, tady je tvůj aktuální stav:`, embeds: [embed] });
  }

  if (interaction.commandName === "smenarna") {
    const goldWanted = interaction.options.getInteger("zlate");
    const costSilver = goldWanted * 5;
    const primary = getPrimaryTbForDiscordUser(interaction.user.id);

    if (!primary) return interaction.reply({ content: "❌ Nejdřív si propoj svůj účet pomocí `/link`.", ephemeral: true });
    if (primary.entry.silver < costSilver) {
      return interaction.reply({ content: `❌ Nemáš dostatek stříbrných. Potřebuješ **${costSilver} ${S()}**, máš **${primary.entry.silver} ${S()}**.`, ephemeral: true });
    }

    addTokens(primary.tbName, -costSilver, goldWanted);

    return interaction.reply({
      content: `💱 **Směna proběhla úspěšně!**\n${interaction.user} směnil **${costSilver} ${S()}** za **${goldWanted} ${G()}**.\nNový stav: ${G()} **${primary.entry.gold}** | ${S()} **${primary.entry.silver}**`
    });
  }

  if (interaction.commandName === "dostihy") {
    if (activeReindeerRace) {
      return interaction.reply({ content: '🦌 Jeden závod sobů už právě běží! Počkej, až doběhne do cíle.', ephemeral: true });
    }

    const isAdmin = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator);
    const remainingMs = (lastReindeerRaceEnd + REINDEER_COOLDOWN_MS) - Date.now();
    if (!isAdmin && remainingMs > 0) {
      const nextUnix = Math.floor((Date.now() + remainingMs) / 1000);
      return interaction.reply({
        content: `⏳ Sobi si teď po závodě dávají seno! Další dostihy můžeš odstartovat <t:${nextUnix}:R>.`,
        ephemeral: true
      });
    }

    const raceId = Date.now().toString(36);
    const bettingMs = 45 * 1000;
    const startUnix = Math.floor((Date.now() + bettingMs) / 1000);

    const race = {
      id: raceId,
      channel: interaction.channel,
      bets: new Map(),
      bettingOpen: true,
      startUnix,
      message: null
    };
    activeReindeerRace = race;

    const msg = await interaction.reply({
      ...buildReindeerBettingPayload(race),
      fetchReply: true
    });
    race.message = msg;

    setTimeout(() => {
      if (activeReindeerRace && activeReindeerRace.id === raceId) {
        activeReindeerRace.bettingOpen = false;
        runReindeerRace(raceId).catch(console.error);
      }
    }, bettingMs);
    return;
  }

  if (interaction.commandName === "darky") {
    const primary = getPrimaryTbForDiscordUser(interaction.user.id);
    if (!primary) return interaction.reply({ content: "❌ Nejdřív si propoj svůj účet přes `/link`.", ephemeral: true });
    if (primary.entry.silver < GIFT_GAME_COST) {
      return interaction.reply({ content: `❌ Hra stojí **${GIFT_GAME_COST} ${S()}**, ale máš jen **${primary.entry.silver} ${S()}**.`, ephemeral: true });
    }

    addTokens(primary.tbName, -GIFT_GAME_COST, 0);

    const gameId = `${interaction.user.id.slice(-4)}${Date.now().toString(36)}`;
    const game = {
      id: gameId,
      userId: interaction.user.id,
      tbName: primary.tbName,
      cells: createGiftBoard(),
      opened: new Set(),
      foundGifts: 0,
      won: false
    };
    activeGiftGames.set(gameId, game);
    setTimeout(() => activeGiftGames.delete(gameId), 5 * 60 * 1000);

    return interaction.reply({
      ...buildGiftGamePayload(game, '👇 Klikni na první políčko a zkus najít dárky!', false),
      ephemeral: true
    });
  }

  if (interaction.commandName === "pingi-otazka") {
    await interaction.reply({ content: '🐧 Spouštím Pingiho otázku...', ephemeral: true });
    await launchPingiQuiz(interaction.channel.id, true);
    return;
  }

  if (interaction.commandName === "kolo") {
    const SPIN_COST = 50;
    const primary = getPrimaryTbForDiscordUser(interaction.user.id);

    if (!primary) return interaction.reply({ content: "❌ Nejdřív si propoj svůj účet pomocí `/link`.", ephemeral: true });
    if (primary.entry.silver < SPIN_COST) {
      return interaction.reply({ content: `❌ Zatočení stojí **${SPIN_COST} ${S()}**, máš jen **${primary.entry.silver} ${S()}**.`, ephemeral: true });
    }

    addTokens(primary.tbName, -SPIN_COST, 0);

    let luckMult = 1;
    let cloverMsg = "";
    if (primary.entry.boosts.clover > 0) {
      primary.entry.boosts.clover -= 1;
      saveTokens(tokens);
      luckMult = 2;
      cloverMsg = "\n*(🍀 Použit Čtyřlístek štěstí — dvojnásobná šance na DLC a zlaté!)*";
    }

    await interaction.reply({
      embeds: [{
        title: "🎡 Vánoční kolo štěstí se točí...",
        description: `${interaction.user} roztočil kolo za **${SPIN_COST} ${S()}**!${cloverMsg}\n\n*Drž si palce, za chvíli se dozvíš výsledek...*`,
        thumbnail: { url: CHRISTMAS_LOGO_URL },
        footer: { text: 'LTR Vánoční kolo štěstí', icon_url: CHRISTMAS_LOGO_URL },
        image: { url: WHEEL_SPIN_GIF },
        color: BRAND_COLOR
      }],
      ephemeral: true
    });

    const roll = Math.random() * 100;
    const adminPing = ADMIN_ROLE_ID ? `<@&${ADMIN_ROLE_ID}>` : "**@Admin**";
    let c = 0, resultText = "", resultColor = 0x444444, resultImage = "", isDlcWin = false, wonPrizeLabel = "";
    let wonCoal = false;

    const awardPaintJob = () => {
      config.wheelWon.paint_dlc += 1;
      saveConfig(config);
      wonPrizeLabel = "🎨 Paint Job DLC";
      resultText = `🎨 **VÝHRA! Vyhrál jsi PAINT JOB DLC!**`;
      resultColor = 0xFFA500;
      resultImage = WHEEL_RESULT_IMAGES.paint_dlc;
      isDlcWin = true;
    };

    if (roll < (c += 0.5 * luckMult)) {
      if (config.wheelWon.map_dlc < WHEEL_LIMITS.map_dlc) {
        config.wheelWon.map_dlc += 1;
        saveConfig(config);
        wonPrizeLabel = "🗺️ Mapové DLC";
        resultText = `🗺️ **JACKPOT! Vyhrál jsi MAPOVÉ DLC!**`;
        resultColor = 0xFFD700;
        resultImage = WHEEL_RESULT_IMAGES.map_dlc;
        isDlcWin = true;
      } else {
        awardPaintJob();
      }
    } else if (roll < (c += 1.0 * luckMult)) {
      if (config.wheelWon.tuning_dlc < WHEEL_LIMITS.tuning_dlc) {
        config.wheelWon.tuning_dlc += 1;
        saveConfig(config);
        wonPrizeLabel = "🔧 Tuning Pack";
        resultText = `🔧 **VELKÁ VÝHRA! Vyhrál jsi TUNING PACK!**`;
        resultColor = 0xFFD700;
        resultImage = WHEEL_RESULT_IMAGES.tuning_dlc;
        isDlcWin = true;
      } else {
        awardPaintJob();
      }
    } else if (roll < (c += 3.0 * luckMult)) {
      awardPaintJob();
    } else if (roll < (c += 0.5 * luckMult)) {
      addTokens(primary.tbName, 0, 10);
      resultText = `${G()} **EXTRÉMNÍ ŠTĚSTÍ! Vyhrál jsi 10 zlatých žetonů!**`;
      resultColor = 0xFFD700;
      resultImage = WHEEL_RESULT_IMAGES.gold_10;
    } else if (roll < (c += 1.5 * luckMult)) {
      addTokens(primary.tbName, 0, 5);
      resultText = `${G()} **PARÁDA! Vyhrál jsi 5 zlatých žetonů!**`;
      resultColor = 0xFFD700;
      resultImage = WHEEL_RESULT_IMAGES.gold_5;
    } else if (roll < (c += 6.0 * luckMult)) {
      addTokens(primary.tbName, 0, 1);
      resultText = `${G()} **Pěkně! Vyhrál jsi 1 zlatý žeton!**`;
      resultColor = 0xFFD700;
      resultImage = WHEEL_RESULT_IMAGES.gold_1;
    } else if (roll < (c += 7.5)) {
      addTokens(primary.tbName, 25, 0);
      resultText = `${S()} **Polovina zpět!** Vyhrál jsi **25 stříbrných žetonů**.`;
      resultColor = 0xC0C0C0;
      resultImage = WHEEL_RESULT_IMAGES.silver_25;
    } else if (roll < (c += 25.0)) {
      addTokens(primary.tbName, 10, 0);
      resultText = `${S()} **Cena útěchy!** Vyhrál jsi **10 stříbrných žetonů**.`;
      resultColor = 0xC0C0C0;
      resultImage = WHEEL_RESULT_IMAGES.silver_10;
    } else {
      addCoal(primary.tbName, 1);
      wonCoal = true;
      resultText = `🪨 **Uhlí od čerta!** Tentokrát to nevyšlo, zkus to příště. *(Ve sbírce máš už **${primary.entry.coal} ks** uhlí!)*`;
      resultColor = 0x444444;
      resultImage = WHEEL_RESULT_IMAGES.coal;
    }

    await new Promise(res => setTimeout(res, WHEEL_SPIN_DURATION_MS));

    const ticketInstruction = isDlcWin
      ? `\n\n📩 **Založ si prosím ticket v <#${TICKET_CHANNEL_ID}> pro předání výhry!**`
      : "";

    const resultEmbed = {
      title: "🎡 Vánoční kolo štěstí – Výsledek!",
      description:
        `${interaction.user} zatočil za **${SPIN_COST} ${S()}**:\n\n` +
        `${resultText}${ticketInstruction}${cloverMsg}\n\n` +
        `Aktuální stav: ${G()} **${primary.entry.gold}** | ${S()} **${primary.entry.silver}** | 🪨 **${primary.entry.coal}**`,
      thumbnail: { url: CHRISTMAS_LOGO_URL },
      footer: { text: 'LTR Vánoční kolo štěstí', icon_url: CHRISTMAS_LOGO_URL },
      color: resultColor
    };
    if (resultImage) resultEmbed.image = { url: resultImage };

    await interaction.editReply({
      content: "✅ Kolo se dotočilo! Výsledek byl vypsán do kanálu.",
      embeds: []
    });

    await interaction.channel?.send({
      content: isDlcWin ? `${adminPing} ${interaction.user}` : "",
      embeds: [resultEmbed]
    });

    if (wonCoal) {
      await checkAndGrantAchievementsAndStreaks(primary.tbName, null, null, true);
    }

    if (isDlcWin) {
      const mapLeft = Math.max(0, WHEEL_LIMITS.map_dlc - config.wheelWon.map_dlc);
      const tuningLeft = Math.max(0, WHEEL_LIMITS.tuning_dlc - config.wheelWon.tuning_dlc);
      await sendAdminLog(
        `🎉 **VÝHRA DLC NA KOLE ŠTĚSTÍ!**\n` +
        `👤 Hráč: ${interaction.user} (nick: **${primary.tbName}**)\n` +
        `🎁 Výhra: **${wonPrizeLabel}**\n` +
        `📊 Zbývá ve fondu: 🗺️ Mapové DLC **${mapLeft}/${WHEEL_LIMITS.map_dlc}** | 🔧 Tuning **${tuningLeft}/${WHEEL_LIMITS.tuning_dlc}** | 🎨 Paint Jobů rozdáno: **${config.wheelWon.paint_dlc}**`
      );
    }
    return;
  }

  if (interaction.commandName === "darek") {
    const GIFT_COST = 15;
    const targetUser = interaction.options.getUser("uzivatel");
    if (targetUser.id === interaction.user.id) return interaction.reply({ content: "❌ Nemůžeš poslat dárek sám sobě!", ephemeral: true });

    const sender = getPrimaryTbForDiscordUser(interaction.user.id);
    const receiver = getPrimaryTbForDiscordUser(targetUser.id);
    if (!sender) return interaction.reply({ content: "❌ Nejdřív si propoj účet přes `/link`.", ephemeral: true });
    if (!receiver) return interaction.reply({ content: `❌ Uživatel ${targetUser} nemá propojený účet.`, ephemeral: true });
    if (sender.entry.silver < GIFT_COST) return interaction.reply({ content: `❌ Dárek stojí **${GIFT_COST} ${S()}**, máš **${sender.entry.silver} ${S()}**.`, ephemeral: true });

    addTokens(sender.tbName, -GIFT_COST, 0);
    let giftText = "";
    if (Math.random() < 0.20) {
      addTokens(receiver.tbName, 0, 1);
      giftText = `**1 ${G()} zlatý žeton**`;
    } else {
      const silverGift = Math.floor(Math.random() * 16) + 10;
      addTokens(receiver.tbName, silverGift, 0);
      giftText = `**${silverGift} ${S()} stříbrných žetonů**`;
    }

    return interaction.reply({ content: `🎁 **Pingi doručil vánoční dárek!**\n${interaction.user} poslal dárek uživateli ${targetUser} — uvnitř bylo ${giftText}!` });
  }

  if (interaction.commandName === "preview") {
    const day = interaction.options.getInteger("den");
    const route = ROUTES.find(r => r.day === day);
    if (!route) return interaction.reply({ content: `❌ Nemám data pro den ${day}.`, ephemeral: true });
    return interaction.reply({
      content: `🧪 Náhled dne ${day}:`,
      embeds: [buildEmbed(route, "ACTIVE")],
      components: buildRouteButton(route, "ACTIVE"),
      ephemeral: true
    });
  }

  if (interaction.commandName === "leaderboard") {
    const page = interaction.options.getInteger("strana") ?? 1;
    const type = interaction.options.getString("typ") ?? "tokens";
    const entries = Object.entries(tokens);
    if (entries.length === 0) return interaction.reply({ content: `📉 Zatím nikdo nezískal žádné žetony.` });

    const sorted = entries.sort(([, a], [, b]) => {
      if (type === "km") {
        const diff = ((b.stats?.totalKm) || 0) - ((a.stats?.totalKm) || 0);
        return diff !== 0 ? diff : b.gold - a.gold;
      }
      if (type === "jobs") {
        const diff = ((b.stats?.totalJobs) || 0) - ((a.stats?.totalJobs) || 0);
        return diff !== 0 ? diff : b.gold - a.gold;
      }
      if (type === "coal") {
        const diff = (b.coal || 0) - (a.coal || 0);
        return diff !== 0 ? diff : b.gold - a.gold;
      }
      if (b.gold !== a.gold) return b.gold - a.gold;
      return ((b.stats?.totalKm) || 0) - ((a.stats?.totalKm) || 0);
    });

    const pageSize = 10;
    const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
    if (page > totalPages) return interaction.reply({ content: `❌ Maximální strana je **${totalPages}**.`, ephemeral: true });

    const startIndex = (page - 1) * pageSize;
    const lines = sorted.slice(startIndex, startIndex + pageSize).map(([tbName, data], i) => {
      const label = data.discordId ? `<@${data.discordId}>` : tbName;
      if (type === "km") return `**${startIndex + i + 1}.** ${label} — 🧭 **${data.stats?.totalKm || 0} km**`;
      if (type === "jobs") return `**${startIndex + i + 1}.** ${label} — 🚚 **${data.stats?.totalJobs || 0} zakázek**`;
      if (type === "coal") return `**${startIndex + i + 1}.** ${label} — 🪨 **${data.coal || 0} ks**`;
      return `**${startIndex + i + 1}.** ${label} — ${G()} **${data.gold}**`;
    });

    let title = "🏆 Žebříček řidičů podle zlatých žetonů";
    if (type === "km") title = "🏆 Žebříček řidičů podle kilometrů";
    if (type === "jobs") title = "🏆 Žebříček řidičů podle počtu zakázek";
    if (type === "coal") title = "🪨 Žebříček řidičů podle uhlí od čerta";

    return interaction.reply({
      content: `🏁 Žebříček vyžádal: ${interaction.user}`,
      embeds: [{
        title,
        description: lines.join("\n"),
        thumbnail: { url: CHRISTMAS_LOGO_URL },
        footer: { text: `Strana ${page} / ${totalPages}`, icon_url: CHRISTMAS_LOGO_URL },
        color: BRAND_COLOR
      }]
    });
  }

  if (interaction.commandName === "link") {
    const tbNick = interaction.options.getString("tb_nick").trim();
    if (/^\d{17,20}$/.test(tbNick)) {
      return interaction.reply({ content: "❌ Zadal jsi Discord ID! Napiš svůj přesný textový nick z TrucksBooku / TruckyApp.", ephemeral: true });
    }
    const entry = ensureTbEntry(tbNick);
    if (entry.discordId && entry.discordId !== interaction.user.id) {
      return interaction.reply({ content: `⛔ Nick **${entry.tbName}** je už propojený s jiným účtem.`, ephemeral: true });
    }
    entry.discordId = interaction.user.id;
    saveTokens(tokens);
    await syncEarnedRolesForUser(entry.tbName);
    return interaction.reply({ content: `✅ Propojil jsem tvůj Discord účet s nickem **${entry.tbName}**.`, ephemeral: true });
  }

  if (interaction.commandName === "admin-link") {
    const user = interaction.options.getUser("uzivatel");
    const tbNick = interaction.options.getString("tb_nick").trim();
    const entry = ensureTbEntry(tbNick);
    entry.discordId = user.id;
    saveTokens(tokens);
    await syncEarnedRolesForUser(entry.tbName);
    await sendAdminLog(`🔗 **ADMIN-LINK:** ${interaction.user} propojil ${user} s nickem **${entry.tbName}**.`);
    return interaction.reply({ content: `✅ Propojil jsem ${user} s nickem **${entry.tbName}**.` });
  }

  if (interaction.commandName === "unlink") {
    const tbNick = interaction.options.getString("tb_nick").trim();
    const existingKey = findExistingTbKey(tbNick);
    if (!existingKey) return interaction.reply({ content: `❌ Nick **${tbNick}** neexistuje.`, ephemeral: true });
    const oldId = tokens[existingKey].discordId;
    tokens[existingKey].discordId = null;
    saveTokens(tokens);
    await sendAdminLog(`🔓 **UNLINK:** ${interaction.user} odpojil nick **${existingKey}** (dříve <@${oldId || 'nepropojeno'}>).`);
    return interaction.reply({ content: `✅ Odpojil jsem nick **${existingKey}**.`, ephemeral: true });
  }

  if (interaction.commandName === "publish_day") {
    const day = interaction.options.getInteger("den");
    const route = ROUTES.find(r => r.day === day);
    if (!route) return interaction.reply({ content: `❌ Nemám data pro den ${day}.`, ephemeral: true });
    config.channelId = interaction.channel.id;
    const msg = await interaction.reply({
      content: '@everyone',
      embeds: [buildEmbed(route, "ACTIVE")],
      components: buildRouteButton(route, "ACTIVE"),
      allowedMentions: { parse: ['everyone'] },
      fetchReply: true
    });
    config.messages[day] = msg.id;
    config.lastPublishedDay = day;
    saveConfig(config);
    await sendAdminLog(`📢 **PUBLISH_DAY:** ${interaction.user} ručně zveřejnil Den #${day} v <#${interaction.channel.id}>.`);
    return;
  }

  if (interaction.commandName === "analyzovat-trucky") {
    await interaction.reply({ content: "🔍 Procházím kanál TruckyApp a hledám neuznané zakázky...", ephemeral: true });
    try {
      const result = await runHistoryAnalysis(false, [CH_JOBS_2]);
      await updateLiveLeaderboard();
      await sendBackfillReport('ANALYZOVAT-TRUCKY – zpětné doplnění zakázek', result, `${interaction.user}`);
      await interaction.followUp({
        content:
          `✅ Hotovo (jen TruckyApp).\nProhlédnuto zpráv: **${result.scanned}**\nDoplněno odměn: **${result.rewarded}**\n` +
          `Ignorováno duplikátů / už uznaných: **${result.duplicates}**\nZamítnuto (< ${MIN_VALID_KM} km): **${result.suspicious}**`,
        ephemeral: true
      });
    } catch (err) {
      console.error(err);
      await sendAdminLog(`❌ **Chyba při analyzovat-trucky** (${interaction.user}): \`${err.message}\``);
      await interaction.followUp({ content: "❌ Chyba při analýze, koukni do logů.", ephemeral: true });
    }
    return;
  }

  if (interaction.commandName === "analyzovat" || interaction.commandName === "fullanalyze") {
    const isFull = interaction.commandName === "fullanalyze";
    await interaction.reply({
      content: isFull ? "⚠️ Spouštím **FULL** analýzu obou kanálů (TB + TruckyApp) od nuly..." : "🔍 Spouštím inkrementální analýzu (TB + TruckyApp)...",
      ephemeral: true
    });
    try {
      const { scanned, rewarded, duplicates, suspicious } = await runHistoryAnalysis(isFull);
      await updateLiveLeaderboard();
      await sendAdminLog(
        `📊 **${isFull ? 'FULLANALYZE (RESET)' : 'ANALYZOVAT'}:** Spustil ${interaction.user} — prohlédnuto **${scanned}** zpráv, přiděleno **${rewarded}** odměn, duplikátů **${duplicates}**, zamítnuto (< ${MIN_VALID_KM} km) **${suspicious}**.`
      );
      await interaction.followUp({
        content: `✅ Hotovo.\nProhlédnuto zpráv: **${scanned}**\nPřiděleno odměn: **${rewarded}**\nIgnorováno duplikátů: **${duplicates}**\nZamítnuto (< ${MIN_VALID_KM} km): **${suspicious}**`,
        ephemeral: true
      });
    } catch (err) {
      console.error(err);
      await sendAdminLog(`❌ **Chyba při ${isFull ? 'fullanalyze' : 'analyzovat'}** (${interaction.user}): \`${err.message}\``);
      await interaction.followUp({ content: "❌ Chyba při analýze, koukni do logů.", ephemeral: true });
    }
    return;
  }

  if (interaction.commandName === "admin-restore") {
    await interaction.deferReply({ ephemeral: true });
    try {
      const parts = {};
      let sourceText = '';

      const fileOpt = interaction.options.getAttachment("soubor");
      const explicit = {
        tokens: interaction.options.getAttachment("tokens"),
        calendar: interaction.options.getAttachment("calendar"),
        processed: interaction.options.getAttachment("processed")
      };
      const msgId = interaction.options.getString("zprava_id");
      const hasUploads = !!fileOpt || Object.values(explicit).some(Boolean);

      if (hasUploads) {
        if (fileOpt) mergeParts(parts, parseBackupInput(await downloadJsonAttachment(fileOpt), fileOpt.name));
        for (const [kind, att] of Object.entries(explicit)) {
          if (!att) continue;
          const obj = await downloadJsonAttachment(att);
          if (parts[kind]) delete parts[kind]; // výslovně zadaný soubor má přednost
          parts[kind] = obj;
        }
        sourceText = 'nahrané soubory';
      } else {
        const ch = await client.channels.fetch(BACKUP_CHANNEL_ID);
        if (!ch || !ch.isTextBased()) throw new Error('Kanál záloh nelze číst.');
        const msg = msgId ? await ch.messages.fetch(msgId) : await findLatestBackupMessage(ch);
        if (!msg) throw new Error('V kanálu záloh jsem nenašel žádnou zálohu.');
        Object.assign(parts, await partsFromMessage(msg));
        sourceText = `zpráva ${msg.url} (<t:${Math.floor(msg.createdTimestamp / 1000)}:f>)`;
      }

      if (!parts.tokens && !parts.calendar && !parts.processed) throw new Error('Nenašel jsem žádná data k obnovení.');
      for (const kind of ['tokens', 'calendar', 'processed']) {
        if (!parts[kind]) continue;
        const problem = validateBackupPart(kind, parts[kind]);
        if (problem) throw new Error(problem);
      }

      const yesId = `restore_yes_${interaction.id}`;
      const noId = `restore_no_${interaction.id}`;
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(yesId).setLabel("Obnovit").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(noId).setLabel("Zrušit").setStyle(ButtonStyle.Secondary)
      );
      const reply = await interaction.editReply({
        content:
          `⚠️ **Opravdu obnovit zálohu?** Aktuální data se přepíšou (pojistná kopie se uloží do složky \`pre-restore\`).\n` +
          `Zdroj: ${sourceText}\n${describeParts(parts)}`,
        components: [row]
      });

      const btn = await reply.awaitMessageComponent({
        filter: i => i.user.id === interaction.user.id && (i.customId === yesId || i.customId === noId),
        time: 60 * 1000
      }).catch(() => null);

      if (!btn || btn.customId === noId) {
        if (btn) await btn.deferUpdate().catch(() => {});
        return interaction.editReply({ content: "❎ Obnova zálohy zrušena.", components: [] });
      }

      await btn.deferUpdate();
      snapshotCurrentFiles();
      applyBackupParts(parts);
      backupsPaused = false;

      await sendAdminLog(`♻️ **ADMIN-RESTORE:** ${interaction.user} obnovil zálohu (${sourceText}):\n${describeParts(parts)}`);
      await interaction.editReply({ content: `✅ Záloha obnovena:\n${describeParts(parts)}`, components: [] });

      updateLiveLeaderboard().catch(console.error);
      ensureShopMessage().catch(console.error);
    } catch (err) {
      console.error(err);
      await interaction.editReply({ content: `❌ Obnova se nepovedla: ${err.message}`, components: [] }).catch(() => {});
    }
    return;
  }

  if (interaction.commandName === "admin-dump") {
    const file = new AttachmentBuilder(Buffer.from(JSON.stringify(tokens, null, 2), 'utf8'), { name: `tokens-2026-${Date.now()}.json` });
    await sendAdminLog(`📤 **ADMIN-DUMP:** ${interaction.user} vyexportoval zálohu \`tokens.json\`.`);
    return interaction.reply({ content: "📤 Záloha tokens.json:", files: [file], ephemeral: true });
  }

  if (interaction.commandName === "losovani-export") {
    await interaction.deferReply({ ephemeral: true });
    const lines = [];
    let participants = 0;
    let totalTickets = 0;

    const guild = interaction.guild;
    await guild.members.fetch().catch(() => {});

    for (const [tbName, data] of Object.entries(tokens)) {
      const gold = Math.floor(data.gold || 0);
      if (gold <= 0) continue;
      participants++;
      totalTickets += gold;

      let displayName = tbName;
      if (data.discordId) {
        const member = guild.members.cache.get(data.discordId);
        if (member) displayName = `${member.displayName} (${tbName})`;
      }
      for (let i = 0; i < gold; i++) lines.push(displayName);
    }

    if (lines.length === 0) {
      return interaction.editReply({ content: "📉 Zatím nikdo nemá žádné zlaté žetony k losování." });
    }

    const file = new AttachmentBuilder(Buffer.from(lines.join('\n'), 'utf8'), { name: `losovani-wheel-of-names-2026.txt` });
    await sendAdminLog(`🎡 **LOSOVANI-EXPORT:** ${interaction.user} vygeneroval seznam pro Wheel of Names (**${participants}** hráčů, **${totalTickets}** lístků).`);
    return interaction.editReply({
      content: `🎡 **Export pro Wheel of Names hotov!**\nÚčastníků se zlatými: **${participants}** | Celkem lístků (${G()}): **${totalTickets}**\nStačí otevřít soubor, zkopírovat obsah a vložit do Wheel of Names.`,
      files: [file]
    });
  }

  if (interaction.commandName === "posledni-zakazka") {
    await interaction.deferReply({ ephemeral: true });

    const sources = [
      { label: "📘 TrucksBook", id: CH_JOBS_1 },
      { label: "🚛 TruckyApp", id: CH_JOBS_2 }
    ];

    const fields = [];
    for (const src of sources) {
      if (!src.id) {
        fields.push({ name: src.label, value: "⚠️ Kanál není nastaven." });
        continue;
      }

      const ch = await client.channels.fetch(src.id).catch(() => null);
      if (!ch || !ch.isTextBased()) {
        fields.push({ name: src.label, value: `❌ Kanál \`${src.id}\` nenalezen nebo k němu bot nemá přístup.` });
        continue;
      }

      const msgs = await ch.messages.fetch({ limit: 25 }).catch(() => null);
      if (!msgs || msgs.size === 0) {
        fields.push({ name: `${src.label} (<#${src.id}>)`, value: "⚠️ V kanálu nejsou žádné zprávy (nebo chybí právo číst historii)." });
        continue;
      }

      let foundParsed = null;
      let fallbackEmbedMsg = null;

      for (const msg of msgs.values()) {
        if (!msg.embeds?.length) continue;
        if (!fallbackEmbedMsg) fallbackEmbedMsg = msg;
        for (const emb of msg.embeds) {
          const parsed = extractJobDataFromEmbed(emb);
          if (parsed) {
            foundParsed = { msg, job: parsed };
            break;
          }
        }
        if (foundParsed) break;
      }

      if (foundParsed) {
        const { msg, job } = foundParsed;
        const tsUnix = Math.floor((msg.createdTimestamp || Date.now()) / 1000);
        const origNorm = normalizeCityName(job.rawOrigin);
        const destNorm = normalizeCityName(job.rawDest);
        const kmStatus = job.km === null
          ? "⚠️ neuvedeno"
          : job.km < MIN_VALID_KM
            ? `🚫 **${job.km} km** *(pod limitem ${MIN_VALID_KM} km!)*`
            : `✅ **${job.km} km**`;

        fields.push({
          name: `${src.label} – ✅ Úspěšně přečteno`,
          value:
            `👤 **Řidič:** ${job.driver}\n` +
            `🚩 **Odkud:** ${job.rawOrigin} *(norm: \`${origNorm}\`)*\n` +
            `🏁 **Kam:** ${job.rawDest} *(norm: \`${destNorm}\`)*\n` +
            `📏 **Vzdálenost:** ${kmStatus}\n` +
            `⭐ **Reálná statistika:** ${job.isReal ? '✅ ANO (2× základ)' : '⬜ NE (závodní / neuvedeno)'}${job.maxSpeed != null ? ` *(max ${job.maxSpeed} km/h)*` : ''}\n` +
            `🆔 **Job ID:** ${job.jobId || '_neuvedeno_'}\n` +
            `🕒 **Čas:** <t:${tsUnix}:R> | [Přejít na zprávu](${msg.url})`
        });
      } else if (fallbackEmbedMsg) {
        const emb = fallbackEmbedMsg.embeds[0];
        const fieldNames = emb.fields?.map(f => f.name).join(', ') || 'žádná pole';
        fields.push({
          name: `${src.label} – ⚠️ Embed nalezen, ale nepodařilo se ho přečíst`,
          value:
            `Bot zprávy vidí, ale nerozpoznal formát posledního embedu:\n` +
            `• **Autor:** \`${emb.author?.name || '—'}\`\n` +
            `• **Titulek:** \`${emb.title || '—'}\`\n` +
            `• **Názvy polí:** \`${fieldNames}\`\n` +
            `🔗 [Odkaz na zprávu](${fallbackEmbedMsg.url})`
        });
      } else {
        fields.push({
          name: `${src.label} – ⚠️ Žádný embed`,
          value: `V posledních 25 zprávách v <#${src.id}> nebyl žádný embed zakázky.`
        });
      }
    }

    return interaction.editReply({
      embeds: [{
        title: "🔍 Kontrola čtení poslední zakázky (TB & TruckyApp)",
        description: "Přehled posledních reálných zakázek, které bot právě vidí v kanálech:",
        fields,
        thumbnail: { url: CHRISTMAS_LOGO_URL },
        color: BRAND_COLOR,
        footer: { text: `Zkontrolováno • ${new Date().toLocaleString('cs-CZ')}`, icon_url: CHRISTMAS_LOGO_URL }
      }]
    });
  }

  if (interaction.commandName === "admin-test") {
    const showVisuals = interaction.options.getBoolean("vizualni_ukazky") ?? true;
    await interaction.deferReply({ ephemeral: true });

    const results = [];
    const guild = interaction.guild;
    const botMember = await guild.members.fetchMe();

    const channelsToCheck = [
      { label: "TrucksBook zakázky", id: CH_JOBS_1, needSend: false },
      { label: "TruckyApp zakázky", id: CH_JOBS_2, needSend: false },
      { label: "Denní trasy", id: config.channelId, needSend: true },
      { label: "TOP 25 žebříček", id: LIVE_LEADERBOARD_CHANNEL_ID, needSend: true },
      { label: "Pingiho obchod", id: SHOP_CHANNEL_ID, needSend: true },
      { label: "Admin log", id: ADMIN_LOG_CHANNEL_ID, needSend: true },
      { label: "Zálohy (10 min)", id: BACKUP_CHANNEL_ID, needSend: true },
      { label: "Ticket kanál", id: TICKET_CHANNEL_ID, needSend: false },
      { label: "Event log (hlášky)", id: EVENT_LOG_CHANNEL_ID, needSend: true, optional: true },
      { label: "Pingiho otázky", id: PINGI_QUIZ_CHANNEL_ID, needSend: true, optional: true }
    ];

    const chLines = [];
    for (const c of channelsToCheck) {
      if (!c.id) {
        chLines.push(`${c.optional ? '⚠️' : '❌'} **${c.label}:** není nastaveno v .env`);
        continue;
      }
      const ch = await client.channels.fetch(c.id).catch(() => null);
      if (!ch || !ch.isTextBased()) {
        chLines.push(`❌ **${c.label}** (\`${c.id}\`): kanál nenalezen`);
        continue;
      }
      const perms = ch.permissionsFor(botMember);
      const canView = perms?.has(PermissionFlagsBits.ViewChannel);
      const canSend = !c.needSend || (perms?.has(PermissionFlagsBits.SendMessages) && perms?.has(PermissionFlagsBits.EmbedLinks));
      chLines.push(canView && canSend ? `✅ **${c.label}:** <#${c.id}>` : `❌ **${c.label}:** <#${c.id}> (chybí práva!)`);
    }
    results.push(`**📡 Kanály a práva:**\n${chLines.join('\n')}`);

    const roleLines = [];
    const rolesToCheck = [
      { label: "Admin ping role", id: ADMIN_ROLE_ID, needAssign: false },
      { label: "XMAS TRUCKER 26", id: XMAS_TRUCKER_ROLE_ID, needAssign: true },
      { label: "Advent Haul", id: ACHIEVEMENT_ROLES.adventHaul, needAssign: true },
      { label: "Zimní Sova", id: ACHIEVEMENT_ROLES.winterOwl, needAssign: true },
      { label: "Pingiho Hlava", id: ACHIEVEMENT_ROLES.pingiHead, needAssign: true },
      { label: "Vánoční Parta", id: ACHIEVEMENT_ROLES.xmasCrew, needAssign: true },
      { label: "Čertův švagr", id: ACHIEVEMENT_ROLES.devilsBrotherInLaw, needAssign: true }
    ];
    for (const rInfo of rolesToCheck) {
      const role = await guild.roles.fetch(rInfo.id).catch(() => null);
      if (!role) {
        roleLines.push(`❌ **${rInfo.label}** (\`${rInfo.id}\`): role neexistuje`);
      } else if (rInfo.needAssign && botMember.roles.highest.comparePositionTo(role) <= 0) {
        roleLines.push(`❌ **${rInfo.label}:** <@&${rInfo.id}> (role bota je NÍŽE – nelze přidělit!)`);
      } else {
        roleLines.push(`✅ **${rInfo.label}:** <@&${rInfo.id}>`);
      }
    }
    results.push(`**🎭 Role a oprávnění:**\n${roleLines.join('\n')}`);

    const testRoute = ROUTES[0];
    const testWindow = getWindow(testRoute.day);
    const midTs = testWindow.start + 60 * 60 * 1000;

    const fakeTbEmbed = {
      author: { name: "TestDriver" },
      fields: [
        { name: "Odkud", value: `🇦🇹 ${testRoute.from}` },
        { name: "Kam", value: `🇸🇰 ${testRoute.to}` },
        { name: "Uznaná vzdálenost", value: "360 km" },
        { name: "Statistika", value: "Reálná" }
      ]
    };
    const fakeTruckyReverseEmbed = {
      title: "TestDriver #999999",
      description: `From\n${testRoute.to}\nTo\n${testRoute.from}\nDriven Distance: 355 km`,
      fields: []
    };
    const fakeCheatEmbed = {
      author: { name: "Cheater" },
      fields: [
        { name: "Odkud", value: testRoute.from },
        { name: "Kam", value: testRoute.to },
        { name: "Distance", value: "42 km" }
      ]
    };

    const jobTb = extractJobDataFromEmbed(fakeTbEmbed);
    const matchTb = jobTb && jobTb.isReal && findMatchingRoute(jobTb.rawOrigin, jobTb.rawDest, midTs, null);
    const jobTr = extractJobDataFromEmbed(fakeTruckyReverseEmbed);
    const matchTr = jobTr && findMatchingRoute(jobTr.rawOrigin, jobTr.rawDest, midTs, null);
    const jobCh = extractJobDataFromEmbed(fakeCheatEmbed);
    const cheatBlocked = jobCh && jobCh.km !== null && jobCh.km < MIN_VALID_KM;
    const strictLinkOk = isStrictNameMatch("Ems11", "[HDP] Ems11") && !isStrictNameMatch("Ems11", "[HDP] Ems12");
    const quizOk = isQuizAnswerCorrect("vanilkový rohlíček", ["vanilkové rohlíčky"]);
    const routesComplete = ROUTES.length === 24 && ROUTES.every(r => r.activeImage && r.expiredImage && r.mapUrl);

    const logicLines = [
      `${matchTb ? '✅' : '❌'} TB embed + Reálná statistika (${testRoute.from} → ${testRoute.to})`,
      `${matchTr ? '✅' : '❌'} TruckyApp + zpětný směr (${testRoute.to} → ${testRoute.from})`,
      `${cheatBlocked ? '✅' : '❌'} Anti-cheat blokace (< ${MIN_VALID_KM} km)`,
      `${strictLinkOk ? '✅' : '❌'} Přísný 99,9% Auto-link (zachovává čísla)`,
      `${routesComplete ? '✅' : '❌'} Databáze tras: **${ROUTES.length}/24** OK`,
      `${quizOk ? '✅' : '❌'} Pingiho kvíz: **${CHRISTMAS_QUESTIONS.length}** otázek, **${ANAGRAM_CITIES.length}** měst, noční klid 23–08h`,
      `🦌 Minihry připraveny: \`/kolo\`, \`/darky\`, \`/dostihy\``,
      `🪙 Vlastní emoji: ${S()} & ${G()} | 🪨 Uhlí + Čertův švagr OK`
    ];
    results.push(`**⚙️ Logika a simulace:**\n${logicLines.join('\n')}`);

    const liveLines = [];
    try {
      saveConfig(config); saveTokens(tokens); saveProcessed(processed);
      liveLines.push(`✅ Zápis databází (\`calendar.json\`, \`tokens.json\`, \`processed.json\`)`);
    } catch (e) {
      liveLines.push(`❌ Chyba zápisu na disk: \`${e.message}\``);
    }

    try { await ensureShopMessage(); liveLines.push(`✅ Pingiho obchod (rozbalovací + banner) aktualizován`); }
    catch (e) { liveLines.push(`❌ Pingiho obchod selhal: \`${e.message}\``); }

    try { await updateLiveLeaderboard(); liveLines.push(`✅ TOP 25 žebříček aktualizován`); }
    catch (e) { liveLines.push(`❌ TOP 25 selhal: \`${e.message}\``); }

    await sendAdminLog(`🧪 **ADMIN-TEST:** ${interaction.user} spustil celkovou diagnostiku komponent.`);
    liveLines.push(`✅ Testovací hláška odeslána do Admin logu`);

    const mapLeft = Math.max(0, WHEEL_LIMITS.map_dlc - config.wheelWon.map_dlc);
    const tuningLeft = Math.max(0, WHEEL_LIMITS.tuning_dlc - config.wheelWon.tuning_dlc);
    const upcomingHH = (config.happyHours || []).filter(h => h.end > Date.now()).length;
    liveLines.push(`🎡 Fond kola: 🗺️ **${mapLeft}/${WHEEL_LIMITS.map_dlc}** | 🔧 **${tuningLeft}/${WHEEL_LIMITS.tuning_dlc}** | 🎨 rozdáno: **${config.wheelWon.paint_dlc}**`);
    liveLines.push(`⚡ Naplánováno zbývajících Happy Hour: **${upcomingHH}** (15% šance na okno)`);

    results.push(`**🔄 Živé problikání:**\n${liveLines.join('\n')}`);

    await interaction.editReply({
      embeds: [{
        title: "🧪 Celková diagnostika bota – Advent 2026",
        description: results.join('\n\n'),
        thumbnail: { url: CHRISTMAS_LOGO_URL },
        color: BRAND_COLOR,
        footer: { text: `Test dokončen • ${new Date().toLocaleString('cs-CZ')}`, icon_url: CHRISTMAS_LOGO_URL }
      }]
    });

    if (showVisuals) {
      await interaction.followUp({
        content: "🖼️ **Vizuální test 1/3 – Aktivní trasa #1** *(zkus kliknout na tlačítko mapy)*:",
        embeds: [buildEmbed(testRoute, "ACTIVE")],
        components: buildRouteButton(testRoute, "ACTIVE"),
        ephemeral: true
      });
      await interaction.followUp({
        content: "🖼️ **Vizuální test 2/3 – Ukončená trasa #1** *(neaktivní tlačítko)*:",
        embeds: [buildEmbed(testRoute, "EXPIRED")],
        components: buildRouteButton(testRoute, "EXPIRED"),
        ephemeral: true
      });
      await interaction.followUp({
        content: "🖼️ **Vizuální test 3/3 – Finální banner 31.12. & GIF kola štěstí**:",
        embeds: [
          { title: "🏁 Test finálního banneru", thumbnail: { url: CHRISTMAS_LOGO_URL }, image: { url: EVENT_FINISH_IMAGE }, color: BRAND_COLOR },
          { title: "🎡 Test GIFu kola štěstí", thumbnail: { url: CHRISTMAS_LOGO_URL }, image: { url: WHEEL_SPIN_GIF }, color: BRAND_COLOR }
        ],
        ephemeral: true
      });
    }
    return;
  }

  if (interaction.commandName === "addpoints") {
    const user = interaction.options.getUser("uzivatel");
    const addGold = interaction.options.getInteger("zlate") || 0;
    const addSilver = interaction.options.getInteger("stribrne") || 0;
    const addCoalAmt = interaction.options.getInteger("uhli") || 0;
    const tbNickRaw = interaction.options.getString("tb_nick");

    if (addGold === 0 && addSilver === 0 && addCoalAmt === 0) {
      return interaction.reply({ content: "❌ Zadej alespoň počet zlatých, stříbrných nebo uhlí.", ephemeral: true });
    }

    let tbNameToUse = null;
    if (tbNickRaw) {
      const entry = ensureTbEntry(tbNickRaw.trim());
      entry.discordId = user.id;
      saveTokens(tokens);
      tbNameToUse = entry.tbName;
    } else {
      const primary = getPrimaryTbForDiscordUser(user.id);
      if (!primary) return interaction.reply({ content: `❌ ${user} nemá propojený nick. Zadej parametr \`tb_nick\`.`, ephemeral: true });
      tbNameToUse = primary.tbName;
    }

    if (addSilver !== 0 || addGold !== 0) addTokens(tbNameToUse, addSilver, addGold);
    if (addCoalAmt !== 0) {
      addCoal(tbNameToUse, addCoalAmt);
      await checkAndGrantAchievementsAndStreaks(tbNameToUse, null, null, true);
    }
    await updateLiveLeaderboard();

    const goldStr = `${addGold >= 0 ? '+' : ''}${addGold}`;
    const silverStr = `${addSilver >= 0 ? '+' : ''}${addSilver}`;
    const coalStr = `${addCoalAmt >= 0 ? '+' : ''}${addCoalAmt}`;
    await sendAdminLog(`💰 **ADDPOINTS:** ${interaction.user} upravil hodnoty pro ${user} (**${tbNameToUse}**): ${G()} **${goldStr}**, ${S()} **${silverStr}**, 🪨 **${coalStr}**.`);

    return interaction.reply({
      content: `✅ Upraveno pro ${user} (**${tbNameToUse}**): ${G()} **${goldStr}**, ${S()} **${silverStr}**, 🪨 **${coalStr}**.`
    });
  }
});

// ─────────────────────────────────────────────
// LIVE LISTENER – Pingiho otázky + TrucksBook + TruckyApp + Reálná 2× + Happy Hour + Achievementy
// ─────────────────────────────────────────────
client.on('messageCreate', async (message) => {
  if (activePingiQuiz && !message.author.bot && message.channel.id === activePingiQuiz.channelId) {
    if (Date.now() > activePingiQuiz.expiresAt) {
      activePingiQuiz = null;
    } else {
      if (isQuizAnswerCorrect(message.content, activePingiQuiz.answersNormalized)) {
        const solved = activePingiQuiz;
        activePingiQuiz = null;
        if (quizRevealTimer) {
          clearTimeout(quizRevealTimer);
          quizRevealTimer = null;
        }

        const primary = getPrimaryTbForDiscordUser(message.author.id);
        if (primary) {
          addTokens(primary.tbName, PINGI_QUIZ_REWARD_SILVER, 0);
          primary.entry.stats.quizCorrect += 1;
          saveTokens(tokens);

          await message.reply(
            `🐧 **Pingi:** Správně, ${message.author}! Odpověď byla **${solved.displayAnswer}** — připisuji ti **+${PINGI_QUIZ_REWARD_SILVER} ${S()}**! 🎉`
          );
          await checkAndGrantAchievementsAndStreaks(primary.tbName, null, null, true);
        } else {
          await message.reply(
            `🐧 **Pingi:** Správně, ${message.author} (**${solved.displayAnswer}**)! Ale nemáš propojený účet přes \`/link\`, takže jsem ti nemohl připsat **${PINGI_QUIZ_REWARD_SILVER} ${S()}** – propoj si ho pro příště!`
          );
        }
        return;
      }
    }
  }

  if (!JOB_CHANNELS.includes(message.channel.id)) return;
  if (!message.embeds?.length) return;

  const ts = message.createdTimestamp || Date.now();

  for (const embed of message.embeds) {
    const job = extractJobDataFromEmbed(embed);
    if (!job) continue;

    const dupReason = isDuplicateJob(message.id, job.jobId, job.driver, job.rawOrigin, job.rawDest, ts);
    if (dupReason) {
      console.log(`[LIVE-DUP:${dupReason}] Přeskočeno pro ${job.driver} (${job.rawOrigin} -> ${job.rawDest})`);
      continue;
    }

    const entry = ensureTbEntry(job.driver);
    const match = findMatchingRoute(job.rawOrigin, job.rawDest, ts, entry);
    const jobSource = message.channel.id === CH_JOBS_2 ? 'TruckyApp' : 'TrucksBook';
    const jobHead =
      `🚛 ${entry.discordId ? `<@${entry.discordId}>` : `**${entry.tbName}**`} dokončil zakázku ` +
      `**${job.rawOrigin} → ${job.rawDest}**${job.km !== null ? ` (${job.km} km)` : ''} • ${jobSource}${job.isReal ? ' • 🌍 reálná statistika' : ''}`;
    if (!match) continue; // zakázky mimo adventní trasu dne se do logu nepíšou

    markJobProcessed(message.id, job.jobId, entry.tbName, job.rawOrigin, job.rawDest, ts);
    await tryAutoLinkTbToDiscord(entry.tbName);

    const uTag = entry.discordId ? `<@${entry.discordId}>` : `**${entry.tbName}**`;

    if (job.km !== null && job.km < MIN_VALID_KM) {
      const adminPing = ADMIN_ROLE_ID ? `<@&${ADMIN_ROLE_ID}>` : "**@Admin**";
      await sendEventLog(
        `🚫 **Zakázka neuznána!** ${uTag}, tvá zakázka **${job.rawOrigin} → ${job.rawDest}** měla uznanou vzdálenost jen **${job.km} km** (limit je minimálně ${MIN_VALID_KM} km). Z důvodu podezření na teleportaci nebyla zakázka započítána.`
      );
      await sendAdminLog(
        `🚨 **ANTI-CHEAT – PODEZŘENÍ Z PODVÁDĚNÍ / TELEPORTACE!** ${adminPing}\n` +
        `👤 Řidič: ${uTag} (nick: **${entry.tbName}**)\n` +
        `🗺️ Trasa: **${job.rawOrigin} → ${job.rawDest}** (Den #${match.route.day})\n` +
        `📏 Uznaná vzdálenost: **${job.km} km** (očekáváno ~${match.route.distance})\n` +
        `🔗 Zpráva: ${message.url}`
      );
      continue;
    }

    if (match.usedLateSleigh) {
      entry.boosts.lateSleigh -= 1;
      saveTokens(tokens);
      await sendEventLog(`⏰ **Sáně na poslední chvíli!** ${uTag} využil prodloužené okno (+2h) a zakázka byla uznána!`);
    }

    const eventOutcome = await rollRoadEvent(entry.tbName, ts);
    if (eventOutcome.invalidated) continue;

    recordJobStats(entry.tbName, job.rawOrigin, job.rawDest, job.km);

    const hasReal = job.isReal;
    const hasTires = entry.boosts.winterTiresUntil > ts;
    const hasHH = Boolean(getActiveHappyHour(ts));

    const silverMult = 1 + (hasReal ? 1 : 0) + (hasTires ? 1 : 0) + (hasHH ? 1 : 0);
    const goldMult = hasReal ? 2 : 1;

    const silverToAdd = match.route.silver * silverMult;
    const goldToAdd = match.route.gold * goldMult;

    addTokens(entry.tbName, silverToAdd, goldToAdd);

    await sendEventLog(
      `${jobHead}\n✅ Adventní Den #${match.route.day}: **+${silverToAdd} ${S()}**` +
      `${goldToAdd > 0 ? ` a **+${goldToAdd} ${G()}**` : ''}${hasHH ? ' • ⚡ Happy Hour' : ''}${hasTires ? ' • ❄️ zimní pneu' : ''}`
    );

    await checkAndGrantAchievementsAndStreaks(entry.tbName, match.route.day, ts, true);

    const routeKey = buildRouteKey(job.rawOrigin, job.rawDest);
    await checkConvoyBonus(entry.tbName, routeKey, ts);

    console.log(
      `[LIVE] ${entry.tbName}: +${silverToAdd} silver (×${silverMult}) +${goldToAdd} gold (×${goldMult}) ` +
      `[real:${hasReal}, pneu:${hasTires}, HH:${hasHH}] (${job.rawOrigin} ↔ ${job.rawDest})`
    );
  }
});

// ─────────────────────────────────────────────
// Advent – autoUpdate (každý den v 18:00 CET + finální zakončení 31.12. 18:00)
// ─────────────────────────────────────────────
async function autoUpdate() {
  if (!config.channelId) return;
  const channel = await client.channels.fetch(config.channelId);
  const now = Date.now();

  if (now >= EVENT_END && !config.eventFinishedAnnounced) {
    if (config.messages[24]) {
      try {
        const lastMsg = await channel.messages.fetch(config.messages[24]);
        const lastRoute = ROUTES.find(r => r.day === 24);
        if (lastRoute) {
          await lastMsg.edit({
            embeds: [buildEmbed(lastRoute, "EXPIRED")],
            components: buildRouteButton(lastRoute, "EXPIRED")
          });
        }
      } catch (e) {
        console.warn("Nemohl jsem aktualizovat 24. den při ukončení:", e.message);
      }
    }

    await channel.send({
      content: '@everyone',
      embeds: [{
        title: '🏁 Vánoční Event 2026 je u konce!',
        description:
          `Děkujeme všem řidičům za obrovskou účast v letošním vánočním eventu! 🎄🚚\n\n` +
          `🎉 **Vyhlášení a finální losování proběhne po dnešním konvoji!**\n` +
          `Šťastný nový rok přeje celý tým **Luky Transport**! 🎆`,
        thumbnail: { url: CHRISTMAS_LOGO_URL },
        footer: { text: 'LTR Vánoční Event 2026', icon_url: CHRISTMAS_LOGO_URL },
        image: { url: EVENT_FINISH_IMAGE },
        color: BRAND_COLOR
      }],
      allowedMentions: { parse: ['everyone'] }
    });

    config.eventFinishedAnnounced = true;
    saveConfig(config);
    console.log('🏁 Zveřejněno finální zakončení eventu.');
    await sendAdminLog('🏁 **Auto-finish:** Event oficiálně ukončen (31.12. 18:00), odeslán finální banner do kanálu s trasami.');
    return;
  }

  const todaysDay = getTodaysDay(now);
  if (!todaysDay || config.lastPublishedDay === todaysDay) return;

  const route = ROUTES.find(r => r.day === todaysDay);
  if (!route) return;

  // Když zpráva dnešního dne už v kanálu existuje (např. po ztrátě calendar.json), jen ji upravíme – bez duplicity a bez dalšího @everyone
  let msg = await resolvePersistentMessage(channel, config.messages[todaysDay], m => isRouteMessage(m, todaysDay));
  if (msg) {
    await msg.edit({
      embeds: [buildEmbed(route, "ACTIVE")],
      components: buildRouteButton(route, "ACTIVE")
    });
    console.log(`♻️ Den ${todaysDay} už v kanálu existoval – zpráva ${msg.id} jen aktualizována.`);
  } else {
    msg = await channel.send({
      content: '@everyone',
      embeds: [buildEmbed(route, "ACTIVE")],
      components: buildRouteButton(route, "ACTIVE"),
      allowedMentions: { parse: ['everyone'] }
    });
  }

  config.messages[todaysDay] = msg.id;

  const yesterday = todaysDay - 1;
  if (yesterday >= 1) {
    try {
      const oldMsg = await resolvePersistentMessage(channel, config.messages[yesterday], m => isRouteMessage(m, yesterday));
      if (!oldMsg) throw new Error('zpráva předchozího dne nenalezena');
      config.messages[yesterday] = oldMsg.id;
      const expiredRoute = ROUTES.find(r => r.day === yesterday);
      if (expiredRoute) {
        await oldMsg.edit({
          embeds: [buildEmbed(expiredRoute, "EXPIRED")],
          components: buildRouteButton(expiredRoute, "EXPIRED")
        });
      }
    } catch (e) {
      console.warn("Nemohl jsem aktualizovat včerejší den:", e.message);
    }
  }

  config.lastPublishedDay = todaysDay;
  saveConfig(config);
  console.log(`🔔 Publikován den ${todaysDay}.`);
  await sendAdminLog(`🎄 **Auto-publish:** Zveřejněn Den #${todaysDay} (${route.from} ↔ ${route.to}).`);
}

// ─────────────────────────────────────────────
// TRVALÝ TOP 25 ŽEBŘÍČEK
// ─────────────────────────────────────────────
async function updateLiveLeaderboard() {
  if (!LIVE_LEADERBOARD_CHANNEL_ID) return;

  try {
    const channel = await client.channels.fetch(LIVE_LEADERBOARD_CHANNEL_ID);
    if (!channel || !channel.isTextBased()) return;

    const entries = Object.entries(tokens)
      .sort(([, a], [, b]) => {
        if (b.gold !== a.gold) return b.gold - a.gold;
        return ((b.stats?.totalKm) || 0) - ((a.stats?.totalKm) || 0);
      })
      .slice(0, 25);

    const lines = entries.length > 0
      ? entries.map(([tbName, data], i) => {
          const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `**${i + 1}.**`;
          const label = data.discordId ? `<@${data.discordId}>` : tbName;
          const km = data.stats?.totalKm || 0;
          return `${medal} ${label} — ${G()} **${data.gold}** *(🧭 ${km} km)*`;
        })
      : ['_Zatím nikdo nezískal žádné žetony._'];

    const nowUnix = Math.floor(Date.now() / 1000);
    const embed = {
      title: '🏆 TOP 25 Řidičů – Adventní kalendář 2026',
      description: lines.join('\n') + `\n\n🔄 *Poslední aktualizace: <t:${nowUnix}:R>*`,
      thumbnail: { url: CHRISTMAS_LOGO_URL },
      color: BRAND_COLOR,
      footer: {
        text: 'Řazeno podle zlatých žetonů (při shodě rozhodují km) • Aktualizace každé 3 minuty',
        icon_url: CHRISTMAS_LOGO_URL
      }
    };

    const existingBoard = await resolvePersistentMessage(channel, config.liveLeaderboardMessageId, m => embedTitleOf(m).includes('TOP 25 Řidičů'));
    if (existingBoard) {
      try {
        await existingBoard.edit({ embeds: [embed] });
        if (config.liveLeaderboardMessageId !== existingBoard.id) {
          config.liveLeaderboardMessageId = existingBoard.id;
          saveConfig(config);
        }
        return;
      } catch {}
    }

    const newMsg = await channel.send({ embeds: [embed] });
    config.liveLeaderboardMessageId = newMsg.id;
    saveConfig(config);
  } catch (err) {
    console.warn('Chyba při aktualizaci Live Leaderboardu:', err.message);
  }
}

// ─────────────────────────────────────────────
// Start bota
// ─────────────────────────────────────────────
client.once("ready", async () => {
  console.log(`✅ Bot 2026 (TB + TruckyApp) přihlášen jako ${client.user.tag}`);

  await resolveCustomEmojis();

  // Nejdřív obnova zálohy (když je bot po nasazení prázdný), teprve potom cokoliv publikovat / zálohovat
  await autoRestoreFromBackupChannel();

  const mapLeft = Math.max(0, WHEEL_LIMITS.map_dlc - config.wheelWon.map_dlc);
  const tuningLeft = Math.max(0, WHEEL_LIMITS.tuning_dlc - config.wheelWon.tuning_dlc);
  const upcomingHH = (config.happyHours || []).filter(h => h.end > Date.now()).length;

  await sendAdminLog(
    `🟢 **Bot spuštěn** (${client.user.tag}).\n` +
    `🪙 Aktivní emoji: ${S()} & ${G()}\n` +
    `🎡 Fond kola štěstí: 🗺️ Mapové DLC **${mapLeft}/${WHEEL_LIMITS.map_dlc}** | 🔧 Tuning **${tuningLeft}/${WHEEL_LIMITS.tuning_dlc}** | 🎨 Paint Jobů rozdáno: **${config.wheelWon.paint_dlc}**\n` +
    `⚡ Naplánováno zbývajících Happy Hour: **${upcomingHH}** | 💾 Záloha: každých **10 min**`
  );

  ensureShopMessage().catch(console.error);

  autoUpdate().catch(console.error);
  checkHappyHourAnnouncements().catch(console.error);
  runPeriodicBackupIfDue().catch(console.error);

  setInterval(() => {
    autoUpdate().catch(console.error);
    checkHappyHourAnnouncements().catch(console.error);
    runPeriodicBackupIfDue().catch(console.error);
  }, 60 * 1000);

  updateLiveLeaderboard().catch(console.error);
  setInterval(() => updateLiveLeaderboard().catch(console.error), 3 * 60 * 1000);

  // Pingiho kvíz: pevně v celou a v půl (xx:00 a xx:30), nezávisle na tom, kdy se bot restartoval
  if (PINGI_QUIZ_CHANNEL_ID) {
    const HALF_HOUR_MS = 30 * 60 * 1000;
    const scheduleNextPingiQuiz = () => {
      const now = Date.now();
      const next = Math.ceil((now + 1000) / HALF_HOUR_MS) * HALF_HOUR_MS;
      setTimeout(() => {
        launchPingiQuiz(null, false).catch(console.error);
        scheduleNextPingiQuiz();
      }, next - now);
    };
    scheduleNextPingiQuiz();
  }

  let autoAnalysisRunning = false;
  const runAutoAnalysis = async (label) => {
    if (autoAnalysisRunning) return;
    autoAnalysisRunning = true;
    try {
      const analysis = await runHistoryAnalysis(false);
      const { scanned, rewarded } = analysis;
      console.log(`[AUTO-ANALYZE:${label}] Prohlédnuto ${scanned}, nových odměn: ${rewarded}.`);
      if (rewarded > 0) {
        await updateLiveLeaderboard();
        await sendBackfillReport(
          label === 'start' ? 'Zpětné doplnění zakázek po restartu bota' : 'Automatické zpětné doplnění zakázek',
          analysis
        );
      }
    } catch (err) {
      console.error('[AUTO-ANALYZE] Chyba:', err);
    } finally {
      autoAnalysisRunning = false;
    }
  };

  // Hned po startu (po případné obnově zálohy) dohledej zakázky, které bot nemá zapsané
  setTimeout(() => runAutoAnalysis('start'), 20 * 1000);
  setInterval(() => runAutoAnalysis('interval'), 10 * 60 * 1000);
});

registerCommands();
client.login(TOKEN);
