import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BudgetFeedback, type BudgetResult } from './budget-feedback';
import { currencyDigits, money } from './currency';
import { FullScreenModal } from './full-screen-modal';
import { changePhoneCountry, countries, countryByCode, formatCompletedPhone, normalizePhone, phonePlaceholder, readPhone, typePhone, type PhoneDraft } from './phone';
import { purple, purpleStrong, purpleSoft, bodyFont, border, ink, line, slate, strongFont, titleFont, wash } from './visual';

export type Field = {
  key: string;
  label: string;
  initial?: string;
  initialCountry?: string;
  optional?: boolean;
  choices?: [string,string][];
  kind?: 'phone' | 'date' | 'integer' | 'currency' | 'multiline' | 'email' | 'password';
  placeholder?: string;
  hint?: string;
};

export type Form = {
  title: string;
  description?: string;
  action?: string;
  fields: Field[];
  extraFields?: (index: number) => Field[];
  budgetFeedback?: boolean;
  submit: (values: Record<string,string>) => Promise<void>;
};

type Option = { key:string; name:string; flag?:string; dial?:string };
const countryOptions: Option[] = countries.map(country => ({key:country.code,...country}));
type Picker = { title:string; options:Option[]; selected?:string; searchLabel?:string; keepOpenOnBackdrop?:boolean; select:(value:string)=>void };
const emptyPhone = readPhone('');

function typedDate(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.split('-').reverse().join('/');
  return value.replace(/\D/g,'').slice(0,8).match(/^(\d{0,2})(\d{0,2})(\d{0,4})$/)?.slice(1).filter(Boolean).join('/') ?? '';
}

function normalizedDate(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return undefined;
  const date = match.slice(1).reverse().join('-');
  const iso = new Date(date+'T00:00:00Z');
  return !Number.isNaN(iso.getTime()) && iso.toISOString().slice(0,10) === date ? date : undefined;
}

function fieldKind(field: Field): Field['kind'] {
  if (field.kind) return field.kind;
  if (field.key.toLowerCase().includes('password')) return 'password';
  if (field.key.toLowerCase().includes('email')) return 'email';
}

function searchable(value:string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
}

function Dropdown({picker, close}: {picker:Picker; close:()=>void}) {
  const [search,setSearch] = useState('');
  const query = searchable(search.trim());
  const visible = picker.options.filter(option => searchable(option.name).includes(query) ||
    option.dial?.includes(query) || (option.dial && option.key.toLowerCase() === query));
  const current = !query && picker.searchLabel ? visible.find(option=>option.key===picker.selected) : undefined;
  const options = current ? [current,...visible.filter(option=>option!==current)] : visible;
  return <View style={styles.overlay} accessibilityViewIsModal>
    <Pressable accessibilityRole="button"
      accessibilityLabel={picker.keepOpenOnBackdrop ? 'Ocultar teclado' : 'Fechar lista de opções'}
      style={StyleSheet.absoluteFill} onPress={picker.keepOpenOnBackdrop ? Keyboard.dismiss : close}/>
    <View style={styles.dropdownPanel}>
      <View style={styles.dropdownHeader}>
        <Text accessibilityRole="header" style={styles.dropdownTitle}>{picker.title}</Text>
        <CloseButton title="Fechar opções" close={close}/>
      </View>
      {picker.searchLabel && <View style={styles.pickerSearch}>
        <Ionicons name="search-outline" color={slate} size={18}/>
        <TextInput accessibilityLabel={picker.searchLabel} placeholder={picker.searchLabel} placeholderTextColor={slate}
          autoCorrect={false} onChangeText={setSearch} value={search} style={styles.searchInput}/>
      </View>}
      <FlatList data={options} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.optionList}
        ListEmptyComponent={<Text style={styles.empty}>Nenhum resultado encontrado.</Text>}
        keyExtractor={item=>item.key} renderItem={({item})=>{
          const selected = item.key === picker.selected;
          return <Pressable accessibilityRole="button" aria-selected={selected}
            accessibilityLabel={[item.flag,item.name,item.dial].filter(Boolean).join(' ')}
            onPress={()=>{Keyboard.dismiss();picker.select(item.key);close();}}
            style={({pressed})=>[styles.option,(pressed||selected)&&styles.optionActive]}>
            {!!item.flag && <Text style={styles.flag}>{item.flag}</Text>}
            <Text style={[styles.optionName,selected&&styles.optionSelected]}>{item.name}</Text>
            {!!item.dial && <Text style={styles.dial}>{item.dial}</Text>}
            {selected && <Ionicons name="checkmark" size={18} color={purple}/>}
          </Pressable>;
        }}/>
    </View>
  </View>;
}

