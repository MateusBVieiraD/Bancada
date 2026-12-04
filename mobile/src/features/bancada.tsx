import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import { Redirect, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Keyboard, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { acceptInvitation, activeRole, changePassword, deleteCompany, editAccount, enterDemo, invite, registerCompany, renewInvitation, roleLabels, signIn, type Part, type Role, type Status, addOrder, closed, id, labels, now, osNumber, save, sendBudget, statuses, updateOrder, useData } from './data';

import { useAppFrame } from './app-frame';
import { BottomTabs, type Tab } from './bottom-tabs';
import { money } from './currency';
import { Editor, type Field, type Form } from './editor';
import { displayPhone } from './phone';
import { PhotoCarousel } from './photo-carousel';
import { QuickActions, type QuickAction } from './quick-actions';
import { BackLink, BrandHeader, ScreenReveal, StatusPill, Ticket, purple, purpleStrong, purpleSoft, bodyFont, border, ink, line, slate, statusColor, strongFont, titleFont, wash } from './visual';

type Screen = 'inicio' | 'cliente' | 'ordem' | 'orcamento' | 'equipe';
const date = (value: string) => new Date(value).toLocaleString('pt-BR', {dateStyle:'short', timeStyle:'short'});
function Button({title, onPress, outline = false}: {title:string; onPress:()=>void; outline?:boolean}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[s.button, outline && s.outline, pressed && s.pressed]}><Text style={[s.buttonText, outline && s.outlineText]}>{title}</Text></Pressable>;
}
function Card({children}: {children:ReactNode}) { return <View style={s.card}>{children}</View>; }
function Section({children}: {children:ReactNode}) { return <Text accessibilityRole="header" style={s.section}>{children}</Text>; }
function Heading({title, detail}: {title:string; detail?:string}) {
  return <View style={s.heading}><Text accessibilityRole="header" style={s.title}>{title}</Text>
    {!!detail && <Text style={s.subtitle}>{detail}</Text>}</View>;
}
function Search({label, placeholder, value, onChange}: {label:string; placeholder:string; value:string; onChange:(value:string)=>void}) {
  return <View style={s.search}>
    <Ionicons name="search-outline" size={19} color={slate}/>
    <TextInput accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={slate} style={s.searchInput}
      value={value} onChangeText={onChange} autoCorrect={false}/>
  </View>;
}
function Muted({children}: {children:ReactNode}) { return <Text style={s.muted}>{children}</Text>; }
function Row({title, detail, onPress, trailing}: {title:string; detail:string; onPress:()=>void; trailing?:ReactNode}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[s.row, pressed && s.pressed]}>
    <View style={s.flex}><Text style={s.strong}>{title}</Text>{!!detail && <Muted>{detail}</Muted>}</View>
    {trailing ?? <Ionicons name="chevron-forward" size={18} color={purple}/>}
  </Pressable>;
}
export function Bancada({screen = 'inicio', recordId, origin}: {
  screen?: Screen;
  recordId?: string;
  origin?: string;
}) {
  const router = useRouter();
  const data = useData();
  const {launching, reduced, loadError, retryLoad} = useAppFrame();
  const [tab,setTab] = useState<Tab>('Início');
  const [search,setSearch] = useState('');
  const [stockFilter,setStockFilter] = useState('Todas');
  const [filter,setFilter] = useState('all');
  const [form,setForm] = useState<Form | null>(null);
  const [quickActionsOpen,setQuickActionsOpen] = useState(false);
  const [barHeight,setBarHeight] = useState(0);
  const [error,setError] = useState('');
  const [invitation,setInvitation] = useState<{name:string;token:string} | null>(null);
  const isRoot = screen === 'inicio';
  const budgetView = screen === 'orcamento';
  const teamView = screen === 'equipe';
  const customerId = screen === 'cliente' ? recordId : undefined;
  const orderId = screen === 'ordem' || budgetView ? recordId : undefined;

  function navigate(next:Tab) {
    if (next === tab) return;
    Keyboard.dismiss();
    setQuickActionsOpen(false);
    setTab(next);
    setSearch('');
    setError('');
  }
  function openOrder(value:string) {
    const backTitle = screen === 'cliente' ? 'Cliente' : tab === 'Início' ? 'Início' : 'Ordens';
    router.push({pathname:'/ordem',params:{id:value,origem:backTitle}});
  }
  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }
  async function act(action:()=>Promise<void>) {
    setError('');
    try {await action();} catch (failure) {setError(failure instanceof Error ? failure.message : 'Não foi possível concluir.');}
  }
  if (!data) return <View style={s.root}>
    <BrandHeader showMark={!launching}/>
    <View style={s.content}><Muted>{loadError || 'Carregando…'}</Muted>
      {!!loadError && <Button title="Tentar novamente" onPress={retryLoad}/>}</View>
  </View>;

  const admin = activeRole(data) === 'admin';
  if ((!isRoot && !data.signedIn) || (teamView && !admin)) return <Redirect href="/"/>;
  const order = data.orders.find(item=>item.id===orderId);
  const device = data.devices.find(item=>item.id===order?.deviceId);
  const customer = data.customers.find(item=>item.id===(device?.customerId ?? customerId));
  if (!isRoot && !teamView && !order && (screen !== 'cliente' || !customer)) return <View style={s.root}>
    <BrandHeader showMark={!launching} company={data.company}/>
    <View style={[s.content,s.screen]}>
      <BackLink title="Voltar" onPress={goBack}/>
      <Heading title={screen==='cliente' ? 'Cliente indisponível' : 'Ordem de serviço indisponível'}/>
    </View>
  </View>;
  const activeOrders = data.orders.filter(item=>!closed(item.status));
  const low = data.parts.filter(part=>part.quantity<part.minimum);
  const matches = (value:string) => value.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'));
  const orderRows = (items:typeof data.orders) => items.length ? items.map(item=>{
    const equipment=data.devices.find(value=>value.id===item.deviceId);
    const owner=data.customers.find(value=>value.id===equipment?.customerId);
    return <Pressable key={item.id} accessibilityRole="button" onPress={()=>openOrder(item.id)}
      style={({pressed})=>[s.orderRow,{borderLeftColor:statusColor(item.status)},pressed&&s.pressed]}>
      <Text style={s.orderNumber}>{osNumber(item.number)}</Text>
      <View style={s.orderCopy}>
        <Text style={s.strong}>{equipmentName(equipment)}</Text>
        <Muted>{owner?.name}</Muted><StatusPill status={item.status}/>
      </View>
      {item.due ? <Text style={s.due}>{displayDue(item.due)}</Text> : <Ionicons name="chevron-forward" size={16} color={slate}/>}
    </Pressable>;
  }) : <Card><Muted>Nenhuma ordem de serviço.</Muted></Card>;

  function customerEditor(existing?: typeof customer) {
    setForm({title: existing?'Editar cliente':'Novo cliente',description:'Vincule equipamentos e acompanhe o histórico do cliente.',fields:[
      {key:'name',label:'Nome',initial:existing?.name,placeholder:'Nome completo ou razão social'},{key:'phone',label:'Telefone',kind:'phone',initial:existing?.phone,initialCountry:existing?.phoneCountry},
      {key:'email',label:'E-mail',initial:existing?.email},
    ], submit: async ({name,phone,phoneCountry,email})=>{
      validateEmail(email);
      await save(state=>({...state,customers:existing
        ? state.customers.map(value=>value.id===existing.id?{...value,name,phone,phoneCountry,email}:value)
        : [...state.customers,{id:id(),name,phone,phoneCountry,email}]}));
    }});
  }
  function deviceEditor(owner:string, existing?:typeof device) {
    setForm({title:existing?'Editar equipamento':'Novo equipamento',fields:[
      {key:'category',label:'Categoria',initial:existing?.category,choices:['Celular','Notebook','Desktop','Outro'].map(value=>[value,value])},
      {key:'brand',label:'Marca',initial:existing?.brand,optional:true},
      {key:'model',label:'Modelo',initial:existing?.model,optional:true},
      {key:'serial',label:'Número de série',initial:existing?.serial,optional:true},
      {key:'condition',label:'Estado e acessórios recebidos',kind:'multiline',initial:existing?.condition,optional:true},
    ],submit: values=>save(state=>({...state,devices:existing
      ?state.devices.map(value=>value.id===existing.id?{...value,...values}:value)
      :[...state.devices,{id:id(),customerId:owner,category:values.category,brand:values.brand,model:values.model,serial:values.serial,condition:values.condition}]}))});
  }
  function newOrder() {
    if (!data?.devices.length) {navigate('Clientes');setError('Cadastre um cliente e um equipamento antes de abrir a OS.');return;}
    setForm({title:'Nova ordem de serviço',description:'Selecione o equipamento e registre o que o cliente relatou.',fields:[
      {key:'device',label:'Equipamento',choices:data.devices.map(item=>[item.id,
        [equipmentName(item),data.customers.find(value=>value.id===item.customerId)?.name].filter(Boolean).join(' · ')])},
      {key:'problem',label:'Problema relatado',kind:'multiline',placeholder:'Descreva o defeito e quando ele acontece'},
      {key:'due',label:'Prazo combinado',kind:'date',optional:true},
      {key:'number',label:'Número da OS',kind:'integer',optional:true,hint:'Deixe em branco para gerar o número automaticamente.'},
    ],submit:async values=>{
      await addOrder(values.device,values.problem,values.due,values.number);
      navigate('Ordens');setSearch('');setFilter('all');
    }});
  }
  function partEditor(part?: Part) {
    setForm({title:part?'Editar peça':'Nova peça',description:'Cadastre a peça e defina o mínimo para acompanhar a reposição.',fields:[
      {key:'name',label:'Nome',initial:part?.name},
      {key:'category',label:'Categoria',initial:part?.category},
      {key:'brand',label:'Marca',initial:part?.brand},
      {key:'quantity',label:'Quantidade em estoque',kind:'integer',initial:part?String(part.quantity):'0'},
      {key:'minimum',label:'Estoque mínimo',kind:'integer',initial:part?String(part.minimum):'0'},
    ],submit:async values=>{
      const quantity=Number(values.quantity), minimum=Number(values.minimum);
      if (![quantity,minimum].every(value=>Number.isSafeInteger(value)&&value>=0)) throw new Error('Informe quantidades inteiras e não negativas.');
      const item={id:part?.id??id(),name:values.name,category:values.category,brand:values.brand,quantity,minimum};
      await save(state=>({...state,parts:part?state.parts.map(value=>value.id===part.id?item:value):[...state.parts,item]}));
    }});
  }
  function profileEditor(register=false) {
    setForm({title:register?'Cadastrar assistência':'Editar assistência',fields:[
      {key:'company',label:'Nome da assistência',initial:register?'':data?.company},
      {key:'email',label:'E-mail de contato',initial:register?'':data?.email},
      ...(register ? [{key:'operator',label:'Nome do administrador'}, {key:'adminEmail',label:'E-mail do administrador'}, {key:'password',label:'Senha do administrador'}] : []),
      {key:'whatsapp',label:'WhatsApp',kind:'phone',initial:register?'':companyPhone(data?.whatsapp),initialCountry:register?undefined:data?.whatsappCountry,optional:true},
    ],submit:async ({company,email,operator,whatsapp,whatsappCountry,adminEmail,password})=>{
      validateEmail(email);
      if (register) {
        validateEmail(adminEmail);
        await registerCompany(company,email,operator,adminEmail,whatsapp,password,whatsappCountry);
      } else {
        await save(state=>{
          if (activeRole(state)!=='admin') throw new Error('Somente administradores podem editar a assistência.');
          return {...state,company,email,whatsapp,whatsappCountry};
        });
      }
    }});
  }

  async function addPhoto(target:string) {
    const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.8});
    if (result.canceled) return;
    const asset=result.assets[0];
    let uri=asset.uri;
    if (Platform.OS!=='web') {
      const extension=asset.fileName?.match(/\.[a-zA-Z0-9]{1,8}$/)?.[0] ?? '.jpg';
      const destination=new File(Paths.document,id()+extension);
      new File(uri).copy(destination);
      uri=destination.uri;
      try {await updateOrder(target,item=>({...item,photos:[...item.photos,uri]}));}
      catch (failure) {destination.delete();throw failure;}
    } else {
      // The web picker may return a temporary blob URL.
      const reader=new FileReader();
      uri=await new Promise((resolve,reject)=>{
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=()=>reject(new Error('Não foi possível ler a imagem.'));
        if (asset.file) reader.readAsDataURL(asset.file);
        else reject(new Error('Imagem indisponível.'));
      });
      await updateOrder(target,item=>({...item,photos:[...item.photos,uri]}));
    }
  }

  function staffEditor() {
    setForm({title:'Cadastrar funcionário',description:'O funcionário define a própria senha no primeiro acesso.',
      action:'Gerar convite',fields:[
        {key:'name',label:'Nome completo',placeholder:'Nome do funcionário'},
        {key:'email',label:'E-mail'},
        {key:'phone',label:'Telefone',kind:'phone'},
        {key:'role',label:'Função',choices:Object.entries(roleLabels)},
      ],submit:async ({name,email,role,phone,phoneCountry})=>{
        validateEmail(email);
        const token = await invite(name,email,role as Role,phone,phoneCountry);
        setInvitation({name,token});
      }});
  }

  let content: ReactNode;
  let footer: ReactNode;
  function diagnosticEditor(target:string) {
    setForm({title:'Diagnóstico',fields:[{key:'text',label:'Descrição',kind:'multiline'}],
      submit:({text})=>updateOrder(target,item=>({...item,diagnostics:[...item.diagnostics,{text,date:now()}]}))});
  }
  function statusEditor(target:string, currentStatus:Status) {
    setForm({title:'Atualizar status',fields:[{key:'status',label:'Status',initial:currentStatus,
      choices:statuses.map(value=>[value,labels[value]])}],submit:({status})=>updateOrder(target,item=>{
        const next=statuses.find(value=>value===status);
        return !next || next===item.status ? item : {...item,status:next,history:[...item.history,{status:next,date:now()}]};
      })});
  }
  if (!data.signedIn) {
    content=<View style={s.login}><Heading title="Sua assistência, em ordem."/>
      <Muted>Organize ordens de serviço, clientes e equipamentos.</Muted>
      {!data.registered && <>
        <Button title="Entrar na demonstração" onPress={()=>void act(enterDemo)}/>
        <Button outline title="Cadastrar assistência" onPress={()=>profileEditor(true)}/>
      </>}
      {(data.registered || Boolean(data.accounts?.length)) && <>
        <Button title="Entrar" outline={!data.registered} onPress={()=>setForm({title:'Entrar',fields:[
          {key:'email',label:'E-mail'},{key:'password',label:'Senha'}],submit:({email,password})=>signIn(email,password)})}/>
        <Button outline title="Usar convite" onPress={()=>setForm({title:'Primeiro acesso',description:'Use o código recebido e defina a sua senha.',fields:[
          {key:'token',label:'Código do convite'},{key:'password',label:'Sua senha',hint:'Use pelo menos 8 caracteres.'}],
          submit:({token,password})=>acceptInvitation(token,password)})}/>
      </>}
    </View>;
  } else if (teamView) {
    const accounts = data.accounts ?? [];
    footer=<Button title="+ Cadastrar funcionário" onPress={staffEditor}/>;
    content=<>
      <BackLink title="Perfil" onPress={goBack}/>
      <Heading title="Equipe da assistência" detail="Gerencie os convites e acompanhe quem já ativou o acesso."/>
      {invitation && <Card>
        <Section>Convite de {invitation.name}</Section>
        <Muted>Use este código no mesmo dispositivo em até 24 horas. Ele só pode ser usado uma vez.</Muted>
        <Text selectable style={s.inviteCode}>{invitation.token}</Text>
        {Platform.OS!=='web' && <Button outline title="Compartilhar código" onPress={()=>void act(async()=>{
          await Share.share({message:'Código de primeiro acesso ao Bancada: '+invitation.token});
        })}/>}
      </Card>}
      {accounts.length===0 && <Card><Muted>Nenhum funcionário cadastrado.</Muted></Card>}
      {accounts.map(account=>{
        const pending = Boolean(account.invitation);
        return <Card key={account.id}>
          <View style={s.staffHeader}>
            <View style={s.staffAvatar}><Text style={s.staffInitial}>{account.name.trim().slice(0,1).toUpperCase()}</Text></View>
            <View style={s.flex}><Text style={s.strong}>{account.name}</Text><Muted>{roleLabels[account.role]}</Muted></View>
            <Text style={[s.staffBadge,pending ? s.staffPending : s.staffActive]}>
              {pending ? 'Convite pendente' : 'Acesso ativo'}
            </Text>
          </View>
          <Muted>{account.email}</Muted>
          {!!account.phone && <Muted>{displayPhone(account.phone)}</Muted>}
          {account.invitation && <Muted>Válido até {date(new Date(account.invitation.expiresAt).toISOString())}</Muted>}
          {pending && <Button outline title="Gerar novo código" onPress={()=>void act(async()=>{
            setInvitation({name:account.name,token:await renewInvitation(account.id)});
          })}/>}
        </Card>;
      })}
    </>;
  } else if (order && budgetView) {
    const version=order.budgets.at(-1);
    content=<>
      <BackLink title="Voltar para a OS" onPress={goBack}/>
      <Ticket number={osNumber(order.number)} title={equipmentName(device)} status={order.status}/>
      <Heading title="Seu orçamento está pronto"/>
      <Card>
        {version && <>{(version.lines ?? [version]).map((line,index)=><View key={index} style={s.budgetLine}>
          <Text style={[s.strong,s.flex]}>{line.description}</Text><Text style={s.body}>{money(line.cents)}</Text></View>)}
          <View style={s.budgetTotal}><Text style={s.strong}>Total</Text><Text style={s.total}>{money(version.cents)}</Text></View>
          {version.decision ? <Muted>{version.decision==='approved'?'Orçamento aprovado':'Orçamento recusado'}</Muted> :
            <View style={s.actions}>{(['approved','rejected'] as const).map(decision=>
              <View key={decision} style={s.flex}><Button title={decision==='approved'?'Aprovar orçamento':'Recusar'} outline={decision==='rejected'}
                onPress={()=>void act(()=>updateOrder(order.id,item=>item.budgets.at(-1)!==version || version.decision ?item:
                  {...item,budgets:[...item.budgets.slice(0,-1),{...version,decision}]}))}/></View>)}</View>}</>}
      </Card>
      <Section>Andamento</Section>
      {[...order.history].reverse().map((entry,index)=><View key={index} style={s.timeline}>
        <Text style={s.strong}>{labels[entry.status]}</Text><Muted>{date(entry.date)}</Muted></View>)}
      <Button outline title="Falar com a assistência" onPress={()=>void act(async ()=>{
        if (!data.whatsapp) throw new Error('Cadastre o WhatsApp da assistência no Perfil.');
        await Linking.openURL('https://wa.me/'+data.whatsapp.replace(/\D/g,'')+'?text='+encodeURIComponent('Olá! Tenho uma dúvida sobre o orçamento da OS '+osNumber(order.number)+'.'));
      })}/>
    </>;
  } else if (order) {
    const last=order.budgets.at(-1);
    footer=<View style={s.actions}>
      <View style={s.flex}><Button outline title="Diagnóstico" onPress={()=>diagnosticEditor(order.id)}/></View>
      <View style={s.flex}><Button title="Atualizar serviço" onPress={()=>statusEditor(order.id,order.status)}/></View>
    </View>;
    content=<>
      <BackLink title={origin==='Cliente' || origin==='Início' ? origin : 'Ordens'} onPress={goBack}/>
      <Ticket number={osNumber(order.number)} title={equipmentName(device)} status={order.status}
        subtitle={[customer?.name, order.due && 'Prazo '+displayDue(order.due)].filter(Boolean).join(' · ')}/>
      <Section>Problema relatado</Section><Text style={s.body}>{order.problem}</Text>
      <Section>Equipamento e cliente</Section>
      <Card><Muted>{[device?.category,device?.serial,device?.condition].filter(Boolean).join(' · ')}</Muted>
        {!!customer?.phone && <View style={s.actions}>
          <Button outline title="Ligar" onPress={()=>void act(()=>Linking.openURL('tel:'+customer.phone.replace(/[^+\d]/g,'')))}/>
          <Button outline title="Mensagem" onPress={()=>void act(()=>Linking.openURL('sms:'+customer.phone.replace(/[^+\d]/g,'')))}/>
        </View>}
      </Card>
      <PhotoCarousel uris={order.photos} demo={!data.registered && order.id==='o1'} reduced={reduced}/>
      <Button outline title="Adicionar foto" onPress={()=>void act(()=>addPhoto(order.id))}/>
      {!!order.diagnostics.length && <Section>Diagnósticos</Section>}
      {order.diagnostics.map((entry,index)=><Card key={index}><Text style={s.body}>{entry.text}</Text><Muted>{date(entry.date)} · Interno</Muted></Card>)}
      <Section>Orçamento</Section>
      {!!last && <Row title={money(last.cents)} detail={'Versão '+order.budgets.length+(last.decision?' · '+(last.decision==='approved'?'Aprovado':'Recusado'):'')}
        onPress={()=>router.push({pathname:'/orcamento',params:{id:order.id}})}/>}
      {order.budgets.length>1 && [...order.budgets.slice(0,-1).entries()].reverse().map(([index,entry])=>
        <Card key={index}><Text style={s.strong}>Versão {index+1} · {money(entry.cents)}</Text><Muted>{entry.description}</Muted></Card>)}
      <Button outline title={last?'Criar nova versão':'Criar orçamento'} onPress={()=> {
        const lineFields=(index:number):Field[]=>[
          {key:'description'+index,label:'Descrição do item '+(index+1)},
          {key:'amount'+index,label:'Valor do item '+(index+1),kind:'currency'},
        ];
        setForm({title:'Orçamento',action:'Enviar orçamento',budgetFeedback:true,fields:lineFields(0),extraFields:lineFields,submit:values=>{
          const lines=Object.keys(values).filter(key=>key.startsWith('description')).map(key=>({
            description:values[key],cents:Number(values['amount'+key.slice('description'.length)]),
          }));
          return sendBudget(order.id,lines);
        }});
      }}/>
      <Section>Histórico</Section>
      {[...order.history].reverse().map((entry,index)=><View style={s.timeline} key={index}><Text style={s.strong}>{labels[entry.status]}</Text><Muted>{date(entry.date)}</Muted></View>)}
    </>;
  } else if (customer) {
    content=<>
      <BackLink title="Clientes" onPress={goBack}/>
      <Text style={s.title}>{customer.name}</Text><Muted>{[displayPhone(customer.phone),customer.email].filter(Boolean).join(' · ') || 'Sem dados de contato'}</Muted>
      <Button outline title="Editar cliente" onPress={()=>customerEditor(customer)}/>
      <Section>Equipamentos</Section>
      {data.devices.filter(item=>item.customerId===customer.id).map(item=><Row key={item.id}
        title={[item.brand,item.model].filter(Boolean).join(' ')||item.category} detail={[item.category,item.serial].filter(Boolean).join(' · ')}
        onPress={()=>deviceEditor(customer.id,item)}/>)}
      <Button title="Cadastrar equipamento" onPress={()=>deviceEditor(customer.id)}/>
      <Section>Ordens de serviço</Section>
      {orderRows(data.orders.filter(item=>data.devices.some(equipment=>equipment.id===item.deviceId&&equipment.customerId===customer.id)))}
    </>;
  } else if (tab==='Início') {
    const today=new Date().toLocaleDateString('sv-SE');
    const dueToday=activeOrders.filter(item=>item.due===today);
    content=<><Heading title={'Oi, '+data.operator} detail={activeOrders.length+' OS na sua bancada'}/>
      {!!dueToday.length && <View style={s.group}><Section>Vence hoje</Section>
        {dueToday.map(item=>{
          const equipment=data.devices.find(value=>value.id===item.deviceId);
          return <Ticket key={item.id} number={osNumber(item.number)} title={equipmentName(equipment)} status={item.status}
            subtitle={data.customers.find(value=>value.id===equipment?.customerId)?.name}>
            <Button title="Atualizar" onPress={()=>openOrder(item.id)}/>
          </Ticket>;
        })}
      </View>}
      <View style={s.group}><Section>Na bancada</Section>{orderRows(activeOrders.filter(item=>item.due!==today).slice(0,5))}</View>
      {!!low.length && <Row title="Estoque baixo" detail={low.length+' peça(s) abaixo do mínimo'} onPress={()=>navigate('Estoque')}/>}
    </>;
  } else if (tab==='Ordens') {
    footer=<Button title="+ Nova OS" onPress={newOrder}/>;
    content=<><Heading title="Ordens de serviço"/>
      <Search label="Buscar ordens" placeholder="Buscar nas ordens" value={search} onChange={setSearch}/>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.actions}>
        {['all',...statuses].map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:filter===value}}
          onPress={()=>setFilter(value)} style={[s.chip,filter===value&&s.selected]}><Text style={s.strong}>{value==='all'?'Todas '+data.orders.length:labels[value as keyof typeof labels]}</Text></Pressable>)}
      </ScrollView>
      {orderRows(data.orders.filter(item=>{
        const equipment=data.devices.find(value=>value.id===item.deviceId);
        const owner=data.customers.find(value=>value.id===equipment?.customerId);
        return (filter==='all'||item.status===filter) && matches([osNumber(item.number),owner?.name,equipment?.brand,equipment?.model].join(' '));
      }))}
    </>;
  } else if (tab==='Clientes') {
    const clients=data.customers.filter(item=>matches([item.name,item.phone,item.email].join(' ')));
    footer=<Button title="+ Novo cliente" onPress={()=>customerEditor()}/>;
    content=<><Heading title="Clientes" detail="Toque em um cliente para ver equipamentos e histórico"/>
      <Search label="Buscar clientes" placeholder="Buscar por nome ou telefone" value={search} onChange={setSearch}/>
      {clients.length ? clients.map(item=><Row key={item.id} title={item.name}
        detail={displayPhone(item.phone) || item.email || 'Sem dados de contato'}
        trailing={<Muted>{data.orders.filter(order=>data.devices.some(equipment=>equipment.id===order.deviceId&&equipment.customerId===item.id)).length} OS</Muted>} onPress={()=>router.push({pathname:'/cliente',params:{id:item.id}})}/>) : <Muted>Nenhum cliente encontrado.</Muted>}</>;
  } else if (tab==='Estoque') {
    const filters=['Todas','Abaixo do mínimo',...new Set(data.parts.flatMap(item=>item.category ? [item.category] : []))];
    footer=<Button title="+ Nova peça" onPress={()=>partEditor()}/>;
    content=<><Heading title="Estoque" detail={data.parts.length+' itens, '+low.length+' abaixo do mínimo'}/>
      <Search label="Buscar peças" placeholder="Buscar peça ou categoria" value={search} onChange={setSearch}/>
      <View style={s.wrap}>{filters.map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:stockFilter===value}}
        onPress={()=>setStockFilter(value)} style={[s.chip,stockFilter===value&&s.selected]}><Text style={s.strong}>{value==='Abaixo do mínimo' ? value+' '+low.length : value}</Text></Pressable>)}</View>
      {data.parts.filter(item=>matches([item.name,item.category,item.brand].join(' ')) &&
        (stockFilter==='Todas'||(stockFilter==='Abaixo do mínimo'?item.quantity<item.minimum:item.category===stockFilter))).map(item=><Row key={item.id} title={item.name}
        detail={[item.category,item.brand,'Mínimo '+item.minimum].filter(Boolean).join(' · ')} onPress={()=>partEditor(item)}
        trailing={<View style={s.stockCount}><Text style={s.stockNumber}>{item.quantity}</Text>
          {item.quantity<item.minimum && <Text style={s.warning}>Abaixo do mínimo</Text>}</View>}/>)}</>;
  } else {
    content=<><View style={s.profileIntro}>
      <View style={s.avatar}><Text style={s.avatarText}>{data.operator.trim().slice(0,1).toUpperCase()}</Text></View>
      <View style={s.flex}><Heading title={data.operator} detail={roleLabels[activeRole(data) ?? 'attendant']+' · '+data.company}/></View>
    </View>
      <Section>Minha conta</Section>
      <Row title="Dados pessoais" detail="" onPress={()=> {
        const account=data.accounts?.find(item=>item.id===data.accountId);
        setForm({title:'Dados pessoais',fields:[{key:'name',label:'Nome',initial:data.operator},
          ...(account ? [{key:'email',label:'E-mail',initial:account.email},{key:'phone',label:'Telefone',kind:'phone' as const,initial:account.phone,initialCountry:account.phoneCountry}] : [])],
          submit:({name,email,phone,phoneCountry})=>{validateEmail(email);return editAccount(name,email,phone,phoneCountry);}});
      }}/>
      {data.registered && <Row title="Alterar senha" detail="" onPress={()=>setForm({title:'Alterar senha',fields:[
        {key:'previousPassword',label:'Senha atual'},{key:'password',label:'Nova senha'}],
        submit:({previousPassword,password})=>changePassword(previousPassword,password)})}/>}
      <Card><Section>Assistência</Section><Muted>{data.email}</Muted><Muted>{data.whatsapp ? displayPhone(companyPhone(data.whatsapp)) : 'WhatsApp ainda sem número cadastrado'}</Muted></Card>
      {admin && <Row title="Editar assistência" detail="" onPress={()=>profileEditor()}/>}
      {admin && <Row title="Equipe da assistência" detail="Cadastrar funcionários e gerenciar convites"
        onPress={()=>router.push('/equipe')}/>}
      {admin && data.registered && <Button outline title="Excluir assistência" onPress={()=>setForm({
        title:'Excluir assistência e todos os registros locais',
        fields:[{key:'confirmation',label:'Digite EXCLUIR para confirmar'}],
        submit:async ({confirmation})=>{
          if (confirmation!=='EXCLUIR') throw new Error('Digite EXCLUIR para confirmar.');
          const photos=await deleteCompany();
          if (Platform.OS!=='web') for (const uri of photos) {
            const file=new File(uri);
            if (file.exists) file.delete();
          }
          setInvitation(null);navigate('Início');
        },
      })}/>}
      <Card><Section>Sobre</Section><Muted>Bancada · versão 1.0.0</Muted></Card>
      <Button outline title="Encerrar sessão" onPress={()=>void act(async()=>{await save(state=>({...state,signedIn:false,accountId:undefined}));setInvitation(null);navigate('Início');})}/></>;
  }
  const screenKey=[data.signedIn,tab,screen,recordId].join(':');
  const home = data.signedIn && isRoot && tab==='Início';
  function selectQuickAction(action:QuickAction) {
    setQuickActionsOpen(false);
    if (action==='customer') customerEditor();
    else if (action==='order') newOrder();
    else partEditor();
  }
  return <View style={s.root}>
    <View style={s.flex} {...(Platform.OS==='web' && {inert:quickActionsOpen})}
      aria-hidden={quickActionsOpen} importantForAccessibility={quickActionsOpen ? 'no-hide-descendants' : 'auto'}
      pointerEvents={quickActionsOpen ? 'none' : 'auto'}>
      <BrandHeader showMark={!launching} company={data.signedIn ? data.company : undefined}/>
      <ScrollView key={screenKey} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content,home && s.homeContent]} style={s.flex}>
        <ScreenReveal reduced={isRoot ? reduced : true}>
          <View style={s.screen}>
            {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
            {content}
          </View>
        </ScreenReveal>
      </ScrollView>
      {!!footer && <View style={s.footer}><View style={s.footerInner}>{footer}</View></View>}
      <SafeAreaView edges={['bottom']} style={s.bottom} onLayout={({nativeEvent})=>setBarHeight(nativeEvent.layout.height)}>
        {data.signedIn && isRoot && <BottomTabs tab={tab} onSelect={navigate} reduced={reduced}/>}
      </SafeAreaView>
    </View>
    {home && !launching && barHeight>0 && <QuickActions open={quickActionsOpen} setOpen={setQuickActionsOpen}
      onSelect={selectQuickAction} barHeight={barHeight} reduced={reduced}/>}
    {form&&<Editor form={form} reduced={reduced} close={()=>setForm(null)}/>}
  </View>;
}

