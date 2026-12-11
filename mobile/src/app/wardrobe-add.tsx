// Add New Item (spec mobile/025, FR-A1/A2): camera or gallery → on-device cut-out → review.
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/icon';
import { useWardrobe } from '@/features/wardrobe/store';
import { capture } from '@/features/wardrobe/photo';
import { Btn, Header, Note, Press, T, W } from '@/features/wardrobe/ui';

export default function WardrobeAdd() {
  const w = useWardrobe();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function take(camera: boolean) {
    setError(''); setBusy(true);
    try {
      const shot = await capture(camera, w.store.settings.autoCutout);
      if (!shot) return;
      w.setPending(shot);
      router.replace('/wardrobe-review' as never);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not open the camera.'); }
    finally { setBusy(false); }
  }
  return <View style={{ flex: 1, backgroundColor: W.dark }}>
    <Header title="Add new item" dark />
    <View style={{ flex: 1, padding: 20, gap: 18, justifyContent: 'center' }}>
      <View style={{ aspectRatio: 0.8, borderRadius: 24, backgroundColor: '#1B3A44', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        {[[0, 0], [0, 1], [1, 0], [1, 1]].map(([r, c]) => <View key={`${r}${c}`} style={{ position: 'absolute', width: 34, height: 34, borderColor: '#FFFFFF', [r ? 'bottom' : 'top']: 22, [c ? 'right' : 'left']: 22, borderTopWidth: r ? 0 : 3, borderBottomWidth: r ? 3 : 0, borderLeftWidth: c ? 0 : 3, borderRightWidth: c ? 3 : 0 }} />)}
        {busy ? <><ActivityIndicator color="#FFFFFF" size="large" /><T color="#FFFFFF">Removing the background on your phone…</T></> : <>
          <Icon name="upload" size={42} color="#FFFFFF" />
          <T color="#FFFFFF" weight="600" size={16}>Take a clear photo of the clothing item</T>
          <T color="#A8C7C0" size={13} style={{ textAlign: 'center', paddingHorizontal: 30 }}>Lay it flat or hang it · plain, contrasting background · good light · one item at a time</T>
        </>}
      </View>
      {error ? <Note error>{error}</Note> : null}
      <Btn title="Camera" icon="plus" onPress={() => void take(true)} disabled={busy} />
      <Press label="Choose from gallery" onPress={() => void take(false)} disabled={busy} style={{ minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: '#2F5561', alignItems: 'center', justifyContent: 'center' }}><T color="#FFFFFF" weight="600">Gallery</T></Press>
      {!w.store.settings.autoCutout ? <T size={12} color="#A8C7C0">Background removal is off in Wardrobe settings.</T> : null}
    </View>
  </View>;
}
