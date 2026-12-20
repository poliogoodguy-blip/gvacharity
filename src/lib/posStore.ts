import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_EXPECTED_PROFIT_PCT,
  DEFAULT_GOAL_PROFIT_SHARE_PCT,
  DEFAULT_ITEM_PROFIT_PCT,
  DEFAULT_STORE_CONFIG,
  INITIAL_POS_PRODUCTS,
  normalizePosCategory,
} from '../data/initialCatalog';
import { PosProduct, ShiftNote, StoreConfig } from '../types/pos';
import { db, handleFirestoreError, OperationType, STORE_ID } from './firebase';

const storeRef = () => doc(db, 'stores', STORE_ID);
const productsCol = () => collection(db, 'stores', STORE_ID, 'products');
const productRef = (productId: string) =>
  doc(db, 'stores', STORE_ID, 'products', productId);
const notesCol = () => collection(db, 'stores', STORE_ID, 'notes');
const noteRef = (noteId: string) => doc(db, 'stores', STORE_ID, 'notes', noteId);

function sanitizeString(value: string, maxLen: number): string {
  return String(value ?? '').slice(0, maxLen);
}

function clampNum(value: number, min: number, max: number): number {
  const n = Number.isFinite(value) ? value : 0;
  return Math.max(min, Math.min(max, n));
}

function toFirestoreProduct(p: PosProduct) {
  return {
    id: sanitizeString(p.id, 64),
    name: sanitizeString(p.name.trim() || 'Item', 80),
    khmerName: sanitizeString(p.khmerName ?? '', 80),
    category: normalizePosCategory(p.category) ?? 'Foods',
    priceKHR: clampNum(p.priceKHR, 0, 10000000),
    priceLabel: sanitizeString(
      p.priceLabel || `${Math.round(p.priceKHR).toLocaleString()}៛`,
      40
    ),
    costKHR:
      p.costKHR === null || p.costKHR === undefined
        ? null
        : clampNum(p.costKHR, 0, 100000000),
    fixedProfitKHR:
      p.fixedProfitKHR === null || p.fixedProfitKHR === undefined
        ? null
        : clampNum(p.fixedProfitKHR, 0, 100000000),
    profitPct: clampNum(
      typeof p.profitPct === 'number' ? p.profitPct : DEFAULT_ITEM_PROFIT_PCT,
      0,
      100
    ),
    imageUrl: sanitizeString(p.imageUrl ?? '', 100000),
    totalStock: Math.round(clampNum(p.totalStock, 0, 100000)),
    soldQty: Math.round(clampNum(p.soldQty, 0, 100000)),
    unitLabel: sanitizeString(p.unitLabel.trim() || 'pc', 24),
    note: sanitizeString(p.note ?? '', 200),
    sortOrder: Math.round(clampNum(p.sortOrder, 0, 1000)),
    updatedAt: serverTimestamp(),
  };
}

function toFirestoreConfig(cfg: StoreConfig) {
  return {
    exchangeRate: clampNum(cfg.exchangeRate, 1000, 10000),
    extraExpensesKHR: clampNum(cfg.extraExpensesKHR, 0, 100000000),
    tipKHR: clampNum(cfg.tipKHR ?? 0, 0, 100000000),
    displayCurrency: cfg.displayCurrency === 'USD' ? 'USD' : 'KHR',
    goalRevenueKHR: clampNum(cfg.goalRevenueKHR, 0, 500000000),
    expectedProfitPct: clampNum(
      typeof cfg.expectedProfitPct === 'number'
        ? cfg.expectedProfitPct
        : DEFAULT_EXPECTED_PROFIT_PCT,
      0,
      100
    ),
    goalProfitSharePct: clampNum(
      typeof cfg.goalProfitSharePct === 'number'
        ? cfg.goalProfitSharePct
        : DEFAULT_GOAL_PROFIT_SHARE_PCT,
      0,
      100
    ),
    timerDurationSec: Math.round(clampNum(cfg.timerDurationSec, 0, 604800)),
    timerRemainingSec: Math.round(clampNum(cfg.timerRemainingSec, 0, 604800)),
    timerRunning: Boolean(cfg.timerRunning),
    timerStartedAtMs: Math.round(clampNum(cfg.timerStartedAtMs, 0, 9999999999999)),
    googleSheetId: sanitizeString(cfg.googleSheetId ?? '', 120),
    googleSheetUrl: sanitizeString(cfg.googleSheetUrl ?? '', 300),
    googleSheetTabName: sanitizeString(cfg.googleSheetTabName ?? '', 80),
    googleSheetLastSyncMs: Math.round(
      clampNum(cfg.googleSheetLastSyncMs ?? 0, 0, 9999999999999)
    ),
    googleAppsScriptUrl: sanitizeString(cfg.googleAppsScriptUrl ?? '', 400),
    updatedAt: serverTimestamp(),
  };
}

