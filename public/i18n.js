(function(){
const EXACT={};
const REGEX=[
 [/تنتهي خلال (\d+) يوم/g,'Expires in $1 days'],
 [/منتهية منذ (\d+) يوم/g,'Expired $1 days ago'],
 [/باقي (\d+) يوم/g,'$1 days left'],
 [/متأخر (\d+) يوم/g,'$1 days overdue'],
 [/بعد (\d+) يوم/g,'in $1 days'],
 [/(\d+) تنبيه يحتاج متابعة/g,'$1 alerts need follow-up'],
 [/من أصل (\d+) سيارة/g,'out of $1 vehicles'],
 [/(\d+) من (\d+)/g,'$1 of $2'],
 [/(\d+) سيارة · (\d+) سائق/g,'$1 vehicles · $2 drivers'],
 [/(\d+) مستند ناقص/g,'$1 missing documents'],
 [/(\d+) ملفات?/g,'$1 files'],
 [/أقل من 30 يوم/g,'Under 30 days'],
 [/31 إلى 90 يوم/g,'31 to 90 days'],
 [/31 إلى 90/g,'31 to 90'],
 [/أقل من 30/g,'Under 30'],
 [/تنتهي خلال 90 يوم/g,'Expiring within 90 days'],
 [/مم \(عرض × طول\)/g,'mm (width × height)'],
 [/هامش (\d+) مم/g,'margin $1 mm'],
 [/(\d+) مم/g,'$1 mm'],
 [/جاري تجهيز الـ ?PDF…?/g,'Preparing the PDF…'],
 [/تم تنزيل الـ ?PDF/g,'PDF downloaded'],
 [/حصل خطأ في الـ ?PDF/g,'PDF error'],
 [/الـ ?PDF أكبر من 2 ميجا/g,'PDF is larger than 2 MB'],
 [/تعذر تحميل أداة PDF/g,'Could not load the PDF tool'],
 [/ملفات PDF مرفقة في النظام/g,'PDF files attached in the system'],
 [/إعدادات الطباعة و ?PDF/g,'Print and PDF settings']
];
const PH=[
 ['تنزيل التطبيق','Install app'],['على الكمبيوتر: اضغط أيقونة التثبيت في شريط العنوان في كروم أو إيدج، أو من قائمة المتصفح اختار "تثبيت التطبيق"','On PC: click the install icon in the Chrome or Edge address bar, or choose "Install app" from the browser menu'],['من قائمة المتصفح (⋮) اختار "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية"','From the browser menu (⋮) choose "Install app" or "Add to Home screen"'],['على الآيفون: اضغط زر المشاركة ثم "إضافة إلى الشاشة الرئيسية"','On iPhone: tap the Share button, then "Add to Home Screen"'],
 ['المستندات كاملة','all documents complete'],
 ['تحديث','Refresh'],['تم التحديث','Updated'],['الوضع الداكن','Dark mode'],['الوضع الفاتح','Light mode'],['اللغة','Language'],['السيارة','Vehicle'],['السائق','Driver'],
 ['إعدادات الطباعة','Print settings'],['المستندات المكتملة','Complete documents'],
 ['ملف سائق وسيارة','Driver and vehicle file'],['تاريخ الطباعة','Print date'],['طُبع من أسطول مكتب الثعلب','Printed from Al Thalab Fox Fleet'],
 ['أسطول مكتب الثعلب','Al Thalab Fox Fleet'],['إدارة الحركة','Transport Management'],
 ['طلبات الحساب الجديدة والمستخدمين الحاليين','New account requests and current users'],
 ['كلمة المرور (8 حروف أو أرقام على الأقل)','Password (at least 8 characters)'],
 ['اسم المستخدم (إنجليزي)','Username (English letters)'],['الوظيفة (اختياري)','Job title (optional)'],['رقم الموبايل (اختياري)','Mobile number (optional)'],
 ['هيتم مراجعته من المدير، وبعد الموافقة تقدر تدخل بنفس اسم المستخدم وكلمة المرور.','The manager will review it. After approval you can sign in with the same username and password.'],
 ['اكتب الاسم أو رقم اللوحة أو الخط وهتشوف كل بياناته ووثائقه','Type a name, plate number or line to see all its details and documents'],
 ['اكتب اسم السائق أو اللوحة أو الخط…','Type driver name, plate or line…'],
 ['التراخيص المنتهية أو القريبة من الانتهاء (90 يوم)، اضغط على أي بند لفتح الملف','Licences that are expired or expire within 90 days. Tap an item to open the file'],
 ['كل تعديل بيتسجل باسم اللي عمله، وتقدر تتراجع عنه','Every change is logged under the person who made it, and can be undone'],
 ['العالية: أوضح لكن الملف أكبر','High: sharper but a larger file'],
 ['صفحة واحدة: يصغّر الملف تلقائيًا ليدخل في ورقة','One page: shrinks the file to fit a single sheet'],
 ['اختياراتك بتتحفظ تلقائيًا للمرات الجاية.','Your choices are saved for next time.'],
 ['تأكيد حذف السجل؟ (ممكن التراجع من سجل التعديلات)','Delete this record? (You can undo it from the edit log)'],
 ['طلب حسابك لسه تحت المراجعة عند المدير','Your account request is still waiting for the manager'],
 ['اسم المستخدم حروف إنجليزي وأرقام فقط (3 حروف على الأقل)','Username: English letters and numbers only (at least 3)'],
 ['اسم المستخدم ده مستخدم، اختار غيره','This username is taken, choose another'],
 ['اسم المستخدم موجود بالفعل','Username already exists'],
 ['كلمة المرور لازم 8 حروف أو أرقام على الأقل','Password must be at least 8 characters'],
 ['محاولات كتير، استنى شوية','Too many attempts, wait a bit'],['طلبات كتير، جرب بعد ساعة','Too many requests, try again in an hour'],
 ['بيانات الدخول غلط','Wrong username or password'],['الملف كبير، حاول تصوره تاني','File too large, try taking the photo again'],
 ['تراجع عن آخر تعديل الأول','Undo the latest change first'],['صور أو PDF بس','Images or PDF only'],['مش ممكن التراجع','Cannot undo'],
 ['نوع الوثيقة غلط','Wrong document type'],['مينفعش تحذف المدير','The admin cannot be deleted'],['الطلب مش موجود','Request not found'],['مش موجود','Not found'],['غير مسموح','Not allowed'],
 ['اكتب الاسم الكامل','Enter the full name'],
 ['حذف المستخدم ده؟','Delete this user?'],['حذف الوثيقة؟','Delete this document?'],
 ['رجوع لتسجيل الدخول','Back to sign in'],['طلب حساب جديد','Request a new account'],['تم إرسال طلبك','Your request was sent'],['إرسال الطلب','Send request'],
 ['الاسم الكامل','Full name'],['اسم المستخدم','Username'],['كلمة المرور','Password'],['دخول','Sign in'],
 ['دوّر على أي سائق أو سيارة','Find any driver or vehicle'],['آخر السجلات','Latest records'],['مفيش نتيجة','No results'],['سجل الأسطول','Fleet records'],
 ['إضافة سيارة / سائق','Add vehicle / driver'],['مستندات ناقصة','Missing documents'],['تنبيه يحتاج متابعة','alert needs follow-up'],
 ['سيارات وسائقين','Vehicles and drivers'],['منتهية بالفعل','Already expired'],['يوم تأخير','days overdue'],['يوم متبقي','days left'],
 ['لوحة التنبيهات','Alerts board'],['سجل التعديلات','Edit log'],['لسه مفيش تعديلات','No changes yet'],['رفع وثيقة','Document uploaded'],['حذف وثيقة','Document deleted'],
 ['تم التراجع','Undone'],['تراجع','Undo'],['اللي عمله','by'],['الساعة','at'],['هيرجع كده:','This will change to:'],['هيتشال السجل من الأسطول (بياناته تفضل في السجل).','The record is removed from the fleet (its data stays in the log).'],['هيرجع السجل للأسطول ببياناته القديمة.','The record returns to the fleet with its earlier data.'],['(فاضي)','(empty)'],['عرض كل الحقول','Show all fields'],['اختصار القائمة','Collapse list'],['تأكيد التراجع','Confirm undo'],['هيترجع السجل لحالته قبل','This record goes back to its state before'],['لو السجل اتظبط بعد التعديل ده، التراجع هيرجّع البيانات القديمة.','If this record was fixed after that change, undo brings back the older data.'],['إغلاق','Close'],['رجوع','Back'],['طباعة','Print'],['حفظ','Save'],['إلغاء','Cancel'],
 ['مقاس الورق','Paper size'],['اتجاه الصفحة','Page orientation'],['الهوامش','Margins'],['جودة الصور','Image quality'],['ملء الصفحة','Page fit'],
 ['معاينة شكل الورقة','Paper preview'],['مخصص','Custom'],['تلقائي','Auto'],['عمودي','Portrait'],['أفقي','Landscape'],['بدون','None'],['عادي','Normal'],['واسع','Wide'],['عادية','Normal'],['عالية','High'],
 ['عدة صفحات','Multiple pages'],['صفحة واحدة','One page'],
 ['إعدادات الطباعة','Print settings'],
 ['نوع السيارة','Vehicle type'],['الموديل','Model'],['الشركة','Company'],['رقم اللوحة','Plate number'],['خط السير','Route'],['التبعية','Affiliation'],['النوع','Type'],
 ['اسم السائق','Driver name'],['مكتمل','Complete'],['ناقص','Missing'],['ملاحظات','Notes'],['صور المستندات','Document images'],['مرفقة في النظام','attached in the system'],
 ['لا توجد صورة','No image'],['تصوير / رفع','Capture / upload'],['الوثائق','Documents'],['التعديلات','Edits'],['تعديل البيانات','Edit details'],['حذف السجل','Delete record'],
 ['جاري الرفع…','Uploading…'],['تم الحفظ','Saved'],['تم الحذف','Deleted'],['أكبر من 2 ميجا','Larger than 2 MB'],['الصورة مش مقروءة','Image could not be read'],
 ['تعديل السجل','Edit record'],['إضافة سجل جديد','Add a new record'],['انتهاء رخصة السيارة','Vehicle licence expiry'],['انتهاء رخصة السائق','Driver licence expiry'],
 ['رخصة السيارة','Vehicle licence'],['رخصة السائق','Driver licence'],['تحليل مخدرات','Drug test'],['باطنة ونظر','Medical & eye exam'],['فيش','Police record'],['قيادة آمنة','Safe driving'],['أخرى','Other'],
 ['غير مسجل','Not set'],['منتهية','Expired'],['سارية','Valid'],['قريبة','Soon'],['الكل','All'],
 ['حصل خطأ','An error occurred'],['مدير','Admin'],['موافقة','Approve'],['رفض','Reject'],['بحث…','Search…'],['بحث','Search'],['السجل','Records'],['التنبيهات','Alerts'],['الحسابات','Accounts'],
 ['تصدير Excel','Export Excel'],['خروج','Sign out'],['المستخدمين','Users'],['طلبات في الانتظار','Pending requests'],['مفيش طلبات جديدة','No new requests'],['مشاهدة فقط','View only'],
 ['إجمالي السيارات','Total vehicles'],['سيارة وسائق','vehicle and driver'],['رخص منتهية','Expired licences'],['اكتمال المستندات','Document completion'],['المستندات','Documents'],
 ['النتائج','Results'],['بدون سائق','No driver'],['إضافة','Add'],['تعديل','Edit'],['حذف','Delete'],['التراخيص','Licences'],['ملفات','files'],['ملف','file'],
 ['سيارات','vehicles'],['سائقين','drivers'],['سيارة','Vehicle'],['سائق','Driver'],['اللوحة','Plate'],['لا يوجد','None'],['متأخر','Overdue'],['من','of'],['يوم','days'],['مم','mm'],['إلى','to'],['باقي','left'],['أقل من','under']
];
const AR=/[\u0600-\u06FF]/;
// longest first
const LIST=PH.slice().sort((a,b)=>b[0].length-a[0].length);
const MAP=new Map(PH);
const phRe=LIST.map(([a])=>a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
const RE=new RegExp('(?<![\\u0600-\\u06FF])(?:'+phRe+')(?![\\u0600-\\u06FF])','g');
let DS=[];
function setData(rows,users){const s=new Set();(rows||[]).forEach(r=>['line','affil','vtype','model','plate','car_exp','company','driver','drv_exp','notes'].forEach(k=>{const v=String(r[k]||'').trim();if(v.length>=2&&AR.test(v))s.add(v)}));(users||[]).forEach(u=>{[u.name,u.username].forEach(v=>{v=String(v||'').trim();if(v.length>=2&&AR.test(v))s.add(v)})});DS=[...s].sort((a,b)=>b.length-a.length)}
function tr(str){
 if(!AR.test(str))return str;
 const lead=str.match(/^\s*/)[0],trail=str.match(/\s*$/)[0],core=str.trim();
 if(Object.prototype.hasOwnProperty.call(EXACT,core))return lead+EXACT[core]+trail;
 const keep=[];let s=core;
 for(const d of DS){if(d===core||(d.length>=6&&s.includes(d))){s=s.split(d).join('\uE000'+keep.length+'\uE001');keep.push(d)}}
 if(!AR.test(s.replace(/\uE000\d+\uE001/g,''))){return str}
 for(const [re,to] of REGEX)s=s.replace(re,to);
 s=s.replace(RE,m=>MAP.has(m)?MAP.get(m):m);
 s=s.replace(/\uE000(\d+)\uE001/g,(_,i)=>keep[+i]);
 return lead+s+trail;
}
function apply(root){
 if(I18N.lang!=='en'||!root)return;
 const w=document.createTreeWalker(root.nodeType===3?root.parentNode:root,NodeFilter.SHOW_TEXT);let n;const todo=[];
 if(root.nodeType===3)todo.push(root);else while(n=w.nextNode())todo.push(n);
 for(const t of todo){const v=t.nodeValue;if(v.trim()==='م'&&t.parentNode&&t.parentNode.tagName==='TH'){t.nodeValue='#';continue}if(AR.test(v)){const o=tr(v);if(o!==v)t.nodeValue=o}}
 const els=root.nodeType===1?[root,...root.querySelectorAll('[placeholder],[title],[aria-label]')]:[];
 for(const e of els)for(const a of ['placeholder','title','aria-label']){const v=e.getAttribute&&e.getAttribute(a);if(v&&AR.test(v)){const o=tr(v);if(o!==v)e.setAttribute(a,o)}}
}
const I18N={lang:localStorage.getItem('lang')||'ar',tr,apply,setData,
 set(l){localStorage.setItem('lang',l);I18N.lang=l;document.documentElement.lang=l;document.documentElement.dir=l==='en'?'ltr':'rtl'}};
window.I18N=I18N;
document.documentElement.lang=I18N.lang;document.documentElement.dir=I18N.lang==='en'?'ltr':'rtl';
const oc=window.confirm.bind(window),oa=window.alert.bind(window);
window.confirm=m=>oc(I18N.lang==='en'?tr(String(m)):m);window.alert=m=>oa(I18N.lang==='en'?tr(String(m)):m);
const mo=new MutationObserver(ms=>{if(I18N.lang!=='en')return;for(const m of ms){if(m.type==='characterData')apply(m.target);else m.addedNodes.forEach(n=>{if(n.nodeType===1||n.nodeType===3)apply(n)})}});
document.addEventListener('DOMContentLoaded',()=>{mo.observe(document.body,{childList:true,subtree:true,characterData:true});apply(document.body)});
})();
