import AsyncStorage from '@react-native-async-storage/async-storage';
import { digestStringAsync, CryptoDigestAlgorithm, randomUUID } from 'expo-crypto';
import { useSyncExternalStore } from 'react';

export const statuses = ['OPEN', 'DIAGNOSIS', 'AWAITING_APPROVAL', 'AWAITING_PARTS', 'IN_PROGRESS', 'READY', 'AWAITING_PICKUP', 'DELIVERED', 'CANCELLED'] as const;
export type Status = typeof statuses[number];
export const labels: Record<Status, string> = {
  OPEN: 'Aberta', DIAGNOSIS: 'Em diagnóstico', AWAITING_APPROVAL: 'Aguardando aprovação',
  AWAITING_PARTS: 'Aguardando peças', IN_PROGRESS: 'Em reparo', READY: 'Pronta',
  AWAITING_PICKUP: 'Aguardando retirada', DELIVERED: 'Entregue', CANCELLED: 'Cancelada',
};
export const closed = (status: Status) => status === 'DELIVERED' || status === 'CANCELLED';
export type Customer = { id: string; name: string; phone: string; phoneCountry?: string; email: string };
export type Device = { id: string; customerId: string; category: string; brand: string; model: string; serial: string; condition?: string };
export type Part = { id: string; name: string; quantity: number; minimum: number; category?: string; brand?: string };
export type BudgetLine = { description: string; cents: number };
export type Order = {
  id: string; number: number; deviceId: string; problem: string; due: string; status: Status;
  history: { status: Status; date: string }[]; diagnostics: { text: string; date: string }[];
  photos: string[]; budgets: { cents: number; description: string; lines?: BudgetLine[]; decision?: 'approved' | 'rejected' }[];
};
export type Role = 'admin' | 'technician' | 'attendant';
export const roleLabels: Record<Role, string> = {admin:'Administrador', technician:'Técnico', attendant:'Atendente'};
export type Account = {
  id: string; name: string; email: string; role: Role; phone?: string; phoneCountry?: string;
  password?: { salt: string; digest: string };
  invitation?: { digest: string; expiresAt: number };
};
export type Data = {
  registered?: boolean; accounts?: Account[]; accountId?: string; demoAdminName?: string;
  signedIn: boolean; company: string; email: string; whatsapp: string; whatsappCountry?: string; operator: string;
  customers: Customer[]; devices: Device[]; parts: Part[]; orders: Order[]; lastNumber: number;
};
export const id = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
export const now = () => new Date().toISOString();
export const osNumber = (number: number) => String(number).padStart(4, '0');
const seed: Data = {
  signedIn: false, company: 'Assistência Exemplo', email: 'contato@example.com', whatsapp: '', operator: 'Diego',
  customers: [
    {id:'c1', name:'Carlos Mendes', phone:'', email:'carlos@example.com'},
    {id:'c2', name:'Marta Souza', phone:'', email:'marta@example.com'},
    {id:'c3', name:'Beatriz Cunha', phone:'', email:''},
  ],
  devices: [
    {id:'d1', customerId:'c1', category:'Notebook', brand:'Dell', model:'Inspiron 15', serial:''},
    {id:'d2', customerId:'c2', category:'Celular', brand:'Apple', model:'iPhone 12', serial:''},
    {id:'d3', customerId:'c3', category:'Notebook', brand:'Lenovo', model:'IdeaPad', serial:''},
  ],
  parts: [
    {id:'p1', name:'Tela iPhone 12', quantity:2, minimum:3},
    {id:'p2', name:'SSD 480 GB', quantity:8, minimum:2},
    {id:'p3', name:'Carregador USB-C 65 W', quantity:4, minimum:2},
  ],
  lastNumber:412,
  orders: ([
    ['o1',398,'d1','Não liga depois de uma queda. Cliente informou que a tela piscou antes de apagar.','IN_PROGRESS'],
    ['o2',412,'d2','Tela trincada após queda.','AWAITING_APPROVAL'],
    ['o3',410,'d3','Equipamento reinicia sozinho.','OPEN'],
  ] as const).map(([id, number, deviceId, problem, status]) => ({
    id, number, deviceId, problem, status, due:status==='IN_PROGRESS'?now().slice(0,10):'', history:[{status:'OPEN',date:now()}, ...(status === 'OPEN' ? [] : [{status,date:now()}])],
    diagnostics: status === 'AWAITING_APPROVAL' ? [{text:'Tela quebrada, sem dano na placa.',date:now()}] : [],
    photos:[], budgets: status === 'AWAITING_APPROVAL' ? [{cents:48000,description:'Troca de tela e mão de obra',lines:[{description:'Troca de tela',cents:38000},{description:'Mão de obra',cents:10000}]}] : [],
  })),
};

