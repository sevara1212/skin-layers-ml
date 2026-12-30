/* Style finder: what each style is, which photos belong to it, and how answers become her mix. Text is [uz, ru, en]. */
const STYLES={
ro:{n:["Nafis romantik","Нежная романтика","Soft Romantic"],edge:["romantik nafislik","романтической ноткой","a romantic touch"],
 d:["Yumshoq mato, harakatlanadigan yubka va mayda bezaklar. Sen kuchli taassurotni baland ovozsiz qoldirasan.","Мягкие ткани, летящие юбки и небольшие детали. Ты производишь впечатление без громких вещей.","Soft fabric, skirts that move and small details. You make an impression without anything loud."],
 key:["blouse_bow","midi_skirt","dress_flow","cardigan","flats","bag_small","pearl"],no:["Qattiq, katta o'lchamli kiyimlar yumshoqligingni yashiradi.","Жёсткие объёмные вещи прячут твою мягкость.","Stiff, oversized pieces hide your softness."],
 mk:["Mayin rumyana va yaltiroq lab.","Мягкий румянец и блеск для губ.","Soft blush and a glossy lip."],
 fit:[["blouse_bow","midi_skirt","flats","bag_small"],["knit","midi_skirt","cardigan","flats"],["dress_flow","cardigan","heels","pearl"]]},
cl:{n:["Vazmin klassika","Спокойная классика","Quiet Classic"],edge:["klassik tartib","классической основой","a classic base"],
 d:["Aniq bichim, sifatli mato, ortiqcha narsa yo'q. Kiyimlaring bir necha yil xizmat qiladi va doim o'rinli ko'rinadi.","Чёткий крой, хорошая ткань, ничего лишнего. Твои вещи служат годами и всегда уместны.","Clean cuts, good fabric, nothing extra. Your clothes last for years and always look right."],
 key:["coat","blazer","shirt","trousers","loafers","bag_struct","watch"],no:["Katta logotip va bir kiyimda ko'p naqsh.","Крупные логотипы и много принтов сразу.","Big logos and several prints at once."],
 mk:["Tekis teri, tabiiy qosh, nyud lab.","Ровная кожа, естественные брови, нюдовые губы.","Even skin, natural brows, a nude lip."],
 fit:[["shirt","trousers","blazer","loafers"],["knit","jeans","coat","loafers"],["dress_mid","blazer","heels","bag_struct"]]},
mi:{n:["Toza minimalizm","Чистый минимализм","Clean Minimal"],edge:["minimal soddalik","минималистичной чистотой","a minimal line"],
 d:["Oddiy shakl, bir xil rang, yaxshi o'tirgan kiyim. Kuching bichimda, bezakda emas.","Простые формы, один тон, идеальная посадка. Твоя сила в крое, а не в украшениях.","Simple shapes, one tone, a perfect fit. Your strength is the cut, not the decoration."],
 key:["shirt","knit","wide_trousers","column_dress","sneakers","bag_tote","ring"],no:["Volan, yaltiroq tosh va mayda gullar.","Воланы, стразы и мелкие цветы.","Ruffles, rhinestones and tiny florals."],
 mk:["Porloq toza teri va taralgan qosh. Shu yetarli.","Сияющая чистая кожа и уложенные брови. Этого хватит.","Glowing clean skin and brushed brows. That's enough."],
 fit:[["shirt","wide_trousers","sneakers","bag_tote"],["knit","jeans","coat","sneakers"],["column_dress","coat","heels","ring"]]},
st:{n:["Erkin ko'cha uslubi","Свободный стрит","Cool Street"],edge:["ko'cha erkinligi","уличной свободой","a street edge"],
 d:["Keng kurtka, jinsi, krossovka. Qulay yurasan va baribir o'ylangan ko'rinasan.","Объёмная куртка, джинсы, кроссовки. Тебе удобно, и образ всё равно продуман.","A roomy jacket, jeans, sneakers. You're comfortable and it still looks thought through."],
 key:["leather","bomber","hoodie","jeans","sneakers","boots","bag_cross"],no:["Juda tor va juda rasmiy kiyimlar.","Слишком узкие и слишком строгие вещи.","Anything very tight or very formal."],
 mk:["Jigarrang lab konturi va ingichka strelka.","Коричневый контур губ и тонкая стрелка.","A brown lip liner and a thin wing."],
 fit:[["hoodie","jeans","bomber","sneakers"],["knit","wide_trousers","leather","sneakers"],["shirt","wide_trousers","leather","boots"]]},
gl:{n:["Dadil glam","Смелый глэм","Bold Glam"],edge:["glam yorqinligi","глэм-акцентом","a glam accent"],
 d:["To'yingan rang, aniq siluet, bitta kuchli detal. Xonaga kirganingda seni eslab qolishadi.","Насыщенный цвет, чёткий силуэт, одна сильная деталь. Тебя запоминают, как только ты входишь.","Rich color, a sharp silhouette, one strong detail. People remember you when you walk in."],
 key:["coat","satin_blouse","dress_eve","trousers","heels","bag_small","earrings"],no:["Rangsiz, shaklsiz bazaviy kiyimlar.","Блёклая бесформенная база.","Faded, shapeless basics."],
 mk:["Aniq lab rangi yoki strelka. Ikkalasidan bittasi.","Яркие губы или стрелка. Что-то одно.","A strong lip or a wing. Choose one."],
 fit:[["satin_blouse","trousers","blazer","heels"],["knit","midi_skirt","coat","boots"],["dress_eve","heels","bag_small","earrings"]]},
bo:{n:["Ijodkor boxo","Творческий бохо","Free Boho"],edge:["boxo erkinligi","бохо-настроением","a boho mood"],
 d:["Qatlamlar, tabiiy mato, naqsh va harakat. Kiyimlaringda har doim shaxsiy hikoya bor.","Слои, натуральные ткани, принты и движение. В твоих образах всегда есть личная история.","Layers, natural fabric, prints and movement. Your outfits always tell something personal."],
 key:["print_dress","pleated","wide_trousers","long_coat","boots","bag_woven","earrings"],no:["Boshdan oyoq bitta to'plam.","Готовый комплект с головы до ног.","A matching set from head to toe."],
 mk:["Iliq bronzer va bulutsimon jigarrang soya.","Тёплый бронзер и растушёванные коричневые тени.","Warm bronzer and smoky brown shadow."],
 fit:[["shirt","pleated","boots","bag_woven"],["knit","wide_trousers","long_coat","boots"],["print_dress","long_coat","boots","earrings"]]}};
