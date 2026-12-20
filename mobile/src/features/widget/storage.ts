// The snapshot on the phone and the page each placed widget shows. Read by the widget task, written by WidgetHost.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { deadlinesWidget, type WidgetView } from './deadlines-widget';
import { PAGE_KEY, SNAPSHOT_KEY, WIDGET_NAME, clampPage, parseSnapshot, widgetCards, type WidgetSnapshot } from './model';

export const readSnapshot = async () => parseSnapshot(await AsyncStorage.getItem(SNAPSHOT_KEY));

async function readPages(): Promise<Record<string, number>> {
  try { const v = JSON.parse((await AsyncStorage.getItem(PAGE_KEY)) ?? '{}'); return v && typeof v === 'object' ? v as Record<string, number> : {}; } catch { return {}; }
}
export async function setPage(widgetId: number, page: number) {
  const pages = await readPages();
  pages[String(widgetId)] = page;
  await AsyncStorage.setItem(PAGE_KEY, JSON.stringify(pages));
}
export async function forgetWidget(widgetId: number) {
  const pages = await readPages();
  delete pages[String(widgetId)];
  await AsyncStorage.setItem(PAGE_KEY, JSON.stringify(pages));
}

/** Colours and words come from the time of this update, so the widget moves on with no app open. */
export async function widgetView(widgetId: number): Promise<WidgetView> {
  const snapshot = await readSnapshot();
  if (!snapshot.owner) return { kind: 'signed-out' };
  const cards = widgetCards(snapshot, Date.now());
  if (!cards.length) return { kind: 'empty' };
  return { kind: 'cards', cards, page: clampPage((await readPages())[String(widgetId)] ?? 0, cards.length) };
}

// Every write goes through one queue, so clearing the last account never lands after the new account's list.
let queue: Promise<unknown> = Promise.resolve();
const inTurn = (job: () => Promise<void>) => { const next = queue.then(job, job); queue = next.catch(() => {}); return next; };
/** Shows the neutral card when the stored list belongs to another account. Checked inside the queue. */
export const clearOtherOwner = (owner: string, signedOut: WidgetSnapshot) => inTurn(async () => {
  const s = await readSnapshot();
  if (s.owner && s.owner !== owner) await write(signedOut);
});
/** Save the snapshot and redraw every placed widget. Android only; elsewhere nothing happens. */
export const publishSnapshot = (snapshot: WidgetSnapshot) => inTurn(() => write(snapshot));
async function write(snapshot: WidgetSnapshot) {
  if (Platform.OS !== 'android') return;
  const raw = JSON.stringify(snapshot);
  if ((await AsyncStorage.getItem(SNAPSHOT_KEY)) !== raw) {
    await AsyncStorage.setItem(SNAPSHOT_KEY, raw);
    // A new list starts every widget on its first card.
    await AsyncStorage.removeItem(PAGE_KEY);
  }
  await requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: async info => deadlinesWidget(await widgetView(info.widgetId)) });
}
