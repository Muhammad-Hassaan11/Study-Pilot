# 035 Tasks
- [x] Native module `mobile/modules/alarm` (schedule, cancel, cancel all, exact check, open setting, receivers, channel)
- [x] `alarms.ts` + `tests/alarms.test.ts`
- [x] `alarm-platform.ts`, `alarm-setting.ts`, wiring in `reminder-provider.tsx`
- [x] Settings switch and "may ring late" row
- [x] Alarm screen `app/alarm.tsx` (K4), native `stop`/`snooze`/`ringingTitle`, tap no longer auto-cancels
- [x] Sync silences a ringing alarm or snooze whose deadline is done, deleted or switched off (`ringableDeadlines`)
- [ ] Phone test: alarm screen (tap, slide, early release, snooze, mark done, offline mark done, TalkBack, Reduce Motion)
- [ ] Phone test: permission off/on, locked, DND, silent, reboot, snooze, done before time
- [ ] Play Console: declare exact-alarm use in the app content form if asked
