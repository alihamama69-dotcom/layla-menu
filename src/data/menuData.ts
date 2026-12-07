export interface MenuCategory {
  id: string;
  name: string;
  order: number;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  priceMax?: number;
  options?: string[];
  image: string;
  available: boolean;
}

export interface MenuDatabase {
  version: number;
  updatedAt: string;
  viewOnlyMode?: boolean;
  festiveChristmasMode?: boolean;
  googleMapsUrl?: string;
  googleReviewUrl?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  categories: MenuCategory[];
  items: MenuItem[];
}

export const DEFAULT_GOOGLE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=35.5214171,35.7985525&query_place_id=ChIJN9_mHACtJhURKfDjZF08V8Y';

export const DEFAULT_GOOGLE_REVIEW_URL = DEFAULT_GOOGLE_MAPS_URL;

export const DEFAULT_INSTAGRAM_URL = 'https://instagram.com/layla.cafe.lattakia';

export const DEFAULT_FACEBOOK_URL =
  'https://www.facebook.com/share/19e4Nhm6zU/?mibextid=wwXIfr';

export const DEFAULT_CATEGORIES: MenuCategory[] = [
  { id: 'cat-shisha', name: 'أراكيل', order: 1 },
  { id: 'cat-sweets', name: 'شي حلو', order: 2 },
  { id: 'cat-cold', name: 'شي بارد', order: 3 },
  { id: 'cat-hot', name: 'شي ساخن', order: 4 },
];

const IMAGES = {
  shisha: '/src/assets/images/layla_luxury_shisha_1796035759501.jpg',
  crepeWaffle: '/src/assets/images/layla_crepe_waffle_1796677453657.jpg',
  pancakes: '/src/assets/images/layla_pancakes_stack_1796677471935.jpg',
  chocolateCake: '/src/assets/images/layla_chocolate_cake_1796677453792.jpg',
  redVelvetCheese: '/src/assets/images/layla_red_velvet_cheesecake_1796677470984.jpg',
  laylaSpecialSweet: '/src/assets/images/layla_pistachio_kunafa_1796035757867.jpg',
  fruitSalad: '/src/assets/images/layla_fruit_salad_1796677454515.jpg',
  icedCoffee: '/src/assets/images/layla_iced_latte_1796035756807.jpg',
  milkshake: '/src/assets/images/layla_milkshake_1796677455151.jpg',
  mojitoFresh: '/src/assets/images/layla_mojito_fresh_1796677454782.jpg',
  freshJuice: '/src/assets/images/layla_fresh_juice_1796677471630.jpg',
  hotCoffee: '/src/assets/images/layla_arabic_coffee_1796035755828.jpg',
  hotDrinks: '/src/assets/images/layla_hot_chocolate_1796677455417.jpg',
} as const;

