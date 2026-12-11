import { getNetworkStateAsync } from 'expo-network';

/** False only when the device reports no connection or no internet; unknown counts as online. */
export async function isOnline() {
  try {
    const state = await getNetworkStateAsync();
    return state.isConnected !== false && state.isInternetReachable !== false;
  } catch {
    return true;
  }
}
