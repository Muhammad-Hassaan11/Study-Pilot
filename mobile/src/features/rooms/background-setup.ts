// Phone makers that stop closed apps from waking for scheduled alarms unless the user allows it.
// Steps are the settings path as shown on each maker's Android skin.
export type BackgroundSetup = { maker: string; steps: string[] };

export function backgroundSetup(brand: string | undefined): BackgroundSetup {
  const b = (brand ?? '').toLowerCase();
  if (/tecno|infinix|itel/.test(b)) return { maker: 'Tecno, Infinix and itel', steps: [
    'Settings → Battery (or Power management) → App launch → Kaivo: turn off “Manage automatically”, then turn on Auto-launch, Secondary launch and Run in background.',
    'Settings → Apps → Kaivo → Battery → No restrictions.',
    'In recent apps, lock Kaivo so clearing recents does not close it.',
  ] };
  if (/xiaomi|redmi|poco/.test(b)) return { maker: 'Xiaomi, Redmi and POCO', steps: [
    'Settings → Apps → Kaivo → Autostart: on.',
    'Settings → Apps → Kaivo → Battery saver → No restrictions.',
    'In recent apps, lock Kaivo.',
  ] };
  if (/oppo|realme|oneplus|vivo|iqoo/.test(b)) return { maker: 'OPPO, realme, OnePlus and vivo', steps: [
    'Settings → Apps → Kaivo → Battery: allow background activity (and Auto launch if shown).',
    'In recent apps, lock Kaivo.',
  ] };
  if (/samsung/.test(b)) return { maker: 'Samsung', steps: [
    'Settings → Apps → Kaivo → Battery → Unrestricted.',
    'Settings → Battery → Background usage limits: make sure Kaivo is not in Sleeping or Deep sleeping apps.',
  ] };
  if (/huawei|honor/.test(b)) return { maker: 'Huawei and Honor', steps: [
    'Settings → Battery → App launch → Kaivo: manage manually and allow Auto-launch, Secondary launch and Run in background.',
  ] };
  return { maker: 'this phone', steps: ['Settings → Apps → Kaivo → Battery: allow background use (Unrestricted or No restrictions).'] };
}
