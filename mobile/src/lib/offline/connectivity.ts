import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { addNetworkStateListener, getNetworkStateAsync } from 'expo-network';

export function useOffline() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let active = true, revision = 0;
    const check = () => {
      const ticket = ++revision;
      void getNetworkStateAsync().then(state => {
        if (active && ticket === revision) setOffline(state.isConnected === false || state.isInternetReachable === false);
      }).catch(() => {});
    };
    const network = addNetworkStateListener(state => { revision++; if (active) setOffline(state.isConnected === false || state.isInternetReachable === false); });
    const app = AppState.addEventListener('change', state => { if (state === 'active') check(); });
    check();
    return () => { active = false; network.remove(); app.remove(); };
  }, []);
  return offline;
}
