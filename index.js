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
const DEFAULT_ROUTES_CHANNEL_ID = process.env.ROUTES_CHANNEL_ID || '1576719356895957012';      // Denní trasy
const LIVE_LEADERBOARD_CHANNEL_ID = process.env.LIVE_LEADERBOARD_CHANNEL_ID || '1576719446653800669'; // TOP 25
const SHOP_CHANNEL_ID = process.env.SHOP_CHANNEL_ID || '1576719387367575745';                  // Pingiho obchod
const ADMIN_LOG_CHANNEL_ID = process.env.ADMIN_LOG_CHANNEL_ID || '1578905091602124910';        // Admin log
const TICKET_CHANNEL_ID = process.env.TICKET_CHANNEL_ID || '1225533050616676544';              // Ticket kanál

// Volitelné kanály z .env (doplň si na hostingu)
const EVENT_LOG_CHANNEL_ID = process.env.EVENT_LOG_CHANNEL_ID || null;     // Hlášky Grinch/Santa/Konvoj
const PINGI_QUIZ_CHANNEL_ID = process.env.PINGI_QUIZ_CHANNEL_ID || null;   // Kanál pro Pingiho otázky (každých 30 min)

// Role
const GOLD_ROLE_ID = process.env.GOLD_ROLE_ID || '1445291140348772372';    // Role za 5+ zlatých
const XMAS_TRUCKER_ROLE_ID = process.env.XMAS_TRUCKER_ROLE_ID || '';       // Role "Vánoční Trucker 26" (50 🥈)
const ADMIN_ROLE_ID = process.env.ADMIN_ROLE_ID || '1131740494356037756';  // Ping role při výhře DLC

// Obrázek tučňáka Pingiho (volitelné URL)
const PINGI_THUMBNAIL_URL = '';

// Herní hodnoty
const BRAND_COLOR = 0xFF2C57;
const CONVOY_WINDOW_MS = 5 * 60 * 1000;      // 5 minut rozestup pro Vánoční konvoj
const CONVOY_BONUS_SILVER = 10;              // Odměna za konvoj
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;  // 10 minut křížová ochrana proti duplikátům (TB + TruckyApp)
const GIFT_GAME_COST = 5;                    // Vstupné do Hledání dárků
const PINGI_QUIZ_REWARD_SILVER = 5;          // Odměna za Pingiho otázku / přesmyčku

// ─────────────────────────────────────────────
// KOLO ŠTĚSTÍ – GIF, LIMITY FONDU & OBRÁZKY VÝHER
// ─────────────────────────────────────────────
const WHEEL_SPIN_GIF = 'https://cdn.jumpshare.com/preview/Bv6H_K-t6zPDn_ZIdFASczsskUn1TOVbAb17FDD4f3uZcgGqVIXyNhQUyjBt1uepRqqrWlBGJRROiicykbA-wJU9x-rDa7eNpOdGof-eC0U-kPHS19H4h3unf';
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
// ADVENT 2026: ROUTES – 25 dní (6.12. 18:00 – 31.12. 18:00 CET)
// ─────────────────────────────────────────────
const YEAR = 2026;
const EVENT_START = Date.UTC(YEAR, 11, 6, 17, 0, 0); // 6.12.2026 18:00 CET = 17:00 UTC

// Šablona pro 25 dní – až pošleš města a Imgur URL, jen to tu přepíšeme
const ROUTES = Array.from({ length: 25 }, (_, i) => {
  const day = i + 1;
  return {
    day,
    activeImage: "https://i.imgur.com/HPMLtys.png",
    expiredImage: "https://i.imgur.com/khFtCVK.png",
    mapUrl: "https://i.imgur.com/rk0hYlg.png",
    from: `MěstoStart${day}`,
    to: `MěstoCíl${day}`,
    distance: "500 km",
    silver: day % 2 === 1 ? 10 : 5,
    gold: day % 2 === 0 ? 1 : 0
  };
});

// ─────────────────────────────────────────────
// PINGIHO OBCHOD – položky
// ─────────────────────────────────────────────
const SHOP_ITEMS = {
  zimni_pneu: {
    id: 'zimni_pneu',
    name: '❄️ Zimní pneumatiky',
    buttonLabel: '❄️ Zimní pneu (30 🥈)',
    price: 30,
    desc: '2× stříbrné žetony z eventových zakázek na 24 hodin + ochrana před Sněhovou kalamitou a Náledím.'
  },
  sane: {
    id: 'sane',
    name: '⏰ Sáně na poslední chvíli',
    buttonLabel: '⏰ Sáně +2h (10 🥈)',
    price: 10,
    desc: 'Jednorázově prodlouží čas na dokončení denní trasy o +2 hodiny (do 20:00).'
  },
  ctyrlistek: {
    id: 'ctyrlistek',
    name: '🍀 Čtyřlístek štěstí',
    buttonLabel: '🍀 Čtyřlístek (25 🥈)',
    price: 25,
    desc: 'Jednorázově zdvojnásobí šanci na výhru DLC a zlatých žetonů při příštím zatočení v /kolo.'
  },
  talisman: {
    id: 'talisman',
    name: '🛡️ Ochranný Talisman',
    buttonLabel: '🛡️ Talisman (20 🥈)',
    price: 20,
    desc: 'Jednorázově tě ochrání před Grinchem nebo Trollem na cestě.'
  },
  trucker_role: {
    id: 'trucker_role',
    name: '🎅 Vánoční Trucker 26',
    buttonLabel: '🎅 Role Trucker 26 (50 🥈)',
    price: 50,
    desc: 'Speciální vánoční role na Discordu.'
  }
};

