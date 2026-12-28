import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const ID = 'evening-rug', CHANNEL = 'evening-reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Schedules the daily reminder, replacing any earlier one. Returns false if notifications are refused. */
export async function turnOnReminder(hour: number, minute: number): Promise<boolean> {
  // Android 13+ only shows its permission prompt once a channel exists.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Evening reminder', importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: { title: "Check tonight's rug", body: 'Open Horse rug to see the forecast and which rug to use.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL },
  });
  return true;
}
export const turnOffReminder = () => Notifications.cancelScheduledNotificationAsync(ID);
export const reminderAllowed = async () => (await Notifications.getPermissionsAsync()).granted;
