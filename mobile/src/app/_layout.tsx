import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppFrame, useAppFrame } from '@/features/app-frame';
import { wash } from '@/features/visual';

if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => {});
}

export const unstable_settings = { initialRouteName: 'index' };

function AppStack() {
  const {reduced} = useAppFrame();
  return <Stack screenOptions={{
    headerShown:false,
    contentStyle:{backgroundColor:wash},
    gestureEnabled:true,
    fullScreenGestureEnabled:false,
    animation:reduced === true ? 'none' : Platform.OS === 'android' ? 'slide_from_right' : 'default',
  }}/>;
}

export default function Layout() {
  return <GestureHandlerRootView style={{flex:1}}>
    <AppFrame><AppStack/></AppFrame>
  </GestureHandlerRootView>;
}