// ─────────────────────────────────────────────
// 100 VÁNOČNÍCH OTÁZEK + MĚSTA PRO PINGIHO
// ─────────────────────────────────────────────
const CHRISTMAS_QUESTIONS = [
  { q: "Jaký symbol se má objevit po rozkrojení jablka na Štědrý den, aby znamenal zdraví?", a: ["hvězdička", "hvezda", "hvezdicka"] },
  { q: "Jaké zvíře údajně uvidí ten, kdo se na Štědrý den celý den postí?", a: ["zlaté prasátko", "zlate prase", "prasatko", "prase"] },
  { q: "Kolik svíček je na tradičním adventním věnci?", a: ["4", "čtyři", "ctyri"] },
  { q: "Jaký kov se tradičně lije do vody na Štědrý večer pro věštění budoucnosti?", a: ["olovo"] },
  { q: "Z čeho se vyrábí tradiční štědrovečerní lodičky se svíčkou?", a: ["ořech", "vlašský ořech", "skořápka", "skořápky", "vlassky orech", "orechova skorapka"] },
  { q: "Pod jakou rostlinou se o Vánocích líbá?", a: ["jmelí", "jmeli"] },
  { q: "Jak se jmenuje větev třešně, která se řeže 4. prosince a má do Vánoc vykvést?", a: ["barborka", "barborky"] },
  { q: "Co si dávají lidé do peněženky ze štědrovečerního kapra pro dostatek peněz?", a: ["šupinu", "šupina", "supina", "supinu"] },
  { q: "Který předmět hází svobodné dívky na Štědrý den přes rameno, aby zjistily, zda se vdají?", a: ["botu", "bota", "střevíc", "strevic", "pantofel"] },
  { q: "Kdo podle české tradice nosí dětem dárky na Štědrý večer?", a: ["ježíšek", "jezisek"] },
  { q: "Kterého prosince se slaví Štědrý den?", a: ["24", "24.", "24.12", "24.12.", "24. prosince"] },
  { q: "Jak se nazývá první svátek vánoční (25. prosince)?", a: ["boží hod", "boží hod vánoční", "bozi hod", "bozi hod vanocni"] },
  { q: "Kdo má svátek 26. prosince na druhý svátek vánoční?", a: ["štěpán", "stepan"] },
  { q: "Kdy chodí v Česku Mikuláš s čertem a andělem (datum)?", a: ["5. prosince", "5.12", "5.12.", "5", "5."] },
  { q: "Jaká liturgická barva je tradičně spojena s obdobím adventu?", a: ["fialová", "fialova"] },
  { q: "Který svátek 6. ledna oficiálně ukončuje vánoční období?", a: ["tři králové", "tri kralove", "svátek tří králů"] },
  { q: "Jaká jsou tři jména Tří králů?", a: ["kašpar melichar baltazar", "kaspar melichar baltazar"] },
  { q: "Jak se nazývá mše, která se koná ze Štědrého dne na Boží hod?", a: ["půlnoční", "pulnocni", "půlnoční mše", "pulnocni mse"] },
  { q: "Jak se jmenuje čtvrtá adventní neděle?", a: ["zlatá", "zlata", "zlatá neděle"] },
  { q: "Jak se jmenuje první adventní neděle?", a: ["železná", "zelezna", "železná neděle"] },
  { q: "Jak se jmenuje druhá adventní neděle?", a: ["bronzová", "bronzova", "bronzová neděle"] },
  { q: "Jak se jmenuje třetí adventní neděle?", a: ["stříbrná", "stribrna", "stříbrná neděle"] },
  { q: "Co znamená latinské slovo 'adventus'?", a: ["příchod", "prichod"] },
  { q: "Jak se jmenuje malá dřevěná nebo papírová scéna narození Ježíše?", a: ["betlém", "betlem", "jesličky", "jeslicky"] },
  { q: "Jaké tři dary přinesli Tři králové Ježíškovi?", a: ["zlato kadidlo myrha", "zlato myrha kadidlo"] },
  { q: "Která ryba je nejtradičnější na českém štědrovečerním stole?", a: ["kapr", "kapra"] },
  { q: "Jaká příloha se v Česku nejčastěji podává ke smaženému kaprovi?", a: ["bramborový salát", "bramborovy salat", "salat"] },
  { q: "Jak se jmenuje tradiční staročeské vánoční jídlo z krup a hub?", a: ["kuba", "černý kuba", "cerny kuba"] },
  { q: "Jak se jmenuje sladké pletené pečivo s rozinkami a mandlemi, které se peče na Vánoce?", a: ["vánočka", "vanocka"] },
  { q: "Které vánoční cukroví má tvar půlměsíce a obaluje se v cukru s vanilkou?", a: ["vanilkové rohlíčky", "vanilkove rohlicky", "rohlíčky", "rohlicky"] },
  { q: "Jaké cukroví se slepuje marmeládou a posypává moučkovým cukrem?", a: ["linecké", "linecke", "linecké cukroví"] },
  { q: "Jak se jinak říká nepečenému cukroví 'včelí úly'?", a: ["vosí hnízda", "vosi hnizda"] },
  { q: "Z jakého přírodního sladidla se dělají tradiční vánoční perníčky?", a: ["med", "medu"] },
  { q: "Jaký horký alkoholický nápoj z červeného vína a koření se prodává na vánočních trzích?", a: ["svařák", "svarak", "svařené víno", "svarene vino"] },
  { q: "Jak se jmenuje hustý sladký vánoční likér ze žloutků, mléka a rumu?", a: ["vaječňák", "vajecnak", "vaječný koňak", "vajecny konak", "vaječný likér"] },
  { q: "Jaké koření připomíná malou hvězdičku a dává se do svařáku?", a: ["badyán", "badyan"] },
  { q: "Která polévka se nejčastěji podává na Štědrý večer před kaprem?", a: ["rybí", "rybi", "rybí polévka", "rybi polevka"] },
  { q: "Jak se jmenuje vánoční cukroví, které vypadá jako malé tlapky od medvěda?", a: ["pracny", "medvědí tlapky", "medvedi tlapky", "pracničky"] },
  { q: "Jaké sušené ovoce se tradičně dává do vánočky?", a: ["rozinky", "hrozinky"] },
  { q: "Jak se jmenuje tradiční německé vánoční pečivo podobné chlebíčku, posypané cukrem?", a: ["štola", "stola", "vánoční štola"] },
  { q: "Jak se jmenuje tradiční italská vysoká vánoční bábovka?", a: ["panettone"] },
  { q: "Jaké malé hnědé koření v podobě sušených poupat se píchá do pomerančů pro vůni?", a: ["hřebíček", "hrebicek"] },
  { q: "Jaká kůra tropického stromu voní v perníčcích i ve svařáku?", a: ["skořice", "skorice"] },
  { q: "Které jídlo se v USA a Velké Británii jí na Vánoce místo českého kapra?", a: ["krocan", "krůta", "kruta", "krocana"] },
  { q: "Jaký ořech je hlavní ingrediencí do kokosek?", a: ["kokos", "kokosový ořech", "kokosovy orech"] },
  { q: "Jak se jmenuje slavná česká pohádka z roku 1973 s Libuší Šafránkovou?", a: ["tři oříšky pro popelku", "tri orisky pro popelku", "popelka"] },
  { q: "Jak se jmenoval kůň Popelky v pohádce Tři oříšky pro Popelku?", a: ["jurášek", "jurasek"] },
  { q: "Jak se jmenovala sova v pohádce Tři oříšky pro Popelku?", a: ["rozárka", "rozarka"] },
  { q: "Jak se jmenuje hlavní dětský hrdina filmu Sám doma?", a: ["kevin", "kevin mccallister"] },
  { q: "Do kterého města letěla rodina v prvním díle Sám doma, když zapomněli Kevina doma?", a: ["paříž", "pariz", "paris"] },
  { q: "Jak se jmenuje zelený chlupatý tvor, který chtěl ukrást Vánoce?", a: ["grinch"] },
  { q: "Jak se jmenoval anděl v české pohádce Anděl Páně?", a: ["petronel"] },
  { q: "Jak se jmenoval čert, parťák Petronela v pohádce Anděl Páně?", a: ["uriáš", "urias"] },
  { q: "Z jakého českého vánočního filmu pochází hláška 'Nok nebo knedlík?'?", a: ["pelíšky", "pelisky"] },
  { q: "Jak se jmenovala princezna v pohádce Mrazík?", a: ["nastěnka", "nastenka"] },
  { q: "Jak se jmenoval sebevědomý nápadník Nastěnky v pohádce Mrazík?", a: ["ivánek", "ivanek", "ivan"] },
  { q: "Jakou věc chtěl Máchal vrátit v pohádce S čerty nejsou žerty?", a: ["kabát", "kabat", "kožich"] },
  { q: "Jak se jmenuje animovaný film o vlaku, který veze děti na severní pól?", a: ["polární expres", "polarni expres", "polar express"] },
  { q: "Kdo v pohádce Byl jednou jeden král prohlásil, že má krále rád jako sůl?", a: ["maruška", "maruska"] },
  { q: "Jak se jmenuje pohádka, kde princezna Krasomila uteče s králem Miroslavem?", a: ["pyšná princezna", "pysna princezna"] },
  { q: "Jakou přezdívku měli zloději Harry a Marv v prvním díle Sám doma?", a: ["mokří banditi", "mokri banditi", "lepiví banditi"] },
  { q: "Která herečka ztvárnila princeznu Ladu v pohádce Princezna se zlatou hvězdou?", a: ["marie kyselková", "kyselkova", "marie kyselkova"] },
  { q: "Jak se jmenoval věrný pes Grinche?", a: ["max"] },
  { q: "V jaké pohádce hraje hlavní roli čert Janek a mlynářův syn Petr?", a: ["s čerty nejsou žerty", "s certy nejsou zerty"] },
  { q: "Jak se jmenuje pohádka s princeznou Jasněnkou a létajícím ševcem?", a: ["o princezně jasněnce a létajícím ševci", "jasněnka", "jasnenka"] },
  { q: "Jak se jmenuje nejslavnější rakouská koleda začínající slovy 'Tichá noc, svatá noc'?", a: ["tichá noc", "ticha noc", "silent night"] },
  { q: "Doplň slovo z koledy: 'Půjdem spolu do Betléma, dujdaj, dujdaj, ...'", a: ["dujdaj dá", "dujdaj da", "da", "dá"] },
  { q: "Jak se jmenuje slavný sob Santa Clause s červeným svítícím nosem?", a: ["rudolf", "rudolph"] },
  { q: "Která zpěvačka nazpívala megahit 'All I Want for Christmas Is You'?", a: ["mariah carey", "carey"] },
  { q: "Která skupina nazpívala legendární vánoční hit 'Last Christmas'?", a: ["wham", "wham!"] },
  { q: "Který český skladatel složil slavnou Českou mši vánoční ('Hej, mistře')?", a: ["jakub jan ryba", "ryba"] },
  { q: "Ve které oblasti ve Finsku má údajně své sídlo Santa Claus?", a: ["laponsko", "rovaniemi", "laponsku"] },
  { q: "Jak se jmenuje dědeček, který nosí dárky v Rusku?", a: ["děda mráz", "deda mraz"] },
  { q: "Jak se jmenují alpské rohaté příšery, které chodí před Mikulášem v Rakousku?", a: ["krampus", "krampusové", "krampusove"] },
  { q: "Jak se jmenuje čarodějnice, která nosí dětem dárky v Itálii?", a: ["befana", "la befana"] },
  { q: "Kudy podle americké tradice vstupuje Santa Claus do domu?", a: ["komínem", "kominem", "komín", "komin"] },
  { q: "Co nechávají americké děti u stromečku Santa Clausovi na posilněnou?", a: ["mléko a sušenky", "susenky a mleko", "sušenky", "mléko", "cookies"] },
  { q: "Doplň českou koledu: 'Nesem vám noviny, poslouchejte, z betlémské krajiny, ...'", a: ["pozor dejte"] },
  { q: "Jak se anglicky řekne slavná píseň 'Rolničky, rolničky'?", a: ["jingle bells"] },
  { q: "Kolik sobů tradičně táhne sáně Santa Clause (včetně Rudolfa)?", a: ["9", "devět", "devet"] },
  { q: "Ve kterém městě se podle Bible narodil Ježíš?", a: ["betlém", "betlem", "betlémě", "betleme"] },
  { q: "Který český zpěvák nazpíval slavnou vánoční píseň 'Půlnoční'?", a: ["václav neckář", "neckar", "vaclav neckar"] },
  { q: "Který zpěvák nazpíval českou verzi písně 'Purpura' spolu s Jiřím Šlitrem?", a: ["jiří suchý", "jiri suchy", "suchy"] },
  { q: "Kdo je pomocníkem Santa Clause v jeho dílně na hračky?", a: ["skřítci", "elfové", "elfove", "skritci", "elf", "skřítek"] },
  { q: "Který svatý inspiroval postavu Santa Clause?", a: ["svatý mikuláš", "mikulas", "svaty mikulas", "mikuláš"] },
  { q: "Kolik cípů má každá skutečná sněhová vločka?", a: ["6", "šest", "sest"] },
  { q: "Jak se nazývá astronomický den kolem 21. prosince, kdy je nejkratší den?", a: ["zimní slunovrat", "slunovrat", "zimni slunovrat"] },
  { q: "Jaká je v Česku minimální zákonná hloubka dezénu zimních pneumatik u osobního auta (v mm)?", a: ["4", "4 mm", "4mm", "čtyři"] },
  { q: "Jak se nazývá poslední den v roce (31. prosince)?", a: ["silvestr"] },
  { q: "Z jaké země pochází tradice zdobení vánočního stromečku?", a: ["německo", "nemecko", "německa", "nemecka"] },
  { q: "Který jehličnan se v Česku nejčastěji kupuje jako vánoční stromeček a nepíchá tolik jako smrk?", a: ["jedle", "jedlička", "kavkazská jedle"] },
  { q: "Jak se jmenuje nebezpečný neviditelný led na silnici v zimě?", a: ["černý led", "cerny led", "náledí", "naledi"] },
  { q: "Která barva je nejvíc spojena se Santa Clausem?", a: ["červená", "cervena"] },
  { q: "Co se nejčastěji používá k posypu zasněžených dálnic proti namrzání?", a: ["sůl", "sul", "posypová sůl"] },
  { q: "Ve kterém roce vyšla hra Euro Truck Simulator 2?", a: ["2012"] },
  { q: "Jak se jmenuje český výrobce hry Euro Truck Simulator 2?", a: ["scs software", "scs"] },
  { q: "Jak se nazývá každoroční vánoční event od SCS Software na World of Trucks?", a: ["christmas winterland", "winterland", "christmas event"] },
  { q: "Jaká je teplota bodu mrazu vody ve stupních Celsia?", a: ["0", "0 stupňů", "nula"] },
  { q: "Jak se jmenuje známý vánoční květ s červenými listy?", a: ["vánoční hvězda", "vanocni hvezda", "poinsettie"] },
  { q: "Jak se jmenuje náš firemní tučňák, který v tomto eventu vede vánoční obchod?", a: ["pingi"] }
];

