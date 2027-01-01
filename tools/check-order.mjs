/* اختبار كامل لمسار الطلب: بيقرا assistant.js الحقيقي ويشغّل نفس الدوال اللي في الصفحة.
   ما بيلمسش الشبكة ولا Supabase — بيتأكد من القرار والبيانات اللي هتتبعت. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(__dirname, '..', 'assistant.js'), 'utf8');

function block(startIdx) {
  let i = src.indexOf('{', startIdx), depth = 0, j = i;
  for (; j < src.length; j++) {
    const c = src[j];
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) { j++; break; } }
  }
  return src.slice(startIdx, j);
}
function fn(name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing ' + name);
  return block(i);
}
function varBlock(name) {
  const i = src.indexOf('var ' + name + ' =');
  if (i < 0) throw new Error('missing var ' + name);
  const eq = src.indexOf('=', i);
  const rest = src.slice(eq + 1).trimStart();
  if (rest[0] === '[') {
    const end = src.indexOf('];', eq);
    return src.slice(i, end + 2) + '\n';
  }
  return src.slice(i, src.indexOf('\n', i) + 1);
}

const parts = [
  src.slice(src.indexOf('var AR_DIGITS'), src.indexOf('};', src.indexOf('var AR_DIGITS')) + 2),
  varBlock('CARD_ALIASES'), varBlock('WALLET_ALIASES'),
  src.slice(src.indexOf('var QTY_MAP'), src.indexOf('})();', src.indexOf('var QTY_MAP')) + 5),
  fn('norm'), fn('words'), fn('has'), fn('quantities'), fn('orderPickProduct'),
  fn('orderPhone'), fn('orderYes'), fn('orderNo'), fn('orderFixChips'), fn('orderMissing'), fn('orderClaim'), fn('lev'), fn('matchGovernorate'), fn('isGovernorateOnly'),
  src.slice(src.indexOf('var GOV_MAP'), src.indexOf('})();', src.indexOf('var GOV_ALIASES'))+5),
  src.slice(src.indexOf('var CLAIM_RE'), src.indexOf('function orderClaim')),
  src.slice(src.indexOf('var ORDER_TXT = {'), src.indexOf('\n  };', src.indexOf('var ORDER_TXT = {')) + 4),
  fn('ot'), fn('orderReset'), fn('orderSummary'), fn('orderQty'), fn('orderFlow'), fn('deLoop')
];

const stubs = `
var P_WALLET={id:'wallet',name:'المحفظة الكلاسيك',nameEn:'Classic wallet',short:'المحفظة',price:380};
var P_CARD={id:'card',name:'حاملة الكروت',nameEn:'Card holder',short:'حاملة الكروت',price:220};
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
function orderProductChips(){return ['المحفظة 380 ج.م','حاملة الكروت 220 ج.م','لأ، هعمله بنفسي'];}
function pageProduct(){return currentPageProduct==='card'?P_CARD:(currentPageProduct==='wallet'?P_WALLET:null);}
`;

const api = new Function(stubs + parts.join('\n') + `
  return {orderPhone,orderYes,orderNo,orderQty,orderFlow,orderSummary,orderReset,deLoop,ORDER,P_WALLET,P_CARD,SHOP,startAt,pageProduct,isGovernorateOnly,orderMissing,orderClaim,matchGovernorate};
  function startAt(step, data) {
    ORDER.active = true; ORDER.step = step; ORDER.fixing = false;
    ORDER.data = data || {product:P_WALLET, qty:0, name:'', phone:'', gov:'', address:''};
  }
`)();

let pass = 0, fail = 0;
const failures = [];
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; failures.push(name + (extra ? '  -> ' + extra : '')); console.log('  FAIL ' + name + (extra ? '  -> ' + extra : '')); }
}

/* بيشغّل محادثة كاملة: خطوات بالترتيب، وبيرجع النصوص وقرار الإرسال */
function run(pageProduct, steps) {
  api.currentPageProduct = pageProduct || 'wallet';
  api.orderReset();
  const p = api.pageProduct();
  api.startAt(p ? 'qty' : 'product', { product: p || null, qty: 0, name: '', phone: '', gov: '', address: '' });
  const said = [];
  let submitted = false;
  for (const step of steps) {
    const r = api.orderFlow(step, 'ar') || {};
    said.push({ user: step, bot: r.text, submit: !!r.submit, step: api.ORDER.step });
    if (r.submit) { submitted = true; break; }
  }
  return { said, submitted, data: api.ORDER.data, step: api.ORDER.step, active: api.ORDER.active };
}

