import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { load, useData } from './data';
import { LaunchAnimation, useReducedMotion, wash } from './visual';

const fonts = {
  Plex:require('../../assets/fonts/IBMPlexSans-Regular.ttf'),
  PlexSemibold:require('../../assets/fonts/IBMPlexSans-SemiBold.ttf'),
  PlexCondensed:require('../../assets/fonts/IBMPlexSansCondensed-SemiBold.ttf'),
};

const AppFrameContext = createContext({
  launching:true,
  reduced:null as boolean | null,
  loadError:'',
  retryLoad:() => {},
});

export function useAppFrame() {
  return useContext(AppFrameContext);
}

export function AppFrame({children}: {children: ReactNode}) {
  const data = useData();
  const [launching,setLaunching] = useState(true);
  const [loadError,setLoadError] = useState('');
  const [fontsLoaded,fontError] = useFonts(fonts);
  const reduced = useReducedMotion();
  const endLaunch = useCallback(()=>setLaunching(false),[]);
  const loadData = useCallback(() => load().catch(() => {
    setLoadError('Não foi possível carregar os dados locais.');
  }),[]);

  useEffect(() => { void loadData(); },[loadData]);

  function retryLoad() {
    setLoadError('');
    void loadData();
  }

  return <AppFrameContext.Provider value={{launching,reduced,loadError,retryLoad}}>
    <View style={styles.root}>
      <StatusBar style="light"/>
      {children}
      {launching && <LaunchAnimation ready={Boolean((data || loadError) && (fontsLoaded || fontError))}
        reduced={reduced} onFinish={endLaunch}/>}
    </View>
  </AppFrameContext.Provider>;
}

const styles = StyleSheet.create({root:{flex:1,backgroundColor:wash}});
