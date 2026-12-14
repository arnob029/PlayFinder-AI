import upazilas from "./bangladesh-upazilas.json";

export interface DistrictEntry {
  slug: string;
  en: string;
  bn: string;
  areas: { slug: string; en: string; bn: string }[];
}

export interface DivisionEntry {
  slug: string;
  en: string;
  bn: string;
  districts: DistrictEntry[];
}

type AreaEntry = DistrictEntry["areas"][number];

// BBS/OCHA names and additional verified urban areas. See docs/DATASET_COLLECTION_PLAN.md.
const localAreas: Record<string, [string, string][]> = {
  dhaka: [
    ["Tejgaon", "\u09a4\u09c7\u099c\u0997\u09be\u0981\u0993"], ["Ramna", "\u09b0\u09ae\u09a8\u09be"],
    ["Pallabi", "\u09aa\u09b2\u09cd\u09b2\u09ac\u09c0"], ["Demra", "\u09a1\u09c7\u09ae\u09b0\u09be"],
  ],
  narayanganj: [["Tarabo", "\u09a4\u09be\u09b0\u09be\u09ac"]],
};

const upazilasByDistrict: Record<string, string[][]> = upazilas;

export function getDistrictAreas(district: DistrictEntry | undefined): AreaEntry[] {
  if (!district) return [];
  const areas = new Map(district.areas.map((area) => [area.slug, area]));
  const banglaNames = new Set(district.areas.map((area) => area.bn.normalize()));
  const names = [...(upazilasByDistrict[district.slug] ?? []), ...(localAreas[district.slug] ?? [])];
  for (const [en, bn] of names) {
    const slug = en.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!areas.has(slug) && !banglaNames.has(bn.normalize())) {
      areas.set(slug, { slug, en, bn });
      banglaNames.add(bn.normalize());
    }
  }
  return [...areas.values()].sort((a, b) => a.en.localeCompare(b.en));
}

/**
 * Complete Bangladesh administrative division & 64-district reference dataset.
 * Used for hierarchical facility discovery without inventing facility records.
 */