const ANAGRAM_CITIES = [
  { name: "Praha", answers: ["praha", "prague"] },
  { name: "Brno", answers: ["brno"] },
  { name: "Ostrava", answers: ["ostrava"] },
  { name: "Bratislava", answers: ["bratislava"] },
  { name: "Berlín", answers: ["berlin", "berlín"] },
  { name: "Hamburk", answers: ["hamburk", "hamburg"] },
  { name: "Mnichov", answers: ["mnichov", "munich"] },
  { name: "Duisburg", answers: ["duisburg"] },
  { name: "Calais", answers: ["calais"] },
  { name: "Amsterdam", answers: ["amsterdam"] },
  { name: "Rotterdam", answers: ["rotterdam"] },
  { name: "Paříž", answers: ["pariz", "paříž", "paris"] },
  { name: "Štrasburk", answers: ["strasburk", "štrasburk", "strasbourg"] },
  { name: "Lyon", answers: ["lyon"] },
  { name: "Milán", answers: ["milan", "milán", "milano"] },
  { name: "Benátky", answers: ["benatky", "benátky", "venice"] },
  { name: "Lublaň", answers: ["lublan", "lublaň", "ljubljana"] },
  { name: "Budapešť", answers: ["budapest", "budapešť"] },
  { name: "Vídeň", answers: ["viden", "vídeň", "vienna"] },
  { name: "Salzburg", answers: ["salzburg", "salcburk"] },
  { name: "Frankfurt", answers: ["frankfurt"] },
  { name: "Kodaň", answers: ["kodan", "kodaň", "copenhagen"] },
  { name: "Londýn", answers: ["londyn", "londýn", "london"] },
  { name: "Varšava", answers: ["varsava", "varšava", "warsaw"] },
  { name: "Krakov", answers: ["krakov", "krakow"] },
  { name: "Poznaň", answers: ["poznan", "poznaň"] },
  { name: "Štětín", answers: ["stetin", "štětín", "szczecin"] },
  { name: "Brusel", answers: ["brusel", "brussels"] },
  { name: "Lucemburk", answers: ["lucemburk", "luxembourg"] },
  { name: "Innsbruck", answers: ["innsbruck"] }
];

// ─────────────────────────────────────────────
// ADVENT – časová okna a pomocné funkce
// ─────────────────────────────────────────────
function getWindow(day) {
  const start = Date.UTC(YEAR, 11, 5 + day, 17, 0, 0);
  const end   = Date.UTC(YEAR, 11, 6 + day, 17, 0, 0);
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
  const color = 16731212;

  if (state === "ACTIVE") {
    const rewardParts = [];
    if (route.gold > 0) rewardParts.push(`🥇 ${route.gold}`);
    if (route.silver > 0) rewardParts.push(`🥈 ${route.silver}`);
    const rewardStr = rewardParts.length ? rewardParts.join(' + ') : '—';

    description =
      `**Trasa je právě AKTIVNÍ!**\n\n` +
      `**Start:** ${route.from}\n` +
      `**Cíl:** ${route.to}\n` +
      `**Délka:** ${route.distance}\n` +
      `**Odměna:** ${rewardStr}\n` +
      `**Čas:** ${timeText}\n\n` +
      `Klikni na tlačítko níže a otevři si mapu trasy 👇`;
    imageUrl = route.activeImage;
  } else {
    description =
      `**Tato vánoční trasa už není dostupná.**\n` +
      `Podívej se na další okénka adventního kalendáře!`;
    imageUrl = route.expiredImage;
  }

  return {
    title: `🎄 Adventní kalendář 2026 – Den #${route.day}`,
    description,
    url: route.mapUrl,
    color,
    footer: {
      text: `LTR Adventní kalendář 2026 • Den ${route.day} z ${ROUTES.length}`,
      icon_url: "https://message.style/cdn/images/95f08db2041f0316c4a860d6548f81f6895acdf01b4e3ecca8ba31ce5afb934e.png"
    },
    thumbnail: {
      url: "https://message.style/cdn/images/95f08db2041f0316c4a860d6548f81f6895acdf01b4e3ecca8ba31ce5afb934e.png"
    },
    image: { url: imageUrl }
  };
}

