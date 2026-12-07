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
  ShoppingBag,
  Star,
  Trash2,
  TrendingUp,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_DATABASE,
  DEFAULT_FACEBOOK_URL,
  DEFAULT_GOOGLE_MAPS_URL,
  DEFAULT_GOOGLE_REVIEW_URL,
  DEFAULT_INSTAGRAM_URL,
  DEFAULT_ITEMS,
  type MenuCategory,
  type MenuDatabase,
  type MenuItem,
} from './data/menuData';

/* ============================================================================
 * 1. إعدادات المطعم والهوية والعملة (قابلة للتعديل بسهولة من هنا)
 * ========================================================================== */
const RESTAURANT_CONFIG = {
  brandName: 'ليلى',
  brandSubtitle: 'مطعم وكافيه',
  welcomeTagline: 'ليلى.. كُلٌ عَلَى لَيْلاهُ',

  // رابط صورة الشعار الرئيسي (layla-logo.jpg) وصورة الخلفية الداعمة
  logoImageUrl: '/assets/layla-logo.jpg',
  headerImageUrl: '/assets/aistudio/Gemini_Generated_Image_gfam9zgfam9zgfam_d1cbc2fe.jpg',

  // إعدادات العملة السورية والتنسيق
  currency: {
    symbol: 'ل.س',
    // اختر ',' لعرض (45,000 ل.س) أو '.' لعرض (45.000 ل.س)
    thousandsSeparator: ',' as ',' | '.',
  },

  // رقم الواتساب بصيغة دولية بدون + أو أصفار بادئة (مثال سوريا: 9639XXXXXXXX)
  whatsappNumber: '9647871479501',

  // كلمة مرور لوحة التحكم (#admin)
  adminPassword: 'layla2026',

  // رابط التقييم المباشر على خرائط جوجل (قابل للتعديل أيضاً من لوحة الإدارة)
  googleReviewUrl: DEFAULT_GOOGLE_REVIEW_URL,

  // رابط موقع المطعم على خرائط جوجل (قابل للتعديل أيضاً من لوحة الإدارة)
  googleMapsUrl: DEFAULT_GOOGLE_MAPS_URL,

  // روابط التواصل الاجتماعي
  socials: {
    instagram: DEFAULT_INSTAGRAM_URL,
    facebook: DEFAULT_FACEBOOK_URL,
    phone: '+963900000000',
  },
} as const;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function trackGtagEvent(eventName: string, params?: Record<string, unknown>): void {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', eventName, params ?? {});
  }
}

export function formatSYPNumber(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return safeAmount
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, RESTAURANT_CONFIG.currency.thousandsSeparator);
}

/**
 * دالة تنسيق الأسعار بالليرة السورية (ل.س) بفواصل الآلاف تلقائياً
 * مثال: 240 -> "240 ل.س"
 */
export function formatSYP(amount: number): string {
  return `${formatSYPNumber(amount)} ${RESTAURANT_CONFIG.currency.symbol}`;
}

export function formatItemPriceRange(item: Pick<MenuItem, 'price' | 'priceMax'>): string {
  if (item.price <= 0 && (!item.priceMax || item.priceMax <= 0)) {
    return 'حسب الاختيار';
  }
  if (item.priceMax && item.priceMax > item.price) {
    return `${formatSYPNumber(item.price)} - ${formatSYPNumber(item.priceMax)} ${RESTAURANT_CONFIG.currency.symbol}`;
  }
  return formatSYP(item.price);
}

export type { MenuCategory, MenuDatabase, MenuItem };

/* ============================================================================
 * 2. نماذج البيانات (Types)
 * ========================================================================== */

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
  cartKey: string;
  item: MenuItem;
  selectedOption?: string;
  quantity: number;
}

type OrderType = 'dine-in' | 'delivery';
type AdminTab = 'items' | 'categories' | 'analytics' | 'backup';
type AnalyticsRange = 'today' | '7d' | '30d' | 'all';

/* ============================================================================
 * 4. طبقة التخزين والمستودع (LocalStorage Repository Pattern)
 * ========================================================================== */
const STORAGE_KEY = 'layla_menu_database_v3';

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
      if (!valid) return this.cloneDefault();

      const defaultTs = Date.parse(DEFAULT_DATABASE.updatedAt);
      const localTs = Date.parse(valid.updatedAt);
      if (Number.isFinite(defaultTs) && (!Number.isFinite(localTs) || defaultTs > localTs)) {
        return this.cloneDefault();
      }
      return valid;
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
      .map((it) => {
        const rawItem = it as MenuItem;
        const parsedPriceMax =
          typeof rawItem.priceMax === 'number' && rawItem.priceMax > rawItem.price
            ? Number(rawItem.priceMax)
            : undefined;
        const parsedOptions = Array.isArray(rawItem.options)
          ? rawItem.options.filter((opt): opt is string => typeof opt === 'string' && Boolean(opt.trim()))
          : undefined;
        return {
          id: rawItem.id,
          categoryId: rawItem.categoryId,
          name: rawItem.name,
          description: typeof rawItem.description === 'string' ? rawItem.description : '',
          price: Number(rawItem.price) || 0,
          ...(parsedPriceMax !== undefined ? { priceMax: parsedPriceMax } : {}),
          ...(parsedOptions && parsedOptions.length > 0 ? { options: parsedOptions } : {}),
          image: typeof rawItem.image === 'string' ? rawItem.image : '',
          available: typeof rawItem.available === 'boolean' ? rawItem.available : true,
        };
      });

    const validMapsUrl =
      typeof obj.googleMapsUrl === 'string' && /^https?:\/\/\S+$/i.test(obj.googleMapsUrl.trim())
        ? obj.googleMapsUrl.trim()
        : DEFAULT_DATABASE.googleMapsUrl ?? RESTAURANT_CONFIG.googleMapsUrl;
    const validReviewUrl =
      typeof obj.googleReviewUrl === 'string' && /^https?:\/\/\S+$/i.test(obj.googleReviewUrl.trim())
        ? obj.googleReviewUrl.trim()
        : DEFAULT_DATABASE.googleReviewUrl ?? RESTAURANT_CONFIG.googleReviewUrl;
    const validInstagramUrl =
      typeof obj.instagramUrl === 'string' && /^https?:\/\/\S+$/i.test(obj.instagramUrl.trim())
        ? obj.instagramUrl.trim()
        : DEFAULT_DATABASE.instagramUrl ?? RESTAURANT_CONFIG.socials.instagram;
    const validFacebookUrl =
      typeof obj.facebookUrl === 'string' && /^https?:\/\/\S+$/i.test(obj.facebookUrl.trim())
        ? obj.facebookUrl.trim()
        : DEFAULT_DATABASE.facebookUrl ?? RESTAURANT_CONFIG.socials.facebook;

    return {
      version: 3,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
      viewOnlyMode:
        typeof obj.viewOnlyMode === 'boolean'
          ? obj.viewOnlyMode
          : Boolean(DEFAULT_DATABASE.viewOnlyMode),
      festiveChristmasMode:
        typeof obj.festiveChristmasMode === 'boolean'
          ? obj.festiveChristmasMode
          : DEFAULT_DATABASE.festiveChristmasMode !== false,
      googleMapsUrl: validMapsUrl,
      googleReviewUrl: validReviewUrl,
      instagramUrl: validInstagramUrl,
      facebookUrl: validFacebookUrl,
      categories,
      items,
    };
  }

  private cloneDefault(): MenuDatabase {
    return {
      version: DEFAULT_DATABASE.version,
      updatedAt: DEFAULT_DATABASE.updatedAt,
      viewOnlyMode: Boolean(DEFAULT_DATABASE.viewOnlyMode),
      festiveChristmasMode: DEFAULT_DATABASE.festiveChristmasMode !== false,
      googleMapsUrl: DEFAULT_DATABASE.googleMapsUrl ?? RESTAURANT_CONFIG.googleMapsUrl,
      googleReviewUrl: DEFAULT_DATABASE.googleReviewUrl ?? RESTAURANT_CONFIG.googleReviewUrl,
      instagramUrl: DEFAULT_DATABASE.instagramUrl ?? RESTAURANT_CONFIG.socials.instagram,
      facebookUrl: DEFAULT_DATABASE.facebookUrl ?? RESTAURANT_CONFIG.socials.facebook,
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      items: DEFAULT_ITEMS.map((i) => ({
        ...i,
        ...(i.options ? { options: [...i.options] } : {}),
      })),
    };
  }
}