function parseConfigData(data: Record<string, unknown>): StoreConfig {
  return {
    exchangeRate:
      typeof data.exchangeRate === 'number'
        ? data.exchangeRate
        : DEFAULT_STORE_CONFIG.exchangeRate,
    extraExpensesKHR:
      typeof data.extraExpensesKHR === 'number' ? data.extraExpensesKHR : 0,
    tipKHR: typeof data.tipKHR === 'number' ? data.tipKHR : 0,
    displayCurrency: data.displayCurrency === 'USD' ? 'USD' : 'KHR',
    goalRevenueKHR:
      typeof data.goalRevenueKHR === 'number' ? data.goalRevenueKHR : 0,
    expectedProfitPct:
      typeof data.expectedProfitPct === 'number'
        ? data.expectedProfitPct
        : DEFAULT_EXPECTED_PROFIT_PCT,
    goalProfitSharePct:
      typeof data.goalProfitSharePct === 'number'
        ? data.goalProfitSharePct
        : DEFAULT_GOAL_PROFIT_SHARE_PCT,
    timerDurationSec:
      typeof data.timerDurationSec === 'number'
        ? data.timerDurationSec
        : DEFAULT_STORE_CONFIG.timerDurationSec,
    timerRemainingSec:
      typeof data.timerRemainingSec === 'number'
        ? data.timerRemainingSec
        : DEFAULT_STORE_CONFIG.timerRemainingSec,
    timerRunning: Boolean(data.timerRunning),
    timerStartedAtMs:
      typeof data.timerStartedAtMs === 'number' ? data.timerStartedAtMs : 0,
    googleSheetId:
      typeof data.googleSheetId === 'string' && data.googleSheetId
        ? data.googleSheetId
        : DEFAULT_STORE_CONFIG.googleSheetId,
    googleSheetUrl:
      typeof data.googleSheetUrl === 'string' && data.googleSheetUrl
        ? data.googleSheetUrl
        : DEFAULT_STORE_CONFIG.googleSheetUrl,
    googleSheetTabName:
      typeof data.googleSheetTabName === 'string' ? data.googleSheetTabName : '',
    googleSheetLastSyncMs:
      typeof data.googleSheetLastSyncMs === 'number'
        ? data.googleSheetLastSyncMs
        : 0,
    googleAppsScriptUrl:
      typeof data.googleAppsScriptUrl === 'string'
        ? data.googleAppsScriptUrl
        : '',
  };
}

function parseProductData(data: Record<string, unknown>): PosProduct {
  return {
    id: String(data.id ?? ''),
    name: String(data.name ?? 'Item'),
    khmerName: String(data.khmerName ?? ''),
    category: normalizePosCategory(data.category) ?? 'Foods',
    priceKHR: typeof data.priceKHR === 'number' ? data.priceKHR : 0,
    priceLabel: String(data.priceLabel ?? ''),
    costKHR: typeof data.costKHR === 'number' ? data.costKHR : null,
    fixedProfitKHR:
      typeof data.fixedProfitKHR === 'number' ? data.fixedProfitKHR : null,
    profitPct:
      typeof data.profitPct === 'number'
        ? data.profitPct
        : DEFAULT_ITEM_PROFIT_PCT,
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
    totalStock: typeof data.totalStock === 'number' ? data.totalStock : 0,
    soldQty: typeof data.soldQty === 'number' ? data.soldQty : 0,
    unitLabel: String(data.unitLabel ?? 'pc'),
    note: String(data.note ?? ''),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
  };
}

