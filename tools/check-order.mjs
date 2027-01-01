import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src=fs.readFileSync(path.join(__dirname,'..','assistant.js'),'utf8');
/* اختبار منطق الطلب: أرقام عربي، تأكيد بكلمة واحدة، وتعديل بدل الإلغاء. ما بيلمسش الشبكة. */
function block(startIdx){
  let i=src.indexOf('{', startIdx), depth=0, j=i;
  for(; j<src.length; j++){ const c=src[j]; if(c==='{')depth++; else if(c==='}'){depth--; if(depth===0){j++;break;} } }
  return src.slice(startIdx, j);
}
function fn(name){
  const i=src.indexOf('function '+name+'(');
  if(i<0) throw new Error('missing '+name);
  return block(i);
}
const parts=[
  src.slice(src.indexOf('var AR_DIGITS'), src.indexOf('};', src.indexOf('var AR_DIGITS'))+2),
  fn('norm'), fn('words'), fn('has'), fn('quantities'), fn('orderPhone'), fn('orderYes'), fn('orderNo'), fn('orderFixChips'),
  src.slice(src.indexOf('var ORDER_TXT = {'), src.indexOf('\n  };', src.indexOf('var ORDER_TXT = {'))+4),
  src.slice(src.indexOf('var QTY_MAP'), src.indexOf('})();', src.indexOf('var QTY_MAP'))+5),
  fn('ot'), fn('orderReset'), fn('orderSummary'), fn('orderQty'), fn('orderFlow'), fn('deLoop')
];
const stubs=`
var P_WALLET={id:'wallet',name:'المحفظة',short:'المحفظة',price:380};
var P_CARD={id:'card',name:'حاملة الكروت',short:'حاملة الكروت',price:220};
var SHOP={shipping:40};
var PRODUCTS=[P_WALLET,P_CARD];
var currentLang='ar', currentPageProduct='wallet';
var turn={q:'',n:0,lastBot:''};
var ORDER={active:false,step:'',data:null,fixing:false};
function pick(l,a,e){return l==='en'?e:a;}
function moneyIn(l,n){return l==='en'?(n+' EGP'):(n+' ج.م');}
function pName(p,l){return l==='en'?(p.nameEn||p.name):p.name;}
function orderActions(){return [];}
function chipsFor(){return [];}
function orderProductChips(){return [];}
function pageProduct(){return P_WALLET;}
function orderPickProduct(){return null;}

`;
const code = stubs + parts.join('\n');
const api = new Function(code + `
  return {orderPhone,orderYes,orderNo,orderQty,orderFlow,orderSummary,ORDER,orderReset,deLoop,P_WALLET,P_CARD};
`)();

let pass=0, fail=0;
function t(name, cond, extra){ if(cond){pass++;console.log('  PASS '+name);} else {fail++;console.log('  FAIL '+name+(extra?'  -> '+extra:''));} }

console.log('== digits and validation ==');
t('arabic-indic phone', api.orderPhone('٠١٠١٢٣٤٥٦٧٨')==='01012345678', api.orderPhone('٠١٠١٢٣٤٥٦٧٨'));
t('arabic-indic with spaces', api.orderPhone('٠١٠ ١٢٣٤ ٥٦٧٨')==='01012345678', api.orderPhone('٠١٠ ١٢٣٤ ٥٦٧٨'));
t('persian digits', api.orderPhone('۰۱۰۱۲۳۴۵۶۷۸')==='01012345678', api.orderPhone('۰۱۰۱۲۳۴۵۶۷۸'));
t('dashes', api.orderPhone('010-1234-5678')==='01012345678', api.orderPhone('010-1234-5678'));
t('+20 arabic', api.orderPhone('+٢٠١٠١٢٣٤٥٦٧٨')==='01012345678', api.orderPhone('+٢٠١٠١٢٣٤٥٦٧٨'));
t('arabic qty ٢', api.orderQty('٢')===2, String(api.orderQty('٢')));

