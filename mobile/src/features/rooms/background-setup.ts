// Phone makers that stop closed apps from waking for scheduled alarms unless the user allows it.
// Steps are the settings path as shown on each maker's Android skin.
export type BackgroundSetup = { maker: string; steps: string[] };

export function backgroundSetup(brand: string | undefined): BackgroundSetup {
  const b = (brand ?? '').toLowerCase();
  if (/tecno|infinix|itel/.test(b)) return { maker: 'Tecno, Infinix and itel', steps: [
    'Settings → Battery (or Power management) → App launch → StudyPilot: turn off “Manage automatically”, then turn on Auto-launch, Secondary launch and Run in background.',
    'Settings → Apps → StudyPilot → Battery → No restrictions.',
    'In recent apps, lock StudyPilot so clearing recents does not close it.',
  ] };
  if (/xiaomi|redmi|poco/.test(b)) return { maker: 'Xiaomi, Redmi and POCO', steps: [
    'Settings → Apps → StudyPilot → Autostart: on.',
    'Settings → Apps → StudyPilot → Battery saver → No restrictions.',
    'In recent apps, lock StudyPilot.',
  ] };
  if (/oppo|realme|oneplus|vivo|iqoo/.test(b)) return { maker: 'OPPO, realme, OnePlus and vivo', steps: [
    'Settings → Apps → StudyPilot → Battery: allow background activity (and Auto launch if shown).',
    'In recent apps, lock StudyPilot.',
  ] };
  if (/samsung/.test(b)) return { maker: 'Samsung', steps: [
    'Settings → Apps → StudyPilot → Battery → Unrestricted.',
    'Settings → Battery → Background usage limits: make sure StudyPilot is not in Sleeping or Deep sleeping apps.',
  ] };
  if (/huawei|honor/.test(b)) return { maker: 'Huawei and Honor', steps: [
    'Settings → Battery → App launch → StudyPilot: manage manually and allow Auto-launch, Secondary launch and Run in background.',
  ] };
  return { maker: 'this phone', steps: ['Settings → Apps → StudyPilot → Battery: allow background use (Unrestricted or No restrictions).'] };
}
