/**
 * ============================================================================
 *  ليلى — مطعم وكافيه (Layla Restaurant & Cafe)
 *  منيو رقمي تفاعلي بالليرة السورية (ل.س) + سلة طلبات واتساب + لوحة تحكم (#admin)
 * ============================================================================
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Instagram,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShoppingBag,
  Star,
  Trash2,
  TrendingUp,
  Upload,
  Utensils,
  X,
} from 'lucide-react';

/* ============================================================================
 * 1. إعدادات المطعم والهوية والعملة (قابلة للتعديل بسهولة من هنا)
 * ========================================================================== */
const RESTAURANT_CONFIG = {
  brandName: 'ليلى',
  brandSubtitle: 'مطعم وكافيه',
  welcomeTagline: 'رحلة ذوق وأمسيات دافئة',

  // رابط صورة خلفية الهيدر الرئيسية (يمكن تغييره بسهولة من هنا)
  headerImageUrl: '/assets/aistudio/Gemini_Generated_Image_gfam9zgfam9zgfam_d1cbc2fe.jpg',

  // إعدادات العملة السورية والتنسيق
  currency: {
    symbol: 'ل.س',
    // اختر ',' لعرض (45,000 ل.س) أو '.' لعرض (45.000 ل.س)
    thousandsSeparator: ',' as ',' | '.',
  },

  // رقم الواتساب بصيغة دولية بدون + أو أصفار بادئة (مثال سوريا: 9639XXXXXXXX)
  whatsappNumber: '963900000000',

  // كلمة مرور لوحة التحكم (#admin)
  adminPassword: 'layla2026',

  // رابط التقييم المباشر على خرائط جوجل (استبدله برابط Place ID الخاص بالمطعم)
  googleReviewUrl: 'https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4',

  // رابط موقع المطعم على خرائط جوجل
  googleMapsUrl: 'https://maps.google.com/?q=Layla+Cafe+Restaurant',

  // روابط التواصل الاجتماعي
  socials: {
    instagram: 'https://instagram.com',
    tiktok: 'https://tiktok.com',
    phone: '+963900000000',
  },
} as const;

/* ============================================================================
- 1.ب إعدادات Supabase للتحليلات والإحصائيات
- ========================================================================== */
const SUPABASE_CONFIG = {
  url: 'https://hponoxxowzkhiycodavf.supabase.co',
  anonKey: 'sb_publishable_-D-zJYz6sJK_Kk5RC1Orbg_1TNL8NI7',
} as const;
/**
 * تعليمات إنشاء قاعدة البيانات في Supabase (SQL Editor):
 * انسخ الكود التالي وشغّله في لوحة تحكم Supabase -> SQL Editor:
 *
 * -- 1. جدول أحداث التفاعل (زيارات، مشاهدات الأصناف، نقرات جوجل، طلبات واتساب)
 * create table if not exists public.analytics_events (
 *   id uuid primary key default gen_random_uuid(),
 *   event_type text not null check (event_type in ('page_view', 'item_view', 'whatsapp_order', 'google_review_click')),
 *   item_id text,
 *   item_name text,
 *   category_id text,
 *   metadata jsonb not null default '{}'::jsonb,
 *   created_at timestamptz not null default now()
 * );
 *
 * -- 2. جدول سجل طلبات واتساب التفصيلي بالليرة السورية
 * create table if not exists public.orders_log (
 *   id uuid primary key default gen_random_uuid(),
 *   order_type text not null check (order_type in ('dine-in', 'delivery')),
 *   table_or_address text,
 *   items jsonb not null default '[]'::jsonb,
 *   total_syp numeric not null default 0,
 *   notes text,
 *   created_at timestamptz not null default now()
 * );
 *
 * -- 3. تفعيل الحماية الأساسية (RLS) والسماح بالتسجيل والقراءة عبر الواجهة
 * alter table public.analytics_events enable row level security;
 * alter table public.orders_log enable row level security;
 *
 * create policy "Allow public insert analytics_events" on public.analytics_events
 *   for insert to anon with check (true);
 * create policy "Allow public read analytics_events" on public.analytics_events
 *   for select to anon using (true);
 *
 * create policy "Allow public insert orders_log" on public.orders_log
 *   for insert to anon with check (true);
 * create policy "Allow public read orders_log" on public.orders_log
 *   for select to anon using (true);
 */
const SUPABASE_SETUP_SQL = `-- 1. جدول أحداث التفاعل
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null check (event_type in ('page_view', 'item_view', 'whatsapp_order', 'google_review_click')),
  item_id text,
  item_name text,
  category_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 2. جدول سجل طلبات واتساب
create table if not exists public.orders_log (
  id uuid primary key default gen_random_uuid(),
  order_type text not null check (order_type in ('dine-in', 'delivery')),
  table_or_address text,
  items jsonb not null default '[]'::jsonb,
  total_syp numeric not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

-- 3. تفعيل RLS والصلاحيات الأساسية
alter table public.analytics_events enable row level security;
alter table public.orders_log enable row level security;

create policy "Allow public insert analytics_events" on public.analytics_events
  for insert to anon with check (true);
create policy "Allow public read analytics_events" on public.analytics_events
  for select to anon using (true);

create policy "Allow public insert orders_log" on public.orders_log
  for insert to anon with check (true);
create policy "Allow public read orders_log" on public.orders_log
  for select to anon using (true);`;

/**
 * دالة تنسيق الأسعار بالليرة السورية (ل.س) بفواصل الآلاف تلقائياً
 * مثال: 45000 -> "45,000 ل.س"
 */
export function formatSYP(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formattedDigits = safeAmount
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, RESTAURANT_CONFIG.currency.thousandsSeparator);
  return `${formattedDigits} ${RESTAURANT_CONFIG.currency.symbol}`;
}

/* ============================================================================
 * 2. نماذج البيانات (Types)
 * ========================================================================== */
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
  image: string;
  available: boolean;
}

export interface MenuDatabase {
  version: number;
  updatedAt: string;
  categories: MenuCategory[];
  items: MenuItem[];
}

export type AnalyticsEventType =
  | 'page_view'
  | 'item_view'
  | 'whatsapp_order'
  | 'google_review_click';

