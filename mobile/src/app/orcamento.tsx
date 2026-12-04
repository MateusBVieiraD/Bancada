import { useLocalSearchParams } from 'expo-router';

import { Bancada } from '@/features/bancada';

export default function Screen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <Bancada screen="orcamento" recordId={id}/>;
}