function parseNoteData(data: Record<string, unknown>): ShiftNote {
  const createdAt = data.createdAt;
  const createdAtMs =
    createdAt instanceof Timestamp ? createdAt.toMillis() : Date.now();
  return {
    id: String(data.id ?? ''),
    text: String(data.text ?? ''),
    timeLabel: String(data.timeLabel ?? ''),
    createdAtMs,
  };
}

export async function ensureStoreSeeded(): Promise<void> {
  const storePath = `stores/${STORE_ID}`;
  try {
    const snap = await getDoc(storeRef());
    if (!snap.exists()) {
      await setDoc(storeRef(), toFirestoreConfig(DEFAULT_STORE_CONFIG));
    } else {
      const storeData = snap.data();
      if (
        storeData.exchangeRate === 4000 &&
        typeof window !== 'undefined' &&
        !window.localStorage.getItem('gva_rate_4100_v1')
      ) {
        await updateDoc(storeRef(), {
          exchangeRate: 4100,
          updatedAt: serverTimestamp(),
        });
        window.localStorage.setItem('gva_rate_4100_v1', '1');
      }
    }

    const existingProducts = await getDocs(query(productsCol(), limit(100)));
    if (existingProducts.empty) {
      const batch = writeBatch(db);
      INITIAL_POS_PRODUCTS.forEach((p) => {
        batch.set(productRef(p.id), toFirestoreProduct(p));
      });
      await batch.commit();
    } else {
      const docs = existingProducts.docs;
      const legacyCombined = docs.find((d) => d.id === 'acc-lego-keychains');
      const accessoriesDocs = docs.filter(
        (d) =>
          d.id !== 'acc-lego-keychains' &&
          String(d.data().category ?? '').trim().toLowerCase() === 'accessories'
      );

      if (legacyCombined || accessoriesDocs.length > 0) {
        const batch = writeBatch(db);

        accessoriesDocs.forEach((d) => {
          batch.update(d.ref, {
            category: 'Others',
            updatedAt: serverTimestamp(),
          });
        });

        if (legacyCombined) {
          batch.delete(legacyCombined.ref);
          const hasLego = docs.some(
            (d) =>
              d.id !== 'acc-lego-keychains' &&
              /\blego\b/i.test(String(d.data().name ?? ''))
          );
          const hasKeychain = docs.some(
            (d) =>
              d.id !== 'acc-lego-keychains' &&
              /keychain/i.test(String(d.data().name ?? ''))
          );

          if (!hasLego) {
            const legoSeed = INITIAL_POS_PRODUCTS.find((p) => p.id === 'other-lego');
            if (legoSeed) {
              batch.set(productRef(legoSeed.id), toFirestoreProduct(legoSeed));
            }
          }
          if (!hasKeychain) {
            const keychainSeed = INITIAL_POS_PRODUCTS.find(
              (p) => p.id === 'other-keychain'
            );
            if (keychainSeed) {
              batch.set(productRef(keychainSeed.id), toFirestoreProduct(keychainSeed));
            }
          }
        }

        await batch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, storePath);
  }
}

export function subscribeStoreConfig(
  onUpdate: (config: StoreConfig) => void,
  onError: (err: unknown) => void
) {
  const path = `stores/${STORE_ID}`;
  return onSnapshot(
    storeRef(),
    (snapshot) => {
      if (snapshot.exists()) {
        onUpdate(parseConfigData(snapshot.data()));
      }
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeProducts(
  onUpdate: (products: PosProduct[]) => void,
  onError: (err: unknown) => void
) {
  const path = `stores/${STORE_ID}/products`;
  const q = query(productsCol(), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => parseProductData(d.data()))
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      onUpdate(items);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeShiftNotes(
  onUpdate: (notes: ShiftNote[]) => void,
  onError: (err: unknown) => void
) {
  const path = `stores/${STORE_ID}/notes`;
  const q = query(notesCol(), limit(60));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => parseNoteData(d.data()))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveStoreConfig(config: StoreConfig): Promise<void> {
  const path = `stores/${STORE_ID}`;
  try {
    await setDoc(storeRef(), toFirestoreConfig(config));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function patchStoreConfig(
  patch: Partial<StoreConfig>
): Promise<void> {
  const path = `stores/${STORE_ID}`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.exchangeRate !== undefined) {
      cleanPatch.exchangeRate = clampNum(patch.exchangeRate, 1000, 10000);
    }
    if (patch.extraExpensesKHR !== undefined) {
      cleanPatch.extraExpensesKHR = clampNum(patch.extraExpensesKHR, 0, 100000000);
    }
    if (patch.tipKHR !== undefined) {
      cleanPatch.tipKHR = clampNum(patch.tipKHR, 0, 100000000);
    }
    if (patch.displayCurrency !== undefined) {
      cleanPatch.displayCurrency = patch.displayCurrency === 'USD' ? 'USD' : 'KHR';
    }
    if (patch.goalRevenueKHR !== undefined) {
      cleanPatch.goalRevenueKHR = clampNum(patch.goalRevenueKHR, 0, 500000000);
    }
    if (patch.expectedProfitPct !== undefined) {
      cleanPatch.expectedProfitPct = clampNum(patch.expectedProfitPct, 0, 100);
    }
    if (patch.goalProfitSharePct !== undefined) {
      cleanPatch.goalProfitSharePct = clampNum(patch.goalProfitSharePct, 0, 100);
    }
    if (patch.timerDurationSec !== undefined) {
      cleanPatch.timerDurationSec = Math.round(
        clampNum(patch.timerDurationSec, 0, 604800)
      );
    }
    if (patch.timerRemainingSec !== undefined) {
      cleanPatch.timerRemainingSec = Math.round(
        clampNum(patch.timerRemainingSec, 0, 604800)
      );
    }
    if (patch.timerRunning !== undefined) {
      cleanPatch.timerRunning = Boolean(patch.timerRunning);
    }
    if (patch.timerStartedAtMs !== undefined) {
      cleanPatch.timerStartedAtMs = Math.round(
        clampNum(patch.timerStartedAtMs, 0, 9999999999999)
      );
    }
    if (patch.googleSheetId !== undefined) {
      cleanPatch.googleSheetId = sanitizeString(patch.googleSheetId, 120);
    }
    if (patch.googleSheetUrl !== undefined) {
      cleanPatch.googleSheetUrl = sanitizeString(patch.googleSheetUrl, 300);
    }
    if (patch.googleSheetTabName !== undefined) {
      cleanPatch.googleSheetTabName = sanitizeString(patch.googleSheetTabName, 80);
    }
    if (patch.googleSheetLastSyncMs !== undefined) {
      cleanPatch.googleSheetLastSyncMs = Math.round(
        clampNum(patch.googleSheetLastSyncMs, 0, 9999999999999)
      );
    }
    if (patch.googleAppsScriptUrl !== undefined) {
      cleanPatch.googleAppsScriptUrl = sanitizeString(patch.googleAppsScriptUrl, 400);
    }
    await updateDoc(storeRef(), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementTipOnline(
  delta: number,
  currentTipKHR: number
): Promise<void> {
  const path = `stores/${STORE_ID}`;
  try {
    const safeDelta =
      delta < 0 ? Math.max(delta, -Math.max(0, currentTipKHR)) : delta;
    if (safeDelta === 0) return;
    await updateDoc(storeRef(), {
      tipKHR: increment(safeDelta),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertProduct(product: PosProduct): Promise<void> {
  const path = `stores/${STORE_ID}/products/${product.id}`;
  try {
    await setDoc(productRef(product.id), toFirestoreProduct(product));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function bulkUpsertProducts(products: PosProduct[]): Promise<void> {
  if (products.length === 0) return;
  const path = `stores/${STORE_ID}/products`;
  try {
    const batch = writeBatch(db);
    products.forEach((p) => {
      batch.set(productRef(p.id), toFirestoreProduct(p));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setProductStockOnline(
  productId: string,
  totalStock: number
): Promise<void> {
  const path = `stores/${STORE_ID}/products/${productId}`;
  try {
    await updateDoc(productRef(productId), {
      totalStock: Math.round(clampNum(totalStock, 0, 100000)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementProductSold(
  productId: string,
  delta: number,
  currentSold: number
): Promise<void> {
  const path = `stores/${STORE_ID}/products/${productId}`;
  try {
    const safeDelta =
      delta < 0 ? Math.max(delta, -Math.max(0, currentSold)) : delta;
    if (safeDelta === 0) return;
    await updateDoc(productRef(productId), {
      soldQty: increment(safeDelta),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementProductStock(
  productId: string,
  delta: number,
  currentStock: number
): Promise<void> {
  const path = `stores/${STORE_ID}/products/${productId}`;
  try {
    const safeDelta =
      delta < 0 ? Math.max(delta, -Math.max(0, currentStock)) : delta;
    if (safeDelta === 0) return;
    await updateDoc(productRef(productId), {
      totalStock: increment(safeDelta),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function bulkUpdateProfitPctOnline(
  productIds: string[],
  profitPct: number
): Promise<void> {
  const path = `stores/${STORE_ID}/products`;
  const clamped = clampNum(profitPct, 0, 100);
  try {
    const batch = writeBatch(db);
    productIds.forEach((id) => {
      batch.update(productRef(id), {
        profitPct: clamped,
        costKHR: null,
        fixedProfitKHR: null,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function bulkAddStockOnline(
  products: PosProduct[],
  delta: number
): Promise<void> {
  const path = `stores/${STORE_ID}/products`;
  try {
    const batch = writeBatch(db);
    products.forEach((p) => {
      const nextStock = Math.max(0, Math.round(p.totalStock + delta));
      batch.update(productRef(p.id), {
        totalStock: nextStock,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeProduct(productId: string): Promise<void> {
  const path = `stores/${STORE_ID}/products/${productId}`;
  try {
    await deleteDoc(productRef(productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkDeleteProductsOnline(
  productIds: string[]
): Promise<void> {
  const path = `stores/${STORE_ID}/products`;
  try {
    const batch = writeBatch(db);
    productIds.forEach((id) => {
      batch.delete(productRef(id));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addShiftNote(text: string): Promise<void> {
  const id = `note-${Date.now()}-${Math.floor(Math.random() * 999)}`;
  const path = `stores/${STORE_ID}/notes/${id}`;
  const timeLabel = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  try {
    await setDoc(noteRef(id), {
      id,
      text: sanitizeString(text.trim(), 300),
      timeLabel,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeShiftNote(noteId: string): Promise<void> {
  const path = `stores/${STORE_ID}/notes/${noteId}`;
  try {
    await deleteDoc(noteRef(noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function resetAllSalesOnline(products: PosProduct[]): Promise<void> {
  const path = `stores/${STORE_ID}/products`;
  try {
    const batch = writeBatch(db);
    products.forEach((p) => {
      batch.update(productRef(p.id), {
        soldQty: 0,
        note: '',
        updatedAt: serverTimestamp(),
      });
    });
    batch.update(storeRef(), {
      extraExpensesKHR: 0,
      tipKHR: 0,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function restoreDefaultCatalogOnline(
  existingProducts: PosProduct[]
): Promise<void> {
  const path = `stores/${STORE_ID}/products`;
  try {
    const batch = writeBatch(db);
    const keepIds = new Set(INITIAL_POS_PRODUCTS.map((p) => p.id));
    existingProducts.forEach((p) => {
      if (!keepIds.has(p.id)) {
        batch.delete(productRef(p.id));
      }
    });
    INITIAL_POS_PRODUCTS.forEach((p) => {
      batch.set(productRef(p.id), toFirestoreProduct(p));
    });
    batch.set(storeRef(), toFirestoreConfig(DEFAULT_STORE_CONFIG));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