const key = 'bancada:demo:v1';
let current: Data | null = null;
let queue = Promise.resolve();
let firstDemoBudget = true;
const listeners = new Set<() => void>();
function publish(data: Data) {
  current = data;
  listeners.forEach(listener => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useData() {
  return useSyncExternalStore(subscribe, () => current, () => null);
}
export async function load() {
  if (current) return;
  const saved = await AsyncStorage.getItem(key);
  publish(saved ? JSON.parse(saved) as Data : seed);
}
export function save(change: (data: Data) => Data) {
  const pending = queue.then(async () => {
    if (!current) throw new Error('Dados ainda não carregados.');
    const next = change(current);
    await AsyncStorage.setItem(key, JSON.stringify(next));
    publish(next);
  });
  queue = pending.catch(() => {});
  return pending;
}
export function updateOrder(orderId: string, change: (order: Order) => Order) {
  return save(data => ({...data, orders: data.orders.map(order => order.id === orderId ? change(order) : order)}));
}
export function sendBudget(orderId: string, lines: BudgetLine[]) {
  return save(data => {
    const order = data.orders.find(item => item.id === orderId);
    if (!data.signedIn || !order) throw new Error('Abra a ordem de serviço novamente.');
    const cents = lines.reduce((total, line) => total + line.cents, 0);
    if (!Number.isSafeInteger(cents)) throw new Error('Revise os valores. O total supera o limite do orçamento.');
    if (!data.registered && firstDemoBudget) {
      firstDemoBudget = false;
      throw new Error('Esta falha faz parte da demonstração. Seus itens estão salvos no formulário.');
    }
    const budget = {description: lines.map(line => line.description).join(' · '), cents, lines};
    return {...data, orders: data.orders.map(item => item.id === orderId
      ? {...item, budgets: [...item.budgets, budget]} : item)};
  });
}
export async function deleteCompany() {
  let photos: string[] = [];
  await save(data => {
    if (!data.signedIn || !data.registered || activeRole(data) !== 'admin')
      throw new Error('Somente administradores podem excluir a assistência.');
    photos = data.orders.flatMap(order => order.photos);
    return seed;
  });
  return photos;
}

export function addOrder(deviceId: string, problem: string, due: string, manual: string) {
  return save(data => {
    if (!data.devices.some(device => device.id === deviceId)) throw new Error('Selecione um equipamento cadastrado.');
    const number = manual ? Number(manual) : data.lastNumber + 1;
    if (!Number.isSafeInteger(number) || number < 1) throw new Error('Informe um número de OS inteiro e positivo.');
    if (data.orders.some(order => order.number === number)) throw new Error('Esse número já existe. Informe outro número ou deixe em branco para gerar automaticamente.');
    const order: Order = {id:id(), number, deviceId, problem, due, status:'OPEN',
      history:[{status:'OPEN',date:now()}], diagnostics:[], photos:[], budgets:[]};
    return {...data, lastNumber:Math.max(number,data.lastNumber), orders:[order,...data.orders]};
  });
}

export function activeRole(data: Data) {
  if (!data.signedIn) return undefined;
  if (data.accountId) return data.accounts?.find(account => account.id === data.accountId)?.role;
  return data.registered ? undefined : 'admin';
}

function digest(value: string) {
  return digestStringAsync(CryptoDigestAlgorithm.SHA256, value);
}

async function passwordRecord(value: string) {
  if (value.length < 8) throw new Error('Use uma senha com pelo menos 8 caracteres.');
  const salt = randomUUID();
  return {salt, digest: await digest(salt + value)};
}

export async function registerCompany(company: string, email: string, name: string, adminEmail: string, whatsapp: string, password: string, whatsappCountry?: string) {
  const account: Account = {id:id(), name, email:adminEmail.toLowerCase(), role:'admin', password:await passwordRecord(password)};
  await save(state => {
    if (state.registered) throw new Error('Já existe uma assistência cadastrada nesta instalação.');
    return {registered:true, accounts:[account], accountId:account.id, signedIn:true,
      company, email, whatsapp, whatsappCountry, operator:name, customers:[], devices:[], parts:[], orders:[], lastNumber:0};
  });
}

export async function signIn(email: string, value: string) {
  const account = current?.accounts?.find(item => item.email === email.toLowerCase());
  if (!account?.password || await digest(account.password.salt + value) !== account.password.digest)
    throw new Error('E-mail ou senha inválidos.');
  await save(data => ({...data,signedIn:true,accountId:account.id,operator:account.name}));
}

export async function enterDemo() {
  await save(data => {
    if (data.registered) throw new Error('Entre com a conta cadastrada nesta assistência.');
    return {...data,signedIn:true,accountId:undefined,operator:data.demoAdminName ?? seed.operator};
  });
  firstDemoBudget = true;
}

async function createInvitation() {
  const token = randomUUID();
  return {token, invitation:{digest:await digest(token), expiresAt:Date.now() + 24*60*60*1000}};
}

export async function invite(name: string, email: string, role: Role, phone: string, phoneCountry?: string) {
  const {token,invitation} = await createInvitation();
  await save(data => {
    if (activeRole(data) !== 'admin') throw new Error('Somente administradores podem convidar.');
    if (!email.trim() || !phone.trim()) throw new Error('Informe o e-mail e o telefone do funcionário.');
    const accounts = data.accounts ?? [];
    if (accounts.some(account => account.email === email.toLowerCase())) throw new Error('Esse e-mail já está cadastrado na equipe.');
    return {...data,accounts:[...accounts,{id:id(),name,email:email.toLowerCase(),role,phone,phoneCountry,invitation}]};
  });
  return token;
}

export async function renewInvitation(accountId: string) {
  const {token,invitation} = await createInvitation();
  await save(data => {
    if (activeRole(data) !== 'admin') throw new Error('Somente administradores podem renovar convites.');
    const account = data.accounts?.find(item => item.id === accountId);
    if (!account?.invitation || account.password) throw new Error('Essa pessoa já ativou o acesso.');
    return {...data,accounts:data.accounts?.map(item=>item.id===accountId ? {...item,invitation} : item)};
  });
  return token;
}

export async function acceptInvitation(token: string, value: string) {
  const [tokenDigest,password] = await Promise.all([digest(token.toLowerCase()),passwordRecord(value)]);
  await save(data => {
    const account = data.accounts?.find(item => item.invitation?.digest === tokenDigest);
    if (!account?.invitation || account.invitation.expiresAt <= Date.now())
      throw new Error('Convite inválido, expirado ou já utilizado.');
    return {...data, signedIn:true, operator:account.name, accountId:account.id,
      accounts:data.accounts?.map(item => item.id === account.id ? {...item, invitation:undefined, password} : item)};
  });
}

export async function editAccount(name: string, email: string, phone = '', phoneCountry?: string) {
  await save(data => {
    if (data.signedIn && !data.registered && !data.accountId) return {...data,operator:name,demoAdminName:name};
    if (!data.signedIn || !data.accountId) throw new Error('Entre na sua conta antes de editar seus dados.');
    if (data.accounts?.some(account => account.id !== data.accountId && account.email === email.toLowerCase()))
      throw new Error('Esse e-mail já está cadastrado na equipe.');
    return {...data, operator:name, accounts:data.accounts?.map(account =>
      account.id === data.accountId ? {...account,name,email:email.toLowerCase(),phone,phoneCountry} : account)};
  });
}

export async function changePassword(previous: string, value: string) {
  const account = current?.accounts?.find(item => item.id === current?.accountId);
  if (!account?.password || await digest(account.password.salt + previous) !== account.password.digest)
    throw new Error('A senha atual está incorreta.');
  const password = await passwordRecord(value);
  await save(data => {
    if (data.accountId !== account.id) throw new Error('A sessão foi encerrada.');
    return {...data,accounts:data.accounts?.map(item => item.id === account.id ? {...item,password} : item)};
  });
}
