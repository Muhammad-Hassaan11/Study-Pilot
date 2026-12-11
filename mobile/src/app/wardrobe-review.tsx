// Review Photo (spec mobile/025, FR-A3): Approve · Retake · Use original. Approve opens the details form with AI tags.
import { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useWardrobe } from '@/features/wardrobe/store';
import { originalShot } from '@/features/wardrobe/photo';
import { Btn, Note, Page, T, W } from '@/features/wardrobe/ui';

export default function WardrobeReview() {
  const w = useWardrobe();
  const shot = w.pending;
  const [busy, setBusy] = useState(false);
  if (!shot) return <Page title="Review" tabs={false}><Note>No photo to review. Add an item first.</Note><Btn title="Add item" onPress={() => router.replace('/wardrobe-add' as never)} /></Page>;
  const badge = shot.cutout ? 'Background removed ✓' : shot.reason === 'original' ? 'Original photo' : shot.reason === 'unavailable' ? 'Background removal isn’t available on this device' : shot.reason === 'off' ? 'Background removal is off' : 'Couldn’t remove the background — cropped instead';
  return <Page title="Review photo" tabs={false} footer={<>
    <Btn title="Approve" onPress={() => router.replace({ pathname: '/wardrobe-item', params: { fresh: '1' } } as never)} />
    <Btn title="Retake" kind="outline" onPress={() => { w.setPending(null); router.replace('/wardrobe-add' as never); }} />
    {shot.cutout ? <Btn title="Use original" kind="outline" busy={busy} onPress={() => { setBusy(true); void originalShot(shot).then(w.setPending).finally(() => setBusy(false)); }} /> : null}
  </>}>
    <View style={{ backgroundColor: W.photo, borderRadius: 20, overflow: 'hidden', aspectRatio: 1 }}>
      <Image source={{ uri: shot.processed }} style={{ width: '100%', height: '100%' }} contentFit="contain" accessibilityLabel="Processed clothing photo" />
    </View>
    <View style={{ alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: shot.cutout ? W.tealSoft : '#FFF4E0' }} testID="wardrobe-badge">
      <T size={13} weight="600" color={shot.cutout ? W.teal : '#9A6200'}>{badge}</T>
    </View>
    {!shot.cutout && shot.reason === 'failed' ? <T size={12} color={W.muted} style={{ textAlign: 'center' }}>Tip: use a surface that contrasts with the item, like a dark shirt on a light sheet.</T> : null}
    <T size={12} color={W.muted} style={{ textAlign: 'center' }}>Removed on your phone — your photo isn’t sent anywhere for this.</T>
  </Page>;
}
