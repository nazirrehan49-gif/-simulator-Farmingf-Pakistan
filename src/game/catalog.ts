import type { ShopCategory } from './types';

export interface VehicleCatalogItem {
  id: string;
  category: 'tractors' | 'cars' | 'harvesters' | 'trucks';
  brand: string;
  name: string;
  tagline: string;
  pricePkr: number;
  hp: number;
  topSpeedKmh: number;
  speedScale: number; // multiplier on base tractor physics speed
  primaryHex: number;
  accentHex: number;
  rimHex: number;
  variant:
    | 'tractor-nh'
    | 'tractor-mf'
    | 'tractor-jd'
    | 'tractor-fiat'
    | 'tractor-kubota'
    | 'car-pickup'
    | 'car-hatch'
    | 'car-sedan'
    | 'car-suv'
    | 'harvester'
    | 'truck-bedford'
    | 'truck-cargo'
    | 'truck-flatbed'
    | 'truck-container';
  canPullTrailer: boolean;
  canHarvest: boolean;
  workWidth: number;
  hitchOffset: number;
  chaseDist: number;
  chaseHeight: number;
}

export interface TrailerCatalogItem {
  id: string;
  category: 'trailers';
  brand: string;
  name: string;
  tagline: string;
  pricePkr: number;
  capacityLabel: string;
  primaryHex: number;
  accentHex: number;
  variant: 'seed-drill' | 'wheat-trolley' | 'hay-flatbed' | 'water-tanker' | 'disk-plough';
  canTill: boolean;
  workWidth: number;
}

export interface AnimalCatalogItem {
  id: string;
  category: 'animals';
  brand: string;
  name: string;
  tagline: string;
  pricePkr: number;
  count: number;
  coatHex: number;
  spotHex: number;
  species: 'cow' | 'buffalo' | 'goat' | 'sheep' | 'horse';
  homeX: number;
  homeZ: number;
  radius: number;
}

export type AnyShopItem = VehicleCatalogItem | TrailerCatalogItem | AnimalCatalogItem;

export const SHOP_CATEGORIES: { id: ShopCategory; label: string }[] = [
  { id: 'tractors', label: 'Tractors' },
  { id: 'cars', label: 'Cars' },
  { id: 'harvesters', label: 'Harvesters' },
  { id: 'trucks', label: 'Trucks' },
  { id: 'trailers', label: 'Trailers' },
  { id: 'animals', label: 'Animals' },
];

export const STARTING_CASH_PKR = 25000000;