function generateMenuDataTsCode(db: MenuDatabase): string {
  const esc = (val: string) => JSON.stringify(val);
  const mapsUrl = db.googleMapsUrl?.trim() || RESTAURANT_CONFIG.googleMapsUrl;
  const reviewUrl = db.googleReviewUrl?.trim() || RESTAURANT_CONFIG.googleReviewUrl;
  const instaUrl = db.instagramUrl?.trim() || RESTAURANT_CONFIG.socials.instagram;
  const fbUrl = db.facebookUrl?.trim() || RESTAURANT_CONFIG.socials.facebook;
  const viewOnly = Boolean(db.viewOnlyMode);
  const christmas = db.festiveChristmasMode !== false;
  const publishedAt = new Date().toISOString();

  const sortedCats = [...db.categories].sort((a, b) => a.order - b.order);
  const catsLines = sortedCats
    .map(
      (c) =>
        `  { id: ${esc(c.id)}, name: ${esc(c.name)}, order: ${Math.round(c.order)} },`,
    )
    .join('\n');

  const itemsLines = db.items
    .map((item) => {
      const fields = [
        `    id: ${esc(item.id)},`,
        `    categoryId: ${esc(item.categoryId)},`,
        `    name: ${esc(item.name)},`,
        `    description: ${esc(item.description)},`,
        `    price: ${Math.round(item.price)},`,
      ];
      if (item.priceMax !== undefined && item.priceMax > item.price) {
        fields.push(`    priceMax: ${Math.round(item.priceMax)},`);
      }
      if (item.options && item.options.length > 0) {
        fields.push(`    options: ${JSON.stringify(item.options)},`);
      }
      fields.push(`    image: ${esc(item.image)},`);
      fields.push(`    available: ${Boolean(item.available)},`);
      return `  {\n${fields.join('\n')}\n  },`;
    })
    .join('\n');

  return [
    `export interface MenuCategory {`,
    `  id: string;`,
    `  name: string;`,
    `  order: number;`,
    `}`,
    ``,
    `export interface MenuItem {`,
    `  id: string;`,
    `  categoryId: string;`,
    `  name: string;`,
    `  description: string;`,
    `  price: number;`,
    `  priceMax?: number;`,
    `  options?: string[];`,
    `  image: string;`,
    `  available: boolean;`,
    `}`,
    ``,
    `export interface MenuDatabase {`,
    `  version: number;`,
    `  updatedAt: string;`,
    `  viewOnlyMode?: boolean;`,
    `  festiveChristmasMode?: boolean;`,
    `  googleMapsUrl?: string;`,
    `  googleReviewUrl?: string;`,
    `  instagramUrl?: string;`,
    `  facebookUrl?: string;`,
    `  categories: MenuCategory[];`,
    `  items: MenuItem[];`,
    `}`,
    ``,
    `export const DEFAULT_GOOGLE_MAPS_URL =`,
    `  ${esc(mapsUrl)};`,
    ``,
    `export const DEFAULT_GOOGLE_REVIEW_URL =`,
    `  ${esc(reviewUrl)};`,
    ``,
    `export const DEFAULT_INSTAGRAM_URL =`,
    `  ${esc(instaUrl)};`,
    ``,
    `export const DEFAULT_FACEBOOK_URL =`,
    `  ${esc(fbUrl)};`,
    ``,
    `export const DEFAULT_CATEGORIES: MenuCategory[] = [`,
    catsLines,
    `];`,
    ``,
    `export const DEFAULT_ITEMS: MenuItem[] = [`,
    itemsLines,
    `];`,
    ``,
    `export const DEFAULT_DATABASE: MenuDatabase = {`,
    `  version: 3,`,
    `  updatedAt: ${esc(publishedAt)},`,
    `  viewOnlyMode: ${viewOnly},`,
    `  festiveChristmasMode: ${christmas},`,
    `  googleMapsUrl: DEFAULT_GOOGLE_MAPS_URL,`,
    `  googleReviewUrl: DEFAULT_GOOGLE_REVIEW_URL,`,
    `  instagramUrl: DEFAULT_INSTAGRAM_URL,`,
    `  facebookUrl: DEFAULT_FACEBOOK_URL,`,
    `  categories: DEFAULT_CATEGORIES,`,
    `  items: DEFAULT_ITEMS,`,
    `};`,
    ``,
  ].join('\n');
}

const menuRepository: MenuRepository = new LocalStorageMenuRepository();

/* ============================================================================
 * 4.ب خدمة التحليلات والإحصائيات المحلية (LocalStorage + Google Analytics 4)
 * ========================================================================== */