console.log('== full order with arabic digits and one-word confirmation ==');
api.orderReset(); api.ORDER.active=true; api.ORDER.step='qty'; api.ORDER.data={product:api.P_WALLET,qty:0,name:'',phone:'',gov:'',address:''};
let r=api.orderFlow('٢','ar'); t('qty 2 accepted', api.ORDER.data.qty===2, r.text);
r=api.orderFlow('عبدالرحمن رمضان','ar'); t('name', api.ORDER.data.name==='عبدالرحمن رمضان', r.text);
r=api.orderFlow('٠١٠١٢٣٤٥٦٧٨','ar'); t('phone in arabic digits accepted', api.ORDER.data.phone==='01012345678', r.text);
r=api.orderFlow('القاهرة','ar'); t('gov', api.ORDER.data.gov==='القاهرة', r.text);
r=api.orderFlow('شارع التحرير 12 الدور 3','ar'); t('address -> confirm step', api.ORDER.step==='confirm', api.ORDER.step);
t('summary shows the phone', r.text.indexOf('01012345678')!==-1);
r=api.orderFlow('تمم','ar'); t('"تمم" submits', r.submit===true, JSON.stringify(r).slice(0,120));

console.log('== typos and one-word yes ==');
['تمام','تمم','تمااام','أيوه','اه','أكد','اكد الطلب','خلاص','ماشي','أوكي','yes'].forEach(function(w){
  api.orderReset(); api.ORDER.active=true; api.ORDER.step='confirm'; api.ORDER.data={product:api.P_WALLET,qty:1,name:'ا',phone:'01012345678',gov:'ج',address:'عنوان طويل'};
  const rr=api.orderFlow(w,'ar'); t('confirm accepts "'+w+'"', rr.submit===true, rr.text);
});

console.log('== refusal at confirmation goes to correction, not cancel ==');
api.orderReset(); api.ORDER.active=true; api.ORDER.step='confirm'; api.ORDER.data={product:api.P_WALLET,qty:1,name:'اسم',phone:'01012345678',gov:'القاهرة',address:'عنوان طويل'};
r=api.orderFlow('لأ','ar'); t('"لأ" -> fix step, order still alive', api.ORDER.step==='fix' && api.ORDER.active===true, api.ORDER.step);
r=api.orderFlow('الرقم','ar'); t('picks the phone field', api.ORDER.step==='phone', api.ORDER.step);
r=api.orderFlow('٠١١٢٢٣٣٤٤٥٥','ar'); t('new phone saved and back to confirm', api.ORDER.data.phone==='01122334455' && api.ORDER.step==='confirm', api.ORDER.step);
t('summary carries the corrected phone', r.text.indexOf('01122334455')!==-1);
api.ORDER.step='confirm';
r=api.orderFlow('مش تمام','ar'); t('"مش تمام" -> fix step', api.ORDER.step==='fix', api.ORDER.step);

console.log('== deLoop never restarts an order ==');
api.orderReset(); api.ORDER.active=true; api.ORDER.step='confirm'; api.ORDER.data={product:api.P_WALLET,qty:1,name:'اسم',phone:'01012345678',gov:'ج',address:'عنوان طويل'};
api.deLoop('تمم',{text:'قولّي أيوه أو لأ',chips:[]},'ar');
api.deLoop('تمم',{text:'قولّي أيوه أو لأ',chips:[]},'ar');
const rr=api.deLoop('تمم',{text:'قولّي أيوه أو لأ',chips:[]},'ar');
t('still at confirm after a repeat', api.ORDER.active===true && api.ORDER.step==='confirm', api.ORDER.step+' / '+String(rr.text).slice(0,40));
t('did not reset the collected data', api.ORDER.data && api.ORDER.data.phone==='01012345678');

console.log('\n'+(fail?('FAILED '+fail+' of '+(pass+fail)):('ALL PASS '+pass+' checks')));
process.exit(fail?1:0);