console.log('== ١) الأرقام: عربي، فارسي، مسافات، شرطات، من غير صفر، +20 ==');
t('٠١٠١٢٣٤٥٦٧٨', api.orderPhone('٠١٠١٢٣٤٥٦٧٨') === '01012345678', api.orderPhone('٠١٠١٢٣٤٥٦٧٨'));
t('٠١٠ ١٢٣٤ ٥٦٧٨', api.orderPhone('٠١٠ ١٢٣٤ ٥٦٧٨') === '01012345678');
t('۰۱۰۱۲۳۴۵۶۷۸ فارسي', api.orderPhone('۰۱۰۱۲۳۴۵۶۷۸') === '01012345678');
t('010-1234-5678', api.orderPhone('010-1234-5678') === '01012345678');
t('+٢٠١٠١٢٣٤٥٦٧٨', api.orderPhone('+٢٠١٠١٢٣٤٥٦٧٨') === '01012345678');
t('من غير الصفر 1012345678', api.orderPhone('1012345678') === '01012345678', api.orderPhone('1012345678'));
t('(٠١٠) ١٢٣٤٥٦٧٨', api.orderPhone('(٠١٠) ١٢٣٤٥٦٧٨') === '01012345678');
t('رقم غلط ٠١٠١٢٣', api.orderPhone('٠١٠١٢٣') !== '01012345678');

console.log('== ٢) الكمية بالكلام وبالأرقام ==');
t('واحدة = 1', api.orderQty('واحدة') === 1, String(api.orderQty('واحدة')));
t('اتنين = 2', api.orderQty('اتنين') === 2, String(api.orderQty('اتنين')));
t('٢ = 2', api.orderQty('٢') === 2);
t('2 = 2', api.orderQty('2') === 2);
t('تلاتة = 3', api.orderQty('تلاتة') === 3);

console.log('== ٣) تأكيد بكلمة واحدة ==');
for (const w of ['تمم', 'تمام', 'تمااام', 'أيوه', 'اه', 'أكد', 'اكد الطلب', 'خلاص', 'ماشي', 'أوكي', 'yes', 'ابعت']) {
  api.currentPageProduct = 'wallet';
  api.orderReset();
  api.startAt('confirm', { product: api.P_WALLET, qty: 1, name: 'اسم', phone: '01012345678', gov: 'القاهرة', address: 'عنوان طويل 12' });
  const r = api.orderFlow(w, 'ar');
  t('«' + w + '» بيبعت', r.submit === true, r.text);
}

console.log('== ٤) رفض في التأكيد = تعديل، مش إرسال ومش إلغاء ==');
for (const w of ['لأ', 'لا', 'مش تمام', 'غلط']) {
  api.orderReset();
  api.startAt('confirm', { product: api.P_WALLET, qty: 1, name: 'اسم', phone: '01012345678', gov: 'القاهرة', address: 'عنوان طويل 12' });
  const r = api.orderFlow(w, 'ar');
  t('«' + w + '» -> خطوة تعديل', api.ORDER.step === 'fix' && !r.submit && api.ORDER.active, api.ORDER.step);
}

console.log('== ٥) طلب كامل من الأول زي الزبون الحقيقي ==');
let r = run('wallet', ['٢', 'عبدالرحمن رمضان', '٠١٠١٢٣٤٥٦٧٨', 'القاهرة', 'شارع التحرير 12 الدور 3', 'تمم']);
t('الطلب اتبعت', r.submitted === true);
t('الكمية 2', r.data.qty === 2, String(r.data.qty));
t('الرقم اتظبط', r.data.phone === '01012345678', r.data.phone);
t('المنتج صح', r.data.product.id === 'wallet');

console.log('== ٦) تصحيح الرقم في نص الطلب وبعدين تأكيد ==');
r = run('card', ['واحدة', 'أحمد', '٠١٠١٢٣٤٥٦٧٨', 'الجيزة', 'شارع الهرم 5', 'لأ', 'الرقم', '٠١١٢٢٣٣٤٤٥٥', 'تمم']);
t('اتعدّل وبعدين اتبعت', r.submitted === true);
t('الرقم الجديد هو اللي اتبعت', r.data.phone === '01122334455', r.data.phone);
t('الاسم ما اتغيرش', r.data.name === 'أحمد', r.data.name);

console.log('== ٧) تغيير المنتج في نص الطلب ==');
r = run('wallet', ['المحفظة', 'اتنين', 'منى', '01012345678', 'القاهرة', 'شارع 9', 'تمم']);
t('منتج واحد اتبعت', r.submitted === true);
r = run('wallet', ['عايز حاملة الكروت', 'واحدة', 'منى', '01012345678', 'القاهرة', 'شارع 9', 'تمم']);
t('بدّل لحاملة الكروت', r.data.product.id === 'card', r.data.product && r.data.product.id);