function buildButton(route) {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel("Klikni pro mapu trasy")
        .setStyle(ButtonStyle.Link)
        .setURL(route.mapUrl)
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
// Normalizace měst + aliasy
// ─────────────────────────────────────────────
const CITY_SYNONYMS = {
  'praha': 'prague', 'prague': 'prague', 'prag': 'prague',
  'berlin': 'berlin', 'berlín': 'berlin',
  'amsterdam': 'amsterdam', 'amsterodam': 'amsterdam',
  'paris': 'paris', 'pariz': 'paris',
  'strasbourg': 'strasbourg', 'strasburg': 'strasbourg', 'strassburg': 'strasbourg', 'strasburk': 'strasbourg', 'štrasburk': 'strasbourg',
  'cologne': 'cologne', 'kolin': 'cologne', 'kolín': 'cologne', 'koln': 'cologne', 'köln': 'cologne', 'koln am rhein': 'cologne', 'kolin nad rynem': 'cologne',
  'lyon': 'lyon',
  'milan': 'milan', 'milano': 'milan', 'milán': 'milan',
  'ljubljana': 'ljubljana', 'lublana': 'ljubljana', 'lublaň': 'ljubljana', 'lublan': 'ljubljana',
  'budapest': 'budapest', 'budapeste': 'budapest',
  'truckersmp hq': 'truckersmp hq', 'tmp hq': 'truckersmp hq',
  'brno': 'brno', 'brunn': 'brno',
  'vienna': 'vienna', 'wien': 'vienna', 'vieden': 'vienna', 'viden': 'vienna',
  'salzburg': 'salzburg', 'salcburk': 'salzburg',
  'zurich': 'zurich', 'zuerich': 'zurich', 'zurych': 'zurich', 'curych': 'zurich',
  'frankfurt': 'frankfurt', 'frankfurt am main': 'frankfurt', 'frankfurt nad mohanem': 'frankfurt',
  'copenhagen': 'copenhagen', 'kobenhavn': 'copenhagen', 'kodan': 'copenhagen',
  'duisburg': 'duisburg',
  'calais': 'calais',
  'london': 'london', 'londyn': 'london', 'londres': 'london',
  'warsaw': 'warsaw', 'warszawa': 'warsaw', 'varsava': 'warsaw',
  'bratislava': 'bratislava', 'pressburg': 'bratislava',
  'hamburg': 'hamburg', 'hamburk': 'hamburg',
  'munich': 'munich', 'munchen': 'munich', 'mnichov': 'munich',
  'dresden': 'dresden', 'drazdany': 'dresden',
  'leipzig': 'leipzig', 'lipsko': 'leipzig',
  'linz': 'linz', 'linec': 'linz',
  'szczecin': 'szczecin', 'stettin': 'szczecin', 'stetin': 'szczecin',
  'poznan': 'poznan', 'posen': 'poznan',
  'wroclaw': 'wroclaw', 'breslau': 'wroclaw', 'vratislav': 'wroclaw'
};

function normalizeCityName(raw) {
  if (!raw) return '';
  let base = String(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[øØ]/g, 'o')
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
// UNIVERZÁLNÍ EXTRAKCE ZAKÁZKY (TRUCKSBOOK + TRUCKYAPP)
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

  const fromField = embed.fields?.find(f => f.name && /(odkud|from|source|start)/i.test(f.name));
  const toField   = embed.fields?.find(f => f.name && /(kam|to|destination|end)/i.test(f.name));

  let rawOrigin = fromField?.value ? normalizeLocation(fromField.value) : '';
  let rawDest   = toField?.value   ? normalizeLocation(toField.value)   : '';

  const allText = [
    embed.description,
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
    allText.match(/(?:^|\s)([\d\s.,]{2,8})\s*(km|mi)(?:\s|$)/i);

  if (kmMatch) {
    const parsed = Number(kmMatch[1].replace(/\s+/g, '').replace(',', '.'));
    if (!Number.isNaN(parsed) && parsed >= 0) {
      km = kmMatch[2].toLowerCase().includes('mi') ? Math.round(parsed * 1.60934) : Math.round(parsed);
    }
  }

  const titleText = embed.title || '';
  const jobIdMatch = titleText.match(/#(\d+)/) || allText.match(/#(\d+)/);
  const jobId = jobIdMatch ? `job_${jobIdMatch[1]}` : null;

  return { driver, rawOrigin, rawDest, km, jobId };
}

// ─────────────────────────────────────────────
// ŽETONY, INVENTÁŘ A STATISTIKY (tokens.json)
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
  if (!entry.stats) entry.stats = { totalJobs: 0, totalKm: 0, routes: {} };
  if (!entry.boosts) {
    entry.boosts = { winterTiresUntil: 0, lateSleigh: 0, clover: 0, talisman: 0 };
  }
}

function ensureTbEntry(tbName) {
  const existingKey = findExistingTbKey(tbName);
  const key = existingKey || tbName;
  if (!tokens[key]) {
    tokens[key] = {
      tbName: key,
      discordId: null,
      silver: 0,
      gold: 0,
      stats: { totalJobs: 0, totalKm: 0, routes: {} },
      boosts: { winterTiresUntil: 0, lateSleigh: 0, clover: 0, talisman: 0 }
    };
  } else {
    ensureUserFields(tokens[key]);
  }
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

function getTokensForDiscordUser(discordId) {
  let totalSilver = 0, totalGold = 0, totalJobs = 0, totalKm = 0;
  const details = [];

  for (const [tbName, data] of Object.entries(tokens)) {
    if (data.discordId === discordId) {
      ensureUserFields(data);
      totalSilver += data.silver;
      totalGold += data.gold;
      totalJobs += data.stats.totalJobs || 0;
      totalKm += data.stats.totalKm || 0;
      details.push({ tbName, silver: data.silver, gold: data.gold, boosts: data.boosts });
    }
  }
  return { totalSilver, totalGold, details, totalJobs, totalKm };
}

function getFavoriteRouteForDiscordUser(discordId) {
  let bestRoute = null, bestJobs = 0;
  for (const [, data] of Object.entries(tokens)) {
    if (data.discordId !== discordId || !data.stats?.routes) continue;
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
}

// ─────────────────────────────────────────────
// AUTO-LINK TB/TRUCKY nicku na Discord
// ─────────────────────────────────────────────
function normalizeNameForMatch(name) {
  if (!name) return '';
  return String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

async function tryAutoLinkTbToDiscord(tbName) {
  if (!GUILD_ID || !tbName) return;
  const entry = ensureTbEntry(tbName);
  if (entry.discordId) return;

  const targetNorm = normalizeNameForMatch(entry.tbName);
  if (!targetNorm || targetNorm.length < 3) return;

  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    await guild.members.fetch();
    const matches = guild.members.cache.filter(member => {
      const names = [normalizeNameForMatch(member.displayName), normalizeNameForMatch(member.user.username)];
      return names.some(n => n === targetNorm || n.endsWith(targetNorm) || (n.includes(targetNorm) && targetNorm.length >= 4));
    });

    if (matches.size === 1) {
      const member = matches.first();
      entry.discordId = member.id;
      saveTokens(tokens);
      console.log(`🤝 AUTO-LINK: "${entry.tbName}" -> ${member.user.tag}`);
      await tryAssignGoldRoleForTb(entry.tbName);
    }
  } catch (err) {
    console.warn(`AUTO-LINK chyba (${tbName}):`, err.message);
  }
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

function isDuplicateJob(messageId, jobId, driver, from, to, ts) {
  if (processed.messages[messageId]) return 'message_id';
  if (jobId && processed.jobIds[jobId]) return 'job_id';

  const driverNorm = normalizeNameForMatch(driver);
  const routeKey = buildRouteKey(from, to);

  const dup = processed.recentDeliveries.find(d =>
    d.driverNorm === driverNorm &&
    d.routeKey === routeKey &&
    Math.abs(ts - d.ts) <= DUPLICATE_WINDOW_MS
  );

  if (dup) return 'cross_app_window';
  return null;
}

function markJobProcessed(messageId, jobId, driver, from, to, ts) {
  processed.messages[messageId] = true;
  if (jobId) processed.jobIds[jobId] = true;

  processed.recentDeliveries.push({
    driverNorm: normalizeNameForMatch(driver),
    routeKey: buildRouteKey(from, to),
    ts
  });

  if (processed.recentDeliveries.length > 5000) {
    processed.recentDeliveries = processed.recentDeliveries.slice(-4000);
  }

  saveProcessed(processed);
}

// ─────────────────────────────────────────────
// DETEKCE KONVOJE (paměť posledních 5 minut)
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
  rewardedNames.push(currEntry.discordId ? `<@${currEntry.discordId}>` : `**${tbName}**`);

  for (const peer of peers) {
    if (!peer.convoyRewarded) {
      addTokens(peer.tbName, CONVOY_BONUS_SILVER, 0);
      peer.convoyRewarded = true;
      const peerEntry = ensureTbEntry(peer.tbName);
      rewardedNames.push(peerEntry.discordId ? `<@${peerEntry.discordId}>` : `**${peer.tbName}**`);
    }
  }

  await sendEventLog(
    `🎄 **Vánoční konvoj!**\n` +
    `Řidiči ${rewardedNames.join(', ')} dokončili společně trasu **${formatRouteKey(routeKey)}** (do 5 minut od sebe) a každý získává bonus **+${CONVOY_BONUS_SILVER} 🥈**!`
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
    await sendEventLog(`🎅 **Setkání se Santou!** ${userTag} potkal Santu na odpočívadle a dostal bonus **+10 🥈**!`);
    return { invalidated: false };
  }

  if (roll < 35) {
    addTokens(entry.tbName, 0, 1);
    await tryAssignGoldRoleForTb(entry.tbName);
    await sendEventLog(`✨ **Vánoční zázrak!** ${userTag} chytil prázdnou dálnici a zelenou vlnu — získává **+1 🥇** navíc!`);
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
      await tryAssignGoldRoleForTb(entry.tbName);
      await sendEventLog(`📦 **Zapomenutý balíček!** ${userTag} rozbalil nalezený dárek a našel v něm **+${goldWon} 🥇**!`);
    }
    return { invalidated: false };
  }

  if (roll < 68) {
    if (hasWinterTires) {
      await sendEventLog(`🌨️ **Sněhová kalamita!** ${userTag} vjel do závějí, ale díky **❄️ Zimním pneumatikám** projel bez ztráty!`);
    } else {
      addTokens(entry.tbName, -6, 0);
      await sendEventLog(`🌨️ **Sněhová kalamita!** ${userTag} zapadl v závěji, odtahovka ho stála **6 🥈**.`);
    }
    return { invalidated: false };
  }

  if (roll < 85) {
    if (hasWinterTires) {
      await sendEventLog(`🧊 **Náledí na dálnici!** ${userTag} to udržel na silnici díky **❄️ Zimním pneumatikám** — žádná ztráta!`);
    } else {
      addTokens(entry.tbName, -5, 0);
      await sendEventLog(`🧊 **Náledí na dálnici!** ${userTag} sklouzl do příkopu a přišel o **5 🥈**.`);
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
    `😈 **Přepadl tě GRINCH!** ${userTag} neměl Ochranný Talisman a Grinch mu vybral celou spací kabinu — ukradl **${stolen} 🥈**! *(Zlaté zůstaly v bezpečí.)*`
  );
  return { invalidated: false };
}

// ─────────────────────────────────────────────
// DISCORD BOT – setup & logování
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
if (!config.wheelWon) config.wheelWon = { map_dlc: 0, tuning_dlc: 0, paint_dlc: 0 };

async function sendEventLog(content) {
  const targetChannelId = EVENT_LOG_CHANNEL_ID || CH_JOBS_1;
  if (!targetChannelId) return;
  try {
    const ch = await client.channels.fetch(targetChannelId);
    if (ch && ch.isTextBased()) await ch.send({ content });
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

async function tryAssignGoldRoleForTb(tbName) {
  const key = findExistingTbKey(tbName) || tbName;
  const entry = tokens[key];
  if (!entry || entry.gold < 5 || !entry.discordId || !GUILD_ID || !GOLD_ROLE_ID) return;
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const member = await guild.members.fetch(entry.discordId);
    if (!member.roles.cache.has(GOLD_ROLE_ID)) {
      await member.roles.add(GOLD_ROLE_ID, 'Získáno alespoň 5 zlatých žetonů v adventním kalendáři 2026');
      await sendAdminLog(`🎖️ **GOLD role přidělena:** <@${entry.discordId}> (TB: **${key}**) dosáhl 5+ zlatých žetonů.`);
    }
  } catch (err) {
    console.warn(`Nemohu přidat roli GOLD (${key}):`, err.message);
    await sendAdminLog(`⚠️ **Chyba při přidělování GOLD role** pro <@${entry.discordId}> (**${key}**): \`${err.message}\``);
  }
}

// ─────────────────────────────────────────────
// PINGIHO OBCHOD – trvalý embed s tlačítky
// ─────────────────────────────────────────────
function buildPingiShopPayload() {
  const itemLines = Object.values(SHOP_ITEMS)
    .map(item => `**${item.name}** — **${item.price} 🥈**\n${item.desc}`)
    .join('\n\n');

  const embed = {
    title: "🐧 Pingiho vánoční obchod 2026",
    description:
      `*„Čau řidiči! Já jsem tučňák Pingi a mám pro tebe pořádnou zimní výbavu na silnice. Stačí kliknout na tlačítko níže a hned ti to přibalím do kabiny!“*\n\n` +
      itemLines +
      `\n\n**🎁 Vánoční dárek kolegovi** — **15 🥈**\n` +
      `Chceš někomu udělat radost? Použij příkaz \`/darek @uzivatel\` a Pingi mu doručí **10–25 🥈** nebo **1 🥇**!`,
    color: BRAND_COLOR,
    footer: { text: "🐧 Pingiho obchod • Nákupy jsou soukromé a ihned se aktivují" }
  };

  if (PINGI_THUMBNAIL_URL) embed.thumbnail = { url: PINGI_THUMBNAIL_URL };

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('shop_buy_zimni_pneu').setLabel(SHOP_ITEMS.zimni_pneu.buttonLabel).setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('shop_buy_sane').setLabel(SHOP_ITEMS.sane.buttonLabel).setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('shop_buy_ctyrlistek').setLabel(SHOP_ITEMS.ctyrlistek.buttonLabel).setStyle(ButtonStyle.Primary)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('shop_buy_talisman').setLabel(SHOP_ITEMS.talisman.buttonLabel).setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('shop_buy_trucker_role').setLabel(SHOP_ITEMS.trucker_role.buttonLabel).setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('shop_balance').setLabel('💰 Můj stav & inventář').setStyle(ButtonStyle.Secondary)
  );

  return { embeds: [embed], components: [row1, row2] };
}

async function ensureShopMessage() {
  if (!SHOP_CHANNEL_ID) return;
  try {
    const channel = await client.channels.fetch(SHOP_CHANNEL_ID);
    if (!channel || !channel.isTextBased()) return;

    const payload = buildPingiShopPayload();

    if (config.shopMessageId) {
      try {
        const msg = await channel.messages.fetch(config.shopMessageId);
        await msg.edit(payload);
        return;
      } catch {
        // Zpráva byla smazána, pošleme novou
      }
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
      .setLabel(canCashout ? `💰 Vybrat výhru (${GIFT_GAME_COST * 2} 🥈)` : `🎁 Nalezeno dárků: ${game.foundGifts} / 3`)
      .setStyle(canCashout ? ButtonStyle.Success : ButtonStyle.Primary)
      .setDisabled(!canCashout)
  );
  rows.push(cashoutRow);

  const embed = {
    title: '🎁 Hledání dárků pod stromečkem',
    description:
      `Hráč: <@${game.userId}> | Vklad: **${GIFT_GAME_COST} 🥈**\n` +
      `Najdi **2 dárky** pro **2× vklad (${GIFT_GAME_COST * 2} 🥈)** nebo všechny **3 dárky** pro **3× vklad (${GIFT_GAME_COST * 3} 🥈)**.\n` +
      `Pozor na **2 Grinche 😈** – kliknutí na Grinche okamžitě ukončí hru!\n\n` +
      statusText,
    color: finished ? (game.won ? 0x00C851 : 0xCC0000) : BRAND_COLOR
  };

  return { embeds: [embed], components: rows };
}

// ─────────────────────────────────────────────
// MINIHRA 2: 🐧 PINGIHO OTÁZKY A PŘESMYČKY (každých 30 min)
// ─────────────────────────────────────────────
let activePingiQuiz = null;

function normalizeQuizText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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

async function launchPingiQuiz(overrideChannelId = null) {
  const targetChannelId = overrideChannelId || PINGI_QUIZ_CHANNEL_ID;
  if (!targetChannelId) return;

  try {
    const channel = await client.channels.fetch(targetChannelId);
    if (!channel || !channel.isTextBased()) return;

    const isAnagram = Math.random() < 0.30;
    let embed;

    if (isAnagram) {
      const city = ANAGRAM_CITIES[Math.floor(Math.random() * ANAGRAM_CITIES.length)];
      const scrambled = scrambleWord(city.name);
      activePingiQuiz = {
        type: 'anagram',
        answersNormalized: city.answers.map(normalizeQuizText),
        displayAnswer: city.name,
        channelId: targetChannelId,
        expiresAt: Date.now() + 25 * 60 * 1000
      };
      embed = {
        title: '🐧 Pingiho bleskovka – Poznej město!',
        description:
          `*„Zabloudil jsem v zimní vánici! Kdo první rozluští tuhle přesmyčku evropského města z ETS2, dostane **+${PINGI_QUIZ_REWARD_SILVER} 🥈**!“*\n\n` +
          `🗺️ **\`${scrambled}\`**\n\n` +
          `Napiš správný název města přímo sem do chatu!`,
        color: 0x00F7FF
      };
    } else {
      const item = CHRISTMAS_QUESTIONS[Math.floor(Math.random() * CHRISTMAS_QUESTIONS.length)];
      activePingiQuiz = {
        type: 'trivia',
        answersNormalized: item.a.map(normalizeQuizText),
        displayAnswer: item.a[0],
        channelId: targetChannelId,
        expiresAt: Date.now() + 25 * 60 * 1000
      };
      embed = {
        title: '🐧 Pingiho vánoční otázka!',
        description:
          `*„Mám tu pro vás rychlou vánoční otázku! Kdo první napíše správnou odpověď do chatu, bere **+${PINGI_QUIZ_REWARD_SILVER} 🥈**!“*\n\n` +
          `❓ **${item.q}**`,
        color: BRAND_COLOR
      };
    }

    await channel.send({ embeds: [embed] });
  } catch (err) {
    console.warn('Chyba při spouštění Pingiho otázky:', err.message);
  }
}

// ─────────────────────────────────────────────
// Slash commandy – definice
// ─────────────────────────────────────────────
const commands = [
  new SlashCommandBuilder().setName("setup").setDescription("Nastaví kanál pro adventní kalendář 2026."),
  new SlashCommandBuilder().setName("zetony").setDescription("Ukáže tvůj stav žetonů, statistik a aktivních boostů."),
  new SlashCommandBuilder()
    .setName("smenarna")
    .setDescription("Smění stříbrné žetony na zlaté (kurz 5 🥈 = 1 🥇, jednosměrná).")
    .addIntegerOption(o => o.setName("zlate").setDescription("Kolik zlatých chceš získat (1 🥇 = 5 🥈)").setRequired(true).setMinValue(1)),
  new SlashCommandBuilder().setName("kolo").setDescription("Zatoč malým kolem štěstí za 50 🥈 (šance na DLC a zlaté žetony)."),
  new SlashCommandBuilder().setName("darky").setDescription("🎁 Hledání dárků za 5 🥈 – najdi 2 dárky (2×) nebo 3 dárky (3×) a vyhni se Grinchovi!"),
  new SlashCommandBuilder()
    .setName("darek")
    .setDescription("Pošle kolegovi 🎁 Vánoční dárek za 15 🥈 (obdrží 10–25 🥈 nebo 1 🥇).")
    .addUserOption(o => o.setName("uzivatel").setDescription("Komu chceš dárek poslat?").setRequired(true)),
  new SlashCommandBuilder()
    .setName("preview")
    .setDescription("Náhled adventní trasy pro konkrétní den.")
    .addIntegerOption(o => o.setName("den").setDescription("Číslo dne (1–25)").setRequired(true).setMinValue(1).setMaxValue(25)),
  new SlashCommandBuilder()
    .setName("leaderboard")
    .setDescription("Zobrazí žebříček řidičů – zlaté žetony, kilometry nebo zakázky.")
    .addIntegerOption(o => o.setName("strana").setDescription("Číslo strany").setRequired(false).setMinValue(1))
    .addStringOption(o =>
      o.setName("typ").setDescription("Typ žebříčku").addChoices(
        { name: "Zlaté žetony", value: "tokens" },
        { name: "Kilometry", value: "km" },
        { name: "Počet zakázek", value: "jobs" }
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
    .addIntegerOption(o => o.setName("den").setDescription("Číslo dne (1–25)").setRequired(true).setMinValue(1).setMaxValue(25))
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
    .setName("addpoints")
    .setDescription("ADMIN: ručně přidá zlaté nebo stříbrné žetony uživateli.")
    .addUserOption(o => o.setName("uzivatel").setDescription("Discord uživatel").setRequired(true))
    .addIntegerOption(o => o.setName("zlate").setDescription("Počet zlatých žetonů").setRequired(false))
    .addIntegerOption(o => o.setName("stribrne").setDescription("Počet stříbrných žetonů").setRequired(false))
    .addStringOption(o => o.setName("tb_nick").setDescription("Volitelné: konkrétní nick").setRequired(false))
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

async function runHistoryAnalysis(isFullReset = false) {
  if (isFullReset) {
    tokens = {};
    saveTokens(tokens);
    processed = { messages: {}, jobIds: {}, recentDeliveries: [] };
    saveProcessed(processed);
  }

  let scanned = 0, rewarded = 0, duplicates = 0;

  const allMessages = [];
  for (const chId of JOB_CHANNELS) {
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

      recordJobStats(job.driver, job.rawOrigin, job.rawDest, job.km);
      await tryAutoLinkTbToDiscord(job.driver);
      addTokens(job.driver, match.route.silver, match.route.gold);
      await tryAssignGoldRoleForTb(job.driver);

      markJobProcessed(message.id, job.jobId, job.driver, job.rawOrigin, job.rawDest, ts);
      rewarded++;
    }
  }

  return { scanned, rewarded, duplicates };
}

function buildUserStatusEmbed(discordId) {
  const { totalSilver, totalGold, details, totalJobs, totalKm } = getTokensForDiscordUser(discordId);
  if (details.length === 0) return null;

  const lines = details.map(d => `• **${d.tbName}** — 🥇 ${d.gold} | 🥈 ${d.silver}`);
  const { routeKey, jobs } = getFavoriteRouteForDiscordUser(discordId);

  const primary = details[0].boosts;
  const now = Date.now();
  const boostLines = [];
  if (primary.winterTiresUntil > now) {
    const hrs = Math.ceil((primary.winterTiresUntil - now) / (1000 * 60 * 60));
    boostLines.push(`❄️ Zimní pneumatiky (zbývá ~${hrs} h)`);
  }
  if (primary.lateSleigh > 0) boostLines.push(`⏰ Sáně na poslední chvíli: **${primary.lateSleigh}×**`);
  if (primary.clover > 0) boostLines.push(`🍀 Čtyřlístek štěstí: **${primary.clover}×**`);
  if (primary.talisman > 0) boostLines.push(`🛡️ Ochranný Talisman: **${primary.talisman}×**`);

  let statsText = `🚚 Zakázky v eventu: **${totalJobs}**\n🧭 Ujeté kilometry: **${totalKm} km**\n`;
  if (routeKey && jobs > 0) statsText += `⭐ Nejčastější trasa: **${formatRouteKey(routeKey)}** (**${jobs}×**)\n`;

  return {
    title: "💰 Stav žetonů a inventář (2026)",
    description:
      `🥇 Zlaté (do finální točky & žebříčku): **${totalGold}**\n` +
      `🥈 Stříbrné (na obchod, směnárnu & hry): **${totalSilver}**\n\n` +
      statsText +
      `\n🎒 **Aktivní boosty & inventář:**\n` +
      (boostLines.length ? boostLines.join('\n') : '_Žádné aktivní boosty_') +
      `\n\nRozpis nicků:\n${lines.join('\n')}`,
    color: BRAND_COLOR
  };
}

// ─────────────────────────────────────────────
// INTERAKCE: Tlačítka (Obchod + Dárky) & Slash commandy
// ─────────────────────────────────────────────
client.on("interactionCreate", async interaction => {
  // 1) TLAČÍTKA
  if (interaction.isButton()) {
    // a) Pingiho obchod – stav
    if (interaction.customId === 'shop_balance') {
      const embed = buildUserStatusEmbed(interaction.user.id);
      if (!embed) {
        return interaction.reply({ content: "🐧 **Pingi:** Ještě tě neznám! Propoj si nejdřív svůj nick pomocí `/link`.", ephemeral: true });
      }
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // b) Pingiho obchod – nákup
    if (interaction.customId.startsWith('shop_buy_')) {
      const itemId = interaction.customId.replace('shop_buy_', '');
      const item = SHOP_ITEMS[itemId];
      if (!item) return;

      const primary = getPrimaryTbForDiscordUser(interaction.user.id);
      if (!primary) return interaction.reply({ content: "🐧 **Pingi:** Nejdřív si propoj svůj účet přes `/link`, ať vím, komu to mám připsat!", ephemeral: true });

      if (primary.entry.silver < item.price) {
        return interaction.reply({ content: `🐧 **Pingi:** Promiň, ale na **${item.name}** ti chybí stříbrné! Stojí **${item.price} 🥈**, ty máš **${primary.entry.silver} 🥈**.`, ephemeral: true });
      }

      if (itemId === 'trucker_role') {
        if (!XMAS_TRUCKER_ROLE_ID) return interaction.reply({ content: "🐧 **Pingi:** Roli **Vánoční Trucker 26** ještě admini nenastavili.", ephemeral: true });
        try {
          const member = await interaction.guild.members.fetch(interaction.user.id);
          if (member.roles.cache.has(XMAS_TRUCKER_ROLE_ID)) {
            return interaction.reply({ content: "🐧 **Pingi:** Roli **🎅 Vánoční Trucker 26** už přece máš!", ephemeral: true });
          }
          await member.roles.add(XMAS_TRUCKER_ROLE_ID, 'Zakoupeno v Pingiho obchodě za 50 stříbrných');
          await sendAdminLog(`🎅 **Role zakoupena (Pingiho obchod):** ${interaction.user} (**${primary.tbName}**) si koupil roli **Vánoční Trucker 26** za 50 🥈.`);
        } catch (err) {
          await sendAdminLog(`⚠️ **Chyba při přidělování role Vánoční Trucker 26** pro ${interaction.user}: \`${err.message}\``);
          return interaction.reply({ content: `❌ Nepodařilo se přidělit roli: ${err.message}`, ephemeral: true });
        }
      }

      addTokens(primary.tbName, -item.price, 0);
      if (itemId === 'zimni_pneu') {
        primary.entry.boosts.winterTiresUntil = Math.max(primary.entry.boosts.winterTiresUntil, Date.now()) + 24 * 60 * 60 * 1000;
      } else if (itemId === 'sane') primary.entry.boosts.lateSleigh += 1;
      else if (itemId === 'ctyrlistek') primary.entry.boosts.clover += 1;
      else if (itemId === 'talisman') primary.entry.boosts.talisman += 1;
      saveTokens(tokens);

      return interaction.reply({
        content: `🐧 **Pingi:** Díky za nákup! **${item.name}** za **${item.price} 🥈** je teď v tvé kabině.\nZbývá ti: **${primary.entry.silver} 🥈**. Šťastnou cestu! 🚚❄️`,
        ephemeral: true
      });
    }

    // c) Hledání dárků (miny)
    if (interaction.customId.startsWith('gift_click_') || interaction.customId.startsWith('gift_cashout_')) {
      const parts = interaction.customId.split('_');
      const action = parts[1];
      const gameId = parts[2];
      const game = activeGiftGames.get(gameId);

      if (!game) return interaction.reply({ content: '⏰ Tahle hra už skončila nebo vypršela.', ephemeral: true });
      if (interaction.user.id !== game.userId) return interaction.reply({ content: '❌ Tohle není tvoje hra! Spusť si vlastní přes `/darky`.', ephemeral: true });

      if (action === 'cashout') {
        if (game.foundGifts < 2) return interaction.reply({ content: '❌ Vybrat výhru můžeš až při 2 nalezených dárcích.', ephemeral: true });
        const prize = GIFT_GAME_COST * 2;
        addTokens(game.tbName, prize, 0);
        game.won = true;
        activeGiftGames.delete(gameId);
        return interaction.update(buildGiftGamePayload(game, `✅ **Vybral jsi výhru!** Získáváš **+${prize} 🥈** (2× vklad)!`, true));
      }

      const idx = Number(parts[3]);
      if (game.opened.has(idx)) return interaction.deferUpdate();
      game.opened.add(idx);

      const cell = game.cells[idx];
      if (cell === 'grinch') {
        game.won = false;
        activeGiftGames.delete(gameId);
        return interaction.update(buildGiftGamePayload(game, `😈 **BUM! Narazil jsi na Grinche!** Hra končí a přicházíš o vklad **${GIFT_GAME_COST} 🥈**.`, true));
      }

      if (cell === 'gift') {
        game.foundGifts += 1;
        if (game.foundGifts >= 3) {
          const prize = GIFT_GAME_COST * 3;
          addTokens(game.tbName, prize, 0);
          game.won = true;
          activeGiftGames.delete(gameId);
          return interaction.update(buildGiftGamePayload(game, `🎉 **JACKPOT! Našel jsi všechny 3 dárky!** Získáváš **+${prize} 🥈** (3× vklad)!`, true));
        }
        const msg = game.foundGifts === 2
          ? `🎁 **Našel jsi 2. dárek!** Můžeš si vybrat **${GIFT_GAME_COST * 2} 🥈**, nebo risknout hledání 3. dárku za **${GIFT_GAME_COST * 3} 🥈**!`
          : `🎁 **Super! Našel jsi 1. dárek!** Pokračuj v hledání...`;
        return interaction.update(buildGiftGamePayload(game, msg, false));
      }

      return interaction.update(buildGiftGamePayload(game, `❄️ **Jen sníh...** Zkus další políčko!`, false));
    }
    return;
  }

  // 2) SLASH COMMANDY
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "setup") {
    config.channelId = interaction.channel.id;
    saveConfig(config);
    await sendAdminLog(`⚙️ **SETUP:** ${interaction.user} nastavil adventní kanál na <#${interaction.channel.id}>.`);
    return interaction.reply({
      content: "📌 Kanál pro adventní kalendář 2026 byl uložen.\nBot bude od 6.12. do 31.12. publikovat okénka každý den v 18:00.",
      ephemeral: true
    });
  }

  if (interaction.commandName === "zetony") {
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
      return interaction.reply({ content: `❌ Nemáš dostatek stříbrných. Potřebuješ **${costSilver} 🥈**, máš **${primary.entry.silver} 🥈**.`, ephemeral: true });
    }

    addTokens(primary.tbName, -costSilver, goldWanted);
    await tryAssignGoldRoleForTb(primary.tbName);

    return interaction.reply({
      content: `💱 **Směna proběhla úspěšně!**\n${interaction.user} směnil **${costSilver} 🥈** za **${goldWanted} 🥇**.\nNový stav: 🥇 **${primary.entry.gold}** | 🥈 **${primary.entry.silver}**`
    });
  }

  if (interaction.commandName === "darky") {
    const primary = getPrimaryTbForDiscordUser(interaction.user.id);
    if (!primary) return interaction.reply({ content: "❌ Nejdřív si propoj svůj účet přes `/link`.", ephemeral: true });
    if (primary.entry.silver < GIFT_GAME_COST) {
      return interaction.reply({ content: `❌ Hra stojí **${GIFT_GAME_COST} 🥈**, ale máš jen **${primary.entry.silver} 🥈**.`, ephemeral: true });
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

    return interaction.reply(buildGiftGamePayload(game, '👇 Klikni na první políčko a zkus najít dárky!', false));
  }

  if (interaction.commandName === "pingi-otazka") {
    await interaction.reply({ content: '🐧 Spouštím Pingiho otázku...', ephemeral: true });
    await launchPingiQuiz(interaction.channel.id);
    return;
  }

  if (interaction.commandName === "kolo") {
    const SPIN_COST = 50;
    const primary = getPrimaryTbForDiscordUser(interaction.user.id);

    if (!primary) return interaction.reply({ content: "❌ Nejdřív si propoj svůj účet pomocí `/link`.", ephemeral: true });
    if (primary.entry.silver < SPIN_COST) {
      return interaction.reply({ content: `❌ Zatočení stojí **${SPIN_COST} 🥈**, máš jen **${primary.entry.silver} 🥈**.`, ephemeral: true });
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
        description: `${interaction.user} roztočil kolo za **${SPIN_COST} 🥈**!${cloverMsg}\n\n*Drž si palce, za chvíli se dozvíš výsledek...*`,
        image: { url: WHEEL_SPIN_GIF },
        color: BRAND_COLOR
      }]
    });

    const roll = Math.random() * 100;
    const adminPing = ADMIN_ROLE_ID ? `<@&${ADMIN_ROLE_ID}>` : "**@Admin**";
    let c = 0, resultText = "", resultColor = 0x444444, resultImage = "", isDlcWin = false, wonPrizeLabel = "";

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
      await tryAssignGoldRoleForTb(primary.tbName);
      resultText = `🥇 **EXTRÉMNÍ ŠTĚSTÍ! Vyhrál jsi 10 zlatých žetonů!**`;
      resultColor = 0xFFD700;
      resultImage = WHEEL_RESULT_IMAGES.gold_10;
    } else if (roll < (c += 1.5 * luckMult)) {
      addTokens(primary.tbName, 0, 5);
      await tryAssignGoldRoleForTb(primary.tbName);
      resultText = `🥇 **PARÁDA! Vyhrál jsi 5 zlatých žetonů!**`;
      resultColor = 0xFFD700;
      resultImage = WHEEL_RESULT_IMAGES.gold_5;
    } else if (roll < (c += 6.0 * luckMult)) {
      addTokens(primary.tbName, 0, 1);
      await tryAssignGoldRoleForTb(primary.tbName);
      resultText = `🥇 **Pěkně! Vyhrál jsi 1 zlatý žeton!**`;
      resultColor = 0xFFD700;
      resultImage = WHEEL_RESULT_IMAGES.gold_1;
    } else if (roll < (c += 7.5)) {
      addTokens(primary.tbName, 25, 0);
      resultText = `🥈 **Polovina zpět!** Vyhrál jsi **25 stříbrných žetonů**.`;
      resultColor = 0xC0C0C0;
      resultImage = WHEEL_RESULT_IMAGES.silver_25;
    } else if (roll < (c += 25.0)) {
      addTokens(primary.tbName, 10, 0);
      resultText = `🥈 **Cena útěchy!** Vyhrál jsi **10 stříbrných žetonů**.`;
      resultColor = 0xC0C0C0;
      resultImage = WHEEL_RESULT_IMAGES.silver_10;
    } else {
      resultText = `🪨 **Uhlí od čerta!** Tentokrát to nevyšlo, zkus to příště.`;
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
        `${interaction.user} zatočil za **${SPIN_COST} 🥈**:\n\n` +
        `${resultText}${ticketInstruction}${cloverMsg}\n\n` +
        `Aktuální stav: 🥇 **${primary.entry.gold}** | 🥈 **${primary.entry.silver}**`,
      color: resultColor
    };
    if (resultImage) resultEmbed.image = { url: resultImage };

    await interaction.editReply({
      content: isDlcWin ? `${adminPing} ${interaction.user}` : "",
      embeds: [resultEmbed]
    });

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
    if (sender.entry.silver < GIFT_COST) return interaction.reply({ content: `❌ Dárek stojí **${GIFT_COST} 🥈**, máš **${sender.entry.silver} 🥈**.`, ephemeral: true });

    addTokens(sender.tbName, -GIFT_COST, 0);
    let giftText = "";
    if (Math.random() < 0.20) {
      addTokens(receiver.tbName, 0, 1);
      await tryAssignGoldRoleForTb(receiver.tbName);
      giftText = `**1 🥇 zlatý žeton**`;
    } else {
      const silverGift = Math.floor(Math.random() * 16) + 10;
      addTokens(receiver.tbName, silverGift, 0);
      giftText = `**${silverGift} 🥈 stříbrných žetonů**`;
    }

    return interaction.reply({ content: `🎁 **Pingi doručil vánoční dárek!**\n${interaction.user} poslal dárek uživateli ${targetUser} — uvnitř bylo ${giftText}!` });
  }

  if (interaction.commandName === "preview") {
    const day = interaction.options.getInteger("den");
    const route = ROUTES.find(r => r.day === day);
    if (!route) return interaction.reply({ content: `❌ Nemám data pro den ${day}.`, ephemeral: true });
    return interaction.reply({ content: `🧪 Náhled dne ${day}:`, embeds: [buildEmbed(route, "ACTIVE")], components: buildButton(route), ephemeral: true });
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
      return `**${startIndex + i + 1}.** ${label} — 🥇 **${data.gold}**`;
    });

    let title = "🏆 Žebříček řidičů podle zlatých žetonů";
    if (type === "km") title = "🏆 Žebříček řidičů podle kilometrů";
    if (type === "jobs") title = "🏆 Žebříček řidičů podle počtu zakázek";

    return interaction.reply({
      content: `🏁 Žebříček vyžádal: ${interaction.user}`,
      embeds: [{ title, description: lines.join("\n"), footer: { text: `Strana ${page} / ${totalPages}` }, color: BRAND_COLOR }]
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
    await tryAssignGoldRoleForTb(entry.tbName);
    return interaction.reply({ content: `✅ Propojil jsem tvůj Discord účet s nickem **${entry.tbName}**.`, ephemeral: true });
  }

  if (interaction.commandName === "admin-link") {
    const user = interaction.options.getUser("uzivatel");
    const tbNick = interaction.options.getString("tb_nick").trim();
    const entry = ensureTbEntry(tbNick);
    entry.discordId = user.id;
    saveTokens(tokens);
    await tryAssignGoldRoleForTb(entry.tbName);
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
      components: buildButton(route),
      allowedMentions: { parse: ['everyone'] },
      fetchReply: true
    });
    config.messages[day] = msg.id;
    config.lastPublishedDay = day;
    saveConfig(config);
    await sendAdminLog(`📢 **PUBLISH_DAY:** ${interaction.user} ručně zveřejnil Den #${day} v <#${interaction.channel.id}>.`);
    return;
  }

  if (interaction.commandName === "analyzovat" || interaction.commandName === "fullanalyze") {
    const isFull = interaction.commandName === "fullanalyze";
    await interaction.reply({
      content: isFull ? "⚠️ Spouštím **FULL** analýzu obou kanálů (TB + TruckyApp) od nuly..." : "🔍 Spouštím inkrementální analýzu (TB + TruckyApp)...",
      ephemeral: true
    });
    try {
      const { scanned, rewarded, duplicates } = await runHistoryAnalysis(isFull);
      await updateLiveLeaderboard();
      await sendAdminLog(
        `📊 **${isFull ? 'FULLANALYZE (RESET)' : 'ANALYZOVAT'}:** Spustil ${interaction.user} — prohlédnuto **${scanned}** zpráv, přiděleno **${rewarded}** odměn, ignorováno **${duplicates}** duplikátů.`
      );
      await interaction.followUp({
        content: `✅ Hotovo.\nProhlédnuto zpráv: **${scanned}**\nPřiděleno odměn: **${rewarded}**\nIgnorováno duplikátů: **${duplicates}**`,
        ephemeral: true
      });
    } catch (err) {
      console.error(err);
      await sendAdminLog(`❌ **Chyba při ${isFull ? 'fullanalyze' : 'analyzovat'}** (${interaction.user}): \`${err.message}\``);
      await interaction.followUp({ content: "❌ Chyba při analýze, koukni do logů.", ephemeral: true });
    }
    return;
  }

  if (interaction.commandName === "admin-dump") {
    const file = new AttachmentBuilder(Buffer.from(JSON.stringify(tokens, null, 2), 'utf8'), { name: `tokens-2026-${Date.now()}.json` });
    await sendAdminLog(`📤 **ADMIN-DUMP:** ${interaction.user} vyexportoval zálohu \`tokens.json\`.`);
    return interaction.reply({ content: "📤 Záloha tokens.json:", files: [file], ephemeral: true });
  }

  if (interaction.commandName === "addpoints") {
    const user = interaction.options.getUser("uzivatel");
    const addGold = interaction.options.getInteger("zlate") || 0;
    const addSilver = interaction.options.getInteger("stribrne") || 0;
    const tbNickRaw = interaction.options.getString("tb_nick");

    if (addGold === 0 && addSilver === 0) return interaction.reply({ content: "❌ Zadej alespoň počet zlatých nebo stříbrných.", ephemeral: true });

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

    addTokens(tbNameToUse, addSilver, addGold);
    await tryAssignGoldRoleForTb(tbNameToUse);
    await updateLiveLeaderboard();

    const goldStr = `${addGold >= 0 ? '+' : ''}${addGold}`;
    const silverStr = `${addSilver >= 0 ? '+' : ''}${addSilver}`;
    await sendAdminLog(`💰 **ADDPOINTS:** ${interaction.user} upravil žetony pro ${user} (**${tbNameToUse}**): 🥇 **${goldStr}**, 🥈 **${silverStr}**.`);

    return interaction.reply({
      content: `✅ Upraveno pro ${user} (**${tbNameToUse}**): 🥇 **${goldStr}**, 🥈 **${silverStr}**.`
    });
  }
});

// ─────────────────────────────────────────────
// LIVE LISTENER – Pingiho otázky + TrucksBook + TruckyApp
// ─────────────────────────────────────────────
client.on('messageCreate', async (message) => {
  // 1) Kontrola odpovědi na aktivní Pingiho otázku / přesmyčku
  if (activePingiQuiz && !message.author.bot && message.channel.id === activePingiQuiz.channelId) {
    if (Date.now() > activePingiQuiz.expiresAt) {
      activePingiQuiz = null;
    } else {
      const userAnswer = normalizeQuizText(message.content);
      if (activePingiQuiz.answersNormalized.includes(userAnswer)) {
        const solved = activePingiQuiz;
        activePingiQuiz = null;

        const primary = getPrimaryTbForDiscordUser(message.author.id);
        if (primary) {
          addTokens(primary.tbName, PINGI_QUIZ_REWARD_SILVER, 0);
          await message.reply(
            `🐧 **Pingi:** Správně, ${message.author}! Odpověď byla **${solved.displayAnswer}** — připisuji ti **+${PINGI_QUIZ_REWARD_SILVER} 🥈**! 🎉`
          );
        } else {
          await message.reply(
            `🐧 **Pingi:** Správně, ${message.author} (**${solved.displayAnswer}**)! Ale nemáš propojený účet přes \`/link\`, takže jsem ti nemohl připsat **${PINGI_QUIZ_REWARD_SILVER} 🥈** – propoj si ho pro příště!`
          );
        }
        return;
      }
    }
  }

  // 2) Zakázky (TrucksBook + TruckyApp)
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
    if (!match) continue;

    markJobProcessed(message.id, job.jobId, entry.tbName, job.rawOrigin, job.rawDest, ts);

    await tryAutoLinkTbToDiscord(entry.tbName);

    if (match.usedLateSleigh) {
      entry.boosts.lateSleigh -= 1;
      saveTokens(tokens);
      const uTag = entry.discordId ? `<@${entry.discordId}>` : `**${entry.tbName}**`;
      await sendEventLog(`⏰ **Sáně na poslední chvíli!** ${uTag} využil prodloužené okno (+2h) a zakázka byla uznána!`);
    }

    const eventOutcome = await rollRoadEvent(entry.tbName, ts);
    if (eventOutcome.invalidated) continue;

    recordJobStats(entry.tbName, job.rawOrigin, job.rawDest, job.km);

    let silverToAdd = match.route.silver;
    const goldToAdd = match.route.gold;
    if (entry.boosts.winterTiresUntil > ts && silverToAdd > 0) silverToAdd *= 2;

    addTokens(entry.tbName, silverToAdd, goldToAdd);
    await tryAssignGoldRoleForTb(entry.tbName);

    const routeKey = buildRouteKey(job.rawOrigin, job.rawDest);
    await checkConvoyBonus(entry.tbName, routeKey, ts);

    console.log(`[LIVE] ${entry.tbName}: +${silverToAdd}🥈 +${goldToAdd}🥇 (${job.rawOrigin} ↔ ${job.rawDest})`);
  }
});