const PIECE={blouse_bow:["Bantli bluzka","Блузка с бантом","Bow blouse"],midi_skirt:["Midi yubka","Юбка миди","Midi skirt"],dress_flow:["Yengil uzun ko'ylak","Лёгкое длинное платье","Flowing long dress"],cardigan:["Yumshoq kardigan","Мягкий кардиган","Soft cardigan"],flats:["Baletka","Балетки","Ballet flats"],bag_small:["Kichik sumka","Маленькая сумка","Small bag"],pearl:["Marvarid taqinchoq","Жемчуг","Pearl jewelry"],knit:["Ingichka trikotaj","Тонкий трикотаж","Fine knit"],heels:["Past poshnali tufli","Туфли на низком каблуке","Low heels"],coat:["Belbog'li palto","Пальто с поясом","Belted coat"],blazer:["Blazer","Жакет","Blazer"],shirt:["Rubashka","Рубашка","Shirt"],trousers:["To'g'ri shim","Прямые брюки","Straight trousers"],loafers:["Lofer","Лоферы","Loafers"],bag_struct:["Shaklli sumka","Сумка жёсткой формы","Structured bag"],watch:["Oddiy soat","Простые часы","Simple watch"],jeans:["To'g'ri jinsi","Прямые джинсы","Straight jeans"],dress_mid:["Midi ko'ylak","Платье миди","Midi dress"],wide_trousers:["Keng shim","Широкие брюки","Wide trousers"],column_dress:["To'g'ri uzun ko'ylak","Прямое длинное платье","Long column dress"],sneakers:["Krossovka","Кроссовки","Sneakers"],bag_tote:["Katta sumka","Сумка-шопер","Tote bag"],ring:["Ingichka uzuk","Тонкое кольцо","Thin ring"],leather:["Charm kurtka","Кожаная куртка","Leather jacket"],bomber:["Keng bomber","Объёмный бомбер","Roomy bomber"],hoodie:["Xudi","Худи","Hoodie"],boots:["Botinka","Ботинки","Boots"],bag_cross:["Yelka osha sumka","Сумка кросс-боди","Crossbody bag"],satin_blouse:["Atlas bluzka","Атласная блузка","Satin blouse"],dress_eve:["Uzun oqshom ko'ylagi","Длинное вечернее платье","Long evening dress"],earrings:["Katta sirg'a","Крупные серьги","Statement earrings"],print_dress:["Naqshli ko'ylak","Платье с принтом","Print dress"],pleated:["Plisse yubka","Плиссированная юбка","Pleated skirt"],long_coat:["Uzun yengil palto","Длинное лёгкое пальто","Long light coat"],bag_woven:["To'qima sumka","Плетёная сумка","Woven bag"],scarf:["Ro'mol","Платок","Headscarf"]};
/* which color of her palette a piece takes: the first is worn by the face */
const TINT={blouse_bow:0,knit:0,shirt:5,satin_blouse:0,hoodie:0,dress_flow:0,dress_mid:0,column_dress:0,dress_eve:0,print_dress:0,midi_skirt:1,pleated:1,cardigan:3,blazer:3,coat:3,long_coat:3,bomber:1,trousers:4,wide_trousers:4,scarf:2,bag_small:5,bag_struct:5,bag_tote:5,bag_cross:5,bag_woven:5,flats:3,heels:3};
/* pieces that keep their own color. Jewelry follows the metal that suits her */
const OWNHEX={jeans:"#5d7694",sneakers:"#f7f7f5",loafers:"#5a3524",boots:"#1d1a1a",leather:"#221f20",pearl:"#efe9df",ring:0,earrings:0,watch:0};
/* photos: main style, second style, c = long and covered */
const LOOKS={ro1:["ro","cl",1],cl2:["cl","mi",1],st1:["st","mi",1],gl2:["gl","cl",1],mi1:["mi","cl",1],bo1:["bo","st",1],ro2:["ro","bo",1],st3:["st","ro",1],cl3:["cl","mi",1],bo2:["bo","st",1],mi2:["mi","ro",1],gl1:["gl","st",1],cl4:["cl","gl",1],st2:["st","bo",1],ro3:["ro","cl",1],cl1:["cl","gl",1],st4:["st","mi",1],gl4:["gl","ro",1],mi4:["mi","st",0],gl3:["gl","ro",0],bo3:["bo","mi",0],ro4:["ro","gl",0],mi3:["mi","cl",0],bo4:["bo","gl",0]};
function deck(covered){ // two photos of each style. Open looks appear only for girls who said they wear them
  const n={},ids=Object.keys(LOOKS).filter(k=>LOOKS[k][2]||covered=="open"),order=covered=="open"?[...ids.filter(k=>!LOOKS[k][2]),...ids.filter(k=>LOOKS[k][2])]:ids;
  const two=order.filter(k=>(n[LOOKS[k][0]]=(n[LOOKS[k][0]]||0)+1)<=2),by={};two.forEach(k=>(by[LOOKS[k][0]]=by[LOOKS[k][0]]||[]).push(k));
  const s=Object.keys(STYLES);return[...s.map(k=>by[k][0]),...[...s].reverse().map(k=>by[k][1])];
}
const HINT={feel:{sweet:{ro:2},calm:{cl:1,mi:2},strong:{gl:2,cl:1},free:{bo:2,st:1},cool:{st:2,mi:1}},tones:{pale:{ro:1.5,mi:.5},plain:{mi:1,cl:1},rich:{gl:1.5,bo:.5},dark:{st:1.5,gl:.5}},glam:{none:{mi:1},soft:{ro:1,cl:.5},bold:{gl:1.5}}};
function mix(a,likes){ // -> [[style, percent], ...] strongest first, always adds up to 100
  const s={};for(const k in STYLES)s[k]=.4;
  for(const k in likes)if(LOOKS[k]){const[m,x]=LOOKS[k],v=likes[k]?1:0;s[m]+=v?2:-.5;s[x]+=v?.8:0}
  for(const q in HINT)for(const[k,v]of Object.entries(HINT[q][a[q]]||{}))s[k]+=v;
  const l=Object.entries(s).map(([k,v])=>[k,Math.max(0,v)**1.5]).sort((x,y)=>y[1]-x[1]).slice(0,3),sum=l.reduce((n,x)=>n+x[1],0),p=l.map(([k,v])=>[k,Math.round(v/sum*100)]);
  p[0][1]+=100-p.reduce((n,x)=>n+x[1],0);return p.filter(x=>x[1]>4);
}