export const DEFAULT_ITEMS: MenuItem[] = [
  /* ------------------------------------------------------------------------
   * 1. قسم "أراكيل" (نطاق السعر: 240 - 320)
   * ---------------------------------------------------------------------- */
  {
    id: 'shisha-1',
    categoryId: 'cat-shisha',
    name: 'بولو',
    description: 'أركيلة بنكهة الليمون والنعناع المنعش بتحضير متقن وجمر طبيعي.',
    price: 240,
    priceMax: 320,
    image: IMAGES.shisha,
    available: true,
  },
  {
    id: 'shisha-2',
    categoryId: 'cat-shisha',
    name: 'لوف',
    description: 'خلطة فاكهية عطرية متوازنة لأمسية هادئة ودافئة في ليلى.',
    price: 240,
    priceMax: 320,
    image: IMAGES.shisha,
    available: true,
  },
  {
    id: 'shisha-3',
    categoryId: 'cat-shisha',
    name: 'علكة',
    description: 'نكهة العلكة المنعشة بثبات عالٍ وسحب ناعم.',
    price: 240,
    priceMax: 320,
    image: IMAGES.shisha,
    available: true,
  },
  {
    id: 'shisha-4',
    categoryId: 'cat-shisha',
    name: 'عنب',
    description: 'عنب كلاسيكي غني بنفحة باردة لطيفة.',
    price: 240,
    priceMax: 320,
    image: IMAGES.shisha,
    available: true,
  },
  {
    id: 'shisha-5',
    categoryId: 'cat-shisha',
    name: 'فاخر',
    description: 'معسل فاخر مختار بعناية بتوازن مثالي وحرارة منتظمة.',
    price: 240,
    priceMax: 320,
    image: IMAGES.shisha,
    available: true,
  },
  {
    id: 'shisha-6',
    categoryId: 'cat-shisha',
    name: 'نخله',
    description: 'أركيلة نخله الأصلية ذات الطابع الشرقي الأصيل.',
    price: 240,
    priceMax: 320,
    image: IMAGES.shisha,
    available: true,
  },
  {
    id: 'shisha-7',
    categoryId: 'cat-shisha',
    name: 'نخله إكسترا',
    description: 'تحضير مضاعف لنكهة نخله بتركيز أعلى وتدخين أطول.',
    price: 240,
    priceMax: 320,
    image: IMAGES.shisha,
    available: true,
  },
  {
    id: 'shisha-8',
    categoryId: 'cat-shisha',
    name: 'فاخر إكسترا',
    description: 'توليفة فاخر إكسترا الخاصة بتجهيز احترافي وفحم طبيعي فاخر.',
    price: 240,
    priceMax: 320,
    image: IMAGES.shisha,
    available: true,
  },

  /* ------------------------------------------------------------------------
   * 2. قسم "شي حلو"
   * ---------------------------------------------------------------------- */
  {
    id: 'sweet-1',
    categoryId: 'cat-sweets',
    name: 'كريب',
    description: 'كريب رقيق محمص على الصاج، يُحضر طازجاً مع اختيارك من الصوصات والإضافات.',
    price: 280,
    priceMax: 370,
    options: ['شوكولا', 'لوتس', 'أوريو', 'بنانا رول', 'فروت', 'ليلي'],
    image: IMAGES.crepeWaffle,
    available: true,
  },
  {
    id: 'sweet-2',
    categoryId: 'cat-sweets',
    name: 'بانكيك',
    description: 'بانكيك هش وذهبي يقدم دافئاً مع تغطية غنية حسب رغبتك.',
    price: 320,
    priceMax: 400,
    options: ['شوكولا', 'لوتس', 'فروت', 'بستاشيو', 'ميني بانكيك', 'ليلي'],
    image: IMAGES.pancakes,
    available: true,
  },
  {
    id: 'sweet-3',
    categoryId: 'cat-sweets',
    name: 'براونيز',
    description: 'قطعة براونيز غنية بالكاكاو الداكن وقوام طري مع اختيارك من الإضافات.',
    price: 320,
    priceMax: 350,
    options: ['شوكولا', 'لوتس', 'أوريو', 'آيس كريم', 'بستاشيو', 'فرو'],
    image: IMAGES.chocolateCake,
    available: true,
  },
  {
    id: 'sweet-4',
    categoryId: 'cat-sweets',
    name: 'تشيز كيك',
    description: 'تشيز كيك كريمي ناعم على قاعدة بسكويت مقرمشة بنكهات متنوعة.',
    price: 310,
    options: ['شوكولا', 'لوتس', 'أوريو', 'بستاشيو', 'فروت'],
    image: IMAGES.redVelvetCheese,
    available: true,
  },
  {
    id: 'sweet-5',
    categoryId: 'cat-sweets',
    name: 'تيراميسو',
    description: 'طبقات البسكويت المغموس بالقهوة مع كريمة الماسكاربوني والصوص المفضل لديك.',
    price: 310,
    priceMax: 330,
    options: ['شوكولا', 'لوتس', 'أوريو', 'نسكافيه', 'بستاشيو'],
    image: IMAGES.chocolateCake,
    available: true,
  },
  {
    id: 'sweet-6',
    categoryId: 'cat-sweets',
    name: 'ريد فيلفيت',
    description: 'كيك الريد فيلفيت المخملي بطبقات الكريمة البيضاء المتوازنة.',
    price: 340,
    image: IMAGES.redVelvetCheese,
    available: true,
  },
  {
    id: 'sweet-7',
    categoryId: 'cat-sweets',
    name: 'شوكلت ليلي',
    description: 'تحلية الشوكولا الخاصة بمقهى ليلى مع إضافات مميزة.',
    price: 320,
    priceMax: 410,
    options: ['أوريو', 'آيس كريم', 'فروت'],
    image: IMAGES.chocolateCake,
    available: true,
  },
  {
    id: 'sweet-8',
    categoryId: 'cat-sweets',
    name: 'وافل',
    description: 'وافل بلجيكي مقرمش من الخارج وطري من الداخل بالنكهة التي تختارها.',
    price: 380,
    priceMax: 430,
    options: ['شوكولا', 'لوتس', 'أوريو', 'فصول أربعة', 'بستاشيو', 'فروت'],
    image: IMAGES.crepeWaffle,
    available: true,
  },
  {
    id: 'sweet-9',
    categoryId: 'cat-sweets',
    name: 'ماتيلدا كيك',
    description: 'كيك الشوكولا الكلاسيكي الغني المغطى بصلصة الشوكولا أو النكهة المختارة.',
    price: 0,
    options: ['شوكولا', 'لوتس', 'بستاشيو', 'وايت'],
    image: IMAGES.chocolateCake,
    available: true,
  },
  {
    id: 'sweet-10',
    categoryId: 'cat-sweets',
    name: 'شوكو بريك',
    description: 'تحلية مقرمشة مغطاة بطبقة غنية من الشوكولا والنكهات الفاخرة.',
    price: 0,
    options: ['شوكولا', 'لوتس', 'بستاشيو', 'وايت'],
    image: IMAGES.chocolateCake,
    available: true,
  },
  {
    id: 'sweet-11',
    categoryId: 'cat-sweets',
    name: 'خاص ليلي',
    description: 'تشكيلة حلويات شرقية وسبيشل مختارة على طريقة ليلى.',
    price: 0,
    options: ['مهلبية', 'حلاوة الجبن', 'سوكسي', 'صحن فواكه سبيشل'],
    image: IMAGES.laylaSpecialSweet,
    available: true,
  },
  {
    id: 'sweet-12',
    categoryId: 'cat-sweets',
    name: 'سان سيبيستيان',
    description: 'تشيز كيك سان سيبيستيان المكرمل بقوام كريمي دافئ مع الصوص المفضل.',
    price: 330,
    options: ['شوكولا', 'لوتس', 'بستاشيو', 'أوريو'],
    image: IMAGES.chocolateCake,
    available: true,
  },
  {
    id: 'sweet-13',
    categoryId: 'cat-sweets',
    name: 'سلطة فواكي',
    description: 'تشكيلة فواكه موسمية طازجة تُقدم مع الإضافات الفاخرة حسب الطلب.',
    price: 400,
    priceMax: 450,
    options: ['نوتيلا', 'فريش', 'قشطة ومكسرات', 'كيندر', 'كيت كات', 'سنكرز', 'أوتس'],
    image: IMAGES.fruitSalad,
    available: true,
  },

  /* ------------------------------------------------------------------------
   * 3. قسم "شي بارد"
   * ---------------------------------------------------------------------- */
  {
    id: 'cold-1',
    categoryId: 'cat-cold',
    name: 'قهوة باردة',
    description: 'قهوة مختصة باردة ومنعشة محضرة بالثلج والحليب أو النكهات الغنية.',
    price: 290,
    priceMax: 310,
    options: [
      'آيس كوفي',
      'آيس كراميل',
      'آيس موكا',
      'آيس لاتيه',
      'آيس أمريكانو',
      'آيس فانيلايا',
      'آيس كوفي غولد',
    ],
    image: IMAGES.icedCoffee,
    available: true,
  },
  {
    id: 'cold-2',
    categoryId: 'cat-cold',
    name: 'فراب',
    description: 'مشروب قهوة مثلج ومخفوق بقوام كريمي بارد.',
    price: 290,
    priceMax: 370,
    options: ['كراميل', 'موكا', 'فرابتشينو'],
    image: IMAGES.icedCoffee,
    available: true,
  },
  {
    id: 'cold-3',
    categoryId: 'cat-cold',
    name: 'آيس تي',
    description: 'شاي مثلج محضر يومياً بنكهات الفواكه والأعشاب الطبيعية المنعشة.',
    price: 280,
    priceMax: 290,
    options: ['دراق', 'فريز', 'باشِن فروت', 'ليمون', 'كركدي', 'نعناع'],
    image: IMAGES.mojitoFresh,
    available: true,
  },
  {
    id: 'cold-4',
    categoryId: 'cat-cold',
    name: 'ميلك شيك',
    description: 'ميلك شيك كريمي كثيف بنكهات الشوكولا والبسكويت المفضلة لديك.',
    price: 300,
    priceMax: 430,
    options: [
      'شوكولا',
      'فريز',
      'لوتس',
      'أوريو',
      'فانيلايا',
      'سيريلاك',
      'بابل غام',
      'سنكرز',
      'كيت كات',
      'كيندر',
      'باونتي',
      'كوكيز',
      'كراميل',
    ],
    image: IMAGES.milkshake,
    available: true,
  },
  {
    id: 'cold-5',
    categoryId: 'cat-cold',
    name: 'كريزي',
    description: 'مشروب كريزي المثلج والغني بالكريمة وقطع البسكويت والصوصات.',
    price: 400,
    options: ['دريم', 'كوكيز', 'أوريو', 'براونيز', 'بابل غام', 'ليلي'],
    image: IMAGES.milkshake,
    available: true,
  },
  {
    id: 'cold-6',
    categoryId: 'cat-cold',
    name: 'كوكتيل',
    description: 'كوكتيلات طازجة وطبقات فواكه مميزة بنكهات غنية ومغذية.',
    price: 250,
    priceMax: 620,
    options: ['فواكه', 'حليب وموز', 'حليب وفريز', 'حليب ونوتيلا', 'أفوكادو', 'الملك', 'طبقات السعادة'],
    image: IMAGES.fruitSalad,
    available: true,
  },
  {
    id: 'cold-7',
    categoryId: 'cat-cold',
    name: 'طبيعي فريش',
    description: 'عصائر طبيعية 100% معصورة طازجة عند الطلب.',
    price: 240,
    priceMax: 370,
    options: ['فريز', 'برتقال', 'أناناس', 'منغا', 'توت', 'كيوي', 'ليمون', 'بولو', 'رمان'],
    image: IMAGES.freshJuice,
    available: true,
  },
  {
    id: 'cold-8',
    categoryId: 'cat-cold',
    name: 'موهيتو',
    description: 'موهيتو فوار بالليمون وأوراق النعناع الطازج مع الثلج المجروش.',
    price: 270,
    priceMax: 370,
    options: ['كلاسيك', 'بلو', 'فريز', 'رمان', 'كرز', 'فروت', 'دراق', 'نعناع', 'بلو بيري', 'كيوي'],
    image: IMAGES.mojitoFresh,
    available: true,
  },
  {
    id: 'cold-9',
    categoryId: 'cat-cold',
    name: 'مشروب طاقة',
    description: 'مشروبات طاقة ومشروبات غازية مبردة مع إمكانية إضافة النكهات.',
    price: 200,
    priceMax: 420,
    options: [
      'ريدبول',
      'فيرجين',
      'فروت',
      'بلو بيري',
      'كيوي',
      'بايسون',
      'سفن',
      'بيبسي',
      'ميرندا تفاح',
      'ميرندا برتقال',
    ],
    image: IMAGES.mojitoFresh,
    available: true,
  },

  /* ------------------------------------------------------------------------
   * 4. قسم "شي ساخن"
   * ---------------------------------------------------------------------- */
  {
    id: 'hot-1',
    categoryId: 'cat-hot',
    name: 'قهوة',
    description: 'قهوة طازجة محمصة بعناية بين القهوة العربية والإسبريسو الكلاسيكي.',
    price: 170,
    priceMax: 250,
    options: ['قهوة', 'قهوة دبل', 'اسبريسو', 'اسبريسو دبل', 'أمريكانو', 'نسكافيه', 'نسكافيه غولد', '1×3'],
    image: IMAGES.hotCoffee,
    available: true,
  },
  {
    id: 'hot-2',
    categoryId: 'cat-hot',
    name: 'قهوة بالحليب',
    description: 'مشروبات الإسبريسو الدافئة مع الحليب المبخر والرغوة الناعمة.',
    price: 170,
    priceMax: 240,
    options: ['كابتشينو', 'لاتيه وايت', 'ماكياتو', 'أفوكادو'],
    image: IMAGES.hotCoffee,
    available: true,
  },
  {
    id: 'hot-3',
    categoryId: 'cat-hot',
    name: 'مشاريب الهوت',
    description: 'مشروبات ساخنة غنية بالشوكولا الذائبة والبسكويت والفستق.',
    price: 220,
    priceMax: 260,
    options: ['هوت شوكلت', 'هوت أوريو', 'هوت لوتس', 'هوت بستاشيو'],
    image: IMAGES.hotDrinks,
    available: true,
  },
  {
    id: 'hot-4',
    categoryId: 'cat-hot',
    name: 'قهوة مُنكهة',
    description: 'لاتيه ساخن بنكهات الموكا والكراميل والفانيلا والسبانش لاتيه.',
    price: 260,
    priceMax: 300,
    options: ['موكا لاتيه', 'كراميل لاتيه', 'فانيلا لاتيه', 'سبانش لاتيه'],
    image: IMAGES.hotDrinks,
    available: true,
  },
  {
    id: 'hot-5',
    categoryId: 'cat-hot',
    name: 'مشروبات ساخنة أخرى',
    description: 'تشكيلة دافئة من الشاي والأعشاب الطبيعية المهدئة.',
    price: 130,
    priceMax: 170,
    options: ['شاي', 'شاي أخضر', 'شاي خمير', 'زهورات', 'كمون بالليمون', 'كركدي', 'زنجبيل وعسل'],
    image: IMAGES.hotDrinks,
    available: true,
  },
];

export const DEFAULT_DATABASE: MenuDatabase = {
  version: 3,
  updatedAt: '2026-12-07T14:00:00.000Z',
  viewOnlyMode: false,
  festiveChristmasMode: true,
  googleMapsUrl: DEFAULT_GOOGLE_MAPS_URL,
  googleReviewUrl: DEFAULT_GOOGLE_REVIEW_URL,
  instagramUrl: DEFAULT_INSTAGRAM_URL,
  facebookUrl: DEFAULT_FACEBOOK_URL,
  categories: DEFAULT_CATEGORIES,
  items: DEFAULT_ITEMS,
};
