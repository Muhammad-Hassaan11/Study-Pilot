export async function permission() { return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission === 'default' ? 'undetermined' : Notification.permission; }
export async function enable() { if (typeof Notification === 'undefined')
    return 'unsupported'; return Notification.permission === 'default' ? Notification.requestPermission() : Notification.permission; }
export async function present(id: string) { if (typeof Notification !== 'undefined' && Notification.permission === 'granted')
    new Notification('StudyPilot reminder', { body: 'Open StudyPilot to view your current reminders.', tag: id }); }
