import { useLocalSearchParams } from 'expo-router';

import { Bancada } from '@/features/bancada';

export default function Screen() {
  const { id, origem } = useLocalSearchParams<{ id?: string; origem?: string }>();
  return <Bancada screen="ordem" recordId={id} origin={origem}/>;
}
