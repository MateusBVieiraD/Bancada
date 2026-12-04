import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Modal } from 'react-native';
import { SafeAreaProvider, SafeAreaView, type Edge } from 'react-native-safe-area-context';

export function FullScreenModal({ children, onClose, animation, background, dark, edges }: {
  children: ReactNode;
  onClose: () => void;
  animation: 'none' | 'slide' | 'fade';
  background: string;
  dark?: boolean;
  edges?: Edge[];
}) {
  return <Modal presentationStyle="fullScreen" animationType={animation} onRequestClose={onClose}
    statusBarTranslucent navigationBarTranslucent backdropColor={background}>
    <SafeAreaProvider style={{backgroundColor:background}}>
      <StatusBar style={dark ? 'light' : 'dark'}/>
      <SafeAreaView edges={edges} style={{flex:1,backgroundColor:background}}>
        {children}
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}