// ─────────────────────────────────────────────
// Advent – autoUpdate (každý den v 18:00 CET)
// ─────────────────────────────────────────────
async function autoUpdate() {
  if (!config.channelId) return;
  const channel = await client.channels.fetch(config.channelId);
  const todaysDay = getTodaysDay(Date.now());
  if (!todaysDay || config.lastPublishedDay === todaysDay) return;

  const route = ROUTES.find(r => r.day === todaysDay);
  if (!route) return;

  const msg = await channel.send({
    content: '@everyone',
    embeds: [buildEmbed(route, "ACTIVE")],
    components: buildButton(route),
    allowedMentions: { parse: ['everyone'] }
  });

  config.messages[todaysDay] = msg.id;

  const yesterday = todaysDay - 1;
  if (config.messages[yesterday]) {
    try {
      const oldMsg = await channel.messages.fetch(config.messages[yesterday]);
      const expiredRoute = ROUTES.find(r => r.day === yesterday);
      if (expiredRoute) await oldMsg.edit({ embeds: [buildEmbed(expiredRoute, "EXPIRED")], components: [] });
    } catch (e) {
      console.warn("Nemohl jsem aktualizovat včerejší den:", e.message);
    }
  }

  config.lastPublishedDay = todaysDay;
  saveConfig(config);
  console.log(`🔔 Publikován den ${todaysDay}.`);
  await sendAdminLog(`🎄 **Auto-publish:** Zveřejněn Den #${todaysDay} (${route.from} → ${route.to}).`);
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
          return `${medal} ${label} — 🥇 **${data.gold}** *(🧭 ${km} km)*`;
        })
      : ['_Zatím nikdo nezískal žádné žetony._'];

    const nowUnix = Math.floor(Date.now() / 1000);
    const embed = {
      title: '🏆 TOP 25 Řidičů – Adventní kalendář 2026',
      description: lines.join('\n') + `\n\n🔄 *Poslední aktualizace: <t:${nowUnix}:R>*`,
      color: BRAND_COLOR,
      footer: { text: 'Řazeno podle zlatých žetonů (při shodě rozhodují km) • Aktualizace každé 3 minuty' }
    };

    if (config.liveLeaderboardMessageId) {
      try {
        const msg = await channel.messages.fetch(config.liveLeaderboardMessageId);
        await msg.edit({ embeds: [embed] });
        return;
      } catch {
        // Zpráva byla smazána, pošleme novou
      }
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

  const mapLeft = Math.max(0, WHEEL_LIMITS.map_dlc - config.wheelWon.map_dlc);
  const tuningLeft = Math.max(0, WHEEL_LIMITS.tuning_dlc - config.wheelWon.tuning_dlc);
  await sendAdminLog(
    `🟢 **Bot spuštěn** (${client.user.tag}).\n` +
    `🎡 Fond kola štěstí: 🗺️ Mapové DLC **${mapLeft}/${WHEEL_LIMITS.map_dlc}** | 🔧 Tuning **${tuningLeft}/${WHEEL_LIMITS.tuning_dlc}** | 🎨 Paint Jobů rozdáno: **${config.wheelWon.paint_dlc}**`
  );

  ensureShopMessage().catch(console.error);

  autoUpdate().catch(console.error);
  setInterval(() => autoUpdate().catch(console.error), 60 * 1000);

  updateLiveLeaderboard().catch(console.error);
  setInterval(() => updateLiveLeaderboard().catch(console.error), 3 * 60 * 1000);

  // Pingiho otázky každých 30 minut (pokud je nastaven PINGI_QUIZ_CHANNEL_ID)
  if (PINGI_QUIZ_CHANNEL_ID) {
    setInterval(() => launchPingiQuiz().catch(console.error), 30 * 60 * 1000);
  }

  setInterval(async () => {
    try {
      const { scanned, rewarded } = await runHistoryAnalysis(false);
      if (rewarded > 0) {
        console.log(`[AUTO-ANALYZE] Prohlédnuto ${scanned}, nových odměn: ${rewarded}.`);
        await updateLiveLeaderboard();
      }
    } catch (err) {
      console.error('[AUTO-ANALYZE] Chyba:', err);
    }
  }, 10 * 60 * 1000);
});

registerCommands();
client.login(TOKEN);