export const VEHICLE_CATALOG: VehicleCatalogItem[] = [
  // --- TRACTORS (5 Pakistani & Global Companies) ---
  {
    id: 'nh-850',
    category: 'tractors',
    brand: 'New Holland · Al-Ghazi',
    name: 'NH 850 Special',
    tagline: 'Heavy metallic orange body, alloy rims & 6 front ballast weights',
    pricePkr: 0,
    hp: 85,
    topSpeedKmh: 34,
    speedScale: 1.0,
    primaryHex: 0xdc440c,
    accentHex: 0x1c1e22,
    rimHex: 0xe6e8ed,
    variant: 'tractor-nh',
    canPullTrailer: true,
    canHarvest: false,
    workWidth: 3.1,
    hitchOffset: -2.76,
    chaseDist: 10.2,
    chaseHeight: 3.95,
  },
  {
    id: 'mf-385',
    category: 'tractors',
    brand: 'Massey Ferguson · Millat',
    name: 'MF 385 4WD',
    tagline: 'Pakistan’s iconic crimson workhorse with high-torque diesel pull',
    pricePkr: 2450000,
    hp: 85,
    topSpeedKmh: 36,
    speedScale: 1.06,
    primaryHex: 0xb91c1c,
    accentHex: 0x334155,
    rimHex: 0xe2e8f0,
    variant: 'tractor-mf',
    canPullTrailer: true,
    canHarvest: false,
    workWidth: 3.1,
    hitchOffset: -2.76,
    chaseDist: 10.2,
    chaseHeight: 3.95,
  },
  {
    id: 'jd-5075e',
    category: 'tractors',
    brand: 'John Deere',
    name: '5075E Utility',
    tagline: 'Signature metallic green chassis with bright yellow alloy rims',
    pricePkr: 3200000,
    hp: 75,
    topSpeedKmh: 38,
    speedScale: 1.12,
    primaryHex: 0x167a32,
    accentHex: 0xfacc15,
    rimHex: 0xfacc15,
    variant: 'tractor-jd',
    canPullTrailer: true,
    canHarvest: false,
    workWidth: 3.1,
    hitchOffset: -2.76,
    chaseDist: 10.2,
    chaseHeight: 3.95,
  },
  {
    id: 'fiat-640',
    category: 'tractors',
    brand: 'Fiat · Al-Ghazi',
    name: 'Fiat 640 Classic',
    tagline: 'Legendary Punjab farm favorite with smooth terracotta finish',
    pricePkr: 1950000,
    hp: 75,
    topSpeedKmh: 32,
    speedScale: 0.96,
    primaryHex: 0xc2410c,
    accentHex: 0x1e293b,
    rimHex: 0xf5f5f4,
    variant: 'tractor-fiat',
    canPullTrailer: true,
    canHarvest: false,
    workWidth: 3.1,
    hitchOffset: -2.76,
    chaseDist: 10.2,
    chaseHeight: 3.95,
  },
  {
    id: 'kubota-m9540',
    category: 'tractors',
    brand: 'Kubota',
    name: 'M9540 Heavy 4WD',
    tagline: 'Japanese 95HP turbo metallic burnt-orange orchard & field beast',
    pricePkr: 3850000,
    hp: 95,
    topSpeedKmh: 40,
    speedScale: 1.18,
    primaryHex: 0xea580c,
    accentHex: 0x18181b,
    rimHex: 0xf97316,
    variant: 'tractor-kubota',
    canPullTrailer: true,
    canHarvest: false,
    workWidth: 3.1,
    hitchOffset: -2.76,
    chaseDist: 10.2,
    chaseHeight: 3.95,
  },

  // --- CARS & PICKUPS (5 Brands) ---
  {
    id: 'toyota-revo',
    category: 'cars',
    brand: 'Toyota',
    name: 'Hilux Revo 4x4',
    tagline: 'Pearl-white farm pickup with steel bullbar, cargo bed & fast speed',
    pricePkr: 2800000,
    hp: 201,
    topSpeedKmh: 82,
    speedScale: 1.85,
    primaryHex: 0xf1f5f9,
    accentHex: 0x1e293b,
    rimHex: 0xcbd5e1,
    variant: 'car-pickup',
    canPullTrailer: false,
    canHarvest: false,
    workWidth: 0,
    hitchOffset: -2.8,
    chaseDist: 9.2,
    chaseHeight: 3.4,
  },
  {
    id: 'ford-ranger',
    category: 'cars',
    brand: 'Ford',
    name: 'Ranger Wildtrak',
    tagline: 'Metallic cobalt-blue crew cab off-roader built for rough tracks',
    pricePkr: 3100000,
    hp: 210,
    topSpeedKmh: 86,
    speedScale: 1.92,
    primaryHex: 0x1d4ed8,
    accentHex: 0xf97316,
    rimHex: 0x94a3b8,
    variant: 'car-pickup',
    canPullTrailer: false,
    canHarvest: false,
    workWidth: 0,
    hitchOffset: -2.8,
    chaseDist: 9.2,
    chaseHeight: 3.4,
  },
  {
    id: 'suzuki-mehran',
    category: 'cars',
    brand: 'Pak Suzuki',
    name: 'Mehran VX',
    tagline: 'Classic Pakistani village hatchback in metallic silver finish',
    pricePkr: 650000,
    hp: 40,
    topSpeedKmh: 62,
    speedScale: 1.5,
    primaryHex: 0xcbd5e1,
    accentHex: 0x1e293b,
    rimHex: 0xe2e8f0,
    variant: 'car-hatch',
    canPullTrailer: false,
    canHarvest: false,
    workWidth: 0,
    hitchOffset: -2.2,
    chaseDist: 8.0,
    chaseHeight: 2.9,
  },
  {
    id: 'honda-civic',
    category: 'cars',
    brand: 'Honda Atlas',
    name: 'Civic RS Turbo',
    tagline: 'Low-slung metallic crimson sedan for smooth village-lane cruising',
    pricePkr: 1900000,
    hp: 176,
    topSpeedKmh: 92,
    speedScale: 2.05,
    primaryHex: 0x991b1b,
    accentHex: 0x0f172a,
    rimHex: 0x94a3b8,
    variant: 'car-sedan',
    canPullTrailer: false,
    canHarvest: false,
    workWidth: 0,
    hitchOffset: -2.4,
    chaseDist: 8.6,
    chaseHeight: 3.0,
  },
  {
    id: 'mercedes-g',
    category: 'cars',
    brand: 'Mercedes-Benz',
    name: 'G-Class 4x4',
    tagline: 'Obsidian metallic luxury off-road SUV with chrome bullbar & spare wheel',
    pricePkr: 4800000,
    hp: 416,
    topSpeedKmh: 90,
    speedScale: 2.0,
    primaryHex: 0x18181b,
    accentHex: 0xd4d4d8,
    rimHex: 0xe4e4e7,
    variant: 'car-suv',
    canPullTrailer: false,
    canHarvest: false,
    workWidth: 0,
    hitchOffset: -2.6,
    chaseDist: 9.0,
    chaseHeight: 3.5,
  },

  // --- COMBINE HARVESTERS (4 Brands) ---
  {
    id: 'claas-108',
    category: 'harvesters',
    brand: 'Claas',
    name: 'Dominator 108',
    tagline: 'Lime green & white German combine with wide spinning cutter reel',
    pricePkr: 4200000,
    hp: 221,
    topSpeedKmh: 28,
    speedScale: 0.9,
    primaryHex: 0x65a30d,
    accentHex: 0xf8fafc,
    rimHex: 0xef4444,
    variant: 'harvester',
    canPullTrailer: false,
    canHarvest: true,
    workWidth: 5.2,
    hitchOffset: -3.5,
    chaseDist: 14.5,
    chaseHeight: 5.8,
  },
  {
    id: 'jd-s780',
    category: 'harvesters',
    brand: 'John Deere',
    name: 'S780 Harvester',
    tagline: 'Flagship green & yellow grain combine with unloading auger boom',
    pricePkr: 5400000,
    hp: 473,
    topSpeedKmh: 32,
    speedScale: 0.96,
    primaryHex: 0x15803d,
    accentHex: 0xfacc15,
    rimHex: 0xfacc15,
    variant: 'harvester',
    canPullTrailer: false,
    canHarvest: true,
    workWidth: 5.6,
    hitchOffset: -3.5,
    chaseDist: 14.8,
    chaseHeight: 6.0,
  },
  {
    id: 'nh-tc590',
    category: 'harvesters',
    brand: 'New Holland',
    name: 'TC5.90 Harvest',
    tagline: 'Golden-yellow & metallic blue wheat combine harvester',
    pricePkr: 4600000,
    hp: 258,
    topSpeedKmh: 30,
    speedScale: 0.92,
    primaryHex: 0xeab308,
    accentHex: 0x1d4ed8,
    rimHex: 0xf8fafc,
    variant: 'harvester',
    canPullTrailer: false,
    canHarvest: true,
    workWidth: 5.2,
    hitchOffset: -3.5,
    chaseDist: 14.5,
    chaseHeight: 5.8,
  },
  {
    id: 'case-axial',
    category: 'harvesters',
    brand: 'Case IH',
    name: 'Axial-Flow 7250',
    tagline: 'Deep metallic crimson mega harvester with heavy-duty wide reel',
    pricePkr: 4950000,
    hp: 402,
    topSpeedKmh: 31,
    speedScale: 0.94,
    primaryHex: 0xb91c1c,
    accentHex: 0xf8fafc,
    rimHex: 0xcbd5e1,
    variant: 'harvester',
    canPullTrailer: false,
    canHarvest: true,
    workWidth: 5.4,
    hitchOffset: -3.5,
    chaseDist: 14.6,
    chaseHeight: 5.9,
  },

  // --- TRUCKS (4 Brands — including Volvo Teal Container from photo & Bedford Truck-Art!) ---
  {
    id: 'volvo-fh16',
    category: 'trucks',
    brand: 'Volvo',
    name: 'FH16 Container',
    tagline: 'Heavy white cab hauling a full teal corrugated shipping container',
    pricePkr: 4400000,
    hp: 600,
    topSpeedKmh: 58,
    speedScale: 1.45,
    primaryHex: 0xf1f5f9,
    accentHex: 0x2f7d82,
    rimHex: 0xd4d4d8,
    variant: 'truck-container',
    canPullTrailer: false,
    canHarvest: false,
    workWidth: 0,
    hitchOffset: -4.2,
    chaseDist: 15.8,
    chaseHeight: 6.2,
  },
  {
    id: 'bedford-rocket',
    category: 'trucks',
    brand: 'Bedford Pakistan',
    name: 'Rocket Truck-Art',
    tagline: 'Authentic colorful Pakistani crown & painted wooden cargo body',
    pricePkr: 2650000,
    hp: 150,
    topSpeedKmh: 46,
    speedScale: 1.25,
    primaryHex: 0xd97706,
    accentHex: 0x0f766e,
    rimHex: 0xfef08a,
    variant: 'truck-bedford',
    canPullTrailer: false,
    canHarvest: false,
    workWidth: 0,
    hitchOffset: -3.6,
    chaseDist: 13.6,
    chaseHeight: 5.2,
  },
  {
    id: 'hino-500',
    category: 'trucks',
    brand: 'Hino Pak',
    name: '500 Series Cargo',
    tagline: 'Metallic royal-blue highway cargo & grain hauler truck',
    pricePkr: 3450000,
    hp: 280,
    topSpeedKmh: 54,
    speedScale: 1.38,
    primaryHex: 0x1d4ed8,
    accentHex: 0xe2e8f0,
    rimHex: 0xd1d5db,
    variant: 'truck-cargo',
    canPullTrailer: false,
    canHarvest: false,
    workWidth: 0,
    hitchOffset: -3.8,
    chaseDist: 14.0,
    chaseHeight: 5.4,
  },
  {
    id: 'isuzu-npr',
    category: 'trucks',
    brand: 'Isuzu',
    name: 'NPR Flatbed',
    tagline: 'Pearl-white farm supply flatbed with timber stake rails',
    pricePkr: 2250000,
    hp: 190,
    topSpeedKmh: 52,
    speedScale: 1.32,
    primaryHex: 0xf8fafc,
    accentHex: 0x78350f,
    rimHex: 0xcbd5e1,
    variant: 'truck-flatbed',
    canPullTrailer: false,
    canHarvest: false,
    workWidth: 0,
    hitchOffset: -3.4,
    chaseDist: 13.0,
    chaseHeight: 5.0,
  },
];

