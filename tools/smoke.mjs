// Dev tool: fake DOM + fake game; boots the mod, mounts every panel, clicks every button. Usage: node tools/smoke.mjs
globalThis.window = globalThis;
// Fake DOM + fake game, then boot/ready, mount every panel, click every button.
class El { constructor(tag){ this.tag=tag; this.children=[]; this.style={cssText:''}; this.textContent=''; this.className=''; }
  append(...k){ this.children.push(...k); } replaceChildren(){ this.children=[]; } }
globalThis.document = { createElement: (t) => new El(t) };
const clicks = []; let destroyed = 0, created = 0;
const kitFn = (name) => (p) => { created++; const e = new El('kit-'+name); e.props = typeof p==='object'?{...p}:{text:p};
  e.update = (q) => Object.assign(e.props, q); e.destroy = () => destroyed++;
  if (name==='button' && p.onClick) clicks.push([p.text, p.onClick]);
  if (name==='collapse' && p.mount) p.mount(new El('box'));
  if (name==='modal') { modals.push(p); const box=new El('modal'); const off=p.mount(box, tt); e.box=box; e.closed=Promise.resolve(0); e.close=()=>off&&off(); }
  return e; };
const modals = []; const listeners = {}; const failures = [];
const kit = new Proxy({}, { get: (_, k) => kitFn(k) });
const subs = new Set(); const toasts = []; const logs = [];
const items = new Map([['item.can_khon_gioi',{id:'item.can_khon_gioi',ten:'Càn Khôn Giới',tru_vat:60}],['item.x8',{id:'item.x8',ten:'Kiếm tám',pham_cap:8,loai:'phap_khi',hinh:['X'],he:['kim']}]]);
import * as yaml from 'js-yaml'; import fsx from 'fs';
for (const f of ['than_khi','phap_bao_thuy','linh_bo','ma_dao']) for (const it of yaml.load(fsx.readFileSync(new URL('../content/items/'+f+'.yaml', import.meta.url),'utf8'))) items.set(it.id, it);
const content = { items, linhCan: new Map([['linh_can.thien',{ten:'Thiên linh căn',toc_do:1.3,so_he:[1,1]}],['linh_can.song',{ten:'Song',so_he:[2,2]}],['linh_can.vo',{ten:'Vô'}],['linh_can.tap',{ten:'Tạp',so_he:[3,4]}],['linh_can.ngu_hanh',{ten:'Ngũ hành',so_he:[5,5]}],['linh_can.bien_di',{ten:'Biến dị'}]]), theChat: new Map([['the_chat.pham_the',{id:'the_chat.pham_the',ten:'Phàm thể',ti_le:80,gia_chon:0}],['the_chat.cuu_am',{id:'the_chat.cuu_am',ten:'Cửu Âm tuyệt mạch',ti_le:4,mo_ta:'lạnh',dac_tinh:{ep_bang:.3,toc_do:.2,uy_luc_he:{bang:.25},khang_bang:.2,tho_pham_nhan:30}}],['the_chat.huyet_ho',{id:'the_chat.huyet_ho',ten:'Hồ huyết',ti_le:0,huyet_mach:{so_truong:{spirit:1},uy_luc_he:{am:.15}}}]]) };
let state = { run: { nam: 10, npc: { a:{ten:'A',song:true,haoCam:5,danhPhan:'dao_lu'}, b:{ten:'B',song:true,haoCam:70}, c:{song:true,chuaGap:true} },
  nhanVat: { ten:'Ta', canhGioi:1, tieuCanhGioi:1, linhThach:0, congHien:0, tuoi:20, thuongThe:5, chiSo:{can_cot:1,tam_ma:1}, tuiDo:{}, linhCan:{he:['hoa'],pham:'thien'}, theChat:'the_chat.pham_the', kinhMach:{mau:['hoa','hoa'],trangThai:['thong','thong'],manh:[]} } } };
