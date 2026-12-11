/* LOVE RECORD SPACE CITY · Atelier Doll Renderer v1
 * Asset-layered high-detail pixel-fashion character renderer.
 * Garments are organic illustrated SVG/raster layers (curved silhouettes, seams,
 * folds and textile details), never assembled from rectangular color blocks.
 */
(()=>{
  'use strict';
  if(window.LRSpaceCityAvatarArt?.version===1)return;
  const cache=new Map();
  const GARMENT_DIR='./assets/space-city/characters/garments/';
  const RASTER_TOP={
    'top-tee':'top-crop-knit.png','top-shirt':'top-sailor.png','top-knit':'top-lace-knit.png','top-hoodie':'top-dark-knit.png',
    'top-cardigan':'top-bow-cardigan.png','top-sweater':'top-frill-blouse.png','top-blouse':'top-bow-blouse.png','top-turtleneck':'top-vest-lace.png',
    'top-offshoulder':'top-offshoulder.png','top-sailor':'top-sailor.png','top-polo':'top-collar-blouse.png','top-vest':'top-argyle-vest.png',
    'top-camisole':'top-bardot.png','top-bardot':'top-offshoulder-dark.png','top-bow-cardigan':'top-bow-cardigan.png','top-puff-blouse':'top-puff-blouse.png','top-lace-knit':'top-lace-knit.png','top-collar-blouse':'top-collar-blouse.png','top-ribbon-blouse':'top-ribbon-blouse.png','top-bow-blouse':'top-bow-blouse.png','top-lace':'top-lace-shirt.png','top-crop':'top-crop-knit.png','top-sports':'top-dark-knit.png',
    'top-sweatshirt':'top-dark-knit.png','top-denim':'top-vest-lace.png'
  };
  const DRESS_PARTS={
    'dress-simple':['top-bow-blouse','bottom-skirt'],'dress-knit':['top-lace-knit','bottom-long-skirt'],
    'dress-shirt':['top-sailor','bottom-pleated'],'dress-floral':['top-frill-blouse','bottom-skirt'],
    'dress-summer':['top-bardot','bottom-long-skirt'],'dress-pinafore':['top-vest-lace','bottom-skirt'],
    'dress-party':['top-bow-cardigan','bottom-pleated'],'dress-long':['top-collar-blouse','bottom-long-skirt'],
    'dress-satin':['top-bardot','bottom-long-skirt'],'dress-collar':['top-puff-blouse','bottom-skirt'],
    'dress-knitmaxi':['top-lace-knit','bottom-long-skirt'],'dress-ribbon':['top-ribbon-blouse','bottom-pleated']
  };
  const RASTER_OUTER={
    'outer-jacket':'outer-blazer-vest.png','outer-coat':'outer-knit-coat.png','outer-cardigan':'outer-knit-coat.png',
    'outer-denim':'outer-blazer-vest.png','outer-puffer':'top-dark-knit.png','outer-blazer':'outer-blazer-vest.png',
    'outer-hooded':'top-dark-knit.png','outer-varsity':'top-argyle-vest.png','outer-trench':'outer-knit-coat.png','outer-fleece':'top-lace-knit.png'
  };
  const garmentAsset=(slot,id)=>{const file=(slot==='top'?RASTER_TOP[id]:slot==='outer'?RASTER_OUTER[id]:null);return file?GARMENT_DIR+file:''};
  const safeColor=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v):fallback;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const shade=(hex,amount)=>{
    const n=parseInt(hex.slice(1),16),c=[(n>>16)&255,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,v+amount)));
    return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
  };
  const svgData=(key,inner,extra='')=>{
    if(cache.has(key))return cache.get(key);
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="1080" viewBox="0 0 420 1080" shape-rendering="crispEdges"><defs>
      <linearGradient id="fabric" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${extra.light||'#fff5f4'}"/><stop offset=".42" stop-color="${extra.base||'#c7a5ca'}"/><stop offset="1" stop-color="${extra.dark||'#765d83'}"/></linearGradient>
      <linearGradient id="fabricSoft" x1="0" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${extra.light||'#fff5f4'}"/><stop offset=".58" stop-color="${extra.base||'#c7a5ca'}"/><stop offset="1" stop-color="${extra.dark||'#765d83'}"/></linearGradient>
      <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff2cf"/><stop offset=".45" stop-color="#c59b61"/><stop offset="1" stop-color="#75533a"/></linearGradient>
      <pattern id="thread" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M1 1 Q5 4 2 10 M7 1 Q11 5 8 11" fill="none" stroke="${extra.thread||'#fff9ef'}" stroke-opacity=".56" stroke-width="1.8"/><path d="M4 0 L5 12" stroke="${extra.dark||'#765d83'}" stroke-opacity=".18" stroke-width="1"/></pattern>
      <filter id="softShadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="3"/></filter>
      </defs>${inner}</svg>`;
    const uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    if(cache.size>500)cache.delete(cache.keys().next().value);
    cache.set(key,uri);return uri;
  };
  const img=(klass,src,alt='',style='')=>`<img class="${klass}" src="${src}" alt="${esc(alt)}" ${style?`style="${style}"`:''} draggable="false" decoding="async">`;
  const tintStyle=hex=>{
    const color=safeColor(hex,'#c4a4d3');
    const n=parseInt(color.slice(1),16),r=((n>>16)&255)/255,g=((n>>8)&255)/255,b=(n&255)/255;
    const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
    let h=0;if(d){if(max===r)h=60*(((g-b)/d)%6);else if(max===g)h=60*((b-r)/d+2);else h=60*((r-g)/d+4);}if(h<0)h+=360;
    const delta=((h-282+540)%360)-180;
    return `filter:hue-rotate(${Math.round(delta)}deg) saturate(1.08)`;
  };
  const skinIndex=o=>{
    const hex=safeColor(o.skin,'#edc5a8').toLowerCase();
    const tones=['#f9dfc8','#edc5a8','#d9a782','#bd8968','#91634d','#704b3d'];
    let best=1,dist=Infinity;
    tones.forEach((c,i)=>{const a=parseInt(c.slice(1),16),b=parseInt(hex.slice(1),16);const d=Math.pow(((a>>16)&255)-((b>>16)&255),2)+Math.pow(((a>>8)&255)-((b>>8)&255),2)+Math.pow((a&255)-(b&255),2);if(d<dist){dist=d;best=i}});
    return best;
  };
  function hairSvg(id,color,phase='both'){
    const h=safeColor(color,'#493d4c'),dark=shade(h,-38),light=shade(h,32),mid=shade(h,12),type=String(id||'hair-wave').replace(/^hair-/,'');
    const long=['long','wave','curl','tie','ponytail','highponytail','lowponytail','twin','halfup','braid','frenchbraid','wolf','mullet','hime','fishtail','longcurl','messy','lowbun'].includes(type);
    let back='';
    if(phase!=='front'){
      if(long){
        back=`<path d="M111 153 C82 101 95 41 158 21 C221 0 291 31 302 91 C310 135 295 171 315 226 C328 265 318 333 299 383 C289 405 269 414 259 394 C276 344 270 300 255 262 C238 218 235 177 237 145 C212 164 178 164 154 144 C148 193 151 257 132 308 C124 332 125 373 139 400 C114 413 91 398 85 369 C75 315 89 257 103 210Z" fill="${dark}" stroke="#493d4c" stroke-width="7" stroke-linejoin="round"/><path d="M115 164 C101 103 126 47 177 29 C142 89 148 136 158 175 C151 248 128 316 115 362 C103 335 108 256 115 164Z" fill="${h}"/><path d="M270 70 C305 127 276 203 289 262 C301 314 294 359 277 386 C277 326 256 277 252 224 C245 165 251 112 270 70Z" fill="${mid}"/><path d="M139 70 C166 37 207 25 239 42 M129 103 C141 81 153 69 168 60 M277 121 C286 162 281 190 286 215 M105 194 Q92 267 116 345 M125 187 Q111 271 132 347 M289 191 Q309 267 286 352 M272 186 Q288 265 270 343" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round" opacity=".82"/>`;
      }else{
        back=`<path d="M111 144 C92 91 103 38 153 19 C211 -3 281 22 300 75 C312 111 299 160 288 185 C274 163 264 150 247 143 C218 159 168 157 145 139 C133 151 126 169 118 187Z" fill="${dark}" stroke="#493d4c" stroke-width="7" stroke-linejoin="round"/><path d="M125 75 C148 25 218 17 260 44 C281 59 287 82 286 105 C257 80 225 73 198 78 C171 83 151 91 125 108Z" fill="${h}"/><path d="M132 57 C163 25 219 25 254 47 M123 129 Q112 169 128 197 M142 118 Q128 163 142 188 M279 119 Q298 154 286 193" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round"/>`;
      }
      let style='';
      if(type==='bob'||type==='short'||type==='pixie'||type==='sidepart'||type==='shortlayer'){
        style=`<path d="M111 109 C91 144 105 195 126 221 L145 198 L141 140 C165 115 238 113 266 142 L265 202 L289 224 C310 177 314 127 291 86 C265 40 155 34 111 109Z" fill="${h}" stroke="#493d4c" stroke-width="6" stroke-linejoin="round"/><path d="M132 119 C151 86 170 73 195 70 M244 76 C267 83 279 99 285 116" fill="none" stroke="${light}" stroke-width="8" stroke-linecap="round"/>`;
      }else if(type==='tie'||type==='ponytail'||type==='highponytail'||type==='lowponytail'){
        const y=type==='highponytail'?20:type==='lowponytail'?132:72;
        style=`<path d="M270 ${y+7} C320 ${y-20} 348 ${y+12} 345 ${y+68} C341 ${y+118} 319 ${y+166} 295 ${y+190} C298 ${y+131} 288 ${y+91} 271 ${y+46}Z" fill="${dark}" stroke="#493d4c" stroke-width="6"/><path d="M286 ${y+20} C319 ${y+30} 328 ${y+68} 315 ${y+106}" fill="none" stroke="${light}" stroke-width="8" stroke-linecap="round"/>`;
      }else if(type==='twin'){
        style=`<path d="M120 83 C81 50 61 102 75 165 C85 208 112 223 136 194 L145 128Z M278 83 C317 50 339 102 325 165 C315 208 288 223 264 194 L255 128Z" fill="${dark}" stroke="#493d4c" stroke-width="6"/><path d="M82 130 Q102 160 111 190 M326 130 Q306 160 297 190" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round"/>`;
      }else if(type==='bun'||type==='highbun'||type==='lowbun'||type==='halfup'){
        style=`<path d="M163 32 C151 -3 175 -17 207 -12 C245 -7 252 31 230 52 C210 70 174 58 163 32Z" fill="${h}" stroke="#493d4c" stroke-width="6"/><path d="M178 22 Q203 -2 227 20" fill="none" stroke="${light}" stroke-width="8" stroke-linecap="round"/>`;
      }else if(type==='hime'){
        style=`<path d="M119 118 Q93 163 112 254 L147 272 L151 145Z M270 117 Q307 168 291 254 L256 272 L251 145Z" fill="${h}" stroke="#493d4c" stroke-width="6"/>`;
      }else if(type==='braid'||type==='frenchbraid'||type==='fishtail'){
        style=`<path d="M112 152 C95 205 117 258 143 289 C166 261 157 216 143 184Z M278 152 C303 208 281 258 257 289 C233 261 244 216 257 184Z" fill="${dark}" stroke="#493d4c" stroke-width="5"/><path d="M124 183 Q151 194 136 218 Q119 239 145 250 M268 183 Q241 194 256 218 Q273 239 247 250" fill="none" stroke="${light}" stroke-width="9" stroke-linecap="round"/>`;
      }
      back+=style;
    }
    let front='';
    if(phase!=='back'){
      // A crown and fringe that stop above the eyes, leaving the entire face readable.
      front=`<path d="M111 84 C100 48 129 18 176 13 C229 4 286 29 302 73 C309 84 304 92 292 99 C270 84 254 78 236 85 C224 75 212 68 201 68 C185 76 169 85 151 95 C137 86 124 82 111 84Z" fill="${h}" stroke="#493d4c" stroke-width="6" stroke-linejoin="round"/><path d="M145 84 Q163 65 185 70 Q201 72 211 83 Q226 68 245 75 Q262 79 277 91 Q259 89 246 97 Q229 85 214 97 Q198 85 181 98 Q163 86 145 94Z" fill="${h}" stroke="#493d4c" stroke-width="4" stroke-linejoin="round"/><path d="M127 88 C144 52 171 35 199 35 M213 34 C246 37 269 54 285 82 M150 77 Q172 55 194 56 M226 57 Q250 54 270 71 M164 82 Q182 73 195 80 M226 78 Q240 72 254 84 M188 91 Q201 81 212 88 M232 88 Q245 85 256 94" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round"/>`;
      if(type==='curtain'||type==='middle')front+=`<path d="M181 68 Q169 80 158 93 M236 67 Q250 80 263 93" fill="none" stroke="${h}" stroke-width="17" stroke-linecap="round"/><path d="M181 71 Q172 83 162 91 M236 71 Q247 83 259 91" fill="none" stroke="${light}" stroke-width="4" stroke-linecap="round"/>`;
      else if(type==='sidepart')front+=`<path d="M122 90 Q151 38 196 36 Q168 64 158 109 M205 39 Q256 37 286 83 Q260 70 236 96" fill="${h}" stroke="#493d4c" stroke-width="4" stroke-linejoin="round"/>`;
      else front+=`<path d="M126 88 Q143 70 162 73 Q153 92 148 105 M251 74 Q274 76 289 93 Q274 96 264 108" fill="${h}" stroke="#493d4c" stroke-width="4" stroke-linejoin="round"/>`;
    }
    return svgData('hair:'+phase+':'+id+':'+h,back+front,{base:h,light,dark});
  }
  function topSvg(id,color){
    const c=safeColor(color,'#c4a4d3'),light=shade(c,36),dark=shade(c,-35),white='#fff7ef',gold='#d4b27c';
    const crop=id==='top-crop',sleeve=id==='top-camisole'||id==='top-vest';
    let sleevePath=sleeve?'':`<path d="M145 184 C126 188 108 198 94 214 C82 229 81 248 88 272 L104 326 C108 342 123 346 135 335 L151 280 L156 236Z M275 184 C294 188 312 198 326 214 C338 229 339 248 332 272 L316 326 C312 342 297 346 285 335 L269 280 L264 236Z" fill="url(#fabric)" stroke="#5a4a61" stroke-width="7" stroke-linejoin="round"/>`;
    const torso=`<path d="M148 179 C162 173 176 171 190 172 L230 172 C244 171 258 173 272 179 C281 205 285 246 282 291 C279 334 274 373 269 422 C248 439 235 444 210 444 C185 444 172 439 151 422 C146 373 141 334 138 291 C135 246 139 205 148 179Z" fill="url(#fabricSoft)" stroke="#594a60" stroke-width="7" stroke-linejoin="round"/>`;
    let details='';
    if(/shirt|blouse|denim|cardigan|polo|sailor|lace/.test(id)){
      details+=`<path d="M167 180 L190 209 L210 225 L230 209 L253 180 C244 200 235 222 210 235 C185 222 176 200 167 180Z" fill="${white}" stroke="${dark}" stroke-width="4"/><path d="M210 228 C208 285 210 351 210 419" fill="none" stroke="${dark}" stroke-width="3"/>`;
      details+=Array.from({length:6},(_,i)=>`<circle cx="210" cy="${253+i*26}" r="3.2" fill="${gold}" stroke="#8b6c58" stroke-width="1.5"/>`).join('');
    }
    if(/knit|sweater|turtleneck/.test(id)) details+=`<path d="M157 256 Q210 269 263 256 M154 300 Q210 311 266 300 M154 345 Q210 356 266 345" fill="none" stroke="${light}" stroke-width="4" stroke-linecap="round" opacity=".75"/>`;
    if(/hoodie|sweatshirt/.test(id)) details+=`<path d="M169 181 C163 142 189 132 210 159 C231 132 257 142 251 181" fill="none" stroke="${dark}" stroke-width="10" stroke-linecap="round"/><path d="M194 226 L201 284 M226 226 L219 284" fill="none" stroke="${white}" stroke-width="4" stroke-linecap="round"/><path d="M165 361 Q210 380 255 361" fill="none" stroke="${dark}" stroke-width="7"/>`;
    if(/sailor/.test(id)) details+=`<path d="M151 188 L188 223 L210 205 L232 223 L269 188 L253 255 L210 236 L167 255Z" fill="#fff8eb" stroke="${dark}" stroke-width="4"/><path d="M210 226 L222 258 L210 282 L198 258Z" fill="#8298b7"/>`;
    if(/offshoulder/.test(id)) details+=`<path d="M149 209 Q210 232 271 209 L265 236 Q210 255 155 236Z" fill="${light}" stroke="${dark}" stroke-width="4"/><path d="M162 218 Q210 237 258 218" fill="none" stroke="${white}" stroke-width="5" stroke-linecap="round"/>`;
    if(/lace|blouse/.test(id)) details+=`<path d="M155 411 Q170 426 183 412 Q197 430 210 414 Q225 432 239 412 Q253 426 267 411" fill="none" stroke="${white}" stroke-width="8" stroke-linecap="round"/><path d="M154 221 Q165 236 174 221 M246 221 Q255 236 266 221" fill="none" stroke="${white}" stroke-width="7" stroke-linecap="round"/>`;
    if(/camisole/.test(id)) details+=`<path d="M164 180 Q167 154 176 174 L185 206 M256 180 Q253 154 244 174 L235 206" fill="none" stroke="${dark}" stroke-width="8" stroke-linecap="round"/>`;
    if(/vest/.test(id)) details+=`<path d="M161 185 L183 193 L210 252 L237 193 L259 185 L252 423 Q210 443 168 423Z" fill="none" stroke="${dark}" stroke-width="5"/><path d="M185 203 L210 241 L235 203" fill="none" stroke="${light}" stroke-width="5"/>`;
    if(/crop/.test(id)) details+=`<path d="M151 392 Q210 406 269 392" fill="none" stroke="${dark}" stroke-width="7"/><path d="M157 400 Q210 414 263 400" fill="none" stroke="${light}" stroke-width="4"/>`;
    if(/sports/.test(id)) details+=`<path d="M169 236 Q210 253 251 236 L248 392 Q210 411 172 392Z" fill="none" stroke="${dark}" stroke-width="5"/><path d="M179 270 Q210 284 241 270" fill="none" stroke="${light}" stroke-width="5"/>`;
    if(/cardigan/.test(id)) details+=`<path d="M160 185 L188 217 L210 235 L232 217 L260 185" fill="none" stroke="${white}" stroke-width="9"/><path d="M207 235 L207 426 M218 235 L218 426" fill="none" stroke="${dark}" stroke-width="4"/>`;
    if(/tee/.test(id)) details+=`<path d="M180 197 Q210 214 240 197" fill="none" stroke="${light}" stroke-width="5" stroke-linecap="round"/>`;
    if(/denim/.test(id)) details+=`<path d="M158 260 L190 260 L190 309 L157 309Z M230 260 L262 260 L263 309 L230 309Z" fill="${dark}" opacity=".18" stroke="${dark}" stroke-width="3"/><path d="M166 270 L181 270 M238 270 L253 270" stroke="${light}" stroke-width="4" stroke-linecap="round"/>`;
    const cuff=`<path d="M102 318 Q120 331 138 318 M282 318 Q300 331 318 318" fill="none" stroke="${dark}" stroke-width="6" stroke-linecap="round"/>`;
    const outer=sleeve?`<path d="M164 178 Q210 199 256 178 L249 429 Q210 449 171 429Z" fill="url(#fabric)" stroke="#594a60" stroke-width="7"/>${details}`:sleevePath+torso+details+cuff;
    const shortCrop=crop?`<path d="M151 389 Q210 403 269 389 L265 414 Q210 431 155 414Z" fill="${c}"/>`:'';
    return svgData('top:'+id+':'+c,outer+shortCrop+`<path d="M148 420 Q210 440 272 420" fill="none" stroke="${light}" stroke-width="4" stroke-linecap="round"/>`,{base:c,light,dark,thread:light});
  }
  function bottomSvg(id,color){
    const c=safeColor(color,'#667b9a'),light=shade(c,32),dark=shade(c,-38),edge='#554a60';
    const skirt=/skirt|pleated|micro|culottes|long/.test(id);
    let art='';
    if(skirt){
      const end=/long/.test(id)?850:/micro/.test(id)?630:/culottes/.test(id)?690:/pleated/.test(id)?760:720;
      const skirtShape=`M143 423 Q210 443 277 423 C288 484 299 541 321 602 C339 657 354 ${end-42} 366 ${end} Q210 ${end+28} 54 ${end} C66 ${end-42} 81 659 99 602 C122 540 132 484 143 423Z`;
      art=`<path d="${skirtShape}" fill="url(#fabricSoft)" stroke="${edge}" stroke-width="8" stroke-linejoin="round"/><path d="${skirtShape}" fill="url(#thread)" opacity=".56"/><path d="M151 449 Q210 462 269 449 M138 490 Q210 515 282 490" fill="none" stroke="${light}" stroke-width="5" opacity=".72"/><path d="M160 458 Q176 570 132 716 M187 467 Q198 583 179 755 M233 467 Q222 583 241 755 M260 458 Q244 570 288 716" fill="none" stroke="${dark}" stroke-width="3.5" opacity=".32"/>`;
      if(/pleated/.test(id)) for(let x=126;x<=294;x+=24)art+=`<path d="M${x} 487 Q${x-9} 620 ${x-20} ${end-12}" fill="none" stroke="${dark}" stroke-width="4" opacity=".62"/><path d="M${x+4} 488 Q${x-3} 620 ${x-12} ${end-18}" fill="none" stroke="${light}" stroke-width="3" opacity=".72"/>`;
      if(/long/.test(id)) art+=`<path d="M62 820 Q210 856 358 820" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round"/><path d="M74 800 Q210 834 346 800" fill="none" stroke="${dark}" stroke-width="2.5" stroke-dasharray="3 7" opacity=".7"/>`;
      if(/micro/.test(id)) art+=`<path d="M89 626 Q210 652 331 626" fill="none" stroke="${light}" stroke-width="5"/><path d="M94 635 Q210 659 326 635" fill="none" stroke="${dark}" stroke-width="2.5" stroke-dasharray="3 6"/>`;
      if(/culottes/.test(id))art+=`<path d="M210 518 Q207 622 210 698" fill="none" stroke="${edge}" stroke-width="7"/>`;
      if(/skirt|pleated/.test(id)){
        art+=`<path d="M151 441 Q210 462 269 441" fill="none" stroke="${dark}" stroke-width="3" stroke-dasharray="3 7"/><path d="M196 454 Q184 440 175 449 Q174 461 210 478 Q246 461 245 449 Q236 440 224 454 Q218 459 210 464Z" fill="${light}" stroke="${dark}" stroke-width="3"/><path d="M58 ${end-28} Q83 ${end-11} 108 ${end-22} Q135 ${end-8} 160 ${end-19} Q185 ${end-7} 210 ${end-18} Q235 ${end-7} 260 ${end-19} Q285 ${end-8} 312 ${end-22} Q338 ${end-11} 362 ${end-28}" fill="none" stroke="#fff4e9" stroke-width="7" stroke-linecap="round"/><path d="M68 545 Q84 536 100 545 M320 545 Q336 536 352 545" stroke="${light}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M98 580 Q110 589 122 580 M298 580 Q310 589 322 580" stroke="${light}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      }
    }else if(/shorts/.test(id)){
      art=`<path d="M132 426 Q210 442 288 426 L282 632 Q246 652 216 626 L210 529 L204 626 Q174 652 138 632Z" fill="url(#fabric)" stroke="${edge}" stroke-width="8" stroke-linejoin="round"/><path d="M148 458 Q210 474 272 458 M205 484 L205 607" fill="none" stroke="${dark}" stroke-width="5"/><path d="M141 612 Q171 630 198 611 M222 611 Q250 630 279 612" fill="none" stroke="${light}" stroke-width="5"/>`;
    }else{
      const pantShape=`M132 426 Q210 445 288 426 C297 492 288 575 280 650 L273 976 Q245 991 218 979 L211 606 Q210 586 207 582 Q204 586 203 606 L196 979 Q168 991 147 976 L140 650 C132 575 123 492 132 426Z`;
      art=`<path d="${pantShape}" fill="url(#fabricSoft)" stroke="${edge}" stroke-width="8" stroke-linejoin="round"/><path d="${pantShape}" fill="url(#thread)" opacity=".48"/><path d="M150 472 Q164 590 158 728 L157 950 M270 472 Q256 590 262 728 L263 950" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round" opacity=".78"/>
      <path d="M190 448 Q188 474 190 495 M230 448 Q232 474 230 495 M207 590 Q210 700 207 926" fill="none" stroke="${dark}" stroke-width="4" opacity=".6"/>
      <path d="M143 955 Q169 972 195 956 M225 956 Q250 972 277 955" fill="none" stroke="${dark}" stroke-width="7"/>`;
      if(/jeans|denim/.test(id))art+=`<path d="M156 483 L182 483 L183 520 L155 520 M238 483 L265 483 L265 520 L237 520" fill="none" stroke="#e8d8bd" stroke-width="4"/><path d="M159 542 Q172 548 183 542 M237 542 Q250 548 261 542" fill="none" stroke="${light}" stroke-width="4"/>`;
      if(/cargo/.test(id))art+=`<path d="M136 622 Q164 612 185 629 L183 696 Q160 709 137 690Z M237 629 Q258 612 285 622 L284 690 Q261 709 238 696Z" fill="${dark}" stroke="${edge}" stroke-width="4"/><path d="M145 650 L177 650 M246 650 L277 650" stroke="${light}" stroke-width="4"/>`;
      if(/flare/.test(id))art+=`<path d="M143 812 Q170 820 196 805 L194 984 Q169 1002 135 979Z M224 805 Q250 820 277 812 L285 979 Q251 1002 226 984Z" fill="${c}" stroke="${edge}" stroke-width="5"/>`;
      if(/jogger/.test(id))art+=`<path d="M145 939 Q169 951 195 939 M225 939 Q252 951 275 939" stroke="${dark}" stroke-width="9" stroke-linecap="round"/>`;
    }
    art+=`<path d="M134 430 Q210 451 286 430" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round"/><path d="M157 438 Q210 447 263 438" fill="none" stroke="${dark}" stroke-width="3"/>`;
    return svgData('bottom:'+id+':'+c,art,{base:c,light,dark});
  }
  function dressSvg(id,color){
    const c=safeColor(color,'#c4a4d3'),light=shade(c,38),dark=shade(c,-38),edge='#584a61';
    const long=/long|maxi/.test(id),hem=long?900:790;
    let detail=`<path d="M165 193 Q210 229 255 193 M174 226 Q210 249 246 226" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round"/><path d="M210 241 L210 426" stroke="${dark}" stroke-width="4"/>`;
    if(/shirt|collar/.test(id))detail+=`<path d="M165 186 L192 219 L210 204 L228 219 L255 186 L244 260 L210 235 L176 260Z" fill="#fff6e8" stroke="${dark}" stroke-width="4"/><circle cx="210" cy="294" r="4" fill="#d4ad77"/>`;
    if(/satin/.test(id))detail+=`<path d="M187 250 Q199 396 185 470 M233 250 Q221 396 235 470" fill="none" stroke="${light}" stroke-width="8" opacity=".85"/>`;
    if(/pinafore/.test(id))detail+=`<path d="M170 196 Q158 240 170 304 M250 196 Q262 240 250 304" fill="none" stroke="${dark}" stroke-width="11" stroke-linecap="round"/><path d="M174 195 Q210 213 246 195" fill="none" stroke="${light}" stroke-width="7"/>`;
    if(/ribbon/.test(id))detail+=`<path d="M177 226 Q152 202 162 188 Q182 190 207 220 Q235 189 255 188 Q264 211 238 229 L218 240 L210 227 L202 240Z" fill="#fff0dd" stroke="${dark}" stroke-width="4"/><circle cx="210" cy="226" r="7" fill="${dark}"/>`;
    if(/floral|summer|party/.test(id)){
      const flowers=[[142,565],[279,605],[179,690],[243,740],[119,760],[302,790]];
      flowers.forEach(([x,y],i)=>{detail+=`<g transform="translate(${x} ${y})"><path d="M0 -12 C8 -20 14 -9 6 -3 C18 2 9 13 1 7 C-7 17 -16 6 -7 0 C-18 -7 -7 -17 0 -12Z" fill="${i%2?'#edb5c1':'#f4dfb7'}" stroke="${dark}" stroke-width="2"/><circle r="3.5" fill="#d3a86f"/></g>`});
    }
    const art=`<path d="M151 179 C169 169 187 169 210 174 C233 169 251 169 269 179 C278 211 281 251 279 292 C278 333 272 385 268 428 C292 490 317 564 337 654 C352 724 366 ${hem-44} 378 ${hem} Q210 ${hem+34} 42 ${hem} C54 ${hem-44} 68 724 83 654 C103 564 128 490 152 428 C148 385 142 333 141 292 C139 251 142 211 151 179Z" fill="url(#fabricSoft)" stroke="${edge}" stroke-width="8" stroke-linejoin="round"/><path d="M151 428 Q210 451 269 428 M67 ${hem-28} Q210 ${hem+6} 353 ${hem-28}" fill="none" stroke="${dark}" stroke-width="5"/><path d="M210 450 Q190 600 171 ${hem-28} M210 450 Q230 600 249 ${hem-28}" fill="none" stroke="${light}" stroke-width="6" opacity=".72"/>${detail}`;
    return svgData('dress:'+id+':'+c,art,{base:c,light,dark});
  }
  function outerSvg(id,color){
    const c=safeColor(color,'#ad91bc'),light=shade(c,35),dark=shade(c,-40),edge='#594a62';
    let art=`<path d="M146 180 C125 190 104 204 91 224 C80 241 84 263 96 298 L113 348 C121 365 140 366 151 350 L165 300 L160 431 Q210 454 260 431 L255 300 L269 350 C280 366 299 365 307 348 L324 298 C336 263 340 241 329 224 C316 204 295 190 274 180 L253 172 Q210 194 167 172Z" fill="url(#fabricSoft)" stroke="${edge}" stroke-width="8" stroke-linejoin="round"/><path d="M167 182 L192 230 L210 255 L228 230 L253 182" fill="none" stroke="${light}" stroke-width="8"/><path d="M210 255 L210 433" fill="none" stroke="${dark}" stroke-width="5"/><path d="M160 285 Q210 309 260 285 M156 350 Q210 372 264 350" fill="none" stroke="${light}" stroke-width="5" opacity=".7"/>`;
    if(/coat|trench/.test(id))art+=`<path d="M167 192 L195 248 L182 429 M253 192 L225 248 L238 429" fill="none" stroke="${dark}" stroke-width="8"/><path d="M160 392 Q210 414 260 392" fill="none" stroke="#d8b985" stroke-width="7"/><path d="M210 263 L210 390" stroke="#fff2da" stroke-width="4"/>`;
    if(/denim|blazer/.test(id))art+=`<path d="M164 235 L194 260 L182 316 M256 235 L226 260 L238 316" fill="none" stroke="${light}" stroke-width="7"/><path d="M168 292 Q182 284 197 296 M223 296 Q239 284 252 292" fill="none" stroke="${dark}" stroke-width="5"/>`;
    if(/puffer/.test(id))art+=`<path d="M105 245 Q210 273 315 245 M112 290 Q210 319 308 290 M124 336 Q210 363 296 336 M155 382 Q210 398 265 382" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round"/>`;
    if(/varsity/.test(id))art+=`<path d="M210 244 L210 433 M112 287 Q130 300 149 287 M271 287 Q290 300 308 287" fill="none" stroke="#fff1da" stroke-width="7"/><path d="M132 278 Q144 266 157 277 M263 277 Q277 266 288 278" fill="none" stroke="#fff1da" stroke-width="8"/>`;
    if(/hooded/.test(id))art+=`<path d="M165 177 Q164 122 210 124 Q256 122 255 177 Q230 205 210 205 Q190 205 165 177Z" fill="${dark}" stroke="${edge}" stroke-width="6"/><path d="M181 161 Q210 142 239 161" fill="none" stroke="${light}" stroke-width="7"/>`;
    if(/fleece/.test(id))art+=`<path d="M108 236 Q120 224 132 236 M287 236 Q300 224 312 236 M120 326 Q135 315 148 326 M272 326 Q285 315 300 326" fill="none" stroke="${light}" stroke-width="8" stroke-linecap="round"/>`;
    return svgData('outer:'+id+':'+c,art,{base:c,light,dark});
  }
  function shoeSvg(id,color){
    const c=safeColor(color,'#f2eee8'),light=shade(c,25),dark=shade(c,-48),edge='#52485c';
    const art=`<path d="M119 975 C132 982 151 983 170 978 C181 975 188 984 186 1001 C184 1017 168 1027 146 1029 C124 1031 110 1022 111 1006 C111 991 114 980 119 975Z M250 975 C263 982 282 983 301 978 C312 975 319 984 317 1001 C315 1017 299 1027 277 1029 C255 1031 241 1022 242 1006 C242 991 245 980 250 975Z" fill="url(#fabricSoft)" stroke="${edge}" stroke-width="6"/><path d="M114 1007 Q146 1022 183 1007 M245 1007 Q277 1022 314 1007" fill="none" stroke="${dark}" stroke-width="6" stroke-linecap="round"/><path d="M127 987 Q146 992 166 987 M258 987 Q277 992 297 987" fill="none" stroke="${light}" stroke-width="5" stroke-linecap="round"/>`;
    let detail='';
    if(/boots/.test(id))detail=`<path d="M122 924 Q145 932 169 924 L174 987 Q146 996 116 987Z M253 924 Q276 932 300 924 L305 987 Q276 996 248 987Z" fill="${c}" stroke="${edge}" stroke-width="6"/><path d="M121 948 Q146 957 170 948 M252 948 Q277 957 301 948" stroke="${dark}" stroke-width="4"/>`;
    if(/heels/.test(id))detail=`<path d="M168 1001 L176 1040 L166 1041 L154 1006 M299 1001 L307 1040 L297 1041 L285 1006" fill="${dark}"/>`;
    if(/sandal/.test(id))detail=`<path d="M121 989 Q146 1005 174 989 M252 989 Q277 1005 305 989" stroke="${dark}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    if(/maryjane/.test(id))detail=`<path d="M125 990 Q146 998 169 990 M256 990 Q277 998 300 990" stroke="#bd9b70" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="146" cy="991" r="2.8" fill="${light}"/><circle cx="277" cy="991" r="2.8" fill="${light}"/>`;
    if(/loafer|leather/.test(id))detail=`<path d="M123 996 Q146 1005 172 996 M254 996 Q277 1005 303 996" stroke="${dark}" stroke-width="4" fill="none"/>`;
    return svgData('shoes:'+id+':'+c,art+detail,{base:c,light,dark});
  }
  function accessorySvg(id,color){
    const c=safeColor(color,'#d5b77e'),dark=shade(c,-45),light=shade(c,38),edge='#5b4a62';
    let a='';
    if(id==='acc-glasses')a=`<path d="M125 126 Q131 117 153 119 L183 122 Q194 126 190 145 L185 164 Q178 176 154 171 L132 165 Q120 158 125 126Z M230 126 Q226 117 248 119 L278 122 Q290 126 285 145 L280 164 Q273 176 249 171 L227 165 Q215 158 230 126Z" fill="none" stroke="${dark}" stroke-width="7"/><path d="M190 139 Q210 130 230 139" fill="none" stroke="${dark}" stroke-width="6"/><path d="M139 130 Q157 125 175 132 M244 130 Q260 125 275 132" fill="none" stroke="${light}" stroke-width="5"/>`;
    else if(/hat|beret/.test(id))a=`<path d="M111 79 Q123 18 199 12 Q277 10 304 78 Q269 99 214 91 Q153 98 111 79Z" fill="url(#fabricSoft)" stroke="${edge}" stroke-width="7"/><path d="M131 70 Q202 44 283 68" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round"/>`;
    else if(/ribbon|flower/.test(id))a=`<g transform="translate(92 25) scale(.56)"><path d="M72 45 C38 8 12 17 18 43 C23 66 47 70 82 55 C117 70 141 66 146 43 C152 17 126 8 92 45 L82 56Z" fill="${c}" stroke="${edge}" stroke-width="6"/><circle cx="82" cy="51" r="10" fill="${dark}" stroke="${light}" stroke-width="4"/></g>`;
    else if(id==='acc-flower')a=`<g transform="translate(128 78)"><path d="M0 -20 C13 -23 18 -10 8 -3 C22 4 15 19 2 12 C-6 26 -21 16 -13 4 C-28 -5 -17 -20 -5 -13Z" fill="${c}" stroke="${dark}" stroke-width="4"/><circle r="6" fill="${light}" stroke="${dark}" stroke-width="2"/></g>`;
    else if(id==='acc-necklace')a=`<path d="M164 197 Q210 253 256 197" fill="none" stroke="url(#metal)" stroke-width="7"/><path d="M202 242 Q210 255 218 242 L210 274Z" fill="${c}" stroke="${dark}" stroke-width="4"/><circle cx="210" cy="245" r="5" fill="${light}"/>`;
    else if(id==='acc-earrings')a=`<path d="M130 162 Q121 180 133 195 Q144 202 148 186 M290 162 Q299 180 287 195 Q276 202 272 186" fill="none" stroke="url(#metal)" stroke-width="5"/><circle cx="139" cy="194" r="7" fill="${c}" stroke="${dark}" stroke-width="3"/><circle cx="281" cy="194" r="7" fill="${c}" stroke="${dark}" stroke-width="3"/>`;
    else if(/bag|backpack|purse/.test(id))a=`<path d="M278 212 C300 270 320 327 335 411" fill="none" stroke="${dark}" stroke-width="6" stroke-linecap="round"/><path d="M318 405 C333 397 351 403 357 421 L361 491 Q358 504 342 507 L313 502 Q302 496 304 480 L307 425 Q309 412 318 405Z" fill="${c}" stroke="${edge}" stroke-width="6"/><path d="M315 426 Q334 418 351 428 L354 449 Q334 456 311 446Z" fill="${light}" stroke="${dark}" stroke-width="3"/><path d="M314 481 Q333 492 355 481" stroke="${dark}" stroke-width="4" fill="none"/>`;
    else if(id==='acc-scarf')a=`<path d="M155 183 Q210 218 265 183 L253 245 Q210 267 167 245Z" fill="${c}" stroke="${edge}" stroke-width="6"/><path d="M244 220 Q269 297 255 385 Q242 405 228 386 L226 260Z" fill="${dark}" stroke="${edge}" stroke-width="5"/><path d="M169 209 Q210 235 251 209" stroke="${light}" stroke-width="5" fill="none"/>`;
    else if(id==='acc-watch')a=`<path d="M302 487 Q319 500 331 486 L338 576 Q324 590 309 576Z" fill="${c}" stroke="${dark}" stroke-width="5"/><rect x="303" y="523" width="34" height="34" rx="10" fill="#f6e9cf" stroke="${dark}" stroke-width="5"/><path d="M320 530 L320 545 L330 550" fill="none" stroke="${dark}" stroke-width="4"/>`;
    else a=`<path d="M157 195 Q210 218 263 195" fill="none" stroke="url(#metal)" stroke-width="6"/><circle cx="210" cy="222" r="13" fill="${c}" stroke="${dark}" stroke-width="4"/>`;
    return svgData('accessory:'+id+':'+c,a,{base:c,light,dark});
  }
  function makeFrame(r,frame=0){
    const o={...(r?.outfit||{})};
    const action=r?.motion?.action||r?.pose||'idle';
    const hairBack=hairSvg(o.hair,o.hairColor,'back');
    const hairFront=hairSvg(o.hair,o.hairColor,'front');
    const skin=skinIndex(o);
    const base=`./assets/space-city/characters/base-doll-skin-${skin}.png`;
    const layers=[];
    // A single shared body silhouette is the alignment reference for every fitted image layer.
    layers.push(img('sc-avatar-layer sc-avatar-body',base,r?.name||'SPACE CITY 居民'));
    layers.push(img('sc-avatar-layer sc-avatar-hair-back',hairBack,'发型后层'));
    if(o.isSleeping&&o.sleepwear){
      const sleepId=String(o.sleepwear);
      if(/nightgown|robe|cloud|floral/.test(sleepId)){
        layers.push(img('sc-avatar-layer sc-avatar-dress',dressSvg('dress-'+sleepId,o.topColor),'睡衣'));
      }else{
        layers.push(img('sc-avatar-layer sc-avatar-bottom',bottomSvg('bottom-jogger',o.bottomColor),'睡裤'));
        const sleepTop=garmentAsset('top','top-knit');
        layers.push(sleepTop?img('sc-avatar-layer sc-avatar-top sc-avatar-raster-garment',sleepTop,'睡衣上装',tintStyle(o.topColor)):img('sc-avatar-layer sc-avatar-top',topSvg('top-knit',o.topColor),'睡衣上装'));
      }
    }else{
      const lowerMode=o.lowerWearMode||(/^(dress-)/.test(String(o.dress||''))?'dress':'bottom');
      if(lowerMode==='dress'&&/^dress-/.test(String(o.dress||''))){
        const parts=DRESS_PARTS[o.dress]||DRESS_PARTS['dress-simple'];
        layers.push(img('sc-avatar-layer sc-avatar-bottom',bottomSvg(parts[1],o.bottomColor),'连衣裙裙摆'));
        const bodice=garmentAsset('top',parts[0]);
        layers.push(bodice?img('sc-avatar-layer sc-avatar-top sc-avatar-raster-garment',bodice,'连衣裙上身',tintStyle(o.topColor)):img('sc-avatar-layer sc-avatar-top',topSvg(parts[0],o.topColor),'连衣裙上身'));
      }else{
        if(o.bottom)layers.push(img('sc-avatar-layer sc-avatar-bottom',bottomSvg(o.bottom,o.bottomColor),'下装'));
        if(o.top){const asset=garmentAsset('top',o.top);layers.push(asset?img('sc-avatar-layer sc-avatar-top sc-avatar-raster-garment',asset,'像素素材上衣',tintStyle(o.topColor)):img('sc-avatar-layer sc-avatar-top',topSvg(o.top,o.topColor),'上衣'));}
      }
      if(o.outer&&o.outer!=='outer-none'){const asset=garmentAsset('outer',o.outer);layers.push(asset?img('sc-avatar-layer sc-avatar-outer sc-avatar-raster-garment',asset,'像素素材外套',tintStyle(o.outerColor)):img('sc-avatar-layer sc-avatar-outer',outerSvg(o.outer,o.outerColor),'外套'));}
    }
    if(o.shoes)layers.push(img('sc-avatar-layer sc-avatar-shoes',shoeSvg(o.shoes,o.shoeColor),'鞋子'));
    // Draw the fringe and side locks over the face/shoulder plane, matching the rear silhouette.
    layers.push(img('sc-avatar-layer sc-avatar-hair-front',hairFront,'发型前层'));
    const accessories=Array.isArray(o.accessoryLayers)&&o.accessoryLayers.length?o.accessoryLayers:[o.accessory];
    accessories.filter(x=>x&&x!=='acc-none').forEach(item=>layers.push(img('sc-avatar-layer sc-avatar-accessory',accessorySvg(item,o.accessoryColor),item)));
    const tilt=(action==='walk'||action==='run')?(frame%2===0?'-0.5deg':'0.5deg'):'0deg';
    const shape=o.bodyShape||'balanced',bodyScale=shape==='masculine'?.94:shape==='feminine'?1.02:.98;
    const alt=esc(r?.name||'SPACE CITY 居民');
    return `<span class="sc-character-art sc-character-facing-${esc(r?.motion?.facing||'down')}" role="img" aria-label="${alt}" style="--sc-doll-tilt:${tilt};--sc-body-scale:${bodyScale}">${layers.join('')}</span>`;
  }
  function render(r,frame=0){
    const action=String(r?.motion?.action||r?.pose||'idle');
    const safeAction=/^(idle|walk|run|wave|hug|sit|read|dance|sleep|work|eat|talk|shop)$/.test(action)?action:'idle';
    return `<span class="sc-pixel-animated sc-motion-${safeAction}">${makeFrame(r,frame)}</span>`;
  }
  function thumbnail(r,slot,item,color){
    const copy=JSON.parse(JSON.stringify(r||{}));copy.outfit={...(copy.outfit||{})};
    const colorKey={hair:'hairColor',top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor'}[slot];
    if(colorKey&&color)copy.outfit[colorKey]=color;
    if(slot==='sleep'){
      copy.outfit={...(copy.wardrobe?.sleepOutfit||copy.outfit),isSleeping:true};copy.outfit.sleepwear=item;
    }else if(slot==='dress'){
      copy.outfit.dress=item;copy.outfit.top='';copy.outfit.lowerWearMode='dress';
    }else if(slot==='top'){
      copy.outfit.top=item;copy.outfit.dress='';copy.outfit.lowerWearMode='bottom';
    }else if(slot==='bottom'){
      copy.outfit.bottom=item;copy.outfit.dress='';copy.outfit.lowerWearMode='bottom';
    }else if(slot==='accessory'){
      copy.outfit.accessoryLayers=item==='acc-none'?[]:[...new Set([...(copy.outfit.accessoryLayers||[]),item])];copy.outfit.accessory='acc-none';
    }else copy.outfit[slot]=item;
    copy.motion={...(copy.motion||{}),action:'idle',facing:'down'};copy.pose='idle';
    return `<span class="sc-cloth-model-preview">${render(copy,0)}</span>`;
  }
  window.LRSpaceCityAvatarArt={version:1,render,renderFrame:(r,f=0)=>makeFrame(r,f),thumbnail,clearCache:()=>cache.clear()};
})();
