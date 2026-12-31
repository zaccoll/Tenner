// "You've had this two weeks" reminders. They are set on the phone, so no server is needed.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { fromKey, type Item } from './engine';

if (Platform.OS !== 'web') Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

export async function askToRemind() { return Platform.OS !== 'web' && (await Notifications.requestPermissionsAsync()).granted; }

let run = Promise.resolve();
export function syncReminders(items: Item[], on: boolean) {
  if (Platform.OS === 'web') return Promise.resolve();
  const job = run.then(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!on) return;
    // iOS keeps 64 at most, so only the next 50 are set.
    const due = items.filter((i) => !i.sold).map((i) => { const d = fromKey(i.bought); d.setDate(d.getDate() + 14); d.setHours(18, 0, 0, 0); return { i, d }; }).filter((x) => x.d.getTime() > Date.now()).sort((a, b) => a.d.getTime() - b.d.getTime()).slice(0, 50);
    for (const { i, d } of due) await Notifications.scheduleNotificationAsync({ content: { title: `Still got ${i.name}?`, body: 'You’ve had it two weeks. Drop the price or redo the photos.' }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d } });
  });
  run = job.catch(() => {});
  return job;
}