const actions = {};
const notices = [];
const src = {
  'core/kernel/context': { log: (ctx, text, kind) => { (ctx.run.log ??= []).push({text}); notices.push(text); } },
  'core/character/kinh_mach': { taoKinhMach: (tc, lc) => { const B={loi:'moc',phong:'moc',bang:'thuy',am:'thuy'}; const cols=lc.he.flatMap(e=>B[e]?[e,B[e]]:[e]); const mau=cols.length?cols.flatMap(c=>[c,c]):['vo_sac','vo_sac']; return {mau, trangThai:mau.map(()=> 'thong'), manh:[]}; }, moVung(){}, tuDatManh: (n,c,id) => (n.kinhMach.manh.push({item:id}), true), canhGioiDungManh: () => 2, validPlacements: (n,c,id) => (n.canhGioi>=2 ? [{item:id,x:0,y:0,xoay:0}] : []), tinhKinhMach: (n) => ({ diemNghich: 0, linhLuc: 1, biDong: {toc_do:0}, chieu: [], manh: n.kinhMach.manh.map(() => ({thong:true})) }) },
  'core/character/linh_can': { linhCanDef: (c,p) => c.linhCan.get('linh_can.'+p) || {} },
  'core/character/character': { tocDoTuLuyen: () => 2, addTuVi: (e, x) => { e.run.nhanVat.tuVi = (e.run.nhanVat.tuVi||0)+x; } },
  'core/character/tui_do': { sucChua: () => 40 },
  'core/character/family': { giveBirth: (e) => e.run.family.members.push('kid') },
};
const panels = [];
const mod = { id:'tien_trainer', log: (m) => logs.push(m), addAction: (n,f) => actions[n]=f,
  ui: { toast: (t) => toasts.push(t), addPanel: (p) => panels.push(p), kit } };
const tt = { content, src, on: (ev, f) => { (listeners[ev] ??= []).push(f); return () => {}; }, gameVersion:'0.3.2', ui:{kit}, state: () => state,
  subscribe: (f) => { subs.add(f); return () => subs.delete(f); },
  game: { modAction(id, name, arg) { const run = structuredClone(state.run); const r = actions[name]({content, run, rng: Math.random}, arg); if (r!=='khong_tick') throw new Error('bad tick '+r); state = {...state, run}; subs.forEach(f=>f(state)); },
    previewBulkSell: () => ({totalQty:2,totalPrice:30}), shopSellBulk(){} } };