console.log('== ٨) اتنين من نفس المنتج ==');
r = run('wallet', ['اتنين', 'سامي', '01012345678', 'القاهرة', 'شارع 9', 'تمام']);
t('الكمية 2', r.data.qty === 2);
t('الإجمالي 800 (380×2 + 40)', r.data.product.price * r.data.qty + api.SHOP.shipping === 800, String(r.data.product.price * r.data.qty + api.SHOP.shipping));

console.log('== ٩) المنتجين مع بعض: طلب واحد لكل منتج ==');
r = run('wallet', ['عايز المحفظة وحاملة الكروت']);
t('بيسأل يبدأ بأنهي واحد', /منتج واحد|أنهي واحد|انهي واحد/.test(r.said[0].bot || ''), r.said[0].bot);
t('ما اتبعتش حاجة', r.submitted === false);

console.log('== ١٠) زبون سكت ومأكدش ==');
r = run('wallet', ['واحدة', 'هدى', '01012345678', 'القاهرة', 'شارع 9']);
t('مفيش إرسال', r.submitted === false);
t('الطلب لسه مفتوح على التأكيد', r.active === true && r.step === 'confirm', r.step);

console.log('== ١١) اسم فيه إيموجي ==');
r = run('card', ['واحدة', 'أحمد 😍', '01012345678', 'القاهرة', 'شارع 9', 'تمم']);
t('الاسم بالإيموجي اتقبل', r.submitted === true && r.data.name.indexOf('أحمد') === 0, r.data.name);

console.log('== ١٢) إلغاء من خطوة التعديل ==');
api.orderReset();
api.startAt('confirm', { product: api.P_WALLET, qty: 1, name: 'اسم', phone: '01012345678', gov: 'ج', address: 'عنوان طويل 12' });
api.orderFlow('لأ', 'ar');
const rc = api.orderFlow('الغاء', 'ar');
t('الإلغاء شغال', api.ORDER.active === false, rc.text);

console.log('== ١٣) التكرار ما بيرجّعش الطلب للأول ==');
api.orderReset();
api.startAt('confirm', { product: api.P_WALLET, qty: 1, name: 'اسم', phone: '01012345678', gov: 'ج', address: 'عنوان طويل 12' });
for (let i = 0; i < 3; i++) api.deLoop('تمم', { text: 'قولّي أيوه أو لأ', chips: [] }, 'ar');
t('لسه على التأكيد والبيانات موجودة', api.ORDER.active === true && api.ORDER.step === 'confirm' && api.ORDER.data.phone === '01012345678');


console.log('== ١٤) محافظة لوحدها مش عنوان ==');
r = run('card', ['واحدة', 'هدى', '01012345678', 'الشرقية']);
t('سأل المحافظة الأول؟ لا — المحافظة اتسجلت', r.data.gov === 'الشرقية', r.data.gov);
t('رد بطلب العنوان بالتفصيل', /العنوان بالتفصيل/.test(r.said[r.said.length - 1].bot || ''), r.said[r.said.length - 1].bot);
t('مفيش تأكيد ومفيش إرسال', r.submitted === false && r.step === 'address', r.step);
t('العنوان ما اتكتبش غلط', !r.data.address, r.data.address);

console.log('== ١٥) محافظة لوحدها بعد ما العنوان اتسجل ==');
api.currentPageProduct = 'card';
api.orderReset();
api.startAt('address', { product: api.P_CARD, qty: 1, name: 'هدى', phone: '01012345678', gov: '', address: '' });
let rr2 = api.orderFlow('الشرقية نابورب', 'ar');
t('«الشرقية نابورب» مش عنوان', api.ORDER.step === 'address' && !rr2.submit, api.ORDER.step);
t('المحافظة اتسجلت من غير اختراع', api.ORDER.data.gov === 'الشرقية', api.ORDER.data.gov);
t('العنوان ما اتكتبش', !api.ORDER.data.address, api.ORDER.data.address);
t('مفيش ملخص طلب', !/أبعتهالك|الاسم:|الموبايل:/.test(rr2.text || ''), rr2.text);