export const BANGLADESH_DIVISIONS: DivisionEntry[] = [
  {
    slug: "dhaka",
    en: "Dhaka",
    bn: "ঢাকা",
    districts: [
      {
        slug: "dhaka",
        en: "Dhaka",
        bn: "ঢাকা",
        areas: [
          { slug: "dhanmondi", en: "Dhanmondi", bn: "ধানমন্ডি" },
          { slug: "mirpur", en: "Mirpur", bn: "মিরপুর" },
          { slug: "uttara", en: "Uttara", bn: "উত্তরা" },
          { slug: "gulshan", en: "Gulshan", bn: "গুলশান" },
          { slug: "banani", en: "Banani", bn: "বনানী" },
          { slug: "mohammadpur", en: "Mohammadpur", bn: "মোহাম্মদপুর" },
          { slug: "bashundhara", en: "Bashundhara", bn: "বসুন্ধরা" },
          { slug: "badda", en: "Badda", bn: "বাড্ডা" },
          { slug: "motijheel", en: "Motijheel", bn: "মতিঝিল" },
        ],
      },
      { slug: "faridpur", en: "Faridpur", bn: "ফরিদপুর", areas: [] },
      {
        slug: "gazipur",
        en: "Gazipur",
        bn: "গাজীপুর",
        areas: [
          { slug: "tongi", en: "Tongi", bn: "টঙ্গী" },
          { slug: "joydebpur", en: "Joydebpur", bn: "জয়দেবপুর" },
        ],
      },
      { slug: "gopalganj", en: "Gopalganj", bn: "গোপালগঞ্জ", areas: [] },
      { slug: "kishoreganj", en: "Kishoreganj", bn: "কিশোরগঞ্জ", areas: [] },
      { slug: "madaripur", en: "Madaripur", bn: "মাদারীপুর", areas: [] },
      { slug: "manikganj", en: "Manikganj", bn: "মানিকগঞ্জ", areas: [] },
      { slug: "munshiganj", en: "Munshiganj", bn: "মুন্সীগঞ্জ", areas: [] },
      {
        slug: "narayanganj",
        en: "Narayanganj",
        bn: "নারায়ণগঞ্জ",
        areas: [{ slug: "chashara", en: "Chashara", bn: "চাষাঢ়া" }],
      },
      { slug: "narsingdi", en: "Narsingdi", bn: "নরসিংদী", areas: [] },
      { slug: "rajbari", en: "Rajbari", bn: "রাজবাড়ী", areas: [] },
      { slug: "shariatpur", en: "Shariatpur", bn: "শরীয়তপুর", areas: [] },
      { slug: "tangail", en: "Tangail", bn: "টাঙ্গাইল", areas: [] },
    ],
  },
  {
    slug: "chattogram",
    en: "Chattogram",
    bn: "চট্টগ্রাম",
    districts: [
      { slug: "bandarban", en: "Bandarban", bn: "বান্দরবান", areas: [] },
      { slug: "brahmanbaria", en: "Brahmanbaria", bn: "ব্রাহ্মণবাড়িয়া", areas: [] },
      { slug: "chandpur", en: "Chandpur", bn: "চাঁদপুর", areas: [] },
      {
        slug: "chattogram",
        en: "Chattogram",
        bn: "চট্টগ্রাম",
        areas: [
          { slug: "nasirabad", en: "Nasirabad", bn: "নাসিরাবাদ" },
          { slug: "agrabad", en: "Agrabad", bn: "আগ্রাবাদ" },
          { slug: "halishahar", en: "Halishahar", bn: "হালিশহর" },
        ],
      },
      { slug: "coxs-bazar", en: "Cox's Bazar", bn: "কক্সবাজার", areas: [] },
      { slug: "cumilla", en: "Cumilla", bn: "কুমিল্লা", areas: [] },
      { slug: "feni", en: "Feni", bn: "ফেনী", areas: [] },
      { slug: "khagrachhari", en: "Khagrachhari", bn: "খাগড়াছড়ি", areas: [] },
      { slug: "lakshmipur", en: "Lakshmipur", bn: "লক্ষ্মীপুর", areas: [] },
      { slug: "noakhali", en: "Noakhali", bn: "নোয়াখালী", areas: [] },
      { slug: "rangamati", en: "Rangamati", bn: "রাঙ্গামাটি", areas: [] },
    ],
  },
  {
    slug: "rajshahi",
    en: "Rajshahi",
    bn: "রাজশাহী",
    districts: [
      { slug: "bogura", en: "Bogura", bn: "বগুড়া", areas: [] },
      { slug: "chapainawabganj", en: "Chapainawabganj", bn: "চাঁপাইনবাবগঞ্জ", areas: [] },
      { slug: "joypurhat", en: "Joypurhat", bn: "জয়পুরহাট", areas: [] },
      { slug: "naogaon", en: "Naogaon", bn: "নওগাঁ", areas: [] },
      { slug: "natore", en: "Natore", bn: "নাটোর", areas: [] },
      { slug: "pabna", en: "Pabna", bn: "পাবনা", areas: [] },
      {
        slug: "rajshahi",
        en: "Rajshahi",
        bn: "রাজশাহী",
        areas: [{ slug: "shaheb-bazar", en: "Shaheb Bazar", bn: "সাহেব বাজার" }],
      },
      { slug: "sirajganj", en: "Sirajganj", bn: "সিরাজগঞ্জ", areas: [] },
    ],
  },
  {
    slug: "khulna",
    en: "Khulna",
    bn: "খুলনা",
    districts: [
      { slug: "bagerhat", en: "Bagerhat", bn: "বাগেরহাট", areas: [] },
      { slug: "chuadanga", en: "Chuadanga", bn: "চুয়াডাঙ্গা", areas: [] },
      { slug: "jashore", en: "Jashore", bn: "যশোর", areas: [] },
      { slug: "jhenaidah", en: "Jhenaidah", bn: "ঝিনাইদহ", areas: [] },
      {
        slug: "khulna",
        en: "Khulna",
        bn: "খুলনা",
        areas: [{ slug: "sonadanga", en: "Sonadanga", bn: "সোনাডাঙ্গা" }],
      },
      { slug: "kushtia", en: "Kushtia", bn: "কুষ্টিয়া", areas: [] },
      { slug: "magura", en: "Magura", bn: "মাগুরা", areas: [] },
      { slug: "meherpur", en: "Meherpur", bn: "মেহেরপুর", areas: [] },
      { slug: "narail", en: "Narail", bn: "নড়াইল", areas: [] },
      { slug: "satkhira", en: "Satkhira", bn: "সাতক্ষীরা", areas: [] },
    ],
  },
  {
    slug: "barishal",
    en: "Barishal",
    bn: "বরিশাল",
    districts: [
      { slug: "barguna", en: "Barguna", bn: "বরগুনা", areas: [] },
      { slug: "barishal", en: "Barishal", bn: "বরিশাল", areas: [] },
      { slug: "bhola", en: "Bhola", bn: "ভোলা", areas: [] },
      { slug: "jhalokati", en: "Jhalokati", bn: "ঝালকাঠি", areas: [] },
      { slug: "patuakhali", en: "Patuakhali", bn: "পটুয়াখালী", areas: [] },
      { slug: "pirojpur", en: "Pirojpur", bn: "পিরোজপুর", areas: [] },
    ],
  },
  {
    slug: "sylhet",
    en: "Sylhet",
    bn: "সিলেট",
    districts: [
      { slug: "habiganj", en: "Habiganj", bn: "হবিগঞ্জ", areas: [] },
      { slug: "moulvibazar", en: "Moulvibazar", bn: "মৌলভীবাজার", areas: [] },
      { slug: "sunamganj", en: "Sunamganj", bn: "সুনামগঞ্জ", areas: [] },
      {
        slug: "sylhet",
        en: "Sylhet",
        bn: "সিলেট",
        areas: [{ slug: "zindabazar", en: "Zindabazar", bn: "জিন্দাবাজার" }],
      },
    ],
  },
  {
    slug: "rangpur",
    en: "Rangpur",
    bn: "রংপুর",
    districts: [
      { slug: "dinajpur", en: "Dinajpur", bn: "দিনাজপুর", areas: [] },
      { slug: "gaibandha", en: "Gaibandha", bn: "গাইবান্ধা", areas: [] },
      { slug: "kurigram", en: "Kurigram", bn: "কুড়িগ্রাম", areas: [] },
      { slug: "lalmonirhat", en: "Lalmonirhat", bn: "লালমনিরহাট", areas: [] },
      { slug: "nilphamari", en: "Nilphamari", bn: "নীলফামারী", areas: [] },
      { slug: "panchagarh", en: "Panchagarh", bn: "পঞ্চগড়", areas: [] },
      { slug: "rangpur", en: "Rangpur", bn: "রংপুর", areas: [] },
      { slug: "thakurgaon", en: "Thakurgaon", bn: "ঠাকুরগাঁও", areas: [] },
    ],
  },
  {
    slug: "mymensingh",
    en: "Mymensingh",
    bn: "ময়মনসিংহ",
    districts: [
      { slug: "jamalpur", en: "Jamalpur", bn: "জামালপুর", areas: [] },
      { slug: "mymensingh", en: "Mymensingh", bn: "ময়মনসিংহ", areas: [] },
      { slug: "netrokona", en: "Netrokona", bn: "নেত্রকোণা", areas: [] },
      { slug: "sherpur", en: "Sherpur", bn: "শেরপুর", areas: [] },
    ],
  },
];

