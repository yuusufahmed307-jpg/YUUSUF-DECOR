import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { CategoryId, Order, OrderStatus, Product } from '../src/types.ts';

export interface AdminAuthRecord {
  passwordHash: string | null;
  salt: string | null;
  claimedAt: string | null;
}

export interface DatabaseSchema {
  products: Product[];
  orders: Order[];
  adminAuth: AdminAuthRecord;
  nextOrderSeq: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'yuusuf_decor.json');

export const VALID_CATEGORIES: readonly CategoryId[] = [
  'led-lights',
  'mini-projectors',
  'decorative-lamps',
  'wall-art',
  'frames',
  'artificial-flowers',
  'pillows',
  'home-accessories',
];

export const VALID_ORDER_STATUSES: readonly OrderStatus[] = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
];

function createSeedProducts(): Product[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'prod-led-rgb-kit',
      sku: 'YD-LED-01',
      category: 'led-lights',
      nameEn: 'Smart RGB 5050 LED Strip Kit (10M)',
      nameSo: 'Xirmada Layrka LED-ga RGB ee Casriga ah (10M)',
      descriptionEn:
        'Full 10-meter Bluetooth & remote-controlled RGB LED strip kit with music sync, 16 million colors, power adapter, and mounting clips for ceilings, bedrooms, and gaming desks.',
      descriptionSo:
        'Xirmo dhammaystiran oo 10 mitir ah oo leh Bluetooth iyo riimoot, isbeddel midab oo muusikada la socda, 16 milyan oo midab, iyo adabtaro tayo sare leh oo ku habboon qolalka iyo saqafka.',
      price: 24,
      compareAtPrice: 32,
      imageUrl: '/assets/aistudio/Screenshot_20261209_114232_ChatGPT_27b4a4b8.jpg',
      inStock: true,
      featured: true,
      dimensions: '10 Meters · App + Remote',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-led-ambient-cove',
      sku: 'YD-LED-02',
      category: 'led-lights',
      nameEn: 'Architectural Cove & Under-Bed LED Set',
      nameSo: 'Layrka Qurxinta Saqafka iyo Sariirta Hoosteeda',
      descriptionEn:
        'Warm-to-vibrant ambient LED lighting system engineered for recessed ceiling coves, under-bed floating glow, and luxury master suite atmospheres.',
      descriptionSo:
        'Nidaam layr LED ah oo si deggan u iftiimiya saqafka iyo sariirta hoosteeda, isagoo qolka siinaya muuqaal raaxo iyo casri ah.',
      price: 38,
      compareAtPrice: 48,
      imageUrl: '/assets/aistudio/Screenshot_20261130_100545_ChatGPT_98a13890.jpg',
      inStock: true,
      featured: true,
      dimensions: '15 Meters · Warm + RGBIC',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-led-studio-strip',
      sku: 'YD-LED-03',
      category: 'led-lights',
      nameEn: 'Studio Desk & Living Room RGBIC Glow Kit',
      nameSo: 'Layrka Miiska Shaqada iyo Fadhiga RGBIC',
      descriptionEn:
        'Diffused dual-zone RGBIC strip kit crafted for computer desks, floating bookshelves, and modern apartment interiors with smooth dimming.',
      descriptionSo:
        'Layr RGBIC oo laba-jiho ah oo loogu talagalay miisaska kombiyuutarka, armaajada buugaagta, iyo qurxinta qolalka casriga ah.',
      price: 32,
      compareAtPrice: null,
      imageUrl: '/assets/aistudio/Screenshot_20261130_100523_ChatGPT_62c19766.jpg',
      inStock: true,
      featured: false,
      dimensions: '5 Meters · Diffused Neon',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-proj-hy300',
      sku: 'YD-PRJ-01',
      category: 'mini-projectors',
      nameEn: 'HY300 Portable Wi-Fi Mini Projector',
      nameSo: 'Borojektarka Yar ee HY300 ee Wi-Fi Leh',
      descriptionEn:
        '180-degree rotating pocket cinema projector with wireless screen mirroring from iPhone & Android, up to 130-inch crisp display, remote control, and ultra-quiet cooling.',
      descriptionSo:
        'Borojektar yar oo la qaadi karo oo 180-digrii wareega, si toos ah ugu xirma taleefankaaga Wi-Fi ahaan, bixiya shaashad ilaa 130 inji ah oo saafi ah.',
      price: 89,
      compareAtPrice: 115,
      imageUrl: '/assets/aistudio/cb655caa5b4369208cf3c40a8bd9ff0f_a6eb72a6.jpg',
      inStock: true,
      featured: true,
      dimensions: '1080P Support · Wi-Fi + BT',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-proj-aurora-cube',
      sku: 'YD-PRJ-02',
      category: 'mini-projectors',
      nameEn: 'Aurora Minimalist Cinema Cube Projector',
      nameSo: 'Borojektarka Shineemada Guriga ee Aurora Cube',
      descriptionEn:
        'Compact matte white home theater projector featuring high-lumen optics, rich contrast for dark bedrooms, and built-in stereo acoustics.',
      descriptionSo:
        'Borojektar naqshad deggan oo iftiin xooggan leh, kuna habboon daawashada filimada iyo ciyaaraha qolka gudihiisa.',
      price: 115,
      compareAtPrice: 140,
      imageUrl: '/assets/aistudio/1796807415212_6562c5ec.jpg',
      inStock: true,
      featured: true,
      dimensions: 'Full HD · Auto Keystone',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-proj-galaxy',
      sku: 'YD-PRJ-03',
      category: 'mini-projectors',
      nameEn: 'Nebula 13-Disc Galaxy & Starlight Projector',
      nameSo: 'Borojektarka Xiddigaha iyo Koonka ee Nebula',
      descriptionEn:
        'Transform ceilings into a serene night sky with 13 interchangeable HD planetarium discs, adjustable rotation speed, and auto-sleep timer.',
      descriptionSo:
        'U beddel saqafkaaga cir xiddigo leh adigoo adeegsanaya 13 saxan oo HD ah, leh saacad iskeed u damisa iyo wareeg la hagaajin karo.',
      price: 45,
      compareAtPrice: 55,
      imageUrl: '/assets/aistudio/Screenshot_20261209_114203_ChatGPT_10a9414d.jpg',
      inStock: true,
      featured: false,
      dimensions: '13 HD Discs · Timer',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-lamp-aurelia',
      sku: 'YD-LMP-01',
      category: 'decorative-lamps',
      nameEn: 'Aurelia Matte Black & Brushed Gold Lamp',
      nameSo: 'Laambadda Qurxinta ee Madow iyo Dahabka Aurelia',
      descriptionEn:
        'Sculptural architectural table lamp finished in velvet matte black with a warm brushed brass inner halo. Touch-dimmable LED ambient glow.',
      descriptionSo:
        'Laambad miis oo farshaxan ah oo midabkeedu yahay madow iyo dahab dhalaalaya, leh iftiin diirran oo la yareyn karo taabasho ahaan.',
      price: 68,
      compareAtPrice: 85,
      imageUrl: '/src/assets/images/product_decorative_lamp_1797417663931.jpg',
      inStock: true,
      featured: true,
      dimensions: '32 × 24 cm · Warm 2700K',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-art-neon-gallery',
      sku: 'YD-ART-01',
      category: 'wall-art',
      nameEn: 'Pulse Neon & Botanical Wall Styling Set',
      nameSo: 'Qalabka Farshaxanka Derbiga iyo Layrka Neon Pulse',
      descriptionEn:
        'Curated wall decor ensemble combining flexible LED neon pulse lighting with contemporary gallery posters and floating display shelves.',
      descriptionSo:
        'Isku-darka qurxinta derbiga oo ka kooban layrka Neon Pulse iyo sawirrada casriga ah ee qolalka iyo xafiisyada.',
      price: 54,
      compareAtPrice: null,
      imageUrl: '/assets/aistudio/Screenshot_20261209_171146_TikTok_d52a217f.jpg',
      inStock: true,
      featured: false,
      dimensions: 'Wall Set · USB Powered',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-art-motorsport',
      sku: 'YD-ART-02',
      category: 'wall-art',
      nameEn: 'Motorsport & Modern Wall Art Trio',
      nameSo: 'Saddexleeyda Farshaxanka Derbiga ee Casriga ah',
      descriptionEn:
        'High-definition gallery print collection crafted on heavy museum-grade matte paper for bold living rooms, studios, and executive lounges.',
      descriptionSo:
        'Sawirro farshaxan oo tayo sare leh oo lagu daabacay warqad adag, kuna habboon qolalka fadhiga iyo goobaha casriga ah.',
      price: 48,
      compareAtPrice: 60,
      imageUrl: '/assets/aistudio/Screenshot_20261209_171129_TikTok_0c7eb080.jpg',
      inStock: true,
      featured: false,
      dimensions: '3-Piece Set · 40 × 60 cm',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-frame-maestro',
      sku: 'YD-FRM-01',
      category: 'frames',
      nameEn: 'Maestro Championship Framed Wall Piece',
      nameSo: 'Fereemka Sawirka ee Maestro Championship',
      descriptionEn:
        'Large-format shatterproof acrylic glass frame with solid wood border and archival matte print, ready to hang in bedrooms or lounges.',
      descriptionSo:
        'Fereem weyn oo leh muraayad adag iyo gees alwaax tayo leh ah, diyaarna u ah in derbiga lagu dhejiyo.',
      price: 35,
      compareAtPrice: 44,
      imageUrl: '/assets/aistudio/7db209a31c760a36a0a20feccff49c2e_0a839133.jpg',
      inStock: true,
      featured: false,
      dimensions: '60 × 90 cm · Ready to Hang',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-frame-crest',
      sku: 'YD-FRM-02',
      category: 'frames',
      nameEn: 'Obsidian Matte Black Heritage Frame',
      nameSo: 'Fereemka Madowga Matte ee Heritage',
      descriptionEn:
        'Sleek anodized matte-black gallery frame with crystal-clear protective front and crisp museum-mounted collector artwork.',
      descriptionSo:
        'Fereem madow oo casri ah oo leh ilaalinta muraayadda saafida ah iyo sawir qurux badan oo diyaarsan.',
      price: 42,
      compareAtPrice: null,
      imageUrl: '/assets/aistudio/Screenshot_20261209_114214_ChatGPT_37042fff.jpg',
      inStock: true,
      featured: false,
      dimensions: '50 × 70 cm · Matte Black',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-flower-orchid',
      sku: 'YD-FLW-01',
      category: 'artificial-flowers',
      nameEn: 'Imperial Silk Orchid in Gold-Rimmed Vase',
      nameSo: 'Ubaxa Macmalka ah ee Orchid iyo Dheriga Dahabka Leh',
      descriptionEn:
        'Lifelike real-touch white Phalaenopsis orchids arranged in a weighted matte black ceramic vessel accented with a 24k-tone brushed gold collar.',
      descriptionSo:
        'Ubax cad oo macmal ah oo u eg mid dhab ah, kuna jira dheri dhoobo madow ah oo leh garab dahab ah oo qurux badan.',
      price: 52,
      compareAtPrice: 65,
      imageUrl: '/src/assets/images/product_artificial_flowers_1797417664055.jpg',
      inStock: true,
      featured: true,
      dimensions: '52 cm Height · Ceramic Vase',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-pillow-noir-velvet',
      sku: 'YD-PLW-01',
      category: 'pillows',
      nameEn: 'Noir Velvet & Champagne Gold Cushion Pair',
      nameSo: 'Laba Barkimo oo Velvet Madow iyo Daabacaad Dahab ah',
      descriptionEn:
        'Set of two plush jet-black cotton-velvet throw pillows featuring intricate champagne gold embroidery and hidden brass-tone zippers.',
      descriptionSo:
        'Laba barkimo oo jilicsan oo velvet madow ah, leh naqshad dahab ah oo xarago leh iyo sibb qarsoon.',
      price: 46,
      compareAtPrice: 58,
      imageUrl: '/src/assets/images/product_luxury_pillows_1797417674224.jpg',
      inStock: true,
      featured: false,
      dimensions: '45 × 45 cm · Set of 2',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-acc-nero-tray',
      sku: 'YD-ACC-01',
      category: 'home-accessories',
      nameEn: 'Nero Marble Tray, Brass Knot & Oud Candle Set',
      nameSo: 'Saxanka Marmarka Madow, Farshaxanka Naxaasta & Shamaca',
      descriptionEn:
        'Three-piece coffee table luxury centerpiece featuring a veined black marble tray, solid brushed-brass knot sculpture, and neroli-oud matte vessel candle.',
      descriptionSo:
        'Qalabka miiska fadhiga oo ka kooban saxan marmar madow ah, farshaxan dahab ah, iyo shamac caraf udgoon oo madow.',
      price: 64,
      compareAtPrice: 78,
      imageUrl: '/src/assets/images/product_home_accessories_1797417666099.jpg',
      inStock: true,
      featured: true,
      dimensions: '35 × 22 cm Tray · 3 Pieces',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readDbFromDisk(): DatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    const initial: DatabaseSchema = {
      products: createSeedProducts(),
      orders: [],
      adminAuth: {
        passwordHash: null,
        salt: null,
        claimedAt: null,
      },
      nextOrderSeq: 1001,
    };
    writeDbToDisk(initial);
    return initial;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  return JSON.parse(raw) as DatabaseSchema;
}

function writeDbToDisk(data: DatabaseSchema): void {
  ensureDataDir();
  const tmpPath = `${DB_PATH}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

let writeQueue: Promise<void> = Promise.resolve();

export function getDatabaseSnapshot(): DatabaseSchema {
  return readDbFromDisk();
}

export function mutateDatabase<T>(fn: (db: DatabaseSchema) => T): Promise<T> {
  const resultPromise = writeQueue.then(() => {
    const db = readDbFromDisk();
    const result = fn(db);
    writeDbToDisk(db);
    return result;
  });
  writeQueue = resultPromise.then(
    () => undefined,
    () => undefined,
  );
  return resultPromise;
}
