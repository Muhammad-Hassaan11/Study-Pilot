// Build flags. Expo replaces these names while building, so each one must be written out in full.
// Both are off until spec 032 Tasks 9 to 11: the sign-in screen offers Google only and draws no other button.
export const authMicrosoft = process.env.EXPO_PUBLIC_AUTH_MICROSOFT === '1';
export const authEmail = process.env.EXPO_PUBLIC_AUTH_EMAIL === '1';