function CloseButton({title, close, disabled}: {title:string; close:()=>void; disabled?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={close} style={styles.close}>
    <Ionicons name="close" size={23} color={ink}/>
  </Pressable>;
}

function SelectButton({label, value, flag, dial, open}: {label:string; value?:string; flag?:string; dial?:string; open:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={[label,value,dial].filter(Boolean).join(', ')}
    onPress={()=>{Keyboard.dismiss();open();}} style={({pressed})=>[styles.input,styles.select,pressed&&styles.optionActive]}>
    {!!flag && <Text style={styles.flag}>{flag}</Text>}
    <Text numberOfLines={2} style={[styles.selectText,!value&&styles.hint]}>{value || 'Selecionar'}</Text>
    {!!dial && <Text style={styles.dial}>{dial}</Text>}
    <Ionicons name="chevron-down" size={18} color={purple}/>
  </Pressable>;
}

export function Editor({form, close, reduced}: {form:Form; close:()=>void; reduced:boolean | null}) {
  const [values,setValues] = useState(() => Object.fromEntries(form.fields.map(field => [
    field.key, field.kind==='date' ? typedDate(field.initial ?? '') : field.initial ?? '',
  ])));
  const [phones,setPhones] = useState<Record<string,PhoneDraft>>(() => Object.fromEntries(form.fields
    .filter(field=>field.kind==='phone').map(field=>[field.key,readPhone(field.initial ?? '',field.initialCountry)])));
  const [extra,setExtra] = useState(0);
  const fields = [...form.fields,...Array.from({length:extra},(_,index)=>form.extraFields?.(index+1) ?? []).flat()];
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const pending = useRef(false);
  const [picker,setPicker] = useState<Picker | null>(null);
  const [result,setResult] = useState<BudgetResult | null>(null);

  function requestClose() {
    if (pending.current) return;
    if (result && !result.sent) {setResult(null); return;}
    if (picker) setPicker(null);
    else close();
  }

  async function submit() {
    if (pending.current || result?.sent) return;
    const clean: Record<string,string> = {};
    for (const field of fields) {
      const kind = fieldKind(field);
      const raw = values[field.key] ?? '';
      let value = kind==='password' ? raw : raw.trim();
      if (kind==='phone') {
        const draft = phones[field.key] ?? emptyPhone;
        const normalized = normalizePhone(draft);
        if (normalized === undefined) {
          const initial = readPhone(field.initial ?? '',field.initialCountry);
          if (!field.optional || initial.country!==draft.country || initial.text!==draft.text) {
            setError('Informe um número válido para '+countryByCode.get(draft.country)?.name+'.');
            return;
          }
        }
        value = normalized ?? field.initial ?? '';
        clean[field.key+'Country'] = value ? draft.country : '';
      }
      if (kind==='date' && value) {
        const normalized = normalizedDate(value);
        if (!normalized) {setError('Informe uma data válida no formato DD/MM/AAAA.');return;}
        value = normalized;
      }
      if (kind==='integer' && value && !/^\d+$/.test(value)) {
        setError('Informe um número inteiro em '+field.label.toLowerCase()+'.');return;
      }
      if (kind==='currency' && !Number.isSafeInteger(Number(value))) {
        setError('O valor informado em '+field.label.toLowerCase()+' supera o limite.');return;
      }
      if (!field.optional && !value) {setError('Preencha '+field.label.toLowerCase()+'.');return;}
      clean[field.key] = value;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    Keyboard.dismiss();
    try {
      await form.submit(clean);
      if (form.budgetFeedback) setResult({sent:true, retry:result?.sent===false});
      else close();
    }
    catch (failure) {
      const message = failure instanceof Error ? failure.message : 'Tente novamente em instantes.';
      if (form.budgetFeedback) setResult({sent:false, detail:message, retry:result?.sent===false});
      else setError(message);
    }
    finally {pending.current = false;setBusy(false);}
  }

  return <FullScreenModal animation={reduced === false ? 'slide' : 'none'} onClose={requestClose}
    background={wash} dark={!!result} edges={[]}>
    <SafeAreaView edges={['top','left','right']} style={styles.fill} pointerEvents={result ? 'none' : 'auto'}
      {...(Platform.OS==='web' && {inert:!!result})}
      aria-hidden={!!result} importantForAccessibility={result ? 'no-hide-descendants' : 'auto'}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.fill} aria-hidden={picker ? true : undefined} importantForAccessibility={picker ? 'no-hide-descendants' : 'auto'}>
          <View style={styles.header}>
            <View style={styles.headerInner}>
              <Text accessibilityRole="header" style={styles.title}>{form.title}</Text>
              <CloseButton title="Fechar formulário" close={requestClose} disabled={busy}/>
            </View>
          </View>
          <ScrollView style={styles.fill} contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
            {!!form.description && <Text style={styles.description}>{form.description}</Text>}
            <View style={styles.fields}>{fields.map(field=>{
              const kind = fieldKind(field);
              const value = values[field.key] ?? '';
              const choices = field.choices;
              const phone = phones[field.key] ?? emptyPhone;
              const country = kind==='phone' ? countryByCode.get(phone.country) : undefined;
              const setValue = (text:string) => setValues(previous=>({...previous,[field.key]:text}));
              const setPhone = (draft:PhoneDraft) => setPhones(previous=>({...previous,[field.key]:draft}));
              return <View key={field.key} style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>{field.label}</Text>
                  {field.optional && <Text style={styles.hint}>Opcional</Text>}
                </View>
                {choices ? <SelectButton label={field.label} value={choices.find(([key])=>key===value)?.[1]}
                  open={()=>setPicker({title:field.label,selected:value,select:setValue,
                    searchLabel:choices.length>5 ? 'Buscar '+field.label.toLowerCase() : undefined,
                    options:choices.map(([key,name])=>({key,name}))})}/>
                  : kind==='phone' ? <>
                    <SelectButton label={'País de '+field.label} value={country?.name} flag={country?.flag} dial={country?.dial}
                      open={()=>setPicker({title:'Selecione o país',searchLabel:'Buscar país ou DDI',options:countryOptions,keepOpenOnBackdrop:true,
                        selected:phone.country,select:code=>{
                          const next = countries.find(item=>item.code===code);
                          if (next) setPhone(changePhoneCountry(phone,next.code));
                        }})}/>
                    <TextInput accessibilityLabel={field.label} inputMode="tel" autoComplete="tel-national"
                      maxLength={28} value={phone.text} onChangeText={text=>setPhone(typePhone(phone.country,text))}
                      onBlur={()=>setPhones(previous=>({...previous,
                        [field.key]:formatCompletedPhone(previous[field.key] ?? emptyPhone),
                      }))}
                      placeholder={phonePlaceholder(phone.country)} placeholderTextColor={slate} style={styles.input}/>
                  </> : kind==='currency' ? <TextInput accessibilityLabel={field.label} inputMode="numeric"
                    placeholder={money(0)} placeholderTextColor={slate} style={styles.input} value={money(value)}
                    onChangeText={text=>setValue(currencyDigits(text,value))}/>
                  : <TextInput accessibilityLabel={field.label} placeholder={field.placeholder ?? (kind==='date' ? 'DD/MM/AAAA':undefined)}
                    placeholderTextColor={slate} style={[styles.input,kind==='multiline'&&styles.multiline]}
                    autoCapitalize={kind==='email'||kind==='password'||field.key==='token' ? 'none' : 'sentences'}
                    autoCorrect={kind!=='email'&&kind!=='password'&&field.key!=='token'}
                    inputMode={kind==='email' ? 'email' : kind==='integer'||kind==='date' ? 'numeric' : 'text'}
                    multiline={kind==='multiline'} secureTextEntry={kind==='password'} value={value}
                    onChangeText={text=>setValue(kind==='date' ? typedDate(text) : text)}/>}
                {!!field.hint && <Text style={styles.hint}>{field.hint}</Text>}
              </View>;
            })}</View>
            {form.extraFields && <Pressable accessibilityRole="button" accessibilityLabel="Adicionar item" style={styles.addItem} onPress={()=>setExtra(extra+1)}>
              <Ionicons name="add" size={18} color={purple}/><Text style={styles.cancelText}>Adicionar item</Text>
            </Pressable>}
          </ScrollView>
          <SafeAreaView edges={['bottom']} style={styles.footer}>
            <View style={styles.footerInner}>
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <View style={styles.actions}>
                <Pressable accessibilityRole="button" disabled={busy} onPress={requestClose} style={[styles.action,styles.cancel]}>
                  <Text style={styles.cancelText}>Cancelar</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void submit()}
                  style={({pressed})=>[styles.action,styles.primary,(busy||pressed)&&styles.dimmed]}>
                  <Text style={styles.primaryText}>{busy ? (form.budgetFeedback ? 'Enviando…' : 'Salvando…') : form.action ?? 'Salvar'}</Text>
                </Pressable>
              </View>
            </View>
          </SafeAreaView>
        </View>
        {picker && <Dropdown picker={picker} close={()=>setPicker(null)}/>}
      </KeyboardAvoidingView>
    </SafeAreaView>
    {result && <BudgetFeedback result={result} reduced={reduced} busy={busy}
      onContinue={result.sent ? close : () => void submit()} onRevise={() => setResult(null)}/>}
  </FullScreenModal>;
}

const styles = StyleSheet.create({
  fill:{flex:1,minHeight:0},
  header:{borderBottomWidth:1,borderBottomColor:line},
  headerInner:{minHeight:72,paddingHorizontal:20,paddingVertical:9,alignSelf:'center',width:'100%',maxWidth:600,
    flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},
  title:{color:ink,fontFamily:titleFont,fontSize:29,letterSpacing:-.45,flex:1},
  close:{width:42,height:42,alignItems:'center',justifyContent:'center',borderRadius:21,backgroundColor:purpleSoft},
  content:{width:'100%',maxWidth:600,alignSelf:'center',padding:18,gap:14},
  description:{fontFamily:bodyFont,fontSize:15,lineHeight:21,color:slate},
  fields:{backgroundColor:'white',borderWidth:1,borderColor:line,borderRadius:16,padding:14,gap:18},
  field:{gap:7},
  labelRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'baseline',gap:8},
  label:{fontFamily:strongFont,fontSize:15,color:ink,flexShrink:1},
  hint:{fontFamily:bodyFont,fontSize:13,color:slate,lineHeight:18},
  input:{minHeight:48,borderWidth:1,borderColor:'#bac6d8',borderRadius:10,paddingHorizontal:12,paddingVertical:9,
    backgroundColor:'#fbfcff',fontFamily:bodyFont,fontSize:16,color:ink},
  multiline:{minHeight:99,textAlignVertical:'top'},
  select:{flexDirection:'row',alignItems:'center',gap:9},
  selectText:{flex:1,fontFamily:bodyFont,fontSize:15,color:ink},
  flag:{fontSize:21},dial:{color:slate,fontFamily:strongFont,fontSize:14},
  footer:{backgroundColor:'white',borderTopWidth:1,borderTopColor:line},
  footerInner:{width:'100%',maxWidth:600,alignSelf:'center',paddingHorizontal:18,paddingTop:10,paddingBottom:9,gap:8},
  actions:{flexDirection:'row',gap:8},
  action:{flex:1,minHeight:48,borderRadius:999,alignItems:'center',justifyContent:'center',paddingHorizontal:8,paddingVertical:8},
  cancel:{borderWidth:1,borderColor:border},cancelText:{color:purpleStrong,fontFamily:strongFont,fontSize:15,textAlign:'center'},
  primary:{backgroundColor:purple},primaryText:{color:'white',fontFamily:strongFont,fontSize:15,textAlign:'center'},dimmed:{opacity:.7},
  error:{borderRadius:8,padding:9,backgroundColor:'#fbe8e5',color:'#9f2323',fontFamily:strongFont,fontSize:14},
  addItem:{flexDirection:'row',gap:6,alignItems:'center',alignSelf:'flex-start',padding:8},
  overlay:{...StyleSheet.absoluteFill,backgroundColor:'#21183260',justifyContent:'center',alignItems:'center',padding:18},
  dropdownPanel:{width:'100%',maxWidth:480,maxHeight:'82%',backgroundColor:'white',borderRadius:16,borderWidth:1,borderColor:line,overflow:'hidden'},
  dropdownHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:12,gap:8},
  dropdownTitle:{fontFamily:titleFont,fontSize:24,color:ink,flex:1},
  optionList:{flexGrow:0,flexShrink:1},
  option:{flexDirection:'row',minHeight:52,paddingHorizontal:14,alignItems:'center',gap:10,borderTopWidth:1,borderTopColor:line},
  optionName:{color:ink,fontFamily:bodyFont,fontSize:15,flex:1},
  optionSelected:{fontFamily:strongFont,color:purpleStrong},optionActive:{backgroundColor:purpleSoft},
  pickerSearch:{marginHorizontal:12,marginBottom:9,borderWidth:1,borderColor:border,borderRadius:9,paddingHorizontal:10,
    gap:8,flexDirection:'row',alignItems:'center'},
  searchInput:{flex:1,minHeight:42,color:ink,fontSize:15,fontFamily:bodyFont},
  empty:{fontFamily:bodyFont,color:slate,fontSize:14,padding:14},
});