const LOCAL_EVENTS_KEY = 'layla_analytics_events_v1';
const LOCAL_ORDERS_KEY = 'layla_orders_log_v1';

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
        { item_id: 'hot-1', name: 'قهوة (قهوة دبل)', quantity: 2, unit_price: 170, line_total: 340 },
        { item_id: 'sweet-1', name: 'كريب (لوتس)', quantity: 1, unit_price: 280, line_total: 280 },
      ],
      total_syp: 620,
      notes: 'القهوة وسط',
      created_at: atOffset(0, 20, 35),
    },
    {
      id: 'ord-demo-2',
      order_type: 'dine-in',
      table_or_address: 'طاولة 9',
      items: [
        { item_id: 'shisha-1', name: 'بولو', quantity: 1, unit_price: 240, line_total: 240 },
        { item_id: 'cold-8', name: 'موهيتو (كلاسيك)', quantity: 2, unit_price: 270, line_total: 540 },
      ],
      total_syp: 780,
      created_at: atOffset(0, 21, 15),
    },
    {
      id: 'ord-demo-3',
      order_type: 'delivery',
      table_or_address: 'المزة — شارع الفيلات',
      items: [
        { item_id: 'cold-4', name: 'ميلك شيك (أوريو)', quantity: 2, unit_price: 300, line_total: 600 },
        { item_id: 'sweet-12', name: 'سان سيبيستيان (شوكولا)', quantity: 1, unit_price: 330, line_total: 330 },
      ],
      total_syp: 930,
      created_at: atOffset(1, 18, 40),
    },
    {
      id: 'ord-demo-4',
      order_type: 'dine-in',
      table_or_address: 'طاولة 2',
      items: [
        { item_id: 'sweet-2', name: 'بانكيك (بستاشيو)', quantity: 1, unit_price: 320, line_total: 320 },
        { item_id: 'hot-4', name: 'قهوة مُنكهة (سبانش لاتيه)', quantity: 2, unit_price: 260, line_total: 520 },
      ],
      total_syp: 840,
      created_at: atOffset(2, 11, 20),
    },
    {
      id: 'ord-demo-5',
      order_type: 'dine-in',
      table_or_address: 'طاولة 11',
      items: [
        { item_id: 'sweet-8', name: 'وافل (شوكولا)', quantity: 1, unit_price: 380, line_total: 380 },
        { item_id: 'cold-1', name: 'قهوة باردة (آيس كراميل)', quantity: 2, unit_price: 290, line_total: 580 },
      ],
      total_syp: 960,
      created_at: atOffset(4, 22, 10),
    },
    {
      id: 'ord-demo-6',
      order_type: 'delivery',
      table_or_address: 'أبو رمانة — قرب الحديقة',
      items: [
        { item_id: 'sweet-13', name: 'سلطة فواكي (نوتيلا)', quantity: 2, unit_price: 400, line_total: 800 },
        { item_id: 'cold-7', name: 'طبيعي فريش (منغا)', quantity: 1, unit_price: 240, line_total: 240 },
      ],
      total_syp: 1040,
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

    const itemsCount = orderItems.reduce((s, x) => s + x.quantity, 0);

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
        items_count: itemsCount,
      },
    });

    trackGtagEvent('whatsapp_order', {
      total_amount: params.totalSyp,
      value: params.totalSyp,
      currency: 'SYP',
      items_count: itemsCount,
      order_type: params.orderType,
    });
  },

  fetchDashboardData(): {
    events: AnalyticsEventRecord[];
    orders: OrderLogRecord[];
  } {
    return {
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

  params.entries.forEach(({ item, selectedOption, quantity }, idx) => {
    const label = selectedOption ? `${item.name} (${selectedOption})` : item.name;
    if (item.price > 0) {
      lines.push(
        `${idx + 1}. ${label} × ${quantity} (${formatItemPriceRange(item)}) = *${formatSYP(
          item.price * quantity,
        )}*`,
      );
    } else {
      lines.push(`${idx + 1}. ${label} × ${quantity} (حسب الاختيار)`);
    }
  });

  lines.push('--------------------------------');
  lines.push(`*المجموع التقديري:* *${formatSYP(params.total)}*`);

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
 * 6.ب استخراج الشعار مفرغاً بدون خلفية زيتونية عبر HTML5 Canvas
 * ========================================================================== */
function TransparentBrandLogo({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const [transparentSrc, setTransparentSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const maxDim = 768;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setFailed(true);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        let minX = w;
        let minY = h;
        let maxX = -1;
        let maxY = -1;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];

            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            const redness = r - g;

            // Olive texture has low blue (<=110) and luma (<=170), whereas beige ink has luma >= 185 and blue >= 136.
            const beigeLumaScore = Math.max(0, Math.min(1, (luma - 172) / 18));
            const beigeBlueScore = Math.max(0, Math.min(1, (b - 114) / 22));
            const beigeScore = Math.min(beigeLumaScore, beigeBlueScore);

            // Red diacritics have strong R-G separation (>=45), whereas olive texture stays <=19.
            const redScore = Math.max(0, Math.min(1, (redness - 24) / 24));
            const alphaNorm = Math.max(beigeScore, redScore);
            const alphaByte = Math.round(alphaNorm * 255);

            data[idx + 3] = alphaByte;

            // Only de-fringe thin semi-transparent anti-aliased edge pixels, preserving exact interior colors
            if (alphaByte > 0 && alphaByte < 235) {
              if (beigeScore >= redScore) {
                data[idx] = Math.round(r * 0.45 + 235 * 0.55);
                data[idx + 1] = Math.round(g * 0.45 + 207 * 0.55);
                data[idx + 2] = Math.round(b * 0.45 + 161 * 0.55);
              } else {
                data[idx] = Math.round(r * 0.45 + 151 * 0.55);
                data[idx + 1] = Math.round(g * 0.45 + 49 * 0.55);
                data[idx + 2] = Math.round(b * 0.45 + 9 * 0.55);
              }
            }

            if (alphaByte > 64) {
              if (x < minX) minX = x;
              if (y < minY) minY = y;
              if (x > maxX) maxX = x;
              if (y > maxY) maxY = y;
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);

        if (maxX <= minX || maxY <= minY) {
          setFailed(true);
          return;
        }

        const pad = 6;
        const cropX = Math.max(0, minX - pad);
        const cropY = Math.max(0, minY - pad);
        const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
        const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

        const outCanvas = document.createElement('canvas');
        outCanvas.width = cropW;
        outCanvas.height = cropH;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          setFailed(true);
          return;
        }

        outCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
        const resultUrl = outCanvas.toDataURL('image/png');
        if (!cancelled) {
          setTransparentSrc(resultUrl);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    img.onerror = () => {
      if (!cancelled) setFailed(true);
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  if (failed || !transparentSrc) {
    return (
      <span className="font-display-arabic text-5xl sm:text-6xl font-bold text-[#EBCFA1] drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)] leading-none select-none">
        {RESTAURANT_CONFIG.brandName}
      </span>
    );
  }

  return (
    <img
      src={transparentSrc}
      alt={alt}
      className="mx-auto w-[215px] sm:w-[275px] md:w-[310px] max-w-full h-auto max-h-28 sm:max-h-36 object-contain select-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.42)]"
    />
  );
}

/* ============================================================================
 * 6.ج زينة أجواء الكريسماس الشتوية للهيدر (غصن صنوبر SVG + ندفات ثلج هادئة)
 * ========================================================================== */
const HEADER_SNOWFLAKES = [
  { left: '6%', size: 4, dur: '11.5s', delay: '-2.1s', drift: '10px', opacity: 0.28 },
  { left: '14%', size: 2.5, dur: '14s', delay: '-7.5s', drift: '-8px', opacity: 0.2 },
  { left: '22%', size: 3.5, dur: '10.2s', delay: '-4.2s', drift: '12px', opacity: 0.25 },
  { left: '31%', size: 2.5, dur: '13.4s', delay: '-9.1s', drift: '-6px', opacity: 0.18 },
  { left: '41%', size: 4.5, dur: '12.6s', delay: '-1.5s', drift: '9px', opacity: 0.22 },
  { left: '52%', size: 3, dur: '15.2s', delay: '-6.8s', drift: '-10px', opacity: 0.2 },
  { left: '61%', size: 4, dur: '10.8s', delay: '-3.4s', drift: '8px', opacity: 0.26 },
  { left: '70%', size: 2.5, dur: '13.8s', delay: '-10.4s', drift: '-7px', opacity: 0.18 },
  { left: '79%', size: 4.5, dur: '11.8s', delay: '-5.2s', drift: '11px', opacity: 0.28 },
  { left: '87%', size: 3, dur: '14.5s', delay: '-8.3s', drift: '-9px', opacity: 0.22 },
  { left: '94%', size: 3.5, dur: '12.1s', delay: '-2.9s', drift: '7px', opacity: 0.26 },
] as const;

function PineCornerBranchSvg({ prefix }: { prefix: string }) {
  return (
    <svg
      viewBox="0 0 240 190"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-auto w-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.32)]"
    >
      <defs>
        <radialGradient id={`${prefix}-gold-orb`} cx="35%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#FFF7E2" />
          <stop offset="42%" stopColor="#EBCFA1" />
          <stop offset="100%" stopColor="#9B7532" />
        </radialGradient>
        <radialGradient id={`${prefix}-red-orb`} cx="35%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#E57A5F" />
          <stop offset="48%" stopColor="#A9331B" />
          <stop offset="100%" stopColor="#5D180B" />
        </radialGradient>
        <linearGradient id={`${prefix}-pine-grad`} x1="240" y1="0" x2="80" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D3828" />
          <stop offset="60%" stopColor="#2F5137" />
          <stop offset="100%" stopColor="#4A643D" />
        </linearGradient>
      </defs>

      {/* Swinging Gold Ornament (Outer Right) */}
      <g className="layla-ornament-sway-a">
        <line x1="192" y1="24" x2="192" y2="74" stroke="#EBCFA1" strokeOpacity="0.72" strokeWidth="1" />
        <rect x="188.5" y="72" width="7" height="5" rx="1.2" fill="#EBCFA1" />
        <circle cx="192" cy="70.5" r="2.2" stroke="#EBCFA1" strokeWidth="1" fill="none" />
        <circle cx="192" cy="91" r="14.5" fill={`url(#${prefix}-gold-orb)`} />
        <ellipse cx="187" cy="85" rx="3.8" ry="2.2" transform="rotate(-25 187 85)" fill="#FFFFFF" fillOpacity="0.48" />
        <path
          d="M192 84.5L193.3 89.2L198 90.5L193.3 91.8L192 96.5L190.7 91.8L186 90.5L190.7 89.2Z"
          fill="#55512B"
          fillOpacity="0.32"
        />
      </g>

      {/* Swinging Terracotta-Red Ornament (Inner) */}
      <g className="layla-ornament-sway-b">
        <line x1="138" y1="32" x2="138" y2="66" stroke="#EBCFA1" strokeOpacity="0.68" strokeWidth="0.9" />
        <rect x="135" y="64.5" width="6" height="4.2" rx="1" fill="#EBCFA1" />
        <circle cx="138" cy="63" r="1.8" stroke="#EBCFA1" strokeWidth="0.9" fill="none" />
        <circle cx="138" cy="80" r="11.5" fill={`url(#${prefix}-red-orb)`} />
        <ellipse cx="134" cy="75.5" rx="3" ry="1.8" transform="rotate(-25 134 75.5)" fill="#FFFFFF" fillOpacity="0.36" />
        <circle cx="141" cy="83.5" r="1.1" fill="#EBCFA1" fillOpacity="0.75" />
      </g>

      {/* Small Twinkling Ambient Stars */}
      <g className="layla-twinkle">
        <path
          d="M90 22L91.3 26.2L95.5 27.5L91.3 28.8L90 33L88.7 28.8L84.5 27.5L88.7 26.2Z"
          fill="#EFE1C1"
          fillOpacity="0.85"
        />
      </g>
      <g className="layla-twinkle" style={{ animationDelay: '-1.8s' }}>
        <path
          d="M164 110L165 113L168 114L165 115L164 118L163 115L160 114L163 113Z"
          fill="#F4C430"
          fillOpacity="0.72"
        />
      </g>
      <g className="layla-twinkle" style={{ animationDelay: '-0.9s' }}>
        <path
          d="M220 116L221 119.2L224.2 120.2L221 121.2L220 124.4L219 121.2L215.8 120.2L219 119.2Z"
          fill="#EFE1C1"
          fillOpacity="0.75"
        />
      </g>

      {/* Winter Pine Branch & Layered Needles Hugging Upper Corner */}
      <g strokeLinecap="round">
        {/* Back dark evergreen needles */}
        <g stroke="#183223" strokeWidth="2.1">
          <path d="M236 4L216 18M236 4L224 27M222 10L202 28M222 10L210 34M206 16L184 36M206 16L198 42M188 22L168 44M188 22L179 49M170 28L148 48M170 28L161 52M150 32L130 50M150 32L141 54M132 34L112 46M132 34L122 50M114 33L96 39M114 33L104 46" />
          <path d="M230 12L238 34M216 20L226 42M198 25L210 47M178 30L188 52M158 34L168 54" />
        </g>

        {/* Secondary branch needles */}
        <g stroke={`url(#${prefix}-pine-grad)`} strokeWidth="1.75">
          <path d="M234 7L210 10M226 12L204 16M214 16L190 21M198 21L176 26M182 26L158 30M162 30L140 33M142 33L122 33M122 33L104 28M104 30L92 22" />
          <path d="M228 14L219 36M212 20L201 41M192 25L182 46M172 30L164 49M152 33L146 50M132 34L126 48M112 32L105 42" />
          <path d="M232 22L236 46M220 28L225 50M204 31L212 52" />
        </g>

        {/* Delicate warm olive-gold needle highlights */}
        <g stroke="#C6B178" strokeOpacity="0.45" strokeWidth="1">
          <path d="M224 12L208 24M204 18L188 32M182 24L166 39M158 30L143 43M136 33L120 42M115 32L101 36" />
          <path d="M214 22L208 38M190 27L185 43M166 32L162 46" />
        </g>

        {/* Woody stem */}
        <path
          d="M242 2C206 16 154 34 102 32"
          stroke="#4E4226"
          strokeWidth="3.2"
          fill="none"
        />
        <path
          d="M242 2C206 16 154 34 102 32"
          stroke="#8C7648"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          fill="none"
        />
      </g>

      {/* Tiny warm festive berries / buds */}
      <circle cx="192" cy="24" r="2.6" fill="#A9331B" />
      <circle cx="187.5" cy="22" r="2.1" fill="#C4462A" />
      <circle cx="138" cy="32.5" r="2.3" fill="#A9331B" />
      <circle cx="134" cy="30.8" r="1.8" fill="#EBCFA1" />
    </svg>
  );
}

function FestiveHeaderDecoration() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Gentle Translucent Snowflakes in Header Background Only */}
      <div className="absolute inset-0 z-[1]">
        {HEADER_SNOWFLAKES.map((flake, idx) => (
          <span
            key={idx}
            className="layla-snowflake absolute top-0 rounded-full bg-[#F7F1E3] shadow-[0_0_6px_rgba(239,225,193,0.45)]"
            style={
              {
                left: flake.left,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                animationDelay: flake.delay,
                '--snow-dur': flake.dur,
                '--snow-drift': flake.drift,
                '--snow-opacity': String(flake.opacity),
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Upper-Right Corner Pine Branch & Ornaments (Safe clearance for mobile centered logo) */}
      <div className="absolute top-0 right-0 z-[5] w-[116px] sm:w-[185px] md:w-[225px]">
        <PineCornerBranchSvg prefix="layla-xmas-r" />
      </div>

      {/* Upper-Left Symmetrical Accent on Tablet & Desktop */}
      <div className="hidden sm:block absolute top-0 left-0 z-[5] w-[160px] md:w-[205px] -scale-x-100 opacity-85">
        <PineCornerBranchSvg prefix="layla-xmas-l" />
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
  cart,
  viewOnlyMode,
  onAdd,
  onDecrease,
  onOpenDetails,
  onOpenCart,
}: {
  item: MenuItem;
  categoryName: string;
  cart: Record<string, number>;
  viewOnlyMode: boolean;
  onAdd: (item: MenuItem, option?: string) => void;
  onDecrease: (cartKey: string) => void;
  onOpenDetails: (item: MenuItem) => void;
  onOpenCart: () => void;
}) {
  const [imageError, setImageError] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string>(item.options?.[0] ?? '');
  const [showAllOptions, setShowAllOptions] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [item.image]);

  useEffect(() => {
    if (item.options && item.options.length > 0) {
      if (!selectedOption || !item.options.includes(selectedOption)) {
        setSelectedOption(item.options[0]);
      }
    } else {
      setSelectedOption('');
    }
  }, [item.options, selectedOption]);

  const hasValidImage = Boolean(item.image?.trim()) && !imageError;
  const optionsList = item.options ?? [];
  const activeOption = optionsList.length > 0 ? selectedOption || optionsList[0] : '';
  const activeCartKey = activeOption ? `${item.id}::${activeOption}` : item.id;
  const activeQuantity = cart[activeCartKey] ?? 0;

  // Total across all flavor variants of this item in cart
  const totalItemInCart = Object.entries(cart).reduce((sum, [key, qty]) => {
    if (key === item.id || key.startsWith(`${item.id}::`)) {
      return sum + qty;
    }
    return sum;
  }, 0);

  const visibleOptions = showAllOptions ? optionsList : optionsList.slice(0, 6);
  const hasMoreOptions = optionsList.length > 6;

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
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 gap-3.5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#B8C4BE]">
            <div className="flex items-center gap-2">
              <span>{categoryName}</span>
              {!item.available && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FFD147]">غير متوفر</span>
                </>
              )}
            </div>
            {!viewOnlyMode && totalItemInCart > 0 && (
              <span className="text-[11px] font-bold text-[#FFD147] tabular-nums">
                في السلة: {totalItemInCart}
              </span>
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

          {/* Options / Flavors */}
          {optionsList.length > 0 && (
            <div className="pt-1 space-y-1.5">
              <p className="text-[11px] font-semibold text-[#B8C4BE]">
                {viewOnlyMode ? 'النكهات والخيارات المتوفرة:' : 'اختر النكهة أو الإضافة:'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {visibleOptions.map((opt) => {
                  const isSelected = !viewOnlyMode && activeOption === opt;
                  return viewOnlyMode ? (
                    <span
                      key={opt}
                      className="rounded-lg border border-[#F4C430]/20 bg-[#132A22]/80 px-2.5 py-1 text-xs font-medium text-[#F5F2EB]"
                    >
                      {opt}
                    </span>
                  ) : (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedOption(opt)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#FFD147] bg-[#F4C430] text-[#132A22] font-bold'
                          : 'border-[#F4C430]/20 bg-[#132A22]/75 text-[#E5E0D3] hover:border-[#F4C430]/50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
                {hasMoreOptions && (
                  <button
                    type="button"
                    onClick={() => setShowAllOptions((v) => !v)}
                    className="rounded-lg border border-[#F4C430]/25 bg-[#10241D] px-2.5 py-1 text-xs font-bold text-[#FFD147] hover:bg-[#16342A] cursor-pointer"
                  >
                    {showAllOptions ? 'عرض أقل' : `+${optionsList.length - 6} المزيد`}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Price in SYP & Action Footer */}
        <div className="space-y-2.5 pt-2.5 border-t border-[#F4C430]/12">
          <div className="flex items-center justify-between gap-3">
            <div className="text-base sm:text-lg font-extrabold text-[#FFD147] tabular-nums whitespace-nowrap">
              {formatItemPriceRange(item)}
            </div>

            {!viewOnlyMode && (
              !item.available ? (
                <button
                  type="button"
                  disabled
                  className="min-h-[44px] px-4 rounded-xl bg-[#132A22] text-[#8E9E97] text-sm font-medium cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  غير متاح
                </button>
              ) : activeQuantity === 0 ? (
                <button
                  type="button"
                  onClick={() => onAdd(item, activeOption || undefined)}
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
                    onClick={() => onAdd(item, activeOption || undefined)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] transition-colors cursor-pointer"
                  >
                    <Plus className="h-4 w-4 stroke-[2.5]" />
                  </button>
                  <span className="min-w-[2rem] text-center text-sm font-bold text-[#FFD147] tabular-nums">
                    {activeQuantity}
                  </span>
                  <button
                    type="button"
                    aria-label={`إنقاص كمية ${item.name}`}
                    onClick={() => onDecrease(activeCartKey)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1B3B30] hover:bg-[#244D3F] text-[#F5F2EB] transition-colors cursor-pointer"
                  >
                    <Minus className="h-4 w-4 stroke-[2.5]" />
                  </button>
                </div>
              )
            )}
          </div>

          {!viewOnlyMode && item.available && totalItemInCart > 0 && (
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
  onAdd: (item: MenuItem, option?: string) => void;
  onDecrease: (cartKey: string) => void;
  onRemove: (cartKey: string) => void;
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
                {entries.map(({ cartKey, item, selectedOption, quantity }) => (
                  <li key={cartKey} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-bold text-[#F5F2EB] truncate">
                        {item.name}
                        {selectedOption ? ` — ${selectedOption}` : ''}
                      </p>
                      <p className="text-xs font-bold text-[#FFD147] tabular-nums">
                        {item.price > 0 ? formatSYP(item.price * quantity) : 'حسب الاختيار'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAdd(item, selectedOption)}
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
                        onClick={() => onDecrease(cartKey)}
                        aria-label={`إنقاص ${item.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#132A22] text-[#F5F2EB] hover:bg-[#244D3F] cursor-pointer"
                      >
                        <Minus className="h-4 w-4 stroke-[2.5]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(cartKey)}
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
  cart,
  cartCount,
  cartTotal,
  viewOnlyMode,
  onClose,
  onAdd,
  onDecrease,
  onOpenCart,
}: {
  item: MenuItem | null;
  categoryName: string;
  cart: Record<string, number>;
  cartCount: number;
  cartTotal: number;
  viewOnlyMode: boolean;
  onClose: () => void;
  onAdd: (item: MenuItem, option?: string) => void;
  onDecrease: (cartKey: string) => void;
  onOpenCart: () => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string>('');

  useEffect(() => {
    setImgErr(false);
    setSelectedOption(item?.options?.[0] ?? '');
  }, [item?.id]);

  if (!item) return null;

  const hasValidImage = Boolean(item.image?.trim()) && !imgErr;
  const optionsList = item.options ?? [];
  const activeOption = optionsList.length > 0 ? selectedOption || optionsList[0] : '';
  const activeCartKey = activeOption ? `${item.id}::${activeOption}` : item.id;
  const quantity = cart[activeCartKey] ?? 0;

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

      <div className="relative z-10 max-h-[90dvh] w-full sm:max-w-md flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#F4C430]/30 bg-[#132A22] overflow-hidden shadow-2xl">
        <div className="relative aspect-[4/3] w-full shrink-0 bg-[#10241D]">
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

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs text-[#B8C4BE]">{categoryName}</p>
            <h3 className="text-xl font-bold text-[#F5F2EB]">{item.name}</h3>
            {item.description && (
              <p className="text-sm text-[#D2CEC3] leading-relaxed">{item.description}</p>
            )}
          </div>

          {optionsList.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#D2CEC3]">
                {viewOnlyMode ? 'النكهات والخيارات المتوفرة:' : 'اختر النكهة أو الإضافة:'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {optionsList.map((opt) => {
                  const isSelected = !viewOnlyMode && activeOption === opt;
                  return viewOnlyMode ? (
                    <span
                      key={opt}
                      className="rounded-lg border border-[#F4C430]/25 bg-[#1B3B30] px-3 py-1.5 text-xs font-medium text-[#F5F2EB]"
                    >
                      {opt}
                    </span>
                  ) : (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedOption(opt)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#FFD147] bg-[#F4C430] text-[#132A22]'
                          : 'border-[#F4C430]/20 bg-[#1B3B30] text-[#F5F2EB] hover:border-[#F4C430]/50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F4C430]/15">
            <span className="text-xl font-extrabold text-[#FFD147] tabular-nums">
              {formatItemPriceRange(item)}
            </span>

            {!viewOnlyMode && (
              !item.available ? (
                <span className="px-4 py-2 rounded-xl bg-[#1B3B30] text-xs font-bold text-[#FFD147]">
                  غير متوفر حالياً
                </span>
              ) : quantity === 0 ? (
                <button
                  type="button"
                  onClick={() => onAdd(item, activeOption || undefined)}
                  className="min-h-[46px] px-5 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                  <span>إضافة للسلة</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 rounded-xl bg-[#1B3B30] p-1 border border-[#F4C430]/35">
                  <button
                    type="button"
                    onClick={() => onAdd(item, activeOption || undefined)}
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
                    onClick={() => onDecrease(activeCartKey)}
                    aria-label="إنقاص"
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#132A22] text-[#F5F2EB] cursor-pointer"
                  >
                    <Minus className="h-4 w-4 stroke-[2.5]" />
                  </button>
                </div>
              )
            )}
          </div>

          {!viewOnlyMode && cartCount > 0 && (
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
  const [loading, setLoading] = useState(false);
  const [events, setEvents] = useState<AnalyticsEventRecord[]>([]);
  const [orders, setOrders] = useState<OrderLogRecord[]>([]);

  const loadAnalytics = () => {
    setLoading(true);
    const result = analyticsService.fetchDashboardData();
    setEvents(result.events);
    setOrders(result.orders);
    setLoading(false);
  };

  useEffect(() => {
    loadAnalytics();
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

  return (
    <div className="space-y-5">
      {/* Top Status & Controls Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#F4C430]/20 bg-[#1B3B30] p-3.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FFD147]">
            <Database className="h-4 w-4" />
            <span>الإحصائيات المحلية (LocalStorage + GA4)</span>
          </div>
          <p className="text-[11px] text-[#B8C4BE]">
            تعمل جميع البيانات محلياً على الجهاز، مع إرسال أحداث التفاعل إلى Google Analytics 4.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAnalytics}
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
  const [itemPriceMax, setItemPriceMax] = useState('');
  const [itemOptionsText, setItemOptionsText] = useState('');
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

  // Google Maps, Review & Social links state (editable inside Admin Panel)
  const [mapsUrlInput, setMapsUrlInput] = useState(
    db.googleMapsUrl ?? RESTAURANT_CONFIG.googleMapsUrl,
  );
  const [reviewUrlInput, setReviewUrlInput] = useState(
    db.googleReviewUrl ?? RESTAURANT_CONFIG.googleReviewUrl,
  );
  const [instagramUrlInput, setInstagramUrlInput] = useState(
    db.instagramUrl ?? RESTAURANT_CONFIG.socials.instagram,
  );
  const [facebookUrlInput, setFacebookUrlInput] = useState(
    db.facebookUrl ?? RESTAURANT_CONFIG.socials.facebook,
  );
  const [copiedMenuData, setCopiedMenuData] = useState(false);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMapsUrlInput(db.googleMapsUrl ?? RESTAURANT_CONFIG.googleMapsUrl);
      setReviewUrlInput(db.googleReviewUrl ?? RESTAURANT_CONFIG.googleReviewUrl);
      setInstagramUrlInput(db.instagramUrl ?? RESTAURANT_CONFIG.socials.instagram);
      setFacebookUrlInput(db.facebookUrl ?? RESTAURANT_CONFIG.socials.facebook);
    }
  }, [isOpen, db.googleMapsUrl, db.googleReviewUrl, db.instagramUrl, db.facebookUrl]);

  if (!isOpen) return null;

  const sortedCategories = [...db.categories].sort((a, b) => a.order - b.order);

  const handleToggleViewOnlyMode = (viewOnly: boolean) => {
    onUpdateDb({ ...db, viewOnlyMode: viewOnly });
    onNotify(
      viewOnly
        ? 'تم التبديل إلى وضع العرض فقط (View-Only)'
        : 'تم تفعيل وضع الطلبات (السلة وواتساب)',
    );
  };

  const handleToggleFestiveChristmasMode = (enabled: boolean) => {
    onUpdateDb({ ...db, festiveChristmasMode: enabled });
    onNotify(
      enabled
        ? 'تم تفعيل أجواء الكريسماس في الهيدر'
        : 'تم إيقاف زينة الكريسماس في الهيدر',
    );
  };

  const handleSaveExternalLinks = (e: React.FormEvent) => {
    e.preventDefault();
    const nextMaps = mapsUrlInput.trim() || RESTAURANT_CONFIG.googleMapsUrl;
    const nextReview = reviewUrlInput.trim() || RESTAURANT_CONFIG.googleReviewUrl;
    const nextInstagram = instagramUrlInput.trim() || RESTAURANT_CONFIG.socials.instagram;
    const nextFacebook = facebookUrlInput.trim() || RESTAURANT_CONFIG.socials.facebook;
    if (
      !/^https?:\/\/\S+$/i.test(nextMaps) ||
      !/^https?:\/\/\S+$/i.test(nextReview) ||
      !/^https?:\/\/\S+$/i.test(nextInstagram) ||
      !/^https?:\/\/\S+$/i.test(nextFacebook)
    ) {
      onNotify('يرجى إدخال روابط صحيحة تبدأ بـ https://');
      return;
    }
    onUpdateDb({
      ...db,
      googleMapsUrl: nextMaps,
      googleReviewUrl: nextReview,
      instagramUrl: nextInstagram,
      facebookUrl: nextFacebook,
    });
    onNotify('تم حفظ جميع روابط الخريطة والتواصل بنجاح');
  };

  const handleResetExternalLinks = () => {
    setMapsUrlInput(RESTAURANT_CONFIG.googleMapsUrl);
    setReviewUrlInput(RESTAURANT_CONFIG.googleReviewUrl);
    setInstagramUrlInput(RESTAURANT_CONFIG.socials.instagram);
    setFacebookUrlInput(RESTAURANT_CONFIG.socials.facebook);
    onUpdateDb({
      ...db,
      googleMapsUrl: RESTAURANT_CONFIG.googleMapsUrl,
      googleReviewUrl: RESTAURANT_CONFIG.googleReviewUrl,
      instagramUrl: RESTAURANT_CONFIG.socials.instagram,
      facebookUrl: RESTAURANT_CONFIG.socials.facebook,
    });
    onNotify('تمت استعادة الروابط المباشرة الافتراضية');
  };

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
    setItemPriceMax('');
    setItemOptionsText('');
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
    setItemPriceMax(item.priceMax ? String(item.priceMax) : '');
    setItemOptionsText(item.options?.join('، ') ?? '');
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
    const numericPrice = itemPrice.trim() === '' ? 0 : Number(itemPrice);
    const numericPriceMax = itemPriceMax.trim() === '' ? undefined : Number(itemPriceMax);
    const parsedOptions = itemOptionsText
      .split(/[,،\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (!trimmedName || !itemCategory || Number.isNaN(numericPrice) || numericPrice < 0) {
      onNotify('يرجى إدخال اسم الصنف وسعر صحيح بالليرة السورية');
      return;
    }

    const validPriceMax =
      numericPriceMax !== undefined &&
      !Number.isNaN(numericPriceMax) &&
      numericPriceMax > numericPrice
        ? Math.round(numericPriceMax)
        : undefined;

    if (editingItem) {
      const updatedItems = db.items.map((it) =>
        it.id === editingItem.id
          ? {
              ...it,
              name: trimmedName,
              categoryId: itemCategory,
              price: Math.round(numericPrice),
              priceMax: validPriceMax,
              options: parsedOptions.length > 0 ? parsedOptions : undefined,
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
        ...(validPriceMax !== undefined ? { priceMax: validPriceMax } : {}),
        ...(parsedOptions.length > 0 ? { options: parsedOptions } : {}),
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

  const handleCopyMenuDataCode = async () => {
    const code = generateMenuDataTsCode(db);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedMenuData(true);
      window.setTimeout(() => setCopiedMenuData(false), 3000);
      onNotify('تم نسخ كود menuData كاملاً مع الأسعار وإعدادات الموقع');
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        setCopiedMenuData(true);
        window.setTimeout(() => setCopiedMenuData(false), 3000);
        onNotify('تم نسخ كود menuData كاملاً مع الأسعار وإعدادات الموقع');
      } catch {
        onNotify('تعذر النسخ التلقائي، يرجى استخدام تصدير JSON');
      }
    }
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
            {/* Mode Toggle: Order Mode vs View-Only */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[#F4C430]/15 bg-[#10241D] px-4 py-2.5">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-[#FFD147]">وضع عرض المنيو للزبائن</p>
                <p className="text-[11px] text-[#B8C4BE]">
                  {db.viewOnlyMode
                    ? 'عرض الأسعار والنكهات فقط بدون سلة أو طلب واتساب.'
                    : 'تفعيل السلة وإضافة الأصناف وإرسال الطلبات عبر واتساب.'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#1B3B30] p-1 border border-[#F4C430]/20 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleViewOnlyMode(false)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    !db.viewOnlyMode
                      ? 'bg-[#F4C430] text-[#132A22]'
                      : 'text-[#D2CEC3] hover:text-[#F5F2EB]'
                  }`}
                >
                  وضع الطلبات
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleViewOnlyMode(true)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    db.viewOnlyMode
                      ? 'bg-[#F4C430] text-[#132A22]'
                      : 'text-[#D2CEC3] hover:text-[#F5F2EB]'
                  }`}
                >
                  عرض فقط (View-Only)
                </button>
              </div>
            </div>

            {/* Seasonal Toggle: Christmas Header Decoration */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[#F4C430]/15 bg-[#0F211B] px-4 py-2.5">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-[#EBCFA1] flex items-center gap-1.5">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5 text-[#A9331B]"
                    aria-hidden="true"
                  >
                    <path d="M12 2v20M4.93 7l14.14 10M4.93 17L19.07 7" />
                  </svg>
                  <span>أجواء الكريسماس (زينة الهيدر)</span>
                </p>
                <p className="text-[11px] text-[#B8C4BE]">
                  {db.festiveChristmasMode !== false
                    ? 'غصن الصنوبر والزينة الشتوية وندفات الثلج مفعّلة حالياً في الهيدر.'
                    : 'الزينة الموسمية متوقفة حالياً ويمكنك إعادة تفعيلها بأي وقت.'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#1B3B30] p-1 border border-[#F4C430]/20 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleFestiveChristmasMode(true)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    db.festiveChristmasMode !== false
                      ? 'bg-[#A9331B] text-[#EFE1C1]'
                      : 'text-[#D2CEC3] hover:text-[#F5F2EB]'
                  }`}
                >
                  مفعّلة
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleFestiveChristmasMode(false)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    db.festiveChristmasMode === false
                      ? 'bg-[#F4C430] text-[#132A22]'
                      : 'text-[#D2CEC3] hover:text-[#F5F2EB]'
                  }`}
                >
                  إيقاف
                </button>
              </div>
            </div>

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
                الروابط والنسخ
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
                            السعر / الحد الأدنى ({RESTAURANT_CONFIG.currency.symbol})
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="10"
                            value={itemPrice}
                            onChange={(e) => setItemPrice(e.target.value)}
                            placeholder="280 (أو 0 لحسب الاختيار)"
                            className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-sm text-[#F5F2EB] tabular-nums focus:border-[#FFD147] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#D2CEC3] mb-1">
                            الحد الأعلى للمجال السعري (اختياري)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="10"
                            value={itemPriceMax}
                            onChange={(e) => setItemPriceMax(e.target.value)}
                            placeholder="مثال: 370"
                            className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-sm text-[#F5F2EB] tabular-nums focus:border-[#FFD147] focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#D2CEC3] mb-1">
                            النكهات / الخيارات المتوفرة (مفصولة بفاصلة ،)
                          </label>
                          <input
                            type="text"
                            value={itemOptionsText}
                            onChange={(e) => setItemOptionsText(e.target.value)}
                            placeholder="مثال: شوكولا، لوتس، أوريو، بستاشيو"
                            className="w-full min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-sm text-[#F5F2EB] placeholder:text-[#8E9E97] focus:border-[#FFD147] focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2">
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
                                        step="10"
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
                                        {formatItemPriceRange(item)}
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

              {/* TAB 4: LINKS & BACKUP */}
              {activeTab === 'backup' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleSaveExternalLinks}
                    className="rounded-2xl border border-[#F4C430]/20 bg-[#1B3B30] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#FFD147]">
                        روابط خرائط جوجل والتواصل
                      </h3>
                      <button
                        type="button"
                        onClick={handleResetExternalLinks}
                        className="text-xs font-medium text-[#D2CEC3] hover:text-[#FFD147] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>استعادة الروابط الافتراضية</span>
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-xs font-medium text-[#D2CEC3] mb-1">
                          رابط زر "موقعنا على الخريطة 📍"
                        </label>
                        <input
                          type="url"
                          dir="ltr"
                          required
                          value={mapsUrlInput}
                          onChange={(e) => setMapsUrlInput(e.target.value)}
                          placeholder="https://www.google.com/maps/..."
                          className="w-full min-h-[42px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-xs sm:text-sm text-[#F5F2EB] focus:border-[#FFD147] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#D2CEC3] mb-1">
                          رابط زر "قيّم تجربتك على خرائط جوجل ⭐"
                        </label>
                        <input
                          type="url"
                          dir="ltr"
                          required
                          value={reviewUrlInput}
                          onChange={(e) => setReviewUrlInput(e.target.value)}
                          placeholder="https://www.google.com/maps/..."
                          className="w-full min-h-[42px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-xs sm:text-sm text-[#F5F2EB] focus:border-[#FFD147] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#D2CEC3] mb-1">
                          رابط إنستغرام (Instagram)
                        </label>
                        <input
                          type="url"
                          dir="ltr"
                          required
                          value={instagramUrlInput}
                          onChange={(e) => setInstagramUrlInput(e.target.value)}
                          placeholder="https://instagram.com/..."
                          className="w-full min-h-[42px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-xs sm:text-sm text-[#F5F2EB] focus:border-[#FFD147] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#D2CEC3] mb-1">
                          رابط فيسبوك (Facebook)
                        </label>
                        <input
                          type="url"
                          dir="ltr"
                          required
                          value={facebookUrlInput}
                          onChange={(e) => setFacebookUrlInput(e.target.value)}
                          placeholder="https://www.facebook.com/..."
                          className="w-full min-h-[42px] rounded-xl border border-[#F4C430]/25 bg-[#132A22] px-3.5 text-xs sm:text-sm text-[#F5F2EB] focus:border-[#FFD147] focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="min-h-[44px] px-5 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      حفظ الروابط
                    </button>
                  </form>

                  {/* Copy menuData.ts Code for GitHub Publishing */}
                  <div className="rounded-2xl border border-[#FFD147]/35 bg-[#16342A] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-[#FFD147]">
                          نشر التعديلات لجميع الزبائن (GitHub)
                        </h3>
                        <p className="text-xs text-[#D2CEC3] leading-relaxed">
                          انسخ كود <span dir="ltr" className="font-mono text-[#EBCFA1]">menuData.ts</span>{' '}
                          كاملاً والصقه في ملف البيانات على GitHub لتحديث الأسعار والإعدادات معاً
                          (زينة الكريسماس، وضع العرض/الطلبات، وروابط إنستغرام وفيسبوك وخرائط جوجل)
                          لجميع الأجهزة.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyMenuDataCode}
                      className="w-full min-h-[48px] px-4 rounded-xl bg-[#F4C430] hover:bg-[#FFD147] text-[#132A22] text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {copiedMenuData ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>تم نسخ كود البيانات بنجاح</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          <span>نسخ كود البيانات (Copy menuData)</span>
                        </>
                      )}
                    </button>
                  </div>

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
                        className="min-h-[48px] px-4 rounded-xl border border-[#F4C430]/35 bg-[#132A22] hover:bg-[#16352A] text-[#FFD147] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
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
                      سيتم استبدال القائمة الحالية بالمنيو الافتراضي الكامل لـ ليلى (4 أقسام و{' '}
                      {DEFAULT_ITEMS.length} صنفاً).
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
    const categoryName = categoryNameMap[item.categoryId] ?? 'أصناف مختارة';
    analyticsService.trackEvent('item_view', {
      itemId: item.id,
      itemName: item.name,
      categoryId: item.categoryId,
    });
    trackGtagEvent('view_item', {
      item_name: item.name,
      item_category: categoryName,
      item_id: item.id,
      currency: 'SYP',
      value: item.price,
      items: [
        {
          item_id: item.id,
          item_name: item.name,
          item_category: categoryName,
          price: item.price,
        },
      ],
    });
  };

  const activeGoogleMapsUrl = db.googleMapsUrl?.trim() || RESTAURANT_CONFIG.googleMapsUrl;
  const activeGoogleReviewUrl = db.googleReviewUrl?.trim() || RESTAURANT_CONFIG.googleReviewUrl;
  const activeInstagramUrl = db.instagramUrl?.trim() || RESTAURANT_CONFIG.socials.instagram;
  const activeFacebookUrl = db.facebookUrl?.trim() || RESTAURANT_CONFIG.socials.facebook;

  const handleGoogleReviewClick = () => {
    analyticsService.trackEvent('google_review_click');
    trackGtagEvent('google_review_click', {
      link_url: activeGoogleReviewUrl,
    });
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

  const isViewOnly = Boolean(db.viewOnlyMode);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.items.filter((item) => {
      const matchesCat = selectedCategoryId === 'all' || item.categoryId === selectedCategoryId;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.options ?? []).some((opt) => opt.toLowerCase().includes(q)) ||
        (categoryNameMap[item.categoryId] ?? '').toLowerCase().includes(q)
      );
    });
  }, [db.items, selectedCategoryId, searchQuery, categoryNameMap]);

  // Cart actions
  const handleAddToCart = (item: MenuItem, selectedOption?: string) => {
    if (!item.available || isViewOnly) return;
    const categoryName = categoryNameMap[item.categoryId] ?? 'أصناف مختارة';
    const cartKey = selectedOption ? `${item.id}::${selectedOption}` : item.id;
    const itemDisplayName = selectedOption ? `${item.name} (${selectedOption})` : item.name;

    if ((cart[cartKey] ?? 0) === 0) {
      analyticsService.trackEvent('item_view', {
        itemId: item.id,
        itemName: itemDisplayName,
        categoryId: item.categoryId,
      });
    }
    trackGtagEvent('add_to_cart', {
      item_name: itemDisplayName,
      price: item.price,
      value: item.price,
      currency: 'SYP',
      item_id: item.id,
      item_category: categoryName,
      items: [
        {
          item_id: item.id,
          item_name: itemDisplayName,
          item_category: categoryName,
          price: item.price,
          quantity: 1,
        },
      ],
    });
    setCart((prev) => ({
      ...prev,
      [cartKey]: (prev[cartKey] ?? 0) + 1,
    }));
  };

  const handleDecreaseFromCart = (cartKey: string) => {
    setCart((prev) => {
      const current = prev[cartKey] ?? 0;
      if (current <= 1) {
        const copy = { ...prev };
        delete copy[cartKey];
        return copy;
      }
      return { ...prev, [cartKey]: current - 1 };
    });
  };

  const handleRemoveFromCart = (cartKey: string) => {
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[cartKey];
      return copy;
    });
  };

  const handleClearCart = () => {
    setCart({});
    showToast('تم تفريغ السلة');
  };

  const cartEntries: CartEntry[] = useMemo(() => {
    const mapped: (CartEntry | null)[] = Object.entries(cart).map(([cartKey, quantity]) => {
      const sepIdx = cartKey.indexOf('::');
      const itemId = sepIdx >= 0 ? cartKey.slice(0, sepIdx) : cartKey;
      const selectedOption = sepIdx >= 0 ? cartKey.slice(sepIdx + 2) : undefined;
      const item = db.items.find((i) => i.id === itemId);
      if (!item || !item.available || quantity <= 0) return null;
      return selectedOption ? { cartKey, item, selectedOption, quantity } : { cartKey, item, quantity };
    });
    return mapped.filter((entry): entry is CartEntry => entry !== null);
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
       * 1. الهيدر الأنيق بشعار ليلى الترابي والبيج الدافئ + شريط بحث نحيف
       * ================================================================== */}
      <header className="relative overflow-hidden bg-[#3E3C20]">
        {/* Subtle Warm Cafeteria Texture Layer */}
        {!headerImgFailed && (
          <img
            src={RESTAURANT_CONFIG.headerImageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setHeaderImgFailed(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center scale-105 blur-[3px] opacity-25 mix-blend-luminosity"
          />
        )}

        {/* Earthy Olive to Deep Emerald Gradient matching layla-logo.jpg */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#55512B]/90 via-[#2E3822]/90 to-[#132A22]"
        />

        {/* Delicate Burgundy & Warm Beige Top Accent Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#756F38] via-[#A9331B] to-[#EFE1C1]/70"
        />

        {/* Subtle Festive Christmas Decoration (Toggleable via Admin Panel) */}
        {db.festiveChristmasMode !== false && <FestiveHeaderDecoration />}

        {/* Compact Centered Header Content */}
        <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 pt-5 pb-4 text-center">
          {/* Centered Transparent Calligraphic Logo + Poetic Tagline Directly Below */}
          <div className="flex flex-col items-center justify-center gap-2">
            <div className="flex items-center justify-center min-h-[82px] sm:min-h-[108px]">
              <TransparentBrandLogo
                src={RESTAURANT_CONFIG.logoImageUrl}
                alt={RESTAURANT_CONFIG.brandName}
              />
            </div>

            <h1 className="font-display-arabic text-base sm:text-lg font-semibold text-[#EBCFA1] drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)] leading-snug">
              {RESTAURANT_CONFIG.welcomeTagline}
            </h1>

            <div
              aria-hidden="true"
              className="h-[2px] w-16 rounded-full bg-gradient-to-r from-transparent via-[#A9331B] to-transparent"
            />
          </div>

          {/* Centered Two Adjacent Touch-Friendly Action Buttons */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <a
              href={activeGoogleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleGoogleReviewClick}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#A9331B]/45 bg-[#EFE1C1] hover:bg-[#F7EED8] active:scale-[0.98] text-[#242815] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.28)] transition-all whitespace-nowrap"
            >
              <span>قيّم تجربتك على خرائط جوجل ⭐</span>
            </a>

            <a
              href={activeInstagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#EFE1C1]/35 bg-[#2A331D]/85 hover:bg-[#364125] active:scale-[0.98] text-[#EFE1C1] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 backdrop-blur-sm shadow-md transition-all whitespace-nowrap"
            >
              <Instagram className="h-4 w-4 text-[#EBCFA1]" />
              <span>إنستغرام</span>
            </a>
          </div>

          {/* Slim Instant Search Bar */}
          <div className="mx-auto mt-3.5 max-w-2xl">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#EFE1C1]/85" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن صنف، قهوة، حلى أو نكهة..."
                aria-label="ابحث في المنيو"
                className="w-full min-h-[42px] rounded-xl border border-[#EFE1C1]/25 bg-[#1B2B20]/90 backdrop-blur-md pr-10 pl-10 text-sm text-[#EFE1C1] placeholder:text-[#C4BEA8] focus:border-[#EFE1C1]/70 focus:outline-none transition-colors shadow-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#EFE1C1]/80 hover:text-[#FFD147] cursor-pointer"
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

            {!isViewOnly && cartCount > 0 && (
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
                cart={cart}
                viewOnlyMode={isViewOnly}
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
          !isViewOnly && cartCount > 0 ? 'pb-28' : 'pb-10'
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
              href={activeGoogleReviewUrl}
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
              href={activeGoogleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl border border-[#F4C430]/20 bg-[#1B3B30] hover:border-[#F4C430]/45 text-sm text-[#F5F2EB] inline-flex items-center gap-2 transition-colors"
            >
              <MapPin className="h-4 w-4 text-[#FFD147]" />
              <span>موقعنا على الخريطة</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#B8C4BE]" />
            </a>

            <a
              href={activeInstagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl border border-[#F4C430]/20 bg-[#1B3B30] hover:border-[#F4C430]/45 text-sm text-[#F5F2EB] inline-flex items-center gap-2 transition-colors"
            >
              <Instagram className="h-4 w-4 text-[#FFD147]" />
              <span>إنستغرام</span>
            </a>

            <a
              href={activeFacebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackGtagEvent('social_click', {
                  platform: 'facebook',
                  link_url: activeFacebookUrl,
                })
              }
              className="min-h-[44px] px-4 rounded-xl border border-[#F4C430]/20 bg-[#1B3B30] hover:border-[#F4C430]/45 text-sm text-[#F5F2EB] inline-flex items-center gap-2 transition-colors"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-4 w-4 text-[#FFD147]"
                aria-hidden="true"
              >
                <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.55c0-.93.26-1.56 1.59-1.56h1.7V4.12c-.29-.04-1.31-.12-2.49-.12-2.46 0-4.15 1.5-4.15 4.26v2.34H7.37v3.2h2.78V22h3.35Z" />
              </svg>
              <span>فيسبوك</span>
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

          {/* Discreet Designer Credit */}
          <p
            dir="ltr"
            className="text-center text-xs font-light tracking-wide text-[#8E9E97] opacity-60 pt-1"
          >
            Designed by Eng. Ali Hamama
          </p>
        </div>
      </footer>

      {/* ====================================================================
       * 5. زر وبار إتمام الطلب العائم في الواجهة
       * ================================================================== */}
      {!isViewOnly && !isCartOpen && !isAdminOpen && (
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
        cart={cart}
        cartCount={cartCount}
        cartTotal={cartTotal}
        viewOnlyMode={isViewOnly}
        onClose={() => setActiveDetailItem(null)}
        onAdd={handleAddToCart}
        onDecrease={handleDecreaseFromCart}
        onOpenCart={() => setIsCartOpen(true)}
      />

      {/* Cart Bottom Sheet */}
      {!isViewOnly && (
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
      )}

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
