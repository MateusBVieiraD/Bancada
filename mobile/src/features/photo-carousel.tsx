import { Ionicons } from '@expo/vector-icons';
import { useRef, useState, type ComponentRef } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { FullScreenModal } from './full-screen-modal';
import { purple, bodyFont, border, ink, line, strongFont, wash } from './visual';

const demoPhotos: Photo[] = [
  { source:require('../../assets/brand/vista-frontal.jpg'), label:'Vista frontal' },
  { source:require('../../assets/brand/tampa-carregador.jpg'), label:'Tampa e carregador' },
];
type Photo = { source: ImageSourcePropType; label: string };

export function PhotoCarousel({ uris, demo, reduced }: { uris: string[]; demo: boolean; reduced: boolean | null }) {
  const photos = [...(demo ? demoPhotos : []), ...uris.map((uri, index) => ({source:{uri}, label:'Foto anexada '+(index+1)}))];
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const track = useRef<ComponentRef<typeof ScrollView>>(null);
  const count = photos.length;

  function step(direction: number) {
    const next = (index + direction + count) % count;
    track.current?.scrollTo({ x: next * width, animated: reduced === false && Math.abs(next-index) === 1 });
  }

  return <View style={styles.panel} onLayout={({nativeEvent}) => setWidth(nativeEvent.layout.width-2)}>
    <View style={styles.header}>
      <Text style={styles.title}>Fotos da OS</Text>
      {count > 1 && <View style={styles.controls}>
        <Pressable onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel="Foto anterior" style={styles.control}>
          <Ionicons name="chevron-back" color={purple} size={19}/>
        </Pressable>
        <Pressable onPress={() => step(1)} accessibilityRole="button" accessibilityLabel="Próxima foto" style={styles.control}>
          <Ionicons name="chevron-forward" color={purple} size={19}/>
        </Pressable>
      </View>}
    </View>
    {!count && <Text style={styles.empty}>Nenhuma foto anexada.</Text>}
    {width > 0 && count > 0 && <>
      <ScrollView ref={track} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        directionalLockEnabled scrollEventThrottle={32}
        onScroll={({nativeEvent}) => {
          const page = Math.round(nativeEvent.contentOffset.x/width);
          setIndex(Math.max(0, Math.min(page,count-1)));
        }}>
        {photos.map((photo, position) => <View key={position} style={{width}}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Abrir foto: '+photo.label}
            accessibilityHint="Mostra a foto inteira" onPress={()=>setSelected(position)}>
            <Image accessibilityLabel={photo.label} source={photo.source} style={styles.image} resizeMode="cover"/>
          </Pressable>
          <View style={styles.caption}><Text style={styles.label}>{photo.label}</Text><Text style={styles.label}>{position+1} / {count}</Text></View>
        </View>)}
      </ScrollView>
      {count > 1 && <View style={styles.dots}>
        {photos.map((_, position) => <View key={position} style={[styles.dot, position===index && styles.activeDot]}/>)}
      </View>}
    </>}
    {selected !== null && <PhotoViewer photos={photos} initial={selected} reduced={reduced} onClose={position=>{
      track.current?.scrollTo({x:position*width,animated:false});
      setIndex(position);
      setSelected(null);
    }}/>}
  </View>;
}

function PhotoViewer({photos, initial, reduced, onClose}: {
  photos: Photo[]; initial: number; reduced: boolean | null; onClose: (index: number) => void;
}) {
  const [index,setIndex] = useState(initial);
  const [{width,height},setSize] = useState({width:0,height:0});
  const pages = useRef<FlatList<Photo>>(null);
  const count = photos.length;
  function step(direction: number) {
    const next = (index + direction + count) % count;
    pages.current?.scrollToIndex({index:next,animated:reduced===false && Math.abs(next-index)===1});
  }
  return <FullScreenModal animation={reduced === false ? 'fade' : 'none'} dark background="#1b122d"
    onClose={()=>onClose(index)}>
    <View style={styles.viewer}>
      <View style={styles.viewerHeader}>
        <Text accessibilityRole="header" numberOfLines={2} style={styles.viewerTitle}>{photos[index].label}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar foto" onPress={()=>onClose(index)} style={styles.viewerClose}>
          <Ionicons name="close" color="white" size={25}/>
        </Pressable>
      </View>
      <View style={styles.viewerStage} onLayout={({nativeEvent:{layout}})=>setSize({width:layout.width,height:layout.height})}>
        {width>0 && <FlatList key={width} ref={pages} horizontal pagingEnabled data={photos}
          initialScrollIndex={index} showsHorizontalScrollIndicator={false}
          getItemLayout={(_,i)=>({length:width,offset:width*i,index:i})}
          keyExtractor={(_,i)=>String(i)} scrollEventThrottle={16}
          onScroll={({nativeEvent})=>setIndex(Math.max(0,Math.min(count-1,Math.round(nativeEvent.contentOffset.x/width))))}
          renderItem={({item})=><Image accessibilityLabel={item.label} source={item.source}
            style={{width,height}} resizeMode="contain"/>}/>}
      </View>
      {count>1 && <View style={styles.viewerControls}>
        <Pressable accessibilityRole="button" accessibilityLabel="Foto anterior" onPress={()=>step(-1)} style={styles.viewerClose}>
          <Ionicons name="chevron-back" color="white" size={22}/>
        </Pressable>
        <Text style={styles.counter}>{index+1} / {count}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Próxima foto" onPress={()=>step(1)} style={styles.viewerClose}>
          <Ionicons name="chevron-forward" color="white" size={22}/>
        </Pressable>
      </View>}
    </View>
  </FullScreenModal>;
}

const styles = StyleSheet.create({
  panel:{backgroundColor:'white',borderRadius:12,borderWidth:1,borderColor:line,overflow:'hidden'},
  header:{minHeight:55,paddingHorizontal:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  title:{fontFamily:strongFont,fontSize:16,color:ink},
  controls:{flexDirection:'row',gap:7},
  control:{width:42,height:42,borderRadius:21,borderColor:border,borderWidth:1,alignItems:'center',justifyContent:'center'},
  image:{width:'100%',height:195,backgroundColor:wash},
  caption:{paddingHorizontal:14,paddingVertical:9,flexDirection:'row',justifyContent:'space-between',gap:8},
  label:{fontFamily:bodyFont,fontSize:13,color:ink},
  empty:{fontFamily:bodyFont,fontSize:14,color:ink,paddingHorizontal:14,paddingBottom:14},
  dots:{flexDirection:'row',justifyContent:'center',gap:5,paddingBottom:12},
  dot:{width:6,height:6,borderRadius:3,backgroundColor:border},
  activeDot:{width:17,backgroundColor:purple},
  viewer:{flex:1},
  viewerHeader:{paddingHorizontal:16,paddingVertical:6,flexDirection:'row',gap:12,alignItems:'center',justifyContent:'space-between'},
  viewerTitle:{flex:1,fontFamily:strongFont,color:'white',fontSize:16},
  viewerClose:{width:46,height:46,borderRadius:23,backgroundColor:'#2c2140',alignItems:'center',justifyContent:'center'},
  viewerStage:{flex:1},
  viewerControls:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:20,paddingVertical:8},
  counter:{color:'white',fontFamily:strongFont,fontSize:15},
});
