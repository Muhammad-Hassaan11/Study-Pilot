// React Native's Modal, which also tells the swipe-back gesture that something is open over the page: a swipe inside a
// sheet would otherwise close the page under it. Use this one everywhere.
import { useEffect } from 'react';
import { Modal as NativeModal, type ModalProps } from 'react-native';
import { coverPage } from '@/lib/swipe';

export function Modal(props: ModalProps) {
  const open = props.visible !== false;
  useEffect(() => (open ? coverPage() : undefined), [open]);
  return <NativeModal {...props} />;
}
