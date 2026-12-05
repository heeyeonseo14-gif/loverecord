/* LOVE RECORD · Life Market
 * Lightweight local simulation for takeout and shopping.
 * No real payment, merchant API, or delivery service is connected.
 */
(function(){
 'use strict';
 if(window.LoveRecordLifeApps?.__lrLifeMarketReady)return;
 const KEY='lr-life-market-data-v1';
 const money=n=>'￥'+Number(n||0).toFixed(2);
 const foodItems=[
  {id:'f-pasta',name:'番茄牛肉意面',category:'主食',price:28,desc:'番茄慢炖牛肉酱，搭配意面',aliases:['意面','牛肉意面','番茄意面']},
  {id:'f-rice',name:'照烧鸡腿饭',category:'主食',price:24,desc:'照烧鸡腿、时蔬与米饭',aliases:['鸡腿饭','照烧饭']},
  {id:'f-sushi',name:'日式寿司拼盘',category:'主食',price:32,desc:'精选寿司组合，清爽简单',aliases:['寿司','寿司拼盘']},
  {id:'f-salad',name:'牛油果鸡肉沙拉',category:'轻食',price:22,desc:'新鲜蔬菜搭配鸡肉与牛油果',aliases:['沙拉','鸡肉沙拉']},
  {id:'f-fries',name:'脆薯条',category:'小食',price:10,desc:'现炸薯条，外脆内软',aliases:['薯条']},
  {id:'f-wings',name:'香烤鸡翅',category:'小食',price:18,desc:'微甜酱香，份量适中',aliases:['鸡翅','烤翅']},
  {id:'f-milk-tea',name:'珍珠奶茶',category:'饮品',price:14,desc:'经典奶茶与软糯珍珠',aliases:['奶茶','珍珠']},
  {id:'f-americano',name:'冰美式咖啡',category:'饮品',price:13,desc:'清爽咖啡，少冰可选',aliases:['美式','咖啡','冰美式']},
  {id:'f-cake',name:'提拉米苏',category:'甜点',price:17,desc:'可可与奶油的柔软层次',aliases:['蛋糕','提拉米苏']}
 ];
 const shopItems=[
  {id:'s-tissue',name:'柔韧抽纸',category:'日用',price:12,desc:'家用三层抽纸，一提装',aliases:['纸巾','抽纸']},
  {id:'s-notebook',name:'简约线圈笔记本',category:'文具',price:16,desc:'适合日常记录的小本子',aliases:['笔记本','本子']},
  {id:'s-candle',name:'晚香玉香薰蜡烛',category:'家居',price:32,desc:'淡淡花香，营造放松氛围',aliases:['香薰','蜡烛']},
  {id:'s-bottle',name:'随行保温杯',category:'家居',price:39,desc:'轻巧便携，日常饮水使用',aliases:['水杯','保温杯']},
  {id:'s-handcream',name:'柔润护手霜',category:'护理',price:21,desc:'轻盈质地，日常手部护理',aliases:['护手霜']},
  {id:'s-flowers',name:'当日鲜花小束',category:'礼物',price:45,desc:'季节花材搭配，适合送礼',aliases:['鲜花','花束','花']},
  {id:'s-stand',name:'桌面手机支架',category:'数码',price:19,desc:'折叠收纳，多角度调节',aliases:['手机支架','支架']},
  {id:'s-earbuds',name:'轻巧无线耳机',category:'数码',price:89,desc:'日常通勤使用的无线耳机',aliases:['耳机','无线耳机']},
  {id:'s-snack',name:'每日分享零食包',category:'食品',price:26,desc:'多种小零食组合',aliases:['零食','零食包']}
 ];
 const catalog={food:[...foodItems],shop:[...shopItems]};
 const categories={food:['全部','主食','轻食','小食','饮品','甜点'],shop:['全部','日用','文具','家居','护理','礼物','数码','食品']};
 let db=readDB(),mode='food',view='catalog',category='全部',query='',context={},placedBy='user',cart={food:{},shop:{}},modal=null,customFormOpen=false,progressTimer=null;
 function readDB(){try{const x=JSON.parse(localStorage.getItem(KEY)||'{}');return {address:String(x.address||''),recipient:String(x.recipient||''),phone:String(x.phone||''),orders:Array.isArray(x.orders)?x.orders:[],customProducts:Array.isArray(x.customProducts)?x.customProducts:[]}}catch(e){return {address:'',recipient:'',phone:'',orders:[],customProducts:[]}}}
 function syncCustomCatalog(){catalog.food=[...foodItems,...db.customProducts.filter(x=>x.kind==='food')];catalog.shop=[...shopItems,...db.customProducts.filter(x=>x.kind==='shop')]}
 syncCustomCatalog();
 function saveDB(){try{localStorage.setItem(KEY,JSON.stringify(db));return true}catch(e){toast('生活集市储存空间不足，请清理浏览器空间');return false}}
 function toast(msg){try{if(typeof window.toast==='function')window.toast(msg);else if(window.LRApp?.toast)window.LRApp.toast(msg);else console.info('[LR Life Market]',msg)}catch(e){console.info('[LR Life Market]',msg)}}
 function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
 function id(){return 'lr-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7)}
 function currentItems(){return catalog[mode]}
 function cartRows(kind=mode){return Object.entries(cart[kind]||{}).map(([pid,qty])=>{const p=catalog[kind].find(x=>x.id===pid);return p?{...p,qty:Number(qty)||0}:null}).filter(x=>x&&x.qty>0)}
 function cartTotal(kind=mode){return cartRows(kind).reduce((s,x)=>s+x.price*x.qty,0)}
 function cartCount(kind=mode){return cartRows(kind).reduce((s,x)=>s+x.qty,0)}
 function addQty(pid,delta){const old=Number(cart[mode][pid]||0),next=Math.max(0,Math.min(99,old+delta));if(next)cart[mode][pid]=next;else delete cart[mode][pid];render()}
 function ensureModal(){if(modal)return modal;modal=document.createElement('div');modal.id='lrLifeMarketOverlay';modal.className='lr-life-overlay';modal.hidden=true;modal.innerHTML=`<section class="lr-life-sheet" role="dialog" aria-modal="true" aria-label="生活集市"><div class="lr-life-grip"></div><header class="lr-life-head"><div><small>LOVE RECORD · LIFE MARKET</small><h2>生活集市</h2><p>简单点单，也可以逛逛日常好物。</p></div><button type="button" class="lr-life-close" data-life-close aria-label="关闭">×</button></header><nav class="lr-life-tabs"><button type="button" data-life-tab="food">点外卖</button><button type="button" data-life-tab="shop">购物</button><button type="button" data-life-tab="orders">我的订单</button></nav><div class="lr-life-content" id="lrLifeContent"></div><footer class="lr-life-footnote">模拟生活订单 · 不接入真实商家、支付或配送服务</footer></section>`;document.body.appendChild(modal);modal.addEventListener('click',onClick);modal.addEventListener('input',onInput);modal.addEventListener('keydown',e=>{if(e.key==='Escape')close()});return modal}
 function installStyle(){if(document.getElementById('lrLifeMarketStyle'))return;const st=document.createElement('style');st.id='lrLifeMarketStyle';st.textContent=`
 body.lr-life-open{overflow:hidden}.lr-life-overlay{position:fixed;inset:0;z-index:12020;background:rgba(39,28,48,.24);backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px);display:flex;align-items:flex-end;justify-content:center;padding:0;opacity:0;transition:opacity .22s ease}
 .lr-life-overlay[hidden]{display:none}.lr-life-overlay.is-open{opacity:1}
 .lr-life-sheet{width:min(100%,620px);max-height:min(88dvh,850px);height:auto;min-height:54dvh;display:flex;flex-direction:column;overflow:hidden;border-radius:28px 28px 0 0;background:linear-gradient(155deg,#fff 0%,#fcf8ff 65%,#f6effb 100%);border:1px solid rgba(255,255,255,.9);box-shadow:0 -16px 60px rgba(61,39,79,.16);transform:translateY(26px);transition:transform .32s cubic-bezier(.2,.8,.2,1);color:#55485f}
 .lr-life-overlay.is-open .lr-life-sheet{transform:translateY(0)}.lr-life-grip{width:42px;height:4px;border-radius:99px;background:#d9cddd;margin:10px auto 4px;flex:none}
 .lr-life-head{display:flex;justify-content:space-between;align-items:center;padding:14px 22px 12px;gap:12px;flex:none}.lr-life-head small{font-size:9px;letter-spacing:2.4px;color:#a18cab}.lr-life-head h2{font-family:Georgia,'Noto Serif SC',serif;font-size:24px;margin:6px 0 3px;letter-spacing:1px}.lr-life-head p{font-size:12px;color:#9b8ea3;margin:0}.lr-life-close{flex:none;width:38px;height:38px;border:0;border-radius:50%;background:#f2ebf6;color:#85738f;font-size:23px}
 .lr-life-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:0 18px 12px;padding:4px;background:#f2edf5;border-radius:15px;flex:none}.lr-life-tabs button{border:0;background:transparent;color:#8c7e95;border-radius:12px;padding:10px 5px;font:inherit;font-size:13px}.lr-life-tabs button.active{background:#fff;color:#715a84;box-shadow:0 3px 12px rgba(94,72,112,.08);font-weight:600}
 .lr-life-content{padding:0 18px 12px;overflow:auto;overscroll-behavior:contain;min-height:120px;flex:1}.lr-life-banner{padding:13px 15px;border-radius:17px;background:linear-gradient(120deg,#eee4f5,#f8eaf0);margin-bottom:13px}.lr-life-banner b{font-size:14px}.lr-life-banner p{font-size:11px;color:#8b7b94;line-height:1.65;margin:5px 0 0}.lr-life-search{width:100%;padding:12px 14px;border:1px solid #eee5f0;border-radius:13px;background:#fff;color:#55485f;font:inherit;font-size:13px;outline:none;margin-bottom:11px}.lr-life-cats{display:flex;gap:7px;overflow:auto;padding:0 0 11px;scrollbar-width:none}.lr-life-cats button{flex:none;border:1px solid #e9e0ed;border-radius:99px;background:#fff;color:#8e8096;padding:7px 13px;font:inherit;font-size:11px}.lr-life-cats button.active{background:#e9def1;color:#725987;border-color:#e4d7ec}
 .lr-life-products{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.lr-life-product[hidden]{display:none!important}.lr-life-product{padding:12px;border:1px solid #eee6f0;border-radius:17px;background:rgba(255,255,255,.92);min-width:0;display:flex;flex-direction:column;gap:7px}.lr-life-product-top{height:72px;border-radius:13px;background:linear-gradient(140deg,#f0e7f5,#fbf0f2);display:grid;place-items:center;color:#a58bb5}.lr-life-product-top svg{width:31px;height:31px;stroke:currentColor;fill:none;stroke-width:1.5}.lr-life-product h3{font-family:inherit;font-size:13px;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lr-life-product p{font-size:10px;color:#9a8da1;margin:0;line-height:1.5;min-height:28px}.lr-life-product-bottom{display:flex;align-items:center;justify-content:space-between;gap:5px;margin-top:auto}.lr-life-price{font-size:13px;font-weight:700;color:#816a93}.lr-life-add{border:0;border-radius:99px;background:#947bad;color:white;padding:7px 12px;font:inherit;font-size:11px;white-space:nowrap}.lr-life-stepper{display:flex;align-items:center;gap:7px}.lr-life-stepper button{width:25px;height:25px;border:1px solid #e4d9e9;border-radius:50%;background:#fff;color:#806991;font-size:16px;line-height:1}.lr-life-stepper span{font-size:12px;min-width:12px;text-align:center}
 .lr-life-cartbar{position:sticky;bottom:0;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;margin:12px 0 0;border-radius:16px;background:#30263a;color:#fff;box-shadow:0 8px 20px rgba(47,35,58,.15)}.lr-life-cartbar small{display:block;color:#d7c9df;font-size:10px}.lr-life-cartbar strong{font-size:16px}.lr-life-checkout-btn{border:0;border-radius:99px;background:#d9c4e9;color:#483455;padding:11px 18px;font:inherit;font-size:12px;font-weight:600}
 .lr-life-form{display:grid;gap:10px}.lr-life-form label{font-size:11px;color:#8c7d95;display:block;margin-bottom:5px}.lr-life-form input,.lr-life-form textarea{width:100%;box-sizing:border-box;border:1px solid #e9e0ed;border-radius:12px;background:#fff;padding:11px 12px;color:#55485f;font:inherit;font-size:13px;outline:none}.lr-life-form textarea{min-height:62px;resize:vertical}.lr-life-order-lines{display:grid;gap:8px;margin:10px 0 14px}.lr-life-order-line{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px;color:#685b70}.lr-life-total{border-top:1px solid #ece3ef;padding-top:12px;display:flex;justify-content:space-between;font-size:13px}.lr-life-submit{width:100%;border:0;border-radius:14px;background:#9278a8;color:white;padding:14px;font:inherit;font-size:13px;margin-top:5px}.lr-life-back{border:0;background:none;color:#8e7a9a;padding:6px 0;font:inherit;font-size:12px}
 .lr-life-orders{display:grid;gap:10px}.lr-life-order{padding:13px;border:1px solid #eee6f0;background:#fff;border-radius:16px}.lr-life-order-head{display:flex;justify-content:space-between;gap:8px;font-size:12px}.lr-life-status{color:#947bad;background:#f2eaf6;border-radius:99px;padding:4px 8px;font-size:10px}.lr-life-order p{font-size:11px;line-height:1.65;color:#8d8095;margin:8px 0}.lr-life-order strong{color:#6f5a81}.lr-life-progress{height:5px;border-radius:99px;background:#f0eaf3;overflow:hidden;margin:9px 0 5px}.lr-life-progress i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#c2a5d7,#947bad);transition:width .35s ease}.lr-life-stage{font-size:10px;color:#9b8da2}.lr-life-custom-toggle{width:100%;border:1px dashed #d9c9e1;background:rgba(255,255,255,.72);color:#8b719a;border-radius:13px;padding:11px;font:inherit;font-size:12px;margin:2px 0 12px}.lr-life-custom-panel{padding:13px;border:1px solid #eee5f0;background:#fff;border-radius:15px;margin-bottom:12px}.lr-life-custom-panel[hidden]{display:none!important}.lr-life-custom-panel h4{margin:0 0 9px;font-size:13px;color:#685674}.lr-life-custom-panel .lr-life-form{gap:8px}.lr-life-custom-remove{border:0;background:transparent;color:#ae8796;font:inherit;font-size:10px;padding:3px 0}.lr-life-order-notice{margin-top:7px;color:#9c8ba5;font-size:10px;line-height:1.5}.lr-life-empty{text-align:center;padding:32px 12px;color:#a194a8;font-size:12px}.lr-life-empty svg{width:34px;height:34px;stroke:#bcaac8;fill:none;margin-bottom:9px}
 .lr-life-footnote{padding:9px 18px calc(10px + env(safe-area-inset-bottom));text-align:center;border-top:1px solid rgba(230,220,235,.7);color:#a393ac;font-size:9px;letter-spacing:.5px;flex:none}
 @media(max-width:360px){.lr-life-sheet{max-height:91dvh}.lr-life-head{padding-left:16px;padding-right:16px}.lr-life-content{padding-left:13px;padding-right:13px}.lr-life-products{gap:8px}.lr-life-product{padding:9px}.lr-life-product-top{height:62px}}
 @media(prefers-reduced-motion:reduce){.lr-life-overlay,.lr-life-sheet{transition:none}}
 `;document.head.appendChild(st)}
 function iconSvg(kind){const paths={food:'<path d="M4 8h16M6 8l1 12h10l1-12M9 8V5a3 3 0 0 1 6 0v3"/><path d="M9 12h6"/>',shop:'<path d="M4 9h16l-1 11H5L4 9Z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>',bag:'<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'};return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(paths[kind]||paths.bag)+'</svg>'}
 function render(){if(!modal)return;modal.querySelectorAll('[data-life-tab]').forEach(b=>b.classList.toggle('active',b.dataset.lifeTab===viewTab()));const content=modal.querySelector('#lrLifeContent');if(!content)return;if(view==='checkout'){content.innerHTML=renderCheckout();return}if(view==='orders'){content.innerHTML=renderOrders();return}content.innerHTML=renderCatalog()}
 function viewTab(){return view==='orders'?'orders':mode}
 function renderCatalog(){
  const products=currentItems().filter(p=>(category==='全部'||p.category===category)&&(!query||(p.name+' '+p.desc+' '+p.category).toLowerCase().includes(query.toLowerCase())));
  const rows=cartRows(),total=cartTotal(),customCats=categories[mode].filter(x=>x!=='全部');
  return `<div class="lr-life-banner"><b>${mode==='food'?'今天吃点喜欢的':'给日常添一点喜欢'}</b><p>${mode==='food'?'选择喜欢的餐食与饮品，填写地址后生成一笔模拟外卖订单。':'挑选日常用品与小礼物，加入购物袋后统一结算。'}</p></div>
  <input class="lr-life-search" id="lrLifeSearch" type="search" placeholder="搜索${mode==='food'?'菜品或饮品':'商品'}……" value="${esc(query)}">
  <div class="lr-life-cats">${categories[mode].map(c=>`<button type="button" data-life-category="${esc(c)}" class="${category===c?'active':''}">${esc(c)}</button>`).join('')}</div>
  <button type="button" class="lr-life-custom-toggle" data-life-custom-toggle>${customFormOpen?'收起自定义商品':'＋ 添加自定义商品'}</button>
  <section class="lr-life-custom-panel" id="lrLifeCustomPanel" ${customFormOpen?'':'hidden'}><h4>添加自己的${mode==='food'?'餐品 / 饮品':'商品'}</h4>
   <form class="lr-life-form" id="lrLifeCustomForm">
    <div><label for="lrLifeCustomName">商品名称</label><input id="lrLifeCustomName" name="name" maxlength="36" placeholder="例如：芝士蛋糕" required></div>
    <div><label for="lrLifeCustomCategory">商品分类</label><select id="lrLifeCustomCategory" name="category">${customCats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}<option value="其他">其他</option></select></div>
    <div><label for="lrLifeCustomPrice">价格（￥）</label><input id="lrLifeCustomPrice" name="price" type="number" min="0.01" max="999999" step="0.01" placeholder="0.00" required></div>
    <div><label for="lrLifeCustomDesc">简单介绍（选填）</label><input id="lrLifeCustomDesc" name="desc" maxlength="80" placeholder="写一句商品说明"></div>
    <button class="lr-life-submit" type="submit">保存自定义商品</button>
   </form>
  </section>
  ${products.length?`<div class="lr-life-products">${products.map(p=>{const qty=Number(cart[mode][p.id]||0),custom=!!p.custom;return `<article class="lr-life-product" data-search="${esc(p.name+' '+p.desc+' '+p.category)}"><div class="lr-life-product-top">${iconSvg(mode==='food'?'food':'shop')}</div><h3>${esc(p.name)}</h3><p>${esc(p.desc||'自定义商品')}</p><div class="lr-life-product-bottom"><span class="lr-life-price">${money(p.price)}</span>${qty?`<div class="lr-life-stepper"><button type="button" data-life-qty="-1" data-life-id="${esc(p.id)}" aria-label="减少">−</button><span>${qty}</span><button type="button" data-life-qty="1" data-life-id="${esc(p.id)}" aria-label="增加">＋</button></div>`:`<button type="button" class="lr-life-add" data-life-add="${esc(p.id)}">加入</button>`}</div>${custom?`<button type="button" class="lr-life-custom-remove" data-life-remove-custom="${esc(p.id)}">移除自定义商品</button>`:''}</article>`}).join('')}</div><div class="lr-life-empty" id="lrLifeNoProducts" hidden>没有找到相关商品，试试其他关键词。</div>`:'<div class="lr-life-empty">没有找到相关商品，试试其他关键词。</div>'}
  ${rows.length?`<div class="lr-life-cartbar"><div><small>已选 ${cartCount()} 件 · ${mode==='food'?'外卖购物袋':'购物袋'}</small><strong>${money(total)}</strong></div><button type="button" class="lr-life-checkout-btn" data-life-checkout>去结算　›</button></div>`:''}`
 }
 function renderCheckout(){const rows=cartRows();if(!rows.length){view='catalog';return renderCatalog()}const subtotal=cartTotal();const fee=mode==='food'?4:5;const total=subtotal+fee;return `<button type="button" class="lr-life-back" data-life-back>‹ 返回继续选购</button><div class="lr-life-banner"><b>${mode==='food'?'确认外卖订单':'确认购物订单'}</b><p>请检查商品与收货信息。这里只创建模拟订单，不会扣款。</p></div><div class="lr-life-order-lines">${rows.map(x=>`<div class="lr-life-order-line"><span>${esc(x.name)} × ${x.qty}</span><b>${money(x.price*x.qty)}</b></div>`).join('')}<div class="lr-life-order-line"><span>${mode==='food'?'配送费':'运费'}</span><b>${money(fee)}</b></div><div class="lr-life-total"><span>合计</span><strong>${money(total)}</strong></div></div><form class="lr-life-form" id="lrLifeCheckoutForm"><div><label for="lrLifeRecipient">收货人</label><input id="lrLifeRecipient" name="recipient" maxlength="30" placeholder="怎么称呼你" value="${esc(db.recipient)}" required></div><div><label for="lrLifePhone">联系电话（选填）</label><input id="lrLifePhone" name="phone" maxlength="30" placeholder="联系电话" value="${esc(db.phone)}"></div><div><label for="lrLifeAddress">收货地址</label><textarea id="lrLifeAddress" name="address" maxlength="180" placeholder="请输入收货地址" required>${esc(db.address)}</textarea></div><div><label for="lrLifeNote">订单备注（选填）</label><input id="lrLifeNote" name="note" maxlength="100" placeholder="例如：少冰、放门口"></div><button class="lr-life-submit" type="submit">确认下单 · ${money(total)}</button></form>`}
 function renderOrders(){
  if(!db.orders.length)return '<div class="lr-life-empty">'+iconSvg('bag')+'<br>还没有订单。<br>去点一份喜欢的外卖，或逛逛日常好物吧。</div>';
  return `<div class="lr-life-orders">${db.orders.slice().sort((a,b)=>b.createdAt-a.createdAt).map(o=>{const step=Math.max(0,Math.min(4,Number(o.statusStep)||0)),pct=[0,25,50,75,100][step],steps=o.kind==='food'?['等待接单','商家备餐','骑手配送','已送达']:['订单确认','正在打包','运输途中','已送达'];return `<article class="lr-life-order"><div class="lr-life-order-head"><b>${o.kind==='food'?'外卖订单':'购物订单'} · ${esc(o.orderNo)}</b><span class="lr-life-status">${esc(o.status||'已创建（模拟）')}</span></div><p>${(o.items||[]).map(x=>esc(x.name)+' × '+Number(x.qty||1)).join('、')}<br>收货人：${esc(o.recipient||'')}<br>地址：${esc(o.address||'')}<br>${new Date(o.createdAt).toLocaleString()}</p>${o.simStatusEnabled?`<div class="lr-life-progress"><i style="width:${pct}%"></i></div><div class="lr-life-stage">${steps.join('　›　')}</div><div class="lr-life-order-notice">${step>=4?'已完成模拟送达，请查收。':'系统会自动模拟接单、准备、配送与送达进度。'}</div>`:`<div class="lr-life-order-notice">历史订单记录已保留；新订单会自动模拟配送进度。</div>`}<strong>合计 ${money(o.total)}</strong></article>`}).join('')}</div>`
 }
 function open(kind='food'){
  installStyle();ensureModal();
  const stored=(()=>{try{return JSON.parse(localStorage.getItem('lr-life-chat-context-v1')||'{}')}catch(e){return {}}})();
  context={...stored};
  try{
   const c=sessionStorage.getItem('lr-life-active-contact'),g=sessionStorage.getItem('lr-life-active-group');
   if(g){context.groupId=String(g);delete context.contactId;delete context.contactName}
   else if(c){context.contactId=String(c);delete context.groupId;delete context.groupName}
  }catch(e){}
  if(context.at&&Date.now()-Number(context.at)>12*60*60*1000)context={};
  mode=kind==='shop'?'shop':'food';view='catalog';category='全部';query='';customFormOpen=false;placedBy='user';
  modal.hidden=false;document.body.classList.add('lr-life-open');requestAnimationFrame(()=>modal.classList.add('is-open'));render();modal.querySelector('[data-life-close]')?.focus();return true
 }
 function close(){if(!modal||modal.hidden)return;modal.classList.remove('is-open');document.body.classList.remove('lr-life-open');setTimeout(()=>{if(modal&&!modal.classList.contains('is-open'))modal.hidden=true},230);}

 function onInput(e){
  if(e.target.id==='lrLifeSearch'){query=e.target.value;const q=query.trim().toLowerCase();let visible=0;modal.querySelectorAll('.lr-life-product').forEach(card=>{const hit=!q||String(card.dataset.search||'').toLowerCase().includes(q);card.hidden=!hit;if(hit)visible++});const empty=modal.querySelector('#lrLifeNoProducts');if(empty)empty.hidden=visible>0;}
 }
 function onClick(e){
  if(e.target===modal){close();return}const t=e.target.closest('button');if(!t)return;
  if(t.hasAttribute('data-life-close')){close();return}
  if(t.dataset.lifeTab){if(t.dataset.lifeTab==='orders'){view='orders'}else{mode=t.dataset.lifeTab;view='catalog';category='全部';query='';customFormOpen=false}render();return}
  if(t.dataset.lifeCategory){category=t.dataset.lifeCategory;render();return}
  if(t.hasAttribute('data-life-custom-toggle')){customFormOpen=!customFormOpen;render();return}
  if(t.dataset.lifeRemoveCustom){const pid=t.dataset.lifeRemoveCustom;if(!confirm('确定移除这件自定义商品吗？'))return;db.customProducts=db.customProducts.filter(x=>String(x.id)!==String(pid));delete cart.food[pid];delete cart.shop[pid];syncCustomCatalog();saveDB();render();toast('已移除自定义商品');return}
  if(t.dataset.lifeAdd){addQty(t.dataset.lifeAdd,1);return}
  if(t.dataset.lifeQty){addQty(t.dataset.lifeId,Number(t.dataset.lifeQty));return}
  if(t.hasAttribute('data-life-checkout')){view='checkout';render();return}
  if(t.hasAttribute('data-life-back')){view='catalog';render();return}
 }
 function submitCustomProduct(form){
  const fd=new FormData(form),name=String(fd.get('name')||'').trim(),cat=String(fd.get('category')||'其他'),price=Number(fd.get('price')),desc=String(fd.get('desc')||'').trim();
  if(!name||!Number.isFinite(price)||price<=0){toast('请填写商品名称和正确价格');return}
  if(db.customProducts.some(x=>x.kind===mode&&x.name.toLowerCase()===name.toLowerCase())){toast('这个分类里已经有同名商品了');return}
  db.customProducts.push({id:'custom-'+id(),kind:mode,name,category:cat,price:Number(price.toFixed(2)),desc:desc||'自定义商品',aliases:[name],custom:true,createdAt:Date.now()});
  if(!saveDB()){db.customProducts.pop();return}syncCustomCatalog();customFormOpen=false;query='';category='全部';render();toast('自定义商品已添加 ♡');
 }

 function liveChatContext(){
  const next={...context};
  try{const group=sessionStorage.getItem('lr-life-active-group'),contact=sessionStorage.getItem('lr-life-active-contact');if(group){next.groupId=String(group);delete next.contactId;delete next.contactName}else if(contact){next.contactId=String(contact);delete next.groupId;delete next.groupName}}catch(e){}
  if(next.groupId){next.chatContextType='group';if(!next.contactId)delete next.contactId}else if(next.contactId){next.chatContextType='single';next.groupId=''}else next.chatContextType='none';
  return next;
 }
 function submitOrder(){
  const form=modal.querySelector('#lrLifeCheckoutForm');if(!form)return;const fd=new FormData(form),recipient=String(fd.get('recipient')||'').trim(),address=String(fd.get('address')||'').trim();
  if(!recipient||!address){toast('请填写收货人和收货地址');return}const rows=cartRows();if(!rows.length){toast('购物袋还是空的');return}
  const chatCtx=liveChatContext();db.recipient=recipient;db.phone=String(fd.get('phone')||'').trim();db.address=address;
  const fee=mode==='food'?4:5,total=cartTotal()+fee,createdAt=Date.now();const order={id:id(),orderNo:'LR'+new Date(createdAt).toISOString().replace(/[-:TZ.]/g,'').slice(0,12)+Math.random().toString(10).slice(2,4),kind:mode,items:rows.map(x=>({id:x.id,name:x.name,qty:x.qty,price:x.price})),subtotal:cartTotal(),fee,total,recipient,phone:db.phone,address,note:String(fd.get('note')||'').trim(),createdAt,status:'已创建（模拟）',statusStep:0,simStatusEnabled:true,placedBy,senderName:context.contactName||'',contactId:String(chatCtx.contactId||context.contactId||''),groupId:String(chatCtx.groupId||''),chatContextType:chatCtx.chatContextType};
  db.orders.push(order);db.orders=db.orders.slice(-80);if(!saveDB()){db.orders.pop();return}cart[mode]={};
  const detail={orderId:order.id,orderKind:mode,placedBy,orderNo:order.orderNo,items:order.items,total,contactId:order.contactId,groupId:order.groupId,chatContextType:order.chatContextType,senderName:order.senderName,recipient:order.recipient,address:order.address};
  window.dispatchEvent(new CustomEvent('lr-life-order-created',{detail}));view='orders';render();toast('订单已创建（模拟），正在安排接单与配送');advanceOrderStatuses();
 }
 function modalDelegatedSubmit(){if(modal?.dataset.submitBound)return;const root=ensureModal();root.dataset.submitBound='1';root.addEventListener('submit',e=>{if(e.target?.id==='lrLifeCheckoutForm'){e.preventDefault();submitOrder()}else if(e.target?.id==='lrLifeCustomForm'){e.preventDefault();submitCustomProduct(e.target)}})}
 modalDelegatedSubmit();

 function normalizeProductText(value){return String(value||'').toLowerCase().replace(/[\s，,。.!！?？·\-_：:、“”‘’\/]/g,'')}
 function findProduct(kind,keyword){const raw=String(keyword||'').trim().toLowerCase();if(!raw)return null;const norm=normalizeProductText;const q=norm(raw),list=catalog[kind]||[];return list.find(p=>[p.name,...(p.aliases||[])].some(n=>norm(n)===q))||list.find(p=>[p.name,...(p.aliases||[])].some(n=>norm(n).includes(q)||q.includes(norm(n))))||null}
 function isOrderIntent(value){const text=String(value||'').trim();if(!text)return false;if(/(?:不要|别|不用|不需要|不想|没必要).{0,5}(?:点|叫|订|买|下单|购物)|(?:怎么点外卖|如何点外卖|点外卖教程|外卖怎么用)/i.test(text))return false;if(/(?:昨天|前天|上次|之前|刚才|刚刚|早些时候).{0,10}(?:点了|买了|叫了|订了|下单了|点过|买过|叫过|订过|点的|买的|叫的|订的)|(?:已经|已)(?:点了|买了|叫了|订了|下单)/i.test(text)&&!/(?:再|重新|再帮我|再给我|这次|现在).{0,5}(?:点|买|叫|订|下单)/i.test(text))return false;const stickerOnly=/(?:发|给我|来一张|来个|发送|用|展示).{0,5}(?:表情包|贴图|贴纸)/i.test(text)&&!/(?:外卖|点餐|买东西|购物|下单|帮我买)/i.test(text);if(stickerOnly)return false;const hasMarket=/(?:外卖|点餐|餐品|吃的|饭|菜|奶茶|咖啡|饮料|豆浆|果汁|零食|纸巾|抽纸|意面|寿司|沙拉|薯条|鸡翅|蛋糕|粥|面条|汉堡|披萨|香薰|笔记本|水杯|保温杯|护手霜|鲜花|花束|一束花|买花|送花|手机支架|耳机|礼物|日用品|衣服|鞋子|包包|家居|购物|买东西|商品|下单|订购|点一份|点个|点一杯|点杯|买一份|买一杯|买点|买个|买杯)/i.test(text);const hasAction=/(?:帮我|给我|替我|帮你|给你|替你|你去|你帮|点|叫|订|买|下单|安排|来一份|弄一份|购买)/i.test(text);return hasMarket&&hasAction}
 function inferOrderKind(value){const text=String(value||'');if(/(?:购物|买东西|商品|网购|礼物|日用品|衣服|鞋子|包包|家居|鲜花|花束|一束花|买花|送花|纸巾|抽纸|笔记本|香薰|水杯|保温杯|护手霜|鲜花|花束|手机支架|耳机)/i.test(text)&&!/(?:外卖|点餐|餐品|吃的|饭|菜|奶茶|咖啡|零食)/i.test(text))return 'shop';return 'food'}
 function findProductsInText(kind,value){const text=normalizeProductText(value);if(!text)return [];const list=(catalog[kind]||[]).slice().sort((a,b)=>Math.max(b.name.length,...(b.aliases||[]).map(x=>x.length))-Math.max(a.name.length,...(a.aliases||[]).map(x=>x.length)));const found=[];for(const product of list){const terms=[product.name,...(product.aliases||[])].map(normalizeProductText).filter(x=>x.length>=2);if(terms.some(term=>text.includes(term))&&!found.some(x=>x.id===product.id))found.push(product)}return found.slice(0,5)}
 async function createAIOrderForContext(kind,chatInfo={},keywords=[],options={}){
  const k=kind==='shop'?'shop':'food',info=typeof chatInfo==='string'?{chatContextType:'single',contactId:chatInfo}:({...chatInfo});
  const chatContextType=info.chatContextType==='group'||info.groupId?'group':'single';
  const contactId=chatContextType==='single'?String(info.contactId||''):String(info.contactId||'');
  const groupId=chatContextType==='group'?String(info.groupId||''):'';
  const searchText=[...(Array.isArray(keywords)?keywords:[keywords]),options.fallbackText||''].filter(Boolean).join(' ');
  let matches=(Array.isArray(keywords)?keywords:[keywords]).map(x=>findProduct(k,x)).filter(Boolean);
  if(!matches.length&&searchText)matches=findProductsInText(k,searchText);
  if(!matches.length&&options.allowDefault!==false)matches=[(catalog[k]||[])[0]].filter(Boolean);
  if(!matches.length)return {ok:false,reason:'商品目录中没有匹配商品'};
  context={...context,contactId,contactName:String(info.contactName||''),groupId,groupName:String(info.groupName||''),chatContextType,at:Date.now()};
  try{if(groupId){sessionStorage.setItem('lr-life-active-group',groupId);sessionStorage.removeItem('lr-life-active-contact')}else{sessionStorage.setItem('lr-life-active-contact',contactId);sessionStorage.removeItem('lr-life-active-group')}}catch(e){console.warn('[LOVE RECORD] AI order chat context session write failed',e)}
  try{localStorage.setItem('lr-life-chat-context-v1',JSON.stringify(context))}catch(e){console.warn('[LOVE RECORD] AI order chat context save failed',e)}
  open(k);context={...context,contactId,contactName:String(info.contactName||''),groupId,groupName:String(info.groupName||''),chatContextType,at:Date.now()};
  try{if(groupId){sessionStorage.setItem('lr-life-active-group',groupId);sessionStorage.removeItem('lr-life-active-contact')}else{sessionStorage.setItem('lr-life-active-contact',contactId);sessionStorage.removeItem('lr-life-active-group')}}catch(e){}
  try{localStorage.setItem('lr-life-chat-context-v1',JSON.stringify(context))}catch(e){}
  placedBy='ai';cart[k]={};matches.slice(0,5).forEach(product=>cart[k][product.id]=(cart[k][product.id]||0)+1);view='checkout';render();toast('角色已为你选好商品，请检查地址并确认订单');return {ok:true,kind:k,items:matches.map(x=>x.name),contactId,groupId,chatContextType}
 }
 async function createAIOrder(kind,contactId,keywords){const people=window.state?.people||[];const person=people.find(x=>String(x.id)===String(contactId));return createAIOrderForContext(kind,{chatContextType:'single',contactId:String(contactId||''),contactName:person?.name||''},keywords,{allowDefault:false})}
 async function createAITestOrder(kind,contactId){return createAIOrderForContext(kind,{chatContextType:'single',contactId:String(contactId||''),contactName:(window.state?.people||[]).find(x=>String(x.id)===String(contactId))?.name||''},[],{allowDefault:true})}
 const orderStages={
  food:[{after:0,status:'已创建（模拟）',label:'等待商家接单'},{after:3000,status:'商家已接单',label:'商家接单'},{after:8000,status:'餐食准备中',label:'正在准备'},{after:15000,status:'骑手配送中',label:'配送途中'},{after:26000,status:'已送达',label:'已送达'}],
  shop:[{after:0,status:'订单已确认',label:'订单确认'},{after:4000,status:'正在打包',label:'正在打包'},{after:10000,status:'商品已发出',label:'已发货'},{after:18000,status:'配送中',label:'运输途中'},{after:30000,status:'已送达',label:'已送达'}]
 };
 function advanceOrderStatuses(){
  let changed=false;const stamp=Date.now();
  for(const order of db.orders){if(!order.simStatusEnabled||order.deliveredAt)continue;const stages=orderStages[order.kind==='food'?'food':'shop'],elapsed=stamp-Number(order.createdAt||stamp);let target=0;for(let i=0;i<stages.length;i++)if(elapsed>=stages[i].after)target=i;
   const current=Math.max(0,Number(order.statusStep)||0);if(target<=current)continue;
   order.statusStep=target;order.status=stages[target].status;order.statusUpdatedAt=stamp;changed=true;
   if(target===stages.length-1){order.deliveredAt=stamp;order.deliveredNotified=true;const label=order.kind==='food'?'外卖已送达，记得趁热吃 ♡':'包裹已送达，记得查收 ♡';toast(label);window.dispatchEvent(new CustomEvent('lr-life-order-delivered',{detail:{orderId:order.id,orderNo:order.orderNo,orderKind:order.kind,contactId:order.contactId,groupId:order.groupId,chatContextType:order.chatContextType,items:order.items||[],total:order.total}}));}
   else if(target===1)toast(order.kind==='food'?'商家已接单，正在为你准备':'订单已确认，准备打包');
   else if(target===2)toast(order.kind==='food'?'餐食正在准备中':'商品已经发出');
   else if(target===3)toast(order.kind==='food'?'骑手已经出发啦':'包裹正在配送途中');
  }
  if(changed){saveDB();if(view==='orders'&&modal&&!modal.hidden)render()}
  return changed;
 }
 if(!progressTimer)progressTimer=window.setInterval(advanceOrderStatuses,1800);
 window.addEventListener('pageshow',advanceOrderStatuses);
 // Backfill missing chat order cards from local orders created by the earlier build.
 window.setTimeout(()=>{for(const order of db.orders){if(!order.contactId&&!order.groupId)continue;const detail={orderId:order.id,orderKind:order.kind,placedBy:order.placedBy||'user',orderNo:order.orderNo,items:order.items||[],total:order.total,contactId:order.contactId||'',groupId:order.groupId||'',chatContextType:order.chatContextType||(order.groupId?'group':order.contactId?'single':'none'),senderName:order.senderName||'',recipient:order.recipient||'',address:order.address||''};window.dispatchEvent(new CustomEvent('lr-life-order-created',{detail}))}},900);
 window.LoveRecordLifeApps={...(window.LoveRecordLifeApps||{}),__lrLifeMarketReady:true,open,close,createAIOrder,createAITestOrder,createAIOrderForContext,isOrderIntent,inferOrderKind,findProductsInText,getCatalog:(kind)=>((catalog[kind==='shop'?'shop':'food']||[]).map(p=>({...p}))),getOrders:()=>db.orders.slice(),getCart:()=>({food:{...cart.food},shop:{...cart.shop}}),getCustomProducts:()=>db.customProducts.slice()};
 installStyle();
})();