await import(new URL('../main.js', import.meta.url).href);
const entry = window.tuTienMods[0];
const modEvents = []; window.dispatchEvent = (e) => modEvents.push(e.type+':'+e.detail.action); globalThis.CustomEvent = class { constructor(t,o){ this.type=t; this.detail=o.detail; } };
entry.boot(tt, mod); entry.ready(tt, mod);
console.log('actions:', Object.keys(actions).join(','));
console.log('panels:', panels.map(p=>p.id+'='+p.title).join(' | '));
const readySubs = subs.size; // features may keep one page-wide listener from ready()
const cleanups = panels.map(p => p.mount(new El('panel'), tt));
console.log('kit created', created, 'subs', subs.size, 'buttons', clicks.length);
for (const [text, fn] of clicks.slice()) { try { fn(); } catch (e) { failures.push('click ' + text + ': ' + e.message); console.log('CLICK FAIL', text, e.message); } }
const n = state.run.nhanVat;
console.log('bag:', Object.keys(state.run.nhanVat.tuiDo).length, 'grid ids sample:', state.run.nhanVat.kinhMach.manh.slice(0,3).map(m=>m.item).join(','));
console.log('after clicks: LT', n.linhThach, 'CH', n.congHien, 'tucTue', n.tucTue, 'tuVi', n.tuVi, 'thuongThe', n.thuongThe, 'root', JSON.stringify(n.linhCan), 'km', n.kinhMach.trangThai.join(), 'manh', n.kinhMach.manh.length, 'tru_vat', n.trangBi && n.trangBi.tru_vat);
console.log('npc a', JSON.stringify(state.run.npc.a), 'family', JSON.stringify(state.run.family));
console.log('toasts', toasts.length, 'errors', toasts.filter(t=>t.startsWith('Lỗi')).length, '| sample:', toasts.slice(0,4).join(' / '));
console.log('life-log notices', notices.length, '| sample:', notices.slice(0,3).concat(notices.slice(-3)).join(' / '));
console.log('mod events', modEvents.length, new Set(modEvents.map(x=>x.split(':')[0])), [...new Set(modEvents.map(x=>x.split(':')[2]))].join(','));
console.log('mod log errors:', logs.filter(l=>/fail|Error|Duplicate/i.test(l)));
logs.filter(l=>/fail|Error|Duplicate/i.test(l)).forEach((l) => failures.push('mod log: ' + l));
toasts.filter(t=>t.startsWith('Lỗi')).forEach((t) => failures.push('toast: ' + t));
cleanups.forEach(c => c && c());
console.log('after close: subs', subs.size, 'destroyed', destroyed, 'of created', created);
if (subs.size > readySubs) failures.push((subs.size - readySubs) + ' subscriptions left after closing panels');
const saved = structuredClone(state.run);
// runStart -> birth dialog
listeners.runStart.forEach(f => f({origin:'x', constitution:'the_chat.pham_the'}));
await new Promise(r => setTimeout(r, 5));
console.log('modals opened', modals.length, modals[0] && modals[0].title, 'buttons', modals[0] && modals[0].buttons.map(b=>b.text).join('/'));
const before = clicks.length;
console.log('dialog apply ->', modals[0].buttons[0].onClick(), 'root', JSON.stringify(state.run.nhanVat.linhCan), 'theChat', state.run.nhanVat.theChat);
tt.game.modAction('tien_trainer','datCanCot',{pham:'bien_di', he:['bang'], theChat:'the_chat.cuu_am', fill:true});
console.log('datCanCot ->', JSON.stringify(state.run.nhanVat.linhCan), state.run.nhanVat.theChat, '| last notice:', notices[notices.length-1]);
tt.game.modAction('tien_trainer','datCanCot',{pham:'bogus', theChat:'the_chat.huyet_ho'});
console.log('invalid pham leaves char unchanged:', state.run.nhanVat.theChat, '| log:', logs[logs.length-1]);
// no-run case
state = { run: null }; const p0 = new El('p'); panels.find((p) => p.id === 'tai_nguyen').mount(p0, tt); console.log('no run panel shows:', p0.children[0].children[0].tag);
if (p0.children[0].children[0].tag !== 'kit-empty') failures.push('no-run panel does not show the empty state');

const IT = await import(new URL('../src/core/items.js', import.meta.url).href);
state = { run: structuredClone(saved) };
for (const [pham, he] of [['vo',[]],['thien',['kim']],['song',['kim','moc']],['song',['kim','thuy']],['tap',['moc','tho','thuy']],['tap',['kim','moc','hoa','tho']],['ngu_hanh',['kim','moc','thuy','hoa','tho']],['bien_di',['loi']],['bien_di',['am']],['song',['loi','kim']]]) {
  tt.game.modAction('tien_trainer','doiLinhCan',{pham, he});
  const n = state.run.nhanVat; const cols = IT.gridElements(n);
  const best = IT.bestGodItem(IT.loadGodItems('cong'), cols);
  console.log(pham.padEnd(8), JSON.stringify(he).padEnd(36), 'root->', JSON.stringify(n.linhCan.he).padEnd(32), 'grid', cols.join(',').padEnd(22), '=>', best && best.ten);
}
if (failures.length) { console.error('FAIL (' + failures.length + '):\n  ' + failures.join('\n  ')); process.exit(1); }
console.log('OK: smoke test passed');
process.exit(0);