function companyPhone(value?:string) {
  return value && !value.startsWith('+') ? '+'+value : value ?? '';
}

function equipmentName(device?: { brand:string; model:string; category:string }) {
  return device ? [device.brand,device.model].filter(Boolean).join(' ') || device.category : 'Equipamento';
}

function displayDue(value:string) {
  const parsed = new Date(value+'T12:00:00');
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('pt-BR',{day:'numeric',month:'short'});
}

function validateEmail(email:string) {
  if (email && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) throw new Error('Informe um e-mail válido.');
}

const s=StyleSheet.create({
  root:{flex:1,backgroundColor:wash},
  content:{paddingHorizontal:20,paddingTop:22,paddingBottom:26,width:'100%',maxWidth:600,alignSelf:'center'},
  homeContent:{paddingBottom:92},
  screen:{gap:16}, group:{gap:9}, heading:{gap:2},
  title:{fontFamily:titleFont,fontSize:31,lineHeight:36,letterSpacing:-.65,color:ink},
  login:{gap:18,paddingVertical:20}, section:{color:ink,fontFamily:strongFont,fontSize:17,lineHeight:23},
  strong:{color:ink,fontSize:15,fontFamily:strongFont}, body:{color:ink,fontFamily:bodyFont,fontSize:16,lineHeight:23},
  muted:{color:slate,fontFamily:bodyFont,fontSize:13,lineHeight:18}, subtitle:{color:slate,fontFamily:bodyFont,fontSize:16,lineHeight:22},
  flex:{flex:1,minWidth:0}, actions:{flexDirection:'row',gap:8}, wrap:{flexDirection:'row',flexWrap:'wrap',gap:8},
  card:{backgroundColor:'white',borderWidth:1,borderColor:line,borderRadius:12,padding:14,gap:8},
  row:{minHeight:58,padding:13,borderWidth:1,borderColor:line,borderRadius:10,backgroundColor:'white',flexDirection:'row',alignItems:'center',gap:8},
  orderRow:{minHeight:84,padding:12,borderWidth:1,borderColor:line,borderLeftWidth:3,borderRadius:10,
    backgroundColor:'white',flexDirection:'row',alignItems:'center',gap:10},
  orderNumber:{color:ink,fontFamily:titleFont,fontSize:22,minWidth:45}, orderCopy:{flex:1,minWidth:0,gap:3},
  due:{fontFamily:bodyFont,fontSize:12,color:slate,maxWidth:'20%',textAlign:'right'},
  button:{minHeight:48,justifyContent:'center',alignItems:'center',paddingHorizontal:14,paddingVertical:9,borderRadius:999,
    backgroundColor:purple,borderWidth:1,borderColor:purple},
  outline:{backgroundColor:'white',borderColor:border},buttonText:{fontSize:15,fontFamily:strongFont,color:'white',textAlign:'center'},
  outlineText:{color:purpleStrong},pressed:{opacity:.76},
  input:{minHeight:48,borderWidth:1,borderRadius:9,borderColor:'#bac6d8',backgroundColor:'white',paddingHorizontal:12,
    color:ink,fontFamily:bodyFont,fontSize:15},
  search:{minHeight:48,borderWidth:1,borderRadius:9,borderColor:'#bac6d8',backgroundColor:'white',paddingHorizontal:12,
    flexDirection:'row',gap:9,alignItems:'center'},
  searchInput:{flex:1,minHeight:46,fontFamily:bodyFont,color:ink,fontSize:15},
  bottom:{backgroundColor:'white'},
  chip:{paddingHorizontal:12,paddingVertical:8,borderWidth:1,borderColor:line,borderRadius:999,backgroundColor:'white'},
  selected:{backgroundColor:purpleSoft,borderColor:border},
  error:{color:'#9f2323',fontFamily:strongFont,backgroundColor:'#fbe8e5',padding:10,borderRadius:8},
  staffHeader:{flexDirection:'row',alignItems:'center',gap:10},
  staffAvatar:{width:39,height:39,borderRadius:11,backgroundColor:purpleSoft,alignItems:'center',justifyContent:'center'},
  staffInitial:{fontFamily:titleFont,color:purple,fontSize:21},
  staffBadge:{borderRadius:12,overflow:'hidden',fontFamily:strongFont,fontSize:11,paddingVertical:4,paddingHorizontal:7},
  staffPending:{backgroundColor:'#fbefe2',color:'#9a4d00'},staffActive:{backgroundColor:'#e5f2e9',color:'#1e7a3a'},
  inviteCode:{fontFamily:strongFont,color:ink,backgroundColor:wash,borderRadius:8,padding:10},
  footer:{backgroundColor:'white',borderTopWidth:1,borderTopColor:line},
  footerInner:{width:'100%',maxWidth:600,alignSelf:'center',paddingHorizontal:20,paddingVertical:9},
  profileIntro:{flexDirection:'row',gap:13,alignItems:'center'},
  avatar:{height:60,width:60,borderRadius:12,backgroundColor:purple,alignItems:'center',justifyContent:'center'},
  avatarText:{fontFamily:titleFont,color:'white',fontSize:32},
  stockCount:{alignItems:'flex-end',maxWidth:'42%'}, stockNumber:{fontFamily:titleFont,fontSize:23,color:ink},
  timeline:{borderLeftWidth:2,borderColor:border,paddingLeft:14,paddingVertical:4},
  budgetLine:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:6},
  budgetTotal:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderTopWidth:1,borderColor:ink,paddingTop:9},
  total:{fontSize:23,fontFamily:titleFont,color:ink}, warning:{color:'#9a4d00',fontFamily:strongFont,fontSize:12,textAlign:'right'},
});
