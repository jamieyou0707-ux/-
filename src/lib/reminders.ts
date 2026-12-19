import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { localDate, parseLocalDate } from './dates';
import { listUpcomingReviewDates } from './db';

const KEY = 'review-reminder-enabled';
export const REMINDER_HOUR = 8; // 아침 8시
const DAYS_AHEAD = 30;

export const remindersSupported = Platform.OS !== 'web';

// 앱을 보고 있을 때 온 알림도 보이게
if (remindersSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function remindersEnabled() {
  return remindersSupported && (await AsyncStorage.getItem(KEY)) === 'on';
}

/** 알림을 켭니다. 권한을 못 받으면 false. */
export async function enableReminders() {
  if (!remindersSupported) return false;
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return false;
  await AsyncStorage.setItem(KEY, 'on');
  await refreshReminders();
  return true;
}

export async function disableReminders() {
  await AsyncStorage.setItem(KEY, 'off');
  if (remindersSupported) await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * 앞으로 30일 동안 복습할 오답이 있는 날 아침 8시에 알림을 예약합니다.
 * 오답을 만들거나 복습할 때마다 다시 계산해요. (기기 안에서만 예약, 서버 필요 없음)
 */
export async function refreshReminders(dates?: string[]) {
  if (!(await remindersEnabled())) return;
  const upcoming = dates ?? (await listUpcomingReviewDates());
  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = new Date();
  for (let i = 0; i <= DAYS_AHEAD; i++) {
    const day = localDate(i);
    // 그날까지 밀린 것도 함께 셈
    const count = upcoming.filter((d) => d <= day).length;
    if (count === 0) continue;
    const at = parseLocalDate(day);
    at.setHours(REMINDER_HOUR, 0, 0, 0);
    if (at <= now) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: '오늘의 복습', body: `다시 풀어 볼 오답이 ${count}개 있어요.` },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
    });
  }
}