export const TRAILER_CATALOG: TrailerCatalogItem[] = [
  {
    id: 'alqasim-drill',
    category: 'trailers',
    brand: 'Al-Qasim Engineering',
    name: '11-Blade Seed Drill',
    tagline: 'Metallic red & blue zero-tillage wheat drill with spinning blades',
    pricePkr: 0,
    capacityLabel: '3.1m Till',
    primaryHex: 0xb91c1c,
    accentHex: 0x0284c7,
    variant: 'seed-drill',
    canTill: true,
    workWidth: 3.1,
  },
  {
    id: 'wheat-trolley',
    category: 'trailers',
    brand: 'Gujranwala Agro',
    name: 'Pakistani Wheat Trolley',
    tagline: 'Heavy dual-axle green & orange trolley brimming with golden wheat',
    pricePkr: 850000,
    capacityLabel: '8 Ton Grain',
    primaryHex: 0x15803d,
    accentHex: 0xea580c,
    variant: 'wheat-trolley',
    canTill: false,
    workWidth: 0,
  },
  {
    id: 'hay-flatbed',
    category: 'trailers',
    brand: 'Sargodha Trailers',
    name: 'Hay & Timber Flatbed',
    tagline: 'Steel-framed wooden flatbed loaded with stacked golden hay bales',
    pricePkr: 650000,
    capacityLabel: '12 Bales',
    primaryHex: 0x78350f,
    accentHex: 0xeab308,
    variant: 'hay-flatbed',
    canTill: false,
    workWidth: 0,
  },
  {
    id: 'water-tanker',
    category: 'trailers',
    brand: 'Faisalabad Steel',
    name: '4000L Water Tanker',
    tagline: 'Mirror-brushed metallic oval water tanker for crop irrigation',
    pricePkr: 950000,
    capacityLabel: '4000 L',
    primaryHex: 0xcbd5e1,
    accentHex: 0x0369a1,
    variant: 'water-tanker',
    canTill: false,
    workWidth: 0,
  },
  {
    id: 'disk-plough',
    category: 'trailers',
    brand: 'Millat Agro',
    name: 'Heavy Disk Plough',
    tagline: 'Wide steel scalloped cultivator discs for deep rapid field tilling',
    pricePkr: 720000,
    capacityLabel: '3.6m Till',
    primaryHex: 0xdc2626,
    accentHex: 0x18181b,
    variant: 'disk-plough',
    canTill: true,
    workWidth: 3.6,
  },
];