export const ALL_BANGLADESH_DISTRICTS: DistrictEntry[] =
  BANGLADESH_DIVISIONS.flatMap((d) => d.districts);

export const SPORT_POSITIONS_BY_SPORT: Record<
  "football" | "cricket" | "badminton",
  { key: string; en: string; bn: string }[]
> = {
  football: [
    { key: "goalkeeper", en: "Goalkeeper", bn: "গোলরক্ষক" },
    { key: "defender", en: "Defender", bn: "ডিফেন্ডার" },
    { key: "midfielder", en: "Midfielder", bn: "মিডফিল্ডার" },
    { key: "forward", en: "Forward", bn: "ফরোয়ার্ড" },
  ],
  cricket: [
    { key: "batter", en: "Batter", bn: "ব্যাটার" },
    { key: "bowler", en: "Bowler", bn: "বোলার" },
    { key: "all_rounder", en: "All-rounder", bn: "অলরাউন্ডার" },
    { key: "wicket_keeper", en: "Wicket-keeper", bn: "উইকেট-কিপার" },
  ],
  badminton: [
    { key: "singles", en: "Singles", bn: "একক" },
    { key: "doubles", en: "Doubles", bn: "দ্বৈত" },
  ],
};

export function findDivisionBySlugOrName(value: string | undefined) {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  return BANGLADESH_DIVISIONS.find(
    (d) => d.slug === normalized || d.en.toLowerCase() === normalized,
  );
}

export function findDistrictBySlugOrName(
  value: string | undefined,
  divisionNameOrSlug?: string,
) {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  const division = findDivisionBySlugOrName(divisionNameOrSlug);
  const pool = division ? division.districts : ALL_BANGLADESH_DISTRICTS;
  return pool.find(
    (d) => d.slug === normalized || d.en.toLowerCase() === normalized,
  );
}