console.log('== ١٦) مستحيل يتأكد الطلب وفي حقل ناقص ==');
api.orderReset();
api.startAt('address', { product: api.P_CARD, qty: 1, name: 'هدى', phone: '', gov: '', address: '' });
let rr3 = api.orderFlow('شارع الهرم 5 الدور التالت', 'ar');
t('رجع يسأل الرقم مش يأكد', api.ORDER.step === 'phone', api.ORDER.step);
t('مفيش ملخص', !/أبعتهالك/.test(rr3.text || ''), rr3.text);
t('orderMissing بيكشف الناقص', api.orderMissing() === 'phone', api.orderMissing());

console.log('== ١٧) الموديل بيدّعي إن الطلب اتسجل ==');
t('كشف «حاملة الكروت هيوصلك خلال يومين»', api.orderClaim('تمام، الشرقية — أبو كبير، حاملة الكروت هيوصلك خلال يومين لأربعة أيام، والدفع كاش للمندوب لما تستلم. منورنا يا فندم') === true);
t('كشف «طلبك اتسجل»', api.orderClaim('تم، طلبك اتسجل. هنكلمك على رقمك.') === true);
t('كشف جمع بيانات التوصيل', api.orderClaim('ابعتلي اسمك بالكامل ورقم الموبايل والعنوان بالتفصيل') === true);
t('رد عادي مش ادعاء', api.orderClaim('المحفظة 380 جنيه والشحن 40، يعني 420. تحب أطلبها لك؟') === false);
t('رد عن الضمان مش ادعاء', api.orderClaim('الضمان 6 شهور والاستبدال خلال 10 أيام من الاستلام.') === false);


console.log('== ١٨) المحافظة الأول وبعدها العنوان ==');
api.currentPageProduct = 'card';
api.orderReset();
api.startAt('gov', { product: api.P_CARD, qty: 1, name: 'هدى', phone: '01012345678', gov: '', address: '' });
let g1 = api.orderFlow('الشرقيه', 'ar');
t('«الشرقيه» اتقبلت كمحافظة الشرقية', api.ORDER.data.gov === 'الشرقية', api.ORDER.data.gov);
t('سأل العنوان بعدها', api.ORDER.step === 'address' && /العنوان بالتفصيل/.test(g1.text), g1.text);
t('مفيش تأكيد لسه', !/أبعتهالك/.test(g1.text || ''));

console.log('== ١٩) محافظة وعنوان في رسالة واحدة ==');
api.orderReset();
api.startAt('gov', { product: api.P_CARD, qty: 1, name: 'هدى', phone: '01012345678', gov: '', address: '' });
let g2 = api.orderFlow('الشرقية، شارع الجيش 12 أمام مسجد النور', 'ar');
t('المحافظة اتفصلت صح', api.ORDER.data.gov === 'الشرقية', api.ORDER.data.gov);
t('العنوان اتفصل صح', /شارع الجيش 12/.test(api.ORDER.data.address || ''), api.ORDER.data.address);
t('وصل للتأكيد على طول', api.ORDER.step === 'confirm', api.ORDER.step);

console.log('== ٢٠) عنوان من غير محافظة ==');
api.orderReset();
api.startAt('gov', { product: api.P_CARD, qty: 1, name: 'هدى', phone: '01012345678', gov: '', address: '' });
let g3 = api.orderFlow('شارع الجيش 12 أمام مسجد النور', 'ar');
t('طلب المحافظة الأول', api.ORDER.step === 'gov', api.ORDER.step);
t('وقالها صريح', /محافظة/.test(g3.text || ''), g3.text);
t('ما اتسجلتش محافظة غلط', !api.ORDER.data.gov, api.ORDER.data.gov);

console.log('== ٢١) كتابة المحافظة بشكل عامي أو فيه غلطة ==');
[['اسكندريه', 'الإسكندرية'], ['القاهره', 'القاهرة'], ['الجيزه', 'الجيزة'], ['الاسكندريه', 'الإسكندرية'],
 ['الشرقيه', 'الشرقية'], ['اسكندرية', 'الإسكندرية'], ['القليوبيه', 'القليوبية'], ['اسيوط', 'أسيوط']].forEach(function (pair) {
  var m = api.matchGovernorate(pair[0]);
  t('«' + pair[0] + '» = ' + pair[1], !!m && m.gov === pair[1], m ? m.gov : 'null');
});
t('مدينة مش محافظة مش بتتلخبط', api.matchGovernorate('شارع الجيش') === null, JSON.stringify(api.matchGovernorate('شارع الجيش')));

console.log('\n' + (fail ? ('FAILED ' + fail + ' of ' + (pass + fail)) : ('ALL PASS ' + pass + ' checks')));
if (fail) { console.log('\nاللي فشل:'); failures.forEach((f) => console.log('  - ' + f)); }
process.exit(fail ? 1 : 0);