export const ANIMAL_CATALOG: AnimalCatalogItem[] = [
  {
    id: 'sahiwal-cows',
    category: 'animals',
    brand: 'Punjab Dairy',
    name: 'Sahiwal Cows (3)',
    tagline: 'Gentle brown & cream dairy cows grazing near the Dera yard',
    pricePkr: 550000,
    count: 3,
    coatHex: 0x9a4f26,
    spotHex: 0xf5e8d8,
    species: 'cow',
    homeX: 28.5,
    homeZ: 18.0,
    radius: 6.5,
  },
  {
    id: 'nili-buffaloes',
    category: 'animals',
    brand: 'Ravi Livestock',
    name: 'Water Buffaloes (3)',
    tagline: 'Heavy black Nili-Ravi buffaloes relaxing near the tubewell & pond',
    pricePkr: 780000,
    count: 3,
    coatHex: 0x262528,
    spotHex: 0x3b383d,
    species: 'buffalo',
    homeX: 28.0,
    homeZ: -3.5,
    radius: 5.5,
  },
  {
    id: 'beetal-goats',
    category: 'animals',
    brand: 'Sargodha Flock',
    name: 'Beetal Goats (4)',
    tagline: 'Lively white & chestnut goats roaming the eastern grassy lane',
    pricePkr: 240000,
    count: 4,
    coatHex: 0xeae0cf,
    spotHex: 0x7a4c28,
    species: 'goat',
    homeX: 30.5,
    homeZ: -20.0,
    radius: 7.5,
  },
  {
    id: 'kajli-sheep',
    category: 'animals',
    brand: 'Thal Pasture',
    name: 'Kajli Sheep (4)',
    tagline: 'Fluffy cream-wool sheep grazing along the southern meadow border',
    pricePkr: 290000,
    count: 4,
    coatHex: 0xf3eee4,
    spotHex: 0x332b26,
    species: 'sheep',
    homeX: -6.0,
    homeZ: 33.5,
    radius: 9.0,
  },
  {
    id: 'desi-horses',
    category: 'animals',
    brand: 'Multan Stud',
    name: 'Desi Horses (2)',
    tagline: 'Tall bay & chestnut horses trotting proudly beside the western hedge',
    pricePkr: 1100000,
    count: 2,
    coatHex: 0x6b3a1e,
    spotHex: 0x2a180d,
    species: 'horse',
    homeX: -32.0,
    homeZ: 12.0,
    radius: 6.5,
  },
];

export function findVehicleById(id: string): VehicleCatalogItem {
  return VEHICLE_CATALOG.find((v) => v.id === id) ?? VEHICLE_CATALOG[0];
}

export function findTrailerById(id: string): TrailerCatalogItem {
  return TRAILER_CATALOG.find((t) => t.id === id) ?? TRAILER_CATALOG[0];
}