export interface AnalyticsEventRecord {
  id: string;
  event_type: AnalyticsEventType;
  item_id?: string | null;
  item_name?: string | null;
  category_id?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface OrderLogItem {
  item_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface OrderLogRecord {
  id: string;
  order_type: OrderType;
  table_or_address: string;
  items: OrderLogItem[];
  total_syp: number;
  notes?: string;
  created_at: string;
}

interface CartEntry {
  item: MenuItem;
  quantity: number;
}

type OrderType = 'dine-in' | 'delivery';
type AdminTab = 'items' | 'categories' | 'analytics' | 'backup';
type AnalyticsRange = 'today' | '7d' | '30d' | 'all';

/* ============================================================================
 * 3. البيانات التجريبية الجاهزة بالليرة السورية (6 أقسام + 8 أصناف)
 * ========================================================================== */
const DEFAULT_CATEGORIES: MenuCategory[] = [
  { id: 'cat-hot', name: 'مشروبات ساخنة', order: 1 },
  { id: 'cat-cold', name: 'مشروبات باردة', order: 2 },
  { id: 'cat-breakfast', name: 'فطور ومقبلات', order: 3 },
  { id: 'cat-mains', name: 'أطباق رئيسية', order: 4 },
  { id: 'cat-desserts', name: 'حلويات', order: 5 },
  { id: 'cat-shisha', name: 'أراكيل', order: 6 },
];

const DEFAULT_ITEMS: MenuItem[] = [
  {
    id: 'item-1',
    categoryId: 'cat-hot',
    name: 'قهوة ليلى بالهيل والزعفران',
    description: 'مزيج مختص من البن المحمص مع الهيل الأخضر وخيوط الزعفران الفاخر ورغوة مخملية.',
    price: 25000,
    image: '/src/assets/images/layla_arabic_coffee_1796035755828.jpg',
    available: true,
  },
  {
    id: 'item-2',
    categoryId: 'cat-cold',
    name: 'سبانش لاتيه مثلج',
    description: 'إسبريسو مزدوج بارد ممزوج بالحليب المكثف المحلى والثلج النقي بنعومة متوازنة.',
    price: 35000,
    image: '/src/assets/images/layla_iced_latte_1796035756807.jpg',
    available: true,
  },
  {
    id: 'item-3',
    categoryId: 'cat-breakfast',
    name: 'ترويقة ليلى الشرقية',
    description: 'لبنة كريمية بزيت الزيتون البكر، منقوشة زعتر طازجة، زيتون متبل، رمان وشاي بالنعناع.',
    price: 95000,
    image: '/src/assets/images/layla_oriental_breakfast_1796035758003.jpg',
    available: true,
  },
  {
    id: 'item-4',
    categoryId: 'cat-breakfast',
    name: 'حمص باللحمة والصنوبر',
    description: 'حمص ناعم بالطحينة الفاخرة مغطى بشرائح لحم متبلة بالسمن العربي والصنوبر المحمص.',
    price: 65000,
    image: '',
    available: true,
  },
  {
    id: 'item-5',
    categoryId: 'cat-mains',
    name: 'ريش غنم مشوية على الفحم',
    description: 'أضلاع غنم طرية متبلة بالأعشاب ودبس الرمان، تُقدم مع بطاطس مشوية وإكليل الجبل.',
    price: 185000,
    image: '/src/assets/images/layla_grilled_lamb_chops_1796035756656.jpg',
    available: true,
  },
  {
    id: 'item-6',
    categoryId: 'cat-mains',
    name: 'فوتوتشيني ألفريدو بالدجاج والكمأة',
    description: 'مكرونة طازجة بصلصة الكريمة والبارميزان الغنية مع شرائح الدجاج المشوي وزيت الكمأة.',
    price: 125000,
    image: '',
    available: true,
  },
  {
    id: 'item-7',
    categoryId: 'cat-desserts',
    name: 'كنافة ليلى بالقشطة والفستق',
    description: 'كنافة ذهبية مقرمشة محشوة بالقشطة الطازجة ومزينة بالفستق الحلبي وبتلات الورد.',
    price: 70000,
    image: '/src/assets/images/layla_pistachio_kunafa_1796035757867.jpg',
    available: true,
  },
  {
    id: 'item-8',
    categoryId: 'cat-shisha',
    name: 'أركيلة ليلى الخاصة',
    description: 'تحضير احترافي بأجود النكهات (تفاحتين فاخرتين أو عنب بالنعناع) مع جمر طبيعي.',
    price: 60000,
    image: '/src/assets/images/layla_luxury_shisha_1796035759501.jpg',
    available: true,
  },
];

const DEFAULT_DATABASE: MenuDatabase = {
  version: 2,
  updatedAt: new Date().toISOString(),
  categories: DEFAULT_CATEGORIES,
  items: DEFAULT_ITEMS,
};

/* ============================================================================
 * 4. طبقة التخزين والمستودع (Repository Pattern — جاهزة للربط مع Supabase / Firebase)
 * ========================================================================== */
const STORAGE_KEY = 'layla_menu_database_syp_v2';

export interface MenuRepository {
  load(): MenuDatabase;
  save(db: MenuDatabase): void;
  reset(): MenuDatabase;
  validateBackup(raw: unknown): MenuDatabase | null;
}

class LocalStorageMenuRepository implements MenuRepository {
  load(): MenuDatabase {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return this.cloneDefault();
      const parsed = JSON.parse(raw);
      const valid = this.validateBackup(parsed);
      return valid ?? this.cloneDefault();
    } catch {
      return this.cloneDefault();
    }
  }

  save(db: MenuDatabase): void {
    const payload: MenuDatabase = {
      ...db,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  reset(): MenuDatabase {
    const fresh = this.cloneDefault();
    this.save(fresh);
    return fresh;
  }

  validateBackup(raw: unknown): MenuDatabase | null {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    if (!Array.isArray(obj.categories) || !Array.isArray(obj.items)) return null;

    const categories: MenuCategory[] = obj.categories
      .filter(
        (c): c is MenuCategory =>
          Boolean(c) &&
          typeof (c as MenuCategory).id === 'string' &&
          typeof (c as MenuCategory).name === 'string' &&
          typeof (c as MenuCategory).order === 'number',
      )
      .sort((a, b) => a.order - b.order);

    if (categories.length === 0) return null;

    const items: MenuItem[] = obj.items
      .filter(
        (it): it is MenuItem =>
          Boolean(it) &&
          typeof (it as MenuItem).id === 'string' &&
          typeof (it as MenuItem).categoryId === 'string' &&
          typeof (it as MenuItem).name === 'string' &&
          typeof (it as MenuItem).price === 'number',
      )
      .map((it) => ({
        id: it.id,
        categoryId: it.categoryId,
        name: it.name,
        description: typeof it.description === 'string' ? it.description : '',
        price: Number(it.price) || 0,
        image: typeof it.image === 'string' ? it.image : '',
        available: typeof it.available === 'boolean' ? it.available : true,
      }));

    return {
      version: 2,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
      categories,
      items,
    };
  }

  private cloneDefault(): MenuDatabase {
    return {
      version: DEFAULT_DATABASE.version,
      updatedAt: new Date().toISOString(),
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      items: DEFAULT_ITEMS.map((i) => ({ ...i })),
    };
  }
}

const menuRepository: MenuRepository = new LocalStorageMenuRepository();

/* ============================================================================
 * 4.ب خدمة التحليلات والإحصائيات (Supabase REST + وضع محلي احتياطي Demo/Local)
 * ========================================================================== */
const LOCAL_EVENTS_KEY = 'layla_analytics_events_v1';
const LOCAL_ORDERS_KEY = 'layla_orders_log_v1';

function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_CONFIG.url.trim() && SUPABASE_CONFIG.anonKey.trim());
}

function createDemoAnalyticsSeed(): {
  events: AnalyticsEventRecord[];
  orders: OrderLogRecord[];
} {
  const now = Date.now();
  const hourMs = 3600 * 1000;
  const dayMs = 24 * hourMs;

  const atOffset = (daysAgo: number, hour24: number, minute = 15): string => {
    const d = new Date(now - daysAgo * dayMs);
    d.setHours(hour24, minute, 0, 0);
    return d.toISOString();
  };

  const sampleOrders: OrderLogRecord[] = [
    {
      id: 'ord-demo-1',
      order_type: 'dine-in',
      table_or_address: 'طاولة 4',
      items: [
        { item_id: 'item-1', name: 'قهوة ليلى بالهيل والزعفران', quantity: 2, unit_price: 25000, line_total: 50000 },
        { item_id: 'item-7', name: 'كنافة ليلى بالقشطة والفستق', quantity: 1, unit_price: 70000, line_total: 70000 },
      ],
      total_syp: 120000,
      notes: 'القهوة وسط',
      created_at: atOffset(0, 20, 35),
    },
    {
      id: 'ord-demo-2',
      order_type: 'dine-in',
      table_or_address: 'طاولة 9',
      items: [
        { item_id: 'item-5', name: 'ريش غنم مشوية على الفحم', quantity: 2, unit_price: 185000, line_total: 370000 },
        { item_id: 'item-8', name: 'أركيلة ليلى الخاصة', quantity: 1, unit_price: 60000, line_total: 60000 },
      ],
      total_syp: 430000,
      created_at: atOffset(0, 21, 15),
    },
    {
      id: 'ord-demo-3',
      order_type: 'delivery',
      table_or_address: 'المزة — شارع الفيلات',
      items: [
        { item_id: 'item-2', name: 'سبانش لاتيه مثلج', quantity: 3, unit_price: 35000, line_total: 105000 },
        { item_id: 'item-7', name: 'كنافة ليلى بالقشطة والفستق', quantity: 2, unit_price: 70000, line_total: 140000 },
      ],
      total_syp: 245000,
      created_at: atOffset(1, 18, 40),
    },
    {
      id: 'ord-demo-4',
      order_type: 'dine-in',
      table_or_address: 'طاولة 2',
      items: [
        { item_id: 'item-3', name: 'ترويقة ليلى الشرقية', quantity: 2, unit_price: 95000, line_total: 190000 },
        { item_id: 'item-1', name: 'قهوة ليلى بالهيل والزعفران', quantity: 2, unit_price: 25000, line_total: 50000 },
      ],
      total_syp: 240000,
      created_at: atOffset(2, 11, 20),
    },
    {
      id: 'ord-demo-5',
      order_type: 'dine-in',
      table_or_address: 'طاولة 11',
      items: [
        { item_id: 'item-6', name: 'فوتوتشيني ألفريدو بالدجاج والكمأة', quantity: 2, unit_price: 125000, line_total: 250000 },
        { item_id: 'item-2', name: 'سبانش لاتيه مثلج', quantity: 2, unit_price: 35000, line_total: 70000 },
      ],
      total_syp: 320000,
      created_at: atOffset(4, 22, 10),
    },
    {
      id: 'ord-demo-6',
      order_type: 'delivery',
      table_or_address: 'أبو رمانة — قرب الحديقة',
      items: [
        { item_id: 'item-4', name: 'حمص باللحمة والصنوبر', quantity: 2, unit_price: 65000, line_total: 130000 },
        { item_id: 'item-5', name: 'ريش غنم مشوية على الفحم', quantity: 1, unit_price: 185000, line_total: 185000 },
      ],
      total_syp: 315000,
      created_at: atOffset(10, 19, 50),
    },
  ];

  const sampleEvents: AnalyticsEventRecord[] = [];
  const visitHours = [10, 11, 12, 15, 17, 18, 19, 20, 20, 21, 21, 22, 22, 23];
  for (let d = 0; d < 12; d++) {
    const count = d === 0 ? 8 : 4;
    for (let i = 0; i < count; i++) {
      const hr = visitHours[(d * 3 + i) % visitHours.length];
      sampleEvents.push({
        id: `ev-pv-${d}-${i}`,
        event_type: 'page_view',
        created_at: atOffset(d, hr, (i * 11) % 55),
      });
    }
  }

  const itemViewsConfig: Array<{ item: MenuItem; views: number }> = [
    { item: DEFAULT_ITEMS[0], views: 18 },
    { item: DEFAULT_ITEMS[4], views: 16 },
    { item: DEFAULT_ITEMS[6], views: 15 },
    { item: DEFAULT_ITEMS[1], views: 14 },
    { item: DEFAULT_ITEMS[2], views: 11 },
    { item: DEFAULT_ITEMS[7], views: 13 },
    { item: DEFAULT_ITEMS[5], views: 9 },
    { item: DEFAULT_ITEMS[3], views: 7 },
  ];

  itemViewsConfig.forEach(({ item, views }, idx) => {
    for (let v = 0; v < views; v++) {
      const hr = visitHours[(idx + v) % visitHours.length];
      sampleEvents.push({
        id: `ev-iv-${item.id}-${v}`,
        event_type: 'item_view',
        item_id: item.id,
        item_name: item.name,
        category_id: item.categoryId,
        created_at: atOffset(v % 10, hr, (v * 7) % 55),
      });
    }
  });

  sampleOrders.forEach((ord) => {
    sampleEvents.push({
      id: `ev-wo-${ord.id}`,
      event_type: 'whatsapp_order',
      metadata: { total_syp: ord.total_syp, order_type: ord.order_type },
      created_at: ord.created_at,
    });
  });

  for (let g = 0; g < 6; g++) {
    sampleEvents.push({
      id: `ev-gr-${g}`,
      event_type: 'google_review_click',
      created_at: atOffset(g * 2, 20 + (g % 3), 10),
    });
  }

  return { events: sampleEvents, orders: sampleOrders };
}

function readLocalEvents(): AnalyticsEventRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) {
      const seed = createDemoAnalyticsSeed();
      localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(seed.events));
      if (!localStorage.getItem(LOCAL_ORDERS_KEY)) {
        localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(seed.orders));
      }
      return seed.events;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readLocalOrders(): OrderLogRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    if (!raw) {
      const seed = createDemoAnalyticsSeed();
      localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(seed.orders));
      if (!localStorage.getItem(LOCAL_EVENTS_KEY)) {
        localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(seed.events));
      }
      return seed.orders;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function appendLocalEvent(record: AnalyticsEventRecord): void {
  try {
    const current = readLocalEvents();
    const updated = [record, ...current].slice(0, 2500);
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function appendLocalOrder(record: OrderLogRecord): void {
  try {
    const current = readLocalOrders();
    const updated = [record, ...current].slice(0, 1000);
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function getSupabaseHeaders(extra?: Record<string, string>): Record<string, string> {
  const key = SUPABASE_CONFIG.anonKey.trim();
  const headers: Record<string, string> = {
    apikey: key,
    ...(extra ?? {}),
  };
  // Legacy JWT anon keys (eyJ...) also use Authorization Bearer; new sb_publishable_ keys use apikey only
  if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function supabaseInsert(table: string, payload: Record<string, unknown>): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const baseUrl = SUPABASE_CONFIG.url.replace(/\/+$/, '');
  try {
    const res = await fetch(`${baseUrl}/rest/v1/${table}`, {
      method: 'POST',
      keepalive: true,
      headers: getSupabaseHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      }),
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function supabaseSelect<T>(table: string, query: string): Promise<T[] | null> {
  if (!isSupabaseConfigured()) return null;
  const baseUrl = SUPABASE_CONFIG.url.replace(/\/+$/, '');
  try {
    const res = await fetch(`${baseUrl}/rest/v1/${table}?${query}`, {
      method: 'GET',
      headers: getSupabaseHeaders(),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? (data as T[]) : null;
  } catch {
    return null;
  }
}

const analyticsService = {
  trackEvent(
    eventType: AnalyticsEventType,
    data?: {
      itemId?: string;
      itemName?: string;
      categoryId?: string;
      metadata?: Record<string, unknown>;
    },
  ): void {
    const nowIso = new Date().toISOString();
    const localRecord: AnalyticsEventRecord = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      event_type: eventType,
      item_id: data?.itemId ?? null,
      item_name: data?.itemName ?? null,
      category_id: data?.categoryId ?? null,
      metadata: data?.metadata ?? {},
      created_at: nowIso,
    };

    appendLocalEvent(localRecord);

    if (isSupabaseConfigured()) {
      void supabaseInsert('analytics_events', {
        event_type: eventType,
        item_id: data?.itemId ?? null,
        item_name: data?.itemName ?? null,
        category_id: data?.categoryId ?? null,
        metadata: data?.metadata ?? {},
        created_at: nowIso,
      });
    }
  },

  trackOrder(params: {
    entries: CartEntry[];
    totalSyp: number;
    orderType: OrderType;
    tableOrAddress: string;
    notes: string;
  }): void {
    const nowIso = new Date().toISOString();
    const orderItems: OrderLogItem[] = params.entries.map(({ item, quantity }) => ({
      item_id: item.id,
      name: item.name,
      quantity,
      unit_price: item.price,
      line_total: item.price * quantity,
    }));

    const localOrder: OrderLogRecord = {
      id: `ord-${Date.now()}`,
      order_type: params.orderType,
      table_or_address: params.tableOrAddress || 'غير محدد',
      items: orderItems,
      total_syp: params.totalSyp,
      notes: params.notes,
      created_at: nowIso,
    };

    appendLocalOrder(localOrder);

    this.trackEvent('whatsapp_order', {
      metadata: {
        total_syp: params.totalSyp,
        order_type: params.orderType,
        items_count: orderItems.reduce((s, x) => s + x.quantity, 0),
      },
    });

    if (isSupabaseConfigured()) {
      void supabaseInsert('orders_log', {
        order_type: params.orderType,
        table_or_address: params.tableOrAddress || 'غير محدد',
        items: orderItems,
        total_syp: params.totalSyp,
        notes: params.notes || null,
        created_at: nowIso,
      });
    }
  },

  async fetchDashboardData(): Promise<{
    source: 'supabase' | 'local';
    events: AnalyticsEventRecord[];
    orders: OrderLogRecord[];
  }> {
    if (isSupabaseConfigured()) {
      const [remoteEvents, remoteOrders] = await Promise.all([
        supabaseSelect<AnalyticsEventRecord>(
          'analytics_events',
          'select=*&order=created_at.desc&limit=2000',
        ),
        supabaseSelect<OrderLogRecord>('orders_log', 'select=*&order=created_at.desc&limit=1000'),
      ]);

      if (remoteEvents !== null && remoteOrders !== null) {
        return {
          source: 'supabase',
          events: remoteEvents,
          orders: remoteOrders,
        };
      }
    }

    return {
      source: 'local',
      events: readLocalEvents(),
      orders: readLocalOrders(),
    };
  },
};

/* ============================================================================
 * 5. أدوات مساعدة (ضغط الصور من الجوال + بناء رسالة واتساب المرتبة بالليرة السورية)
 * ========================================================================== */
async function compressImageFile(file: File, maxWidth = 800, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('صيغة الصورة غير مدعومة'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function buildWhatsAppMessage(params: {
  entries: CartEntry[];
  total: number;
  orderType: OrderType;
  tableNumber: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  notes: string;
}): string {
  const lines: string[] = [
    `*طلب جديد — ${RESTAURANT_CONFIG.brandSubtitle} ${RESTAURANT_CONFIG.brandName}*`,
    '--------------------------------',
  ];

  if (params.orderType === 'dine-in') {
    lines.push(`*نوع الطلب:* داخلي (في المطعم)`);
    lines.push(`*رقم الطاولة:* ${params.tableNumber.trim() || 'غير محدد'}`);
  } else {
    lines.push(`*نوع الطلب:* توصيل`);
    if (params.customerName.trim()) lines.push(`*الاسم:* ${params.customerName.trim()}`);
    if (params.customerPhone.trim()) lines.push(`*رقم الهاتف:* ${params.customerPhone.trim()}`);
    lines.push(`*العنوان:* ${params.deliveryAddress.trim() || 'غير محدد'}`);
  }

  lines.push('--------------------------------');
  lines.push('*قائمة الأصناف:*');

  params.entries.forEach(({ item, quantity }, idx) => {
    lines.push(
      `${idx + 1}. ${item.name} × ${quantity} (${formatSYP(item.price)} للواحدة) = *${formatSYP(
        item.price * quantity,
      )}*`,
    );
  });

  lines.push('--------------------------------');
  lines.push(`*المجموع النهائي:* *${formatSYP(params.total)}*`);

  if (params.notes.trim()) {
    lines.push(`*ملاحظات الطلب:* ${params.notes.trim()}`);
  }

  return lines.join('\n');
}

/* ============================================================================
 * 6. بديل بصري لأصناف المنيو بدون صورة (Fallback)
 * ========================================================================== */
function ItemArtworkFallback({
  name,
  categoryName,
}: {
  name: string;
  categoryName: string;
}) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[#1B3B30] via-[#132A22] to-[#0D1E18] flex flex-col items-center justify-center p-5 text-center select-none">
      <svg
        aria-hidden="true"
        viewBox="0 0 240 180"
        className="absolute inset-0 h-full w-full opacity-25 pointer-events-none"
        fill="none"
      >
        <path
          d="M36 176 V92 C36 42 76 14 120 14 C164 14 204 42 204 92 V176"
          stroke="#F4C430"
          strokeWidth="1.2"
        />
        <path
          d="M52 176 V96 C52 56 82 32 120 32 C158 32 188 56 188 96 V176"
          stroke="#F4C430"
          strokeWidth="0.7"
          strokeDasharray="3 4"
        />
        <circle cx="120" cy="48" r="3" fill="#F4C430" />
      </svg>

      <div className="relative z-10 flex flex-col items-center gap-2">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#F4C430]/35 bg-[#132A22]/80 text-[#FFD147]">
          <Utensils className="h-5 w-5" />
        </div>
        <span className="font-display-arabic text-lg font-bold text-[#FFD147] leading-snug max-w-[14rem] line-clamp-1">
          {name}
        </span>
        <span className="text-xs text-[#B8C4BE] tracking-wide">{categoryName}</span>
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. بطاقة الصنف للزبون (Menu Item Card)
 * ========================================================================== */
function MenuItemCard({
  item,
  categoryName,
  quantity,
  onAdd,
  onDecrease,
  onOpenDetails,
  onOpenCart,
}: {
  item: MenuItem;
  categoryName: string;
  quantity: number;
  onAdd: (item: MenuItem) => void;
  onDecrease: (itemId: string) => void;
  onOpenDetails: (item: MenuItem) => void;
  onOpenCart: () => void;
}) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [item.image]);

  const hasValidImage = Boolean(item.image?.trim()) && !imageError;

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border transition-all duration-200 ${
        item.available
          ? 'bg-[#1B3B30] border-[#F4C430]/18 hover:border-[#F4C430]/40 hover:-translate-y-0.5'
          : 'bg-[#173228]/80 border-[#F5F2EB]/10 opacity-75'
      }`}
    >
      {/* Media Area (4:3) - Tap to view item details */}
      <button
        type="button"
        onClick={() => onOpenDetails(item)}
        aria-label={`عرض تفاصيل ${item.name}`}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#10241D] text-right cursor-pointer"
      >
        {hasValidImage ? (
          <img
            src={item.image}
            alt={item.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImageError(true)}
            className={`h-full w-full object-cover transition-transform duration-300 ${
              item.available ? 'group-hover:scale-[1.03]' : 'grayscale-[45%]'
            }`}
          />
        ) : (
          <ItemArtworkFallback name={item.name} categoryName={categoryName} />
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#1B3B30]/90 via-[#1B3B30]/30 to-transparent"
        />

        {!item.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0C1D17]/65 backdrop-blur-[2px]">
            <span className="border border-[#F4C430]/40 bg-[#132A22]/95 px-4 py-1.5 rounded-lg text-sm font-semibold text-[#FFD147]">
              غير متوفر حالياً
            </span>
          </div>
        )}
      </button>

      {/* Content Area */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#B8C4BE]">
            <span>{categoryName}</span>
            {!item.available && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#FFD147]">غير متوفر</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenDetails(item)}
            className="text-right text-lg font-bold text-[#F5F2EB] hover:text-[#FFD147] leading-snug transition-colors cursor-pointer"
          >
            {item.name}
          </button>

          {item.description && (
            <p className="text-sm text-[#D2CEC3] leading-relaxed line-clamp-2">
              {item.description}
            </p>
          )}
        </div>

        {/* Price in SYP & Action Footer */}
        <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#F4C430]/12">
          <div className="text-lg font-extrabold text-[#FFD147] tabular-nums whitespace-nowrap">
            {formatSYP(item.price)}
          </div>

          {!item.available ? (
            <button
              type="button"
              disabled
              className="min-h-[44px] px-4 rounded-xl bg-[#132A22] text-[#8E9E97] text-sm font-medium cursor-not-allowed whitespace-nowrap shrink-0"
            >
              غير متاح
            </button>
          ) : quantity === 0 ? (
            <button
              type="button"
              onClick={() => onAdd(item)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] active:scale-[0.98] text-[#132A22] text-sm font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>إضافة للسلة</span>
            </button>
          ) : (
            <div className="flex items-center gap-1 rounded-xl bg-[#132A22] p-1 border border-[#F4C430]/35">
              <button
                type="button"
                aria-label={`زيادة كمية ${item.name}`}
                onClick={() => onAdd(item)}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
              </button>
              <span className="min-w-[2rem] text-center text-sm font-bold text-[#FFD147] tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                aria-label={`إنقاص كمية ${item.name}`}
                onClick={() => onDecrease(item.id)}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1B3B30] hover:bg-[#244D3F] text-[#F5F2EB] transition-colors cursor-pointer"
              >
                <Minus className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>
          )}
        </div>

        {item.available && quantity > 0 && (
          <button
            type="button"
            onClick={onOpenCart}
            className="w-full min-h-[42px] rounded-xl border border-[#F4C430]/55 bg-[#132A22] hover:bg-[#17362B] active:scale-[0.99] text-[#FFD147] text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>إتمام الطلب الآن</span>
          </button>
        )}
      </div>
    </article>
  );
}

/* ============================================================================
 * 8. نافذة سلة الطلبات وزر الإرسال النهائي عبر واتساب
 * ========================================================================== */
function CartDrawer({
  isOpen,
  onClose,
  entries,
  total,
  onAdd,
  onDecrease,
  onRemove,
  onClearCart,
  onNotify,
}: {
  isOpen: boolean;
  onClose: () => void;
  entries: CartEntry[];
  total: number;
  onAdd: (item: MenuItem) => void;
  onDecrease: (itemId: string) => void;
  onRemove: (itemId: string) => void;
  onClearCart: () => void;
  onNotify: (msg: string) => void;
}) {
  const [orderType, setOrderType] = useState<OrderType>('dine-in');
  const [tableNumber, setTableNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const message = buildWhatsAppMessage({
    entries,
    total,
    orderType,
    tableNumber,
    customerName,
    customerPhone,
    deliveryAddress,
    notes,
  });

  const whatsappHref = `https://wa.me/${RESTAURANT_CONFIG.whatsappNumber}?text=${encodeURIComponent(
    message,
  )}`;

  const isMissingLocation =
    orderType === 'dine-in' ? !tableNumber.trim() : !deliveryAddress.trim();

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      onNotify('تم نسخ نص الطلب بالليرة السورية');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('يرجى الضغط على زر إرسال الطلب عبر واتساب');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="سلة الطلبات"
    >
      <button
        type="button"
        aria-label="إغلاق السلة"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 flex max-h-[92dvh] w-full sm:max-w-lg flex-col rounded-t-3xl sm:rounded-3xl border border-[#F4C430]/30 bg-[#132A22] shadow-2xl overflow-hidden">
        {/* Mobile drag handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="h-1.5 w-10 rounded-full bg-[#F4C430]/35" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#F4C430]/15">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#FFD147]" />
            <h2 className="text-lg font-bold text-[#F5F2EB]">سلة طلباتك</h2>
          </div>

          <div className="flex items-center gap-2">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="min-h-[40px] px-3 text-xs font-medium text-[#D2CEC3] hover:text-[#FFD147] transition-colors cursor-pointer"
              >
                تفريغ السلة
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B3B30] text-[#F5F2EB] hover:bg-[#244D3F] transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {entries.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <ShoppingBag className="h-10 w-10 mx-auto text-[#F4C430]/50" />
              <p className="text-base font-bold text-[#F5F2EB]">سلتك فارغة حالياً</p>
              <p className="text-sm text-[#B8C4BE]">أضف ما تشتهيه من قائمة ليلى لتظهر هنا.</p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-[#F4C430]/12 rounded-2xl border border-[#F4C430]/18 bg-[#1B3B30]/75">
                {entries.map(({ item, quantity }) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-bold text-[#F5F2EB] truncate">{item.name}</p>
                      <p className="text-xs font-bold text-[#FFD147] tabular-nums">
                        {formatSYP(item.price * quantity)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAdd(item)}
                        aria-label={`زيادة ${item.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F4C430] text-[#132A22] hover:bg-[#FFD147] cursor-pointer"
                      >
                        <Plus className="h-4 w-4 stroke-[2.5]" />
                      </button>
                      <span className="w-7 text-center text-sm font-bold text-[#F5F2EB] tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDecrease(item.id)}
                        aria-label={`إنقاص ${item.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#132A22] text-[#F5F2EB] hover:bg-[#244D3F] cursor-pointer"
                      >
                        <Minus className="h-4 w-4 stroke-[2.5]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        aria-label={`حذف ${item.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#B8C4BE] hover:text-red-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Order Type: داخلي / توصيل */}
              <div className="space-y-3">
                <label className="block text-sm font-bold text-[#F5F2EB]">نوع الطلب</label>
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#1B3B30] p-1 border border-[#F4C430]/18">
                  <button
                    type="button"
                    onClick={() => setOrderType('dine-in')}
                    className={`min-h-[44px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                      orderType === 'dine-in'
                        ? 'bg-[#F4C430] text-[#132A22]'
                        : 'text-[#D2CEC3] hover:text-[#F5F2EB]'
                    }`}
                  >
                    داخلي (رقم الطاولة)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderType('delivery')}
                    className={`min-h-[44px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                      orderType === 'delivery'
                        ? 'bg-[#F4C430] text-[#132A22]'
                        : 'text-[#D2CEC3] hover:text-[#F5F2EB]'
                    }`}
                  >
                    توصيل
                  </button>
                </div>

                {orderType === 'dine-in' ? (
                  <div>
                    <label
                      htmlFor="table-number"
                      className="block text-xs font-medium text-[#D2CEC3] mb-1.5"
                    >
                      رقم الطاولة *
                    </label>
                    <input
                      id="table-number"
                      type="text"
                      inputMode="numeric"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder="مثال: 7 أو التراس الخارجي"
                      className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#1B3B30] px-4 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#8E9E97] focus:border-[#FFD147] focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="cust-name"
                          className="block text-xs font-medium text-[#D2CEC3] mb-1"
                        >
                          الاسم
                        </label>
                        <input
                          id="cust-name"
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="الاسم الكريم"
                          className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#1B3B30] px-3.5 py-2 text-sm text-[#F5F2EB] placeholder:text-[#8E9E97] focus:border-[#FFD147] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="cust-phone"
                          className="block text-xs font-medium text-[#D2CEC3] mb-1"
                        >
                          رقم الهاتف
                        </label>
                        <input
                          id="cust-phone"
                          type="tel"
                          dir="ltr"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="09XXXXXXXX"
                          className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#1B3B30] px-3.5 py-2 text-sm text-right text-[#F5F2EB] placeholder:text-[#8E9E97] focus:border-[#FFD147] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="cust-address"
                        className="block text-xs font-medium text-[#D2CEC3] mb-1"
                      >
                        عنوان التوصيل *
                      </label>
                      <input
                        id="cust-address"
                        type="text"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="المنطقة، الشارع، البناء أو أقرب معلم"
                        className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#1B3B30] px-3.5 py-2 text-sm text-[#F5F2EB] placeholder:text-[#8E9E97] focus:border-[#FFD147] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="order-notes"
                    className="block text-xs font-medium text-[#D2CEC3] mb-1.5"
                  >
                    ملاحظات الطلب (اختياري)
                  </label>
                  <input
                    id="order-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="مثال: قهوة وسط، بدون بصل، زيادة ثلج..."
                    className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#1B3B30] px-4 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#8E9E97] focus:border-[#FFD147] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Fixed Bottom Final WhatsApp Order CTA */}
        {entries.length > 0 && (
          <div className="border-t border-[#F4C430]/25 bg-[#0E2019] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5 space-y-3">
            <div className="flex items-center justify-between text-base font-bold">
              <span className="text-[#D2CEC3]">المجموع النهائي</span>
              <span className="text-xl font-extrabold text-[#FFD147] tabular-nums">
                {formatSYP(total)}
              </span>
            </div>

            {isMissingLocation && (
              <p className="text-xs text-[#FFD147]/90">
                {orderType === 'dine-in'
                  ? 'يرجى كتابة رقم الطاولة لإرسال الطلب النهائي.'
                  : 'يرجى كتابة عنوان التوصيل لإرسال الطلب النهائي.'}
              </p>
            )}

            <div className="flex items-center gap-2">
              <a
                href={isMissingLocation ? undefined : whatsappHref}
                target={isMissingLocation ? undefined : '_blank'}
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (isMissingLocation) {
                    e.preventDefault();
                    onNotify(
                      orderType === 'dine-in'
                        ? 'يرجى إدخال رقم الطاولة أولاً'
                        : 'يرجى إدخال عنوان التوصيل أولاً',
                    );
                    return;
                  }
                  analyticsService.trackOrder({
                    entries,
                    totalSyp: total,
                    orderType,
                    tableOrAddress:
                      orderType === 'dine-in' ? tableNumber.trim() : deliveryAddress.trim(),
                    notes: notes.trim(),
                  });
                }}
                className={`flex-1 min-h-[50px] px-4 rounded-xl text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 transition-all shadow-lg ${
                  isMissingLocation
                    ? 'bg-[#F4C430]/40 text-[#132A22]/80 cursor-not-allowed'
                    : 'bg-[#F4C430] hover:bg-[#FFD147] active:scale-[0.99] text-[#132A22] shadow-[#F4C430]/20'
                }`}
              >
                <MessageCircle className="h-5 w-5" />
                <span>إرسال الطلب النهائي عبر واتساب</span>
              </a>

              <button
                type="button"
                onClick={handleCopyMessage}
                aria-label="نسخ نص الطلب"
                title="نسخ نص الطلب"
                className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-xl border border-[#F4C430]/35 bg-[#1B3B30] text-[#FFD147] hover:bg-[#244D3F] transition-colors cursor-pointer"
              >
                {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 8.ب نافذة تفاصيل الصنف (تسجل item_view عند الفتح)
 * ========================================================================== */
function ItemDetailModal({
  item,
  categoryName,
  quantity,
  cartCount,
  cartTotal,
  onClose,
  onAdd,
  onDecrease,
  onOpenCart,
}: {
  item: MenuItem | null;
  categoryName: string;
  quantity: number;
  cartCount: number;
  cartTotal: number;
  onClose: () => void;
  onAdd: (item: MenuItem) => void;
  onDecrease: (itemId: string) => void;
  onOpenCart: () => void;
}) {
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [item?.id]);

  if (!item) return null;

  const hasValidImage = Boolean(item.image?.trim()) && !imgErr;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
    >
      <button
        type="button"
        aria-label="إغلاق التفاصيل"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#F4C430]/30 bg-[#132A22] overflow-hidden shadow-2xl">
        <div className="relative aspect-[4/3] w-full bg-[#10241D]">
          {hasValidImage ? (
            <img
              src={item.image}
              alt={item.name}
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <ItemArtworkFallback name={item.name} categoryName={categoryName} />
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="absolute top-3 left-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#132A22]/85 border border-[#F4C430]/35 text-[#F5F2EB] hover:text-[#FFD147] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs text-[#B8C4BE]">{categoryName}</p>
            <h3 className="text-xl font-bold text-[#F5F2EB]">{item.name}</h3>
            {item.description && (
              <p className="text-sm text-[#D2CEC3] leading-relaxed">{item.description}</p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F4C430]/15">
            <span className="text-xl font-extrabold text-[#FFD147] tabular-nums">
              {formatSYP(item.price)}
            </span>

            {!item.available ? (
              <span className="px-4 py-2 rounded-xl bg-[#1B3B30] text-xs font-bold text-[#FFD147]">
                غير متوفر حالياً
              </span>
            ) : quantity === 0 ? (
              <button
                type="button"
                onClick={() => onAdd(item)}
                className="min-h-[46px] px-5 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] text-sm font-bold flex items-center gap-2 cursor-pointer"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>إضافة للسلة</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-xl bg-[#1B3B30] p-1 border border-[#F4C430]/35">
                <button
                  type="button"
                  onClick={() => onAdd(item)}
                  aria-label="زيادة"
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F4C430] text-[#132A22] cursor-pointer"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                </button>
                <span className="min-w-[2rem] text-center text-sm font-bold text-[#FFD147] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onDecrease(item.id)}
                  aria-label="إنقاص"
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#132A22] text-[#F5F2EB] cursor-pointer"
                >
                  <Minus className="h-4 w-4 stroke-[2.5]" />
                </button>
              </div>
            )}
          </div>

          {cartCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCart();
              }}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] active:scale-[0.99] text-[#132A22] text-sm font-extrabold flex items-center justify-between gap-3 shadow-lg transition-all cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4" />
                <span>إتمام الطلب الآن ({cartCount})</span>
              </span>
              <span className="tabular-nums">{formatSYP(cartTotal)}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 8.ج تبويب التحليلات والإحصائيات داخل لوحة التحكم (#admin)
 * ========================================================================== */
function AnalyticsDashboardTab({
  items,
  onNotify,
}: {
  items: MenuItem[];
  onNotify: (msg: string) => void;
}) {
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<'supabase' | 'local'>('local');
  const [events, setEvents] = useState<AnalyticsEventRecord[]>([]);
  const [orders, setOrders] = useState<OrderLogRecord[]>([]);
  const [showSqlBox, setShowSqlBox] = useState(false);

  const loadAnalytics = async () => {
    setLoading(true);
    const result = await analyticsService.fetchDashboardData();
    setSource(result.source);
    setEvents(result.events);
    setOrders(result.orders);
    setLoading(false);
  };

  useEffect(() => {
    void loadAnalytics();
  }, []);

  const rangeStartMs = useMemo(() => {
    const now = new Date();
    if (range === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return start.getTime();
    }
    if (range === '7d') return now.getTime() - 7 * 24 * 3600 * 1000;
    if (range === '30d') return now.getTime() - 30 * 24 * 3600 * 1000;
    return 0;
  }, [range]);

  const filteredEvents = useMemo(
    () => events.filter((e) => new Date(e.created_at).getTime() >= rangeStartMs),
    [events, rangeStartMs],
  );

  const filteredOrders = useMemo(
    () => orders.filter((o) => new Date(o.created_at).getTime() >= rangeStartMs),
    [orders, rangeStartMs],
  );

  const metrics = useMemo(() => {
    const pageViews = filteredEvents.filter((e) => e.event_type === 'page_view').length;
    const googleClicks = filteredEvents.filter(
      (e) => e.event_type === 'google_review_click',
    ).length;
    const orderCount = filteredOrders.length;
    const totalRevenue = filteredOrders.reduce((sum, o) => sum + (Number(o.total_syp) || 0), 0);
    const avgOrder = orderCount > 0 ? Math.round(totalRevenue / orderCount) : 0;

    // Aggregate item orders & views
    const itemStatsMap: Record<
      string,
      { id: string; name: string; views: number; orderedQty: number; revenue: number }
    > = {};

    const ensureEntry = (id: string, name: string) => {
      if (!itemStatsMap[id]) {
        itemStatsMap[id] = { id, name, views: 0, orderedQty: 0, revenue: 0 };
      }
      return itemStatsMap[id];
    };

    items.forEach((it) => {
      ensureEntry(it.id, it.name);
    });

    filteredEvents.forEach((ev) => {
      if (ev.event_type === 'item_view' && (ev.item_id || ev.item_name)) {
        const key = ev.item_id || ev.item_name || 'unknown';
        const entry = ensureEntry(key, ev.item_name || 'صنف غير معروف');
        entry.views += 1;
      }
    });

    filteredOrders.forEach((ord) => {
      (ord.items || []).forEach((line) => {
        const key = line.item_id || line.name;
        const entry = ensureEntry(key, line.name);
        entry.orderedQty += Number(line.quantity) || 0;
        entry.revenue += Number(line.line_total) || 0;
      });
    });

    const allStats = Object.values(itemStatsMap);

    const topOrdered = [...allStats]
      .filter((s) => s.orderedQty > 0)
      .sort((a, b) => b.orderedQty - a.orderedQty || b.revenue - a.revenue)
      .slice(0, 5);

    const maxOrderedQty = topOrdered[0]?.orderedQty || 1;

    const viewedVsOrdered = [...allStats]
      .filter((s) => s.views > 0 || s.orderedQty > 0)
      .sort((a, b) => b.views - a.views || b.orderedQty - a.orderedQty)
      .slice(0, 6);

    // Peak Hours (0..23)
    const hours = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      visits: 0,
      orders: 0,
      totalActivity: 0,
    }));

    filteredEvents.forEach((ev) => {
      const h = new Date(ev.created_at).getHours();
      if (h >= 0 && h < 24) {
        if (ev.event_type === 'whatsapp_order') {
          hours[h].orders += 1;
        } else {
          hours[h].visits += 1;
        }
        hours[h].totalActivity += 1;
      }
    });

    const maxHourActivity = Math.max(1, ...hours.map((h) => h.totalActivity));
    const peakHourObj = [...hours].sort((a, b) => b.totalActivity - a.totalActivity)[0];

    return {
      pageViews,
      googleClicks,
      orderCount,
      totalRevenue,
      avgOrder,
      topOrdered,
      maxOrderedQty,
      viewedVsOrdered,
      hours,
      maxHourActivity,
      peakHourObj,
    };
  }, [filteredEvents, filteredOrders, items]);

  const formatHourArabic = (h: number): string => {
    if (h === 0) return '12 ص';
    if (h < 12) return `${h} ص`;
    if (h === 12) return '12 م';
    return `${h - 12} م`;
  };

  const handleExportCsv = () => {
    const escapeCsv = (val: unknown) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };

    const rows: string[] = [];
    rows.push(
      ['النوع', 'التاريخ والوقت', 'التفاصيل', 'الأصناف / الصنف', 'المبلغ (ل.س)'].map(escapeCsv).join(','),
    );

    filteredOrders.forEach((ord) => {
      const itemsText = (ord.items || [])
        .map((it) => `${it.name} × ${it.quantity}`)
        .join(' | ');
      rows.push(
        [
          ord.order_type === 'dine-in' ? 'طلب واتساب (طاولة)' : 'طلب واتساب (توصيل)',
          new Date(ord.created_at).toLocaleString('ar-SY'),
          ord.table_or_address,
          itemsText,
          ord.total_syp,
        ]
          .map(escapeCsv)
          .join(','),
      );
    });

    filteredEvents.forEach((ev) => {
      const labelMap: Record<AnalyticsEventType, string> = {
        page_view: 'زيارة المنيو',
        item_view: 'مشاهدة صنف',
        whatsapp_order: 'إرسال طلب واتساب',
        google_review_click: 'نقرة تقييم جوجل',
      };
      rows.push(
        [
          labelMap[ev.event_type] ?? ev.event_type,
          new Date(ev.created_at).toLocaleString('ar-SY'),
          ev.item_name ?? '',
          ev.category_id ?? '',
          typeof ev.metadata?.total_syp === 'number' ? ev.metadata.total_syp : '',
        ]
          .map(escapeCsv)
          .join(','),
      );
    });

    // UTF-8 BOM for clean Arabic Excel display
    const csvContent = '\uFEFF' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `layla-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('تم تصدير ملف التحليلات (CSV)');
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      onNotify('تم نسخ كود SQL الخاص بـ Supabase');
    } catch {
      setShowSqlBox(true);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Status & Controls Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#F4C430]/20 bg-[#1B3B30] p-3.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FFD147]">
            <Database className="h-4 w-4" />
            <span>
              {source === 'supabase'
                ? 'متصل بقاعدة بيانات Supabase'
                : 'الوضع المحلي التجريبي (Demo / LocalStorage)'}
            </span>
          </div>
          <p className="text-[11px] text-[#B8C4BE]">
            {source === 'supabase'
              ? 'يتم قراءة الزيارات والطلبات مباشرة من Supabase.'
              : 'أضف SUPABASE_URL و SUPABASE_ANON_KEY في أعلى الكود للمزامنة السحابية.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAnalytics()}
            className="min-h-[38px] px-3 rounded-xl bg-[#132A22] hover:bg-[#10241D] text-xs font-bold text-[#F5F2EB] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-xs font-bold text-[#132A22] flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>تصدير البيانات CSV</span>
          </button>
        </div>
      </div>

      {/* Timeframe Filters */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#1B3B30] p-1 border border-[#F4C430]/15">
        {(
          [
            { id: 'today', label: 'اليوم' },
            { id: '7d', label: 'آخر 7 أيام' },
            { id: '30d', label: 'آخر 30 يوماً' },
            { id: 'all', label: 'الكل' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setRange(tab.id)}
            className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              range === tab.id
                ? 'bg-[#F4C430] text-[#132A22]'
                : 'text-[#D2CEC3] hover:text-[#F5F2EB]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#F4C430]/18 bg-[#1B3B30] p-3.5 space-y-1">
          <p className="text-xs text-[#B8C4BE]">إجمالي الزيارات</p>
          <p className="text-2xl font-extrabold text-[#F5F2EB] tabular-nums">
            {metrics.pageViews.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-[#B8C4BE] tabular-nums">
            نقرات تقييم جوجل: {metrics.googleClicks}
          </p>
        </div>

        <div className="rounded-2xl border border-[#F4C430]/18 bg-[#1B3B30] p-3.5 space-y-1">
          <p className="text-xs text-[#B8C4BE]">طلبات واتساب</p>
          <p className="text-2xl font-extrabold text-[#FFD147] tabular-nums">
            {metrics.orderCount.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-[#B8C4BE]">طلب مكتمل</p>
        </div>

        <div className="rounded-2xl border border-[#F4C430]/18 bg-[#1B3B30] p-3.5 space-y-1">
          <p className="text-xs text-[#B8C4BE]">إجمالي المبيعات</p>
          <p className="text-lg sm:text-xl font-extrabold text-[#FFD147] tabular-nums">
            {formatSYP(metrics.totalRevenue)}
          </p>
          <p className="text-[11px] text-[#B8C4BE]">حسب الطلبات المسجلة</p>
        </div>

        <div className="rounded-2xl border border-[#F4C430]/18 bg-[#1B3B30] p-3.5 space-y-1">
          <p className="text-xs text-[#B8C4BE]">متوسط قيمة الطلب</p>
          <p className="text-lg sm:text-xl font-extrabold text-[#F5F2EB] tabular-nums">
            {formatSYP(metrics.avgOrder)}
          </p>
          <p className="text-[11px] text-[#B8C4BE]">لكل طلب</p>
        </div>
      </div>

      {/* Top 5 Ordered Items */}
      <section className="rounded-2xl border border-[#F4C430]/18 bg-[#1B3B30] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-[#FFD147] flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            <span>أكثر 5 أصناف طلباً</span>
          </h3>
          <span className="text-xs text-[#B8C4BE]">بالليرة السورية</span>
        </div>

        {metrics.topOrdered.length === 0 ? (
          <p className="text-xs text-[#B8C4BE] py-4 text-center">
            لا توجد طلبات مسجلة في هذه الفترة الزمنية.
          </p>
        ) : (
          <div className="space-y-3">
            {metrics.topOrdered.map((row, idx) => {
              const pct = Math.max(8, Math.round((row.orderedQty / metrics.maxOrderedQty) * 100));
              return (
                <div key={row.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-bold text-[#F5F2EB] truncate">
                      {idx + 1}. {row.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-[#D2CEC3]">{row.orderedQty} طلب</span>
                      <span aria-hidden="true" className="text-[#B8C4BE]">
                        ·
                      </span>
                      <span className="font-bold text-[#FFD147]">{formatSYP(row.revenue)}</span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#132A22]">
                    <div
                      className="h-full rounded-full bg-[#F4C430] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Most Viewed vs Ordered Comparison */}
      <section className="rounded-2xl border border-[#F4C430]/18 bg-[#1B3B30] p-4 space-y-3">
        <div className="space-y-0.5">
          <h3 className="text-sm sm:text-base font-bold text-[#F5F2EB] flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#FFD147]" />
            <span>الأكثر مشاهدة مقارنةً بالطلب</span>
          </h3>
          <p className="text-xs text-[#B8C4BE]">
            يوضح الأصناف التي تجذب فضول الزوار مقابل الأصناف التي تُطلب فعلياً.
          </p>
        </div>

        {metrics.viewedVsOrdered.length === 0 ? (
          <p className="text-xs text-[#B8C4BE] py-4 text-center">لا توجد بيانات مشاهدة بعد.</p>
        ) : (
          <div className="divide-y divide-[#F4C430]/10">
            {metrics.viewedVsOrdered.map((row) => {
              const conversion =
                row.views > 0 ? Math.min(100, Math.round((row.orderedQty / row.views) * 100)) : 0;
              return (
                <div
                  key={row.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <span className="text-xs sm:text-sm font-bold text-[#F5F2EB] truncate">
                    {row.name}
                  </span>
                  <div className="flex items-center gap-3 text-xs tabular-nums shrink-0">
                    <span className="text-[#D2CEC3]">مشاهدة: {row.views}</span>
                    <span className="text-[#FFD147] font-bold">طلب: {row.orderedQty}</span>
                    <span className="text-[#B8C4BE]">تحويل {conversion}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Peak Hours Distribution */}
      <section className="rounded-2xl border border-[#F4C430]/18 bg-[#1B3B30] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-[#F5F2EB] flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#FFD147]" />
            <span>أوقات الذروة حسب ساعات اليوم</span>
          </h3>
          {metrics.peakHourObj && metrics.peakHourObj.totalActivity > 0 && (
            <span className="text-xs font-bold text-[#FFD147]">
              الذروة: {formatHourArabic(metrics.peakHourObj.hour)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-24 gap-0.5 sm:gap-1 items-end h-28 pt-2">
          {metrics.hours.map((h) => {
            const heightPct =
              h.totalActivity === 0
                ? 6
                : Math.max(14, Math.round((h.totalActivity / metrics.maxHourActivity) * 100));
            const isPeak =
              metrics.peakHourObj &&
              h.hour === metrics.peakHourObj.hour &&
              h.totalActivity > 0;
            return (
              <div
                key={h.hour}
                title={`${formatHourArabic(h.hour)}: ${h.totalActivity} نشاط (${h.orders} طلب)`}
                className="flex flex-col items-center justify-end h-full gap-1"
              >
                <div
                  className={`w-full rounded-t-sm transition-all ${
                    isPeak
                      ? 'bg-[#FFD147]'
                      : h.totalActivity > 0
                        ? 'bg-[#F4C430]/55'
                        : 'bg-[#132A22]'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#B8C4BE] tabular-nums">
          <span>12 ص</span>
          <span>6 ص</span>
          <span>12 م</span>
          <span>6 م</span>
          <span>11 م</span>
        </div>
      </section>

      {/* Optional Supabase SQL Setup Helper */}
      <div className="rounded-2xl border border-[#F4C430]/15 bg-[#132A22] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#D2CEC3]">
            إعداد جداول Supabase (analytics_events & orders_log)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySql}
              className="min-h-[34px] px-3 rounded-lg bg-[#1B3B30] hover:bg-[#244D3F] text-xs font-bold text-[#FFD147] flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>نسخ كود SQL</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSqlBox((v) => !v)}
              className="min-h-[34px] px-3 rounded-lg bg-[#1B3B30] text-xs text-[#D2CEC3] cursor-pointer"
            >
              {showSqlBox ? 'إخفاء' : 'عرض'}
            </button>
          </div>
        </div>

        {showSqlBox && (
          <pre
            dir="ltr"
            className="max-h-48 overflow-auto rounded-xl bg-[#0C1D17] p-3 text-[11px] text-[#D2CEC3] text-left leading-relaxed"
          >
            {SUPABASE_SETUP_SQL}
          </pre>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. لوحة التحكم المدمجة (#admin) — مع تعديل السعر الفوري بالليرة السورية
 * ========================================================================== */
function AdminPanelModal({
  isOpen,
  onClose,
  db,
  onUpdateDb,
  onNotify,
}: {
  isOpen: boolean;
  onClose: () => void;
  db: MenuDatabase;
  onUpdateDb: (next: MenuDatabase) => void;
  onNotify: (msg: string) => void;
}) {
  const [authenticated, setAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('items');

  // Item full editor state
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [isItemFormOpen, setIsItemFormOpen] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemImage, setItemImage] = useState('');
  const [itemAvailable, setItemAvailable] = useState(true);
  const [isUploadingImg, setIsUploadingImg] = useState(false);

  // Quick inline price edit state
  const [quickPriceItemId, setQuickPriceItemId] = useState<string | null>(null);
  const [quickPriceValue, setQuickPriceValue] = useState('');

  // Confirm delete state (no window.confirm)
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const [confirmResetDb, setConfirmResetDb] = useState(false);

  // Category state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  const importInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const sortedCategories = [...db.categories].sort((a, b) => a.order - b.order);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === RESTAURANT_CONFIG.adminPassword) {
      setAuthenticated(true);
      setAuthError('');
      setPasswordInput('');
    } else {
      setAuthError('كلمة المرور غير صحيحة');
    }
  };

  const openNewItemForm = () => {
    setEditingItem(null);
    setItemName('');
    setItemCategory(sortedCategories[0]?.id ?? '');
    setItemPrice('');
    setItemDesc('');
    setItemImage('');
    setItemAvailable(true);
    setIsItemFormOpen(true);
  };

  const openEditItemForm = (item: MenuItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemCategory(item.categoryId);
    setItemPrice(String(item.price));
    setItemDesc(item.description);
    setItemImage(item.image);
    setItemAvailable(item.available);
    setIsItemFormOpen(true);
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImg(true);
    try {
      const compressed = await compressImageFile(file);
      setItemImage(compressed);
      onNotify('تم رفع وضغط الصورة بنجاح');
    } catch {
      onNotify('تعذر رفع الصورة، يرجى المحاولة بصورة أخرى');
    } finally {
      setIsUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = itemName.trim();
    const numericPrice = Number(itemPrice);

    if (!trimmedName || !itemCategory || Number.isNaN(numericPrice) || numericPrice < 0) {
      onNotify('يرجى إدخال اسم الصنف وسعر صحيح بالليرة السورية');
      return;
    }

    if (editingItem) {
      const updatedItems = db.items.map((it) =>
        it.id === editingItem.id
          ? {
              ...it,
              name: trimmedName,
              categoryId: itemCategory,
              price: Math.round(numericPrice),
              description: itemDesc.trim(),
              image: itemImage.trim(),
              available: itemAvailable,
            }
          : it,
      );
      onUpdateDb({ ...db, items: updatedItems });
      onNotify('تم تحديث الصنف وحفظه');
    } else {
      const newItem: MenuItem = {
        id: `item-${Date.now()}`,
        name: trimmedName,
        categoryId: itemCategory,
        price: Math.round(numericPrice),
        description: itemDesc.trim(),
        image: itemImage.trim(),
        available: itemAvailable,
      };
      onUpdateDb({ ...db, items: [newItem, ...db.items] });
      onNotify('تمت إضافة الصنف الجديد وحفظه');
    }
    setIsItemFormOpen(false);
  };

  const handleSaveQuickPrice = (itemId: string) => {
    const parsed = Number(quickPriceValue);
    if (Number.isNaN(parsed) || parsed < 0) {
      onNotify('يرجى إدخال سعر صحيح');
      return;
    }
    const updatedItems = db.items.map((it) =>
      it.id === itemId ? { ...it, price: Math.round(parsed) } : it,
    );
    onUpdateDb({ ...db, items: updatedItems });
    setQuickPriceItemId(null);
    onNotify('تم تحديث السعر وحفظه فوراً');
  };

  const handleToggleAvailability = (itemId: string) => {
    const updatedItems = db.items.map((it) =>
      it.id === itemId ? { ...it, available: !it.available } : it,
    );
    onUpdateDb({ ...db, items: updatedItems });
    onNotify('تم تحديث حالة توفر الصنف');
  };

  const handleDeleteItem = (itemId: string) => {
    onUpdateDb({ ...db, items: db.items.filter((it) => it.id !== itemId) });
    setConfirmDeleteItemId(null);
    onNotify('تم حذف الصنف');
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    const maxOrder = sortedCategories.reduce((m, c) => Math.max(m, c.order), 0);
    const nextCat: MenuCategory = {
      id: `cat-${Date.now()}`,
      name: trimmed,
      order: maxOrder + 1,
    };
    onUpdateDb({ ...db, categories: [...db.categories, nextCat] });
    setNewCategoryName('');
    onNotify('تمت إضافة القسم');
  };

  const handleMoveCategory = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sortedCategories.length) return;
    const reordered = [...sortedCategories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    const normalized = reordered.map((c, idx) => ({ ...c, order: idx + 1 }));
    onUpdateDb({ ...db, categories: normalized });
  };

  const handleSaveCategoryName = (catId: string) => {
    const trimmed = editingCatName.trim();
    if (!trimmed) return;
    onUpdateDb({
      ...db,
      categories: db.categories.map((c) => (c.id === catId ? { ...c, name: trimmed } : c)),
    });
    setEditingCatId(null);
    onNotify('تم تعديل اسم القسم');
  };

  const handleDeleteCategory = (catId: string) => {
    if (db.categories.length <= 1) {
      onNotify('يجب الإبقاء على قسم واحد على الأقل');
      setConfirmDeleteCatId(null);
      return;
    }
    const remaining = sortedCategories.filter((c) => c.id !== catId);
    const fallbackCatId = remaining[0].id;
    const updatedItems = db.items.map((it) =>
      it.categoryId === catId ? { ...it, categoryId: fallbackCatId } : it,
    );
    const normalizedCats = remaining.map((c, idx) => ({ ...c, order: idx + 1 }));
    onUpdateDb({ ...db, categories: normalizedCats, items: updatedItems });
    setConfirmDeleteCatId(null);
    onNotify('تم حذف القسم ونقل أصنافه تلقائياً');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `layla-menu-syp-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('تم تصدير النسخة الاحتياطية (JSON)');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const valid = menuRepository.validateBackup(parsed);
        if (!valid) {
          onNotify('ملف النسخة الاحتياطية غير صالح');
          return;
        }
        onUpdateDb(valid);
        onNotify('تم استيراد المنيو بنجاح');
      } catch {
        onNotify('تعذر قراءة ملف JSON');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetDefault = () => {
    const fresh = menuRepository.reset();
    onUpdateDb(fresh);
    setConfirmResetDb(false);
    onNotify('تمت استعادة المنيو الافتراضي بالليرة السورية');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="لوحة تحكم المنيو"
    >
      <div className="relative flex h-[92dvh] sm:h-[85dvh] w-full sm:max-w-3xl flex-col rounded-t-3xl sm:rounded-3xl border border-[#F4C430]/30 bg-[#132A22] shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#F4C430]/15 bg-[#0F221B]">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-[#FFD147]" />
            <h2 className="text-lg font-bold text-[#F5F2EB]">
              إدارة منيو {RESTAURANT_CONFIG.brandName}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {authenticated && (
              <button
                type="button"
                onClick={() => setAuthenticated(false)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1B3B30] text-xs font-medium text-[#D2CEC3] hover:text-[#FFD147] flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>خروج</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق لوحة التحكم"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B3B30] text-[#F5F2EB] hover:bg-[#244D3F] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Auth Screen OR Dashboard */}
        {!authenticated ? (
          <form
            onSubmit={handleLogin}
            className="flex flex-1 flex-col items-center justify-center p-6 text-center"
          >
            <div className="w-full max-w-sm space-y-5 rounded-2xl border border-[#F4C430]/20 bg-[#1B3B30] p-6">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#132A22] border border-[#F4C430]/30 text-[#FFD147]">
                <Lock className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[#F5F2EB]">دخول الإدارة</h3>
                <p className="text-xs text-[#B8C4BE]">
                  أدخل كلمة المرور لإدارة الأقسام والأصناف والأسعار بالليرة السورية.
                </p>
              </div>

              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setAuthError('');
                  }}
                  placeholder="كلمة المرور"
                  autoFocus
                  className="w-full min-h-[46px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-4 pl-11 text-sm text-[#F5F2EB] placeholder:text-[#8E9E97] focus:border-[#FFD147] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute left-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center text-[#B8C4BE] hover:text-[#FFD147] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {authError && <p className="text-xs font-medium text-red-300">{authError}</p>}

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] text-sm font-bold transition-colors cursor-pointer"
              >
                دخول
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Admin Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 border-b border-[#F4C430]/15 bg-[#163128] p-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('items')}
                className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  activeTab === 'items'
                    ? 'bg-[#F4C430] text-[#132A22]'
                    : 'text-[#D2CEC3] hover:bg-[#1B3B30]'
                }`}
              >
                الأصناف ({db.items.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('categories')}
                className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  activeTab === 'categories'
                    ? 'bg-[#F4C430] text-[#132A22]'
                    : 'text-[#D2CEC3] hover:bg-[#1B3B30]'
                }`}
              >
                الأقسام ({db.categories.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('analytics')}
                className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  activeTab === 'analytics'
                    ? 'bg-[#F4C430] text-[#132A22]'
                    : 'text-[#D2CEC3] hover:bg-[#1B3B30]'
                }`}
              >
                التحليلات والإحصائيات 📊
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('backup')}
                className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  activeTab === 'backup'
                    ? 'bg-[#F4C430] text-[#132A22]'
                    : 'text-[#D2CEC3] hover:bg-[#1B3B30]'
                }`}
              >
                النسخ الاحتياطي
              </button>
            </div>

            {/* Admin Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* TAB 1: ITEMS */}
              {activeTab === 'items' && (
                <>
                  {isItemFormOpen ? (
                    <form
                      onSubmit={handleSaveItem}
                      className="space-y-4 rounded-2xl border border-[#F4C430]/25 bg-[#1B3B30] p-4 sm:p-5"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-[#F4C430]/15">
                        <h3 className="text-base font-bold text-[#FFD147]">
                          {editingItem ? 'تعديل صنف' : 'إضافة صنف جديد'}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setIsItemFormOpen(false)}
                          className="text-xs text-[#D2CEC3] hover:text-[#F5F2EB] cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-medium text-[#D2CEC3] mb-1">
                            اسم الصنف *
                          </label>
                          <input
                            type="text"
                            required
                            value={itemName}
                            onChange={(e) => setItemName(e.target.value)}
                            placeholder="مثال: لاتيه بالزعفران"
                            className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-sm text-[#F5F2EB] focus:border-[#FFD147] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#D2CEC3] mb-1">
                            القسم *
                          </label>
                          <select
                            value={itemCategory}
                            onChange={(e) => setItemCategory(e.target.value)}
                            className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-sm text-[#F5F2EB] focus:border-[#FFD147] focus:outline-none"
                          >
                            {sortedCategories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#D2CEC3] mb-1">
                            السعر ({RESTAURANT_CONFIG.currency.symbol}) *
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="500"
                            required
                            value={itemPrice}
                            onChange={(e) => setItemPrice(e.target.value)}
                            placeholder="45000"
                            className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-sm text-[#F5F2EB] tabular-nums focus:border-[#FFD147] focus:outline-none"
                          />
                        </div>

                        <div className="flex items-end">
                          <label className="flex w-full min-h-[44px] items-center justify-between rounded-xl border border-[#F4C430]/20 bg-[#132A22] px-3.5 cursor-pointer">
                            <span className="text-sm text-[#F5F2EB]">متوفر للطلب الآن</span>
                            <input
                              type="checkbox"
                              checked={itemAvailable}
                              onChange={(e) => setItemAvailable(e.target.checked)}
                              className="h-5 w-5 accent-[#F4C430]"
                            />
                          </label>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#D2CEC3] mb-1">
                          الوصف المختصر
                        </label>
                        <textarea
                          rows={2}
                          value={itemDesc}
                          onChange={(e) => setItemDesc(e.target.value)}
                          placeholder="وصف شهي ومختصر لمكونات الصنف..."
                          className="w-full rounded-xl border border-[#F4C430]/25 bg-[#132A22] p-3 text-sm text-[#F5F2EB] focus:border-[#FFD147] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-2.5">
                        <label className="block text-xs font-medium text-[#D2CEC3]">
                          صورة الصنف (رفع من استوديو الجوال أو رابط مباشر)
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <label className="min-h-[44px] px-4 rounded-xl border border-[#F4C430]/40 bg-[#132A22] hover:bg-[#16352A] text-[#FFD147] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shrink-0">
                            <Upload className="h-4 w-4" />
                            <span>
                              {isUploadingImg ? 'جاري المعالجة...' : 'اختيار صورة من الاستوديو'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleImageFileUpload}
                              className="hidden"
                            />
                          </label>
                          <input
                            type="url"
                            dir="ltr"
                            value={itemImage.startsWith('data:') ? '' : itemImage}
                            onChange={(e) => setItemImage(e.target.value)}
                            placeholder="أو الصق رابط الصورة https://..."
                            className="flex-1 min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-sm text-right text-[#F5F2EB] placeholder:text-[#8E9E97] focus:border-[#FFD147] focus:outline-none"
                          />
                        </div>

                        {itemImage && (
                          <div className="flex items-center gap-3 pt-1">
                            <img
                              src={itemImage}
                              alt="معاينة الصورة"
                              className="h-16 w-20 rounded-xl object-cover border border-[#F4C430]/30"
                            />
                            <button
                              type="button"
                              onClick={() => setItemImage('')}
                              className="text-xs text-red-300 hover:underline cursor-pointer"
                            >
                              إزالة الصورة (استخدام التصميم التلقائي)
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 pt-2">
                        <button
                          type="submit"
                          className="flex-1 min-h-[46px] rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] text-sm font-bold cursor-pointer"
                        >
                          {editingItem ? 'حفظ التعديلات' : 'إضافة الصنف'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsItemFormOpen(false)}
                          className="min-h-[46px] px-5 rounded-xl bg-[#132A22] text-[#D2CEC3] text-sm font-medium hover:text-[#F5F2EB] cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={openNewItemForm}
                        className="w-full min-h-[48px] rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Plus className="h-5 w-5 stroke-[2.5]" />
                        <span>إضافة صنف جديد</span>
                      </button>

                      <p className="text-xs text-[#B8C4BE]">
                        اضغط على السعر لتعديله مباشرة بالليرة السورية مع حفظ فوري.
                      </p>

                      <div className="space-y-2.5">
                        {db.items.map((item) => {
                          const catName =
                            db.categories.find((c) => c.id === item.categoryId)?.name ?? 'عام';
                          const isDeleting = confirmDeleteItemId === item.id;
                          const isQuickPrice = quickPriceItemId === item.id;

                          return (
                            <div
                              key={item.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#F4C430]/15 bg-[#1B3B30] p-3.5"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {item.image ? (
                                  <img
                                    src={item.image}
                                    alt={item.name}
                                    referrerPolicy="no-referrer"
                                    className="h-14 w-16 rounded-xl object-cover shrink-0 bg-[#10241D]"
                                  />
                                ) : (
                                  <div className="flex h-14 w-16 shrink-0 items-center justify-center rounded-xl bg-[#132A22] border border-[#F4C430]/20 text-[#FFD147]">
                                    <Coffee className="h-5 w-5" />
                                  </div>
                                )}

                                <div className="min-w-0 space-y-1">
                                  <h4 className="text-sm font-bold text-[#F5F2EB] truncate">
                                    {item.name}
                                  </h4>

                                  {isQuickPrice ? (
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="number"
                                        min="0"
                                        step="500"
                                        value={quickPriceValue}
                                        onChange={(e) => setQuickPriceValue(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') handleSaveQuickPrice(item.id);
                                        }}
                                        autoFocus
                                        className="w-28 min-h-[34px] rounded-lg border border-[#FFD147] bg-[#132A22] px-2.5 text-xs font-bold text-[#FFD147] tabular-nums focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleSaveQuickPrice(item.id)}
                                        className="min-h-[34px] px-2.5 rounded-lg bg-[#F4C430] text-[#132A22] text-xs font-bold cursor-pointer"
                                      >
                                        حفظ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setQuickPriceItemId(null)}
                                        className="min-h-[34px] px-2 rounded-lg bg-[#132A22] text-[#D2CEC3] text-xs cursor-pointer"
                                      >
                                        إلغاء
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2 text-xs text-[#B8C4BE]">
                                      <span>{catName}</span>
                                      <span aria-hidden="true">·</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuickPriceItemId(item.id);
                                          setQuickPriceValue(String(item.price));
                                        }}
                                        title="تعديل السعر مباشرة"
                                        className="font-bold text-[#FFD147] hover:underline tabular-nums cursor-pointer"
                                      >
                                        {formatSYP(item.price)}
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-end gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleToggleAvailability(item.id)}
                                  className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                    item.available
                                      ? 'bg-emerald-900/70 text-emerald-200 border border-emerald-400/30'
                                      : 'bg-amber-950/80 text-amber-200 border border-amber-400/35'
                                  }`}
                                >
                                  {item.available ? 'متوفر' : 'غير متوفر حالياً'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openEditItemForm(item)}
                                  aria-label={`تعديل ${item.name}`}
                                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#132A22] text-[#FFD147] hover:bg-[#244D3F] cursor-pointer"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>

                                {isDeleting ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteItem(item.id)}
                                      className="min-h-[40px] px-2.5 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
                                    >
                                      تأكيد
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteItemId(null)}
                                      className="min-h-[40px] px-2.5 rounded-xl bg-[#132A22] text-[#D2CEC3] text-xs cursor-pointer"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteItemId(item.id)}
                                    aria-label={`حذف ${item.name}`}
                                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#132A22] text-red-300 hover:bg-red-950/60 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </>
              )}

              {/* TAB 2: CATEGORIES */}
              {activeTab === 'categories' && (
                <div className="space-y-4">
                  <form onSubmit={handleAddCategory} className="flex gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="اسم القسم الجديد (مثال: عصائر طازجة)"
                      className="flex-1 min-h-[46px] rounded-xl border border-[#F4C430]/25 bg-[#1B3B30] px-4 text-sm text-[#F5F2EB] placeholder:text-[#8E9E97] focus:border-[#FFD147] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="min-h-[46px] px-5 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] text-sm font-bold shrink-0 cursor-pointer"
                    >
                      إضافة
                    </button>
                  </form>

                  <div className="space-y-2.5">
                    {sortedCategories.map((cat, idx) => {
                      const count = db.items.filter((i) => i.categoryId === cat.id).length;
                      const isEditing = editingCatId === cat.id;
                      const isDeleting = confirmDeleteCatId === cat.id;

                      return (
                        <div
                          key={cat.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F4C430]/15 bg-[#1B3B30] p-3.5"
                        >
                          {isEditing ? (
                            <div className="flex flex-1 items-center gap-2">
                              <input
                                type="text"
                                value={editingCatName}
                                onChange={(e) => setEditingCatName(e.target.value)}
                                className="flex-1 min-h-[40px] rounded-xl border border-[#F4C430]/35 bg-[#132A22] px-3 text-sm text-[#F5F2EB] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveCategoryName(cat.id)}
                                className="min-h-[40px] px-3 rounded-xl bg-[#F4C430] text-[#132A22] text-xs font-bold cursor-pointer"
                              >
                                حفظ
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCatId(null)}
                                className="min-h-[40px] px-3 rounded-xl bg-[#132A22] text-[#D2CEC3] text-xs cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="space-y-0.5">
                                <p className="text-sm font-bold text-[#F5F2EB]">{cat.name}</p>
                                <p className="text-xs text-[#B8C4BE] tabular-nums">{count} أصناف</p>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveCategory(idx, 'up')}
                                  aria-label="تحريك للأعلى"
                                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#132A22] text-[#F5F2EB] disabled:opacity-30 cursor-pointer"
                                >
                                  <ChevronUp className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === sortedCategories.length - 1}
                                  onClick={() => handleMoveCategory(idx, 'down')}
                                  aria-label="تحريك للأسفل"
                                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#132A22] text-[#F5F2EB] disabled:opacity-30 cursor-pointer"
                                >
                                  <ChevronDown className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCatId(cat.id);
                                    setEditingCatName(cat.name);
                                  }}
                                  aria-label={`تعديل ${cat.name}`}
                                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#132A22] text-[#FFD147] cursor-pointer"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>

                                {isDeleting ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteCategory(cat.id)}
                                      className="min-h-[40px] px-2.5 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
                                    >
                                      حذف
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteCatId(null)}
                                      className="min-h-[40px] px-2.5 rounded-xl bg-[#132A22] text-[#D2CEC3] text-xs cursor-pointer"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteCatId(cat.id)}
                                    aria-label={`حذف ${cat.name}`}
                                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#132A22] text-red-300 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: ANALYTICS & STATISTICS */}
              {activeTab === 'analytics' && (
                <AnalyticsDashboardTab items={db.items} onNotify={onNotify} />
              )}

              {/* TAB 4: BACKUP & RESET */}
              {activeTab === 'backup' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#F4C430]/20 bg-[#1B3B30] p-4 space-y-3">
                    <h3 className="text-base font-bold text-[#F5F2EB]">
                      النسخ الاحتياطي ونقل البيانات (JSON)
                    </h3>
                    <p className="text-xs text-[#D2CEC3] leading-relaxed">
                      يتم حفظ جميع التعديلات والأسعار بالليرة السورية تلقائياً في المتصفح
                      (LocalStorage). يمكنك تصدير نسخة احتياطية كملف JSON أو استيرادها بسهولة.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="min-h-[48px] px-4 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Download className="h-4 w-4" />
                        <span>تصدير نسخة احتياطية (JSON)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => importInputRef.current?.click()}
                        className="min-h-[48px] px-4 rounded-xl border border-[#F4C430]/35 bg-[#132A22] hover:bg-[#16352A] text-[#FFD147] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Upload className="h-4 w-4" />
                        <span>استيراد نسخة احتياطية (JSON)</span>
                      </button>
                      <input
                        ref={importInputRef}
                        type="file"
                        accept="application/json,.json"
                        onChange={handleImportJson}
                        className="hidden"
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-red-400/20 bg-[#1B3B30]/70 p-4 space-y-3">
                    <h3 className="text-sm font-bold text-red-200">استعادة المنيو الافتراضي</h3>
                    <p className="text-xs text-[#D2CEC3]">
                      سيتم استبدال القائمة الحالية بـ 8 أصناف تجريبية و 6 أقسام بأسعار الليرة
                      السورية.
                    </p>
                    {confirmResetDb ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleResetDefault}
                          className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
                        >
                          نعم، استعادة الافتراضي
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetDb(false)}
                          className="min-h-[42px] px-4 rounded-xl bg-[#132A22] text-[#D2CEC3] text-xs cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmResetDb(true)}
                        className="min-h-[42px] px-4 rounded-xl border border-red-400/35 text-red-200 hover:bg-red-950/50 text-xs font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>إعادة تعيين القائمة الافتراضية</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 10. التطبيق الرئيسي (Main App)
 * ========================================================================== */
export default function App() {
  const [db, setDb] = useState<MenuDatabase>(() => menuRepository.load());
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [headerImgFailed, setHeaderImgFailed] = useState(false);
  const [activeDetailItem, setActiveDetailItem] = useState<MenuItem | null>(null);
  const pageViewTrackedRef = useRef(false);

  const showToast = (message: string) => {
    setToast(message);
  };

  useEffect(() => {
    if (!pageViewTrackedRef.current) {
      pageViewTrackedRef.current = true;
      analyticsService.trackEvent('page_view');
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Listen to #admin hash in URL
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash === '#admin') {
        setIsAdminOpen(true);
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  const handleCloseAdmin = () => {
    setIsAdminOpen(false);
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleUpdateDb = (nextDb: MenuDatabase) => {
    setDb(nextDb);
    menuRepository.save(nextDb);
  };

  const handleOpenItemDetails = (item: MenuItem) => {
    setActiveDetailItem(item);
    analyticsService.trackEvent('item_view', {
      itemId: item.id,
      itemName: item.name,
      categoryId: item.categoryId,
    });
  };

  const handleGoogleReviewClick = () => {
    analyticsService.trackEvent('google_review_click');
  };

  const sortedCategories = useMemo(
    () => [...db.categories].sort((a, b) => a.order - b.order),
    [db.categories],
  );

  const categoryNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    db.categories.forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }, [db.categories]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.items.filter((item) => {
      const matchesCat = selectedCategoryId === 'all' || item.categoryId === selectedCategoryId;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (categoryNameMap[item.categoryId] ?? '').toLowerCase().includes(q)
      );
    });
  }, [db.items, selectedCategoryId, searchQuery, categoryNameMap]);

  // Cart actions
  const handleAddToCart = (item: MenuItem) => {
    if (!item.available) return;
    if ((cart[item.id] ?? 0) === 0) {
      analyticsService.trackEvent('item_view', {
        itemId: item.id,
        itemName: item.name,
        categoryId: item.categoryId,
      });
    }
    setCart((prev) => ({
      ...prev,
      [item.id]: (prev[item.id] ?? 0) + 1,
    }));
  };

  const handleDecreaseFromCart = (itemId: string) => {
    setCart((prev) => {
      const current = prev[itemId] ?? 0;
      if (current <= 1) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: current - 1 };
    });
  };

  const handleRemoveFromCart = (itemId: string) => {
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[itemId];
      return copy;
    });
  };

  const handleClearCart = () => {
    setCart({});
    showToast('تم تفريغ السلة');
  };

  const cartEntries: CartEntry[] = useMemo(() => {
    return Object.entries(cart)
      .map(([itemId, quantity]) => {
        const item = db.items.find((i) => i.id === itemId);
        return item && item.available && quantity > 0 ? { item, quantity } : null;
      })
      .filter((entry): entry is CartEntry => entry !== null);
  }, [cart, db.items]);

  const cartCount = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartEntries],
  );

  const cartTotal = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0),
    [cartEntries],
  );

  return (
    <div className="min-h-dvh flex flex-col bg-[#132A22] text-[#F5F2EB]">
      {/* ====================================================================
       * 1. الهيدر العصري بخلفية الكافيتريا المقوسة + تدرج ناعم + شريط بحث نحيف
       * ================================================================== */}
      <header className="relative overflow-hidden bg-[#132A22]">
        {/* Background Cafeteria Photo with subtle blur */}
        {!headerImgFailed && (
          <img
            src={RESTAURANT_CONFIG.headerImageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setHeaderImgFailed(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center scale-105 blur-[2px] opacity-85"
          />
        )}

        {/* Soft Dark Overlay + Seamless Bottom Gradient into Page Background (#132A22) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0C1D17]/75 via-[#132A22]/65 to-[#132A22]"
        />

        {/* Compact Centered Header Content */}
        <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 pt-6 pb-3 text-center">
          {/* Centered Calligraphic Gold Brand Signature */}
          <div className="flex flex-col items-center space-y-1.5">
            <h1 className="font-display-arabic text-5xl sm:text-6xl font-bold text-[#FFD147] drop-shadow-[0_2px_18px_rgba(244,196,48,0.45)] leading-tight">
              {RESTAURANT_CONFIG.brandName}
            </h1>
            <p className="text-sm sm:text-base font-normal text-[#F5F2EB]/95 tracking-wide">
              {RESTAURANT_CONFIG.welcomeTagline}
            </p>
          </div>

          {/* Two Adjacent Touch-Friendly Action Buttons (Right: Map, Left: Google Review in RTL) */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <a
              href={RESTAURANT_CONFIG.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#F4C430]/45 bg-[#1B3B30]/90 hover:bg-[#224A3C] active:scale-[0.98] text-[#F5F2EB] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 backdrop-blur-sm shadow-md transition-all whitespace-nowrap"
            >
              <span>موقعنا على الخريطة 📍</span>
            </a>

            <a
              href={RESTAURANT_CONFIG.googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleGoogleReviewClick}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] active:scale-[0.98] text-[#132A22] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[0_6px_20px_rgba(244,196,48,0.28)] transition-all whitespace-nowrap"
            >
              <span>قيّم تجربتك على خرائط جوجل ⭐</span>
            </a>
          </div>

          {/* Slim Instant Search Bar at bottom of header */}
          <div className="mx-auto mt-4 max-w-2xl">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F4C430]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن صنف، قهوة، طبق أو حلوى..."
                aria-label="ابحث في المنيو"
                className="w-full min-h-[42px] rounded-xl border border-[#F4C430]/30 bg-[#1B3B30]/90 backdrop-blur-md pr-10 pl-10 text-sm text-[#F5F2EB] placeholder:text-[#B8C4BE] focus:border-[#FFD147] focus:outline-none transition-colors shadow-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#D2CEC3] hover:text-[#FFD147] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ====================================================================
       * 2. شريط الأقسام الأفقي الثابت القابل للتمرير
       * ================================================================== */}
      <nav
        aria-label="أقسام المنيو"
        className="sticky top-0 z-30 border-y border-[#F4C430]/15 bg-[#132A22]/95 backdrop-blur-md"
      >
        <div className="mx-auto max-w-6xl px-4 py-2">
          <div className="flex items-center gap-2">
            <div className="flex flex-1 items-center gap-2 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedCategoryId('all')}
                className={`min-h-[38px] px-4 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategoryId === 'all'
                    ? 'bg-[#F4C430] text-[#132A22]'
                    : 'bg-[#1B3B30] text-[#F5F2EB] hover:bg-[#22483B] border border-[#F4C430]/15'
                }`}
              >
                الكل
              </button>

              {sortedCategories.map((cat) => {
                const isActive = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`min-h-[38px] px-4 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#F4C430] text-[#132A22]'
                        : 'bg-[#1B3B30] text-[#F5F2EB] hover:bg-[#22483B] border border-[#F4C430]/15'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>

            {cartCount > 0 && (
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                aria-label={`فتح السلة وإتمام الطلب (${cartCount})`}
                className="min-h-[38px] px-3 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] active:scale-[0.98] text-[#132A22] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shrink-0 shadow-md transition-all cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>اطلب</span>
                <span className="tabular-nums">({cartCount})</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* ====================================================================
       * 3. قائمة الأصناف (Menu Grid)
       * ================================================================== */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 className="text-xl sm:text-2xl font-bold text-[#FFD147]">
            {selectedCategoryId === 'all'
              ? 'قائمة المنيو الكاملة'
              : categoryNameMap[selectedCategoryId] ?? 'الأصناف'}
          </h2>
          <span className="text-xs sm:text-sm text-[#B8C4BE] tabular-nums">
            {filteredItems.length} {filteredItems.length === 1 ? 'صنف' : 'أصناف'}
          </span>
        </div>

        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-[#F4C430]/15 bg-[#1B3B30]/60 py-14 px-6 text-center space-y-3">
            <Search className="h-9 w-9 mx-auto text-[#F4C430]/60" />
            <p className="text-base font-bold text-[#F5F2EB]">لم نجد أصنافاً مطابقة لبحثك</p>
            <p className="text-sm text-[#B8C4BE]">
              جرّب البحث بكلمة أخرى أو تصفح قسم "الكل".
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategoryId('all');
              }}
              className="min-h-[44px] px-5 rounded-xl bg-[#F4C430] text-[#132A22] text-sm font-bold cursor-pointer"
            >
              عرض جميع الأصناف
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filteredItems.map((item) => (
              <MenuItemCard
                key={item.id}
                item={item}
                categoryName={categoryNameMap[item.categoryId] ?? 'أصناف مختارة'}
                quantity={cart[item.id] ?? 0}
                onAdd={handleAddToCart}
                onDecrease={handleDecreaseFromCart}
                onOpenDetails={handleOpenItemDetails}
                onOpenCart={() => setIsCartOpen(true)}
              />
            ))}
          </div>
        )}
      </main>

      {/* ====================================================================
       * 4. التذييل وقسم التقييم والتواصل + زر الإدارة المخفي
       * ================================================================== */}
      <footer
        className={`mt-8 border-t border-[#F4C430]/15 bg-[#0F221B] px-4 pt-8 ${
          cartCount > 0 ? 'pb-28' : 'pb-10'
        }`}
      >
        <div className="mx-auto max-w-5xl space-y-7">
          {/* Google Reviews Highlight Box */}
          <div className="rounded-3xl border border-[#F4C430]/25 bg-gradient-to-l from-[#1B3B30] to-[#142D24] p-6 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-5 text-center sm:text-right">
            <div className="space-y-1.5">
              <h2 className="font-display-arabic text-2xl font-bold text-[#FFD147]">
                رأيك يهمنا في {RESTAURANT_CONFIG.brandName}
              </h2>
              <p className="text-sm text-[#D2CEC3]">
                هل استمتعت بأجواء المكان وضيافتنا اليوم؟ شاركنا تقييمك على خرائط جوجل.
              </p>
            </div>
            <a
              href={RESTAURANT_CONFIG.googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleGoogleReviewClick}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Star className="h-4 w-4 fill-[#132A22]" />
              <span>قيّم تجربتك على خرائط جوجل ⭐</span>
            </a>
          </div>

          {/* Quick Location & Social Links */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={RESTAURANT_CONFIG.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl border border-[#F4C430]/20 bg-[#1B3B30] hover:border-[#F4C430]/45 text-sm text-[#F5F2EB] inline-flex items-center gap-2 transition-colors"
            >
              <MapPin className="h-4 w-4 text-[#FFD147]" />
              <span>موقعنا على الخريطة</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#B8C4BE]" />
            </a>

            <a
              href={RESTAURANT_CONFIG.socials.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl border border-[#F4C430]/20 bg-[#1B3B30] hover:border-[#F4C430]/45 text-sm text-[#F5F2EB] inline-flex items-center gap-2 transition-colors"
            >
              <Instagram className="h-4 w-4 text-[#FFD147]" />
              <span>إنستغرام</span>
            </a>

            <a
              href={RESTAURANT_CONFIG.socials.tiktok}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl border border-[#F4C430]/20 bg-[#1B3B30] hover:border-[#F4C430]/45 text-sm text-[#F5F2EB] inline-flex items-center gap-2 transition-colors"
            >
              <Share2 className="h-4 w-4 text-[#FFD147]" />
              <span>تيك توك</span>
            </a>

            <a
              href={`tel:${RESTAURANT_CONFIG.socials.phone}`}
              className="min-h-[44px] px-4 rounded-xl border border-[#F4C430]/20 bg-[#1B3B30] hover:border-[#F4C430]/45 text-sm text-[#F5F2EB] inline-flex items-center gap-2 transition-colors"
            >
              <Phone className="h-4 w-4 text-[#FFD147]" />
              <span>اتصل بنا</span>
            </a>
          </div>

          {/* Quiet Copyright & Discreet Admin Access */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#F4C430]/10 text-xs text-[#8E9E97]">
            <p>
              © {new Date().getFullYear()} مطعم وكافيه {RESTAURANT_CONFIG.brandName}. جميع الحقوق
              محفوظة.
            </p>
            <button
              type="button"
              onClick={() => setIsAdminOpen(true)}
              className="inline-flex items-center gap-1.5 text-[#8E9E97] hover:text-[#FFD147] transition-colors py-1 px-2 cursor-pointer"
              title="لوحة إدارة المنيو (#admin)"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>إدارة المنيو</span>
            </button>
          </div>
        </div>
      </footer>

      {/* ====================================================================
       * 5. زر وبار إتمام الطلب العائم في الواجهة
       * ================================================================== */}
      {!isCartOpen && !isAdminOpen && (
        cartCount > 0 ? (
          <div className="fixed bottom-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.75rem))] inset-x-4 z-40 mx-auto max-w-md pointer-events-none">
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="pointer-events-auto w-full min-h-[56px] rounded-2xl border-2 border-[#FFD147] bg-[#0B1B15]/95 backdrop-blur-lg px-3.5 py-2 shadow-[0_16px_40px_rgba(0,0,0,0.72),0_0_24px_rgba(244,196,48,0.28)] flex items-center justify-between gap-2.5 hover:bg-[#10261E] active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4C430] text-[#132A22] text-sm font-black tabular-nums shadow-sm">
                  {cartCount}
                </span>
                <div className="text-right min-w-0">
                  <p className="text-sm font-extrabold text-[#F5F2EB] truncate">
                    إتمام الطلب
                  </p>
                  <p className="text-xs font-bold text-[#FFD147] tabular-nums">
                    {formatSYP(cartTotal)}
                  </p>
                </div>
              </div>

              <span className="shrink-0 rounded-xl bg-[#F4C430] px-4 py-2 text-xs sm:text-sm font-extrabold text-[#132A22] inline-flex items-center gap-1.5 shadow-sm">
                <span>اطلب الآن</span>
                <ShoppingBag className="h-4 w-4" />
              </span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="سلة الطلبات وإتمام الطلب"
            className="fixed bottom-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.75rem))] left-4 z-40 min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#F4C430]/60 bg-[#0B1B15]/92 backdrop-blur-lg text-[#FFD147] text-xs sm:text-sm font-bold shadow-[0_12px_32px_rgba(0,0,0,0.6),0_0_16px_rgba(244,196,48,0.16)] inline-flex items-center gap-2 hover:bg-[#132A22] hover:border-[#FFD147] active:scale-[0.97] transition-all cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>سلة الطلبات</span>
          </button>
        )
      )}

      {/* Item Detail Modal */}
      <ItemDetailModal
        item={activeDetailItem}
        categoryName={
          activeDetailItem ? categoryNameMap[activeDetailItem.categoryId] ?? 'أصناف مختارة' : ''
        }
        quantity={activeDetailItem ? cart[activeDetailItem.id] ?? 0 : 0}
        cartCount={cartCount}
        cartTotal={cartTotal}
        onClose={() => setActiveDetailItem(null)}
        onAdd={handleAddToCart}
        onDecrease={handleDecreaseFromCart}
        onOpenCart={() => setIsCartOpen(true)}
      />

      {/* Cart Bottom Sheet */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        entries={cartEntries}
        total={cartTotal}
        onAdd={handleAddToCart}
        onDecrease={handleDecreaseFromCart}
        onRemove={handleRemoveFromCart}
        onClearCart={handleClearCart}
        onNotify={showToast}
      />

      {/* Admin Panel Modal */}
      <AdminPanelModal
        isOpen={isAdminOpen}
        onClose={handleCloseAdmin}
        db={db}
        onUpdateDb={handleUpdateDb}
        onNotify={showToast}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] rounded-xl border border-[#F4C430]/40 bg-[#0F221B]/95 px-4 py-2.5 text-sm font-semibold text-[#FFD147] shadow-xl backdrop-blur-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
