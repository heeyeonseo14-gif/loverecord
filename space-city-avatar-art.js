/* LOVE RECORD · SPACE CITY CHARACTER CREATOR V8
 * Parametric 2D character creator. All character art is inline vector SVG paths:
 * no avatar PNG sprites, no canvas-to-PNG, and no primitive-shape clothing patches.
 * Garments are bespoke organic Bézier-path illustrations fitted to each body profile.
 */
(()=>{
  'use strict';
  if(window.LRSpaceCityAvatarArt?.version===8)return;

  const SVG_NS='http://www.w3.org/2000/svg';
  const cache=new Map();
  const faceCache=new Map();
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,Number(n)||0));
  const safeColor=(v,fallback='#c8a7cb')=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v):fallback;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const shade=(hex,amount)=>{
    const n=parseInt(safeColor(hex).slice(1),16),a=[(n>>16)&255,(n>>8)&255,n&255].map(v=>clamp(v+amount,0,255));
    return '#'+a.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
  };
  const ageStage=age=>{const n=Number(age)||24;return n<=12?'child':n<=19?'teen':n<=34?'young':n<60?'adult':'elder'};
  function isMale(r){const g=String(r?.gender||'').trim();return /男/.test(g)||/^(male|man|boy|masculine|m)$/i.test(g)||(!g&&r?.outfit?.bodyShape==='masculine')}
  function bodyArchetype(r){const stage=ageStage(r?.age);return stage+'-'+(isMale(r)?'male':'female')}

  function profileFor(r){
    const stage=ageStage(r?.age),male=isMale(r),o=r?.outfit||{};
    const table={
      'young-female':{headTop:25,headBottom:192,headW:65,shoulder:164,chest:150,waist:104,hip:170,arm:20,thigh:42,calf:26,topY:230,hipY:525,crotchY:580,kneeY:790,ankleY:1003,footY:1048,headScale:1},
      'young-male':{headTop:25,headBottom:192,headW:66,shoulder:194,chest:184,waist:150,hip:174,arm:25,thigh:43,calf:28,topY:230,hipY:525,crotchY:580,kneeY:790,ankleY:1003,footY:1048,headScale:1},
      'adult-female':{headTop:24,headBottom:192,headW:65,shoulder:166,chest:154,waist:112,hip:174,arm:21,thigh:44,calf:27,topY:232,hipY:535,crotchY:588,kneeY:800,ankleY:1005,footY:1048,headScale:1},
      'adult-male':{headTop:24,headBottom:192,headW:66,shoulder:198,chest:188,waist:158,hip:180,arm:26,thigh:45,calf:29,topY:232,hipY:535,crotchY:588,kneeY:800,ankleY:1005,footY:1048,headScale:1},
      'teen-female':{headTop:42,headBottom:204,headW:69,shoulder:150,chest:138,waist:110,hip:156,arm:18,thigh:38,calf:24,topY:244,hipY:535,crotchY:580,kneeY:790,ankleY:990,footY:1035,headScale:1.04},
      'teen-male':{headTop:42,headBottom:204,headW:70,shoulder:172,chest:164,waist:140,hip:160,arm:21,thigh:40,calf:25,topY:244,hipY:535,crotchY:580,kneeY:790,ankleY:990,footY:1035,headScale:1.04},
      'child-female':{headTop:75,headBottom:260,headW:82,shoulder:132,chest:126,waist:122,hip:138,arm:17,thigh:39,calf:25,topY:292,hipY:585,crotchY:620,kneeY:790,ankleY:955,footY:1000,headScale:1.12},
      'child-male':{headTop:75,headBottom:260,headW:83,shoulder:140,chest:134,waist:130,hip:142,arm:18,thigh:40,calf:25,topY:292,hipY:585,crotchY:620,kneeY:790,ankleY:955,footY:1000,headScale:1.12},
      'elder-female':{headTop:28,headBottom:198,headW:67,shoulder:160,chest:154,waist:132,hip:174,arm:22,thigh:45,calf:28,topY:238,hipY:550,crotchY:600,kneeY:808,ankleY:995,footY:1038,headScale:1.01},
      'elder-male':{headTop:28,headBottom:198,headW:68,shoulder:190,chest:184,waist:166,hip:178,arm:25,thigh:46,calf:29,topY:238,hipY:550,crotchY:600,kneeY:808,ankleY:995,footY:1038,headScale:1.01}
    };
    const p={...(table[bodyArchetype(r)]||table['adult-female'])};
    const shape=String(o.bodyShape||'balanced');
    const shapeAdjust=shape==='slim'?.91:shape==='full'?1.12:shape==='feminine'?1.035:shape==='masculine'?1.055:1;
    const width=clamp(o.bodyWidth||1,.78,1.26);
    p.shoulder*=width*(male?(shape==='feminine'?.94:shapeAdjust):shapeAdjust)*clamp(o.shoulderWidth??1,.78,1.24);
    p.chest*=width*shapeAdjust*clamp(o.chestWidth??1,.78,1.24);
    p.waist*=width*(shape==='full'?1.12:shape==='slim'?.9:1)*clamp(o.waistWidth??1,.78,1.28);
    p.hip*=width*(shape==='masculine'?.98:shape==='full'?1.12:1)*clamp(o.hipWidth??1,.78,1.28);
    p.arm*=Math.sqrt(width)*clamp(o.armWidth??1,.78,1.28);p.thigh*=width*clamp(o.thighWidth??1,.78,1.28);p.calf*=Math.sqrt(width)*clamp(o.thighWidth??1,.82,1.2);
    const legLength=clamp(o.legLength??1,.86,1.16);
    p.kneeY=p.hipY+(p.kneeY-p.hipY)*legLength;
    p.ankleY=p.hipY+(p.ankleY-p.hipY)*legLength;
    p.footY=p.hipY+(p.footY-p.hipY)*legLength;
    p.height=clamp(o.bodyHeight||1,.88,1.14);
    p.faceWidth=clamp(o.faceWidth||1,.82,1.2);
    p.jawWidth=clamp(o.jawWidth||1,.82,1.2);
    p.cheekFullness=clamp(o.cheekFullness||1,.75,1.3);
    p.chinLength=clamp(o.chinLength||1,.8,1.25);
    p.male=male;p.stage=stage;
    return p;
  }

  function svgDefs(prefix,base,skin=false){
    const light=shade(base,skin?30:34),dark=shade(base,skin?-38:-48),deep=shade(base,skin?-62:-68);
    return `<defs>
      <linearGradient id="${prefix}-main" x1="0" y1="0" x2=".95" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".36" stop-color="${base}"/><stop offset=".78" stop-color="${shade(base,-15)}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="${prefix}-soft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="${prefix}-shadow" x1="0" y1="0" x2="1" y2="0"><stop stop-color="${dark}" stop-opacity=".75"/><stop offset=".3" stop-color="${base}" stop-opacity=".08"/><stop offset=".72" stop-color="${base}" stop-opacity=".02"/><stop offset="1" stop-color="${dark}" stop-opacity=".55"/></linearGradient>
      <linearGradient id="${prefix}-shine" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fffdf8" stop-opacity=".82"/><stop offset="1" stop-color="#fffdf8" stop-opacity="0"/></linearGradient>
      <pattern id="${prefix}-weave" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M2 1 C5 5 2 10 5 16 M11 0 C14 5 11 10 14 17" fill="none" stroke="${light}" stroke-opacity=".42" stroke-width="2"/><path d="M7 0 C9 5 7 11 9 18" fill="none" stroke="${dark}" stroke-opacity=".18" stroke-width="1.4"/></pattern>
      <linearGradient id="body-skin" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${light}"/><stop offset=".42" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="cloth-main" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="${light}"/><stop offset=".38" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="shoe-main" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="${light}"/><stop offset=".48" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="acc-main" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="${light}"/><stop offset=".48" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <pattern id="cloth-weave" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M2 1 C5 5 2 10 5 16 M11 0 C14 5 11 10 14 17" fill="none" stroke="${light}" stroke-opacity=".34" stroke-width="2"/><path d="M7 0 C9 5 7 11 9 18" fill="none" stroke="${dark}" stroke-opacity=".2" stroke-width="1.4"/></pattern>
      <pattern id="shoe-weave" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M1 2 Q8 7 16 2 M1 10 Q8 15 16 10" fill="none" stroke="${light}" stroke-opacity=".4" stroke-width="2"/></pattern>
      <pattern id="acc-weave" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M2 2 Q8 7 15 2 M2 10 Q8 15 15 10" fill="none" stroke="${light}" stroke-opacity=".4" stroke-width="2"/></pattern>
      <filter id="${prefix}-softShadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="3"/></filter>
    </defs>`;
  }
  function svgUri(key,inner,base='#c7a9c9',skin=false){
    if(cache.has(key))return cache.get(key);
    const prefix='lr-'+key.replace(/[^a-z0-9]/gi,'').slice(0,18)+'-'+cache.size;
    const defs=svgDefs(prefix,base,skin).replaceAll('IDPREFIX',prefix);
    const content=`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="1080" viewBox="0 0 420 1080" role="img" shape-rendering="geometricPrecision">${defs}${inner}</svg>`;
    const uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(content);
    if(cache.size>650)cache.delete(cache.keys().next().value);
    cache.set(key,uri);return uri;
  }
  const img=(klass,src,alt='',style='')=>`<img class="${klass}" src="${src}" alt="${esc(alt)}" ${style?`style="${style}"`:''} draggable="false" decoding="async">`;

  function bodySvg(r){
    const p=profileFor(r),o=r?.outfit||{},skin=safeColor(o.skin,'#edc5a8'),deep=shade(skin,-36),light=shade(skin,26),outline='#725d62';
    const cx=210,sh=p.shoulder,wa=p.waist,hip=p.hip,top=p.topY,hipY=p.hipY,knee=p.kneeY,ankle=p.ankleY,foot=p.footY;
    const armHalf=p.arm,headW=p.headW*p.faceWidth,cheekW=headW*p.cheekFullness,jawW=headW*(o.faceShape==='round'?1.02:o.faceShape==='soft-square'?1.06:.9)*p.jawWidth;
    const headTop=p.headTop,headBottom=p.headBottom,chinY=headBottom+6*p.chinLength;
    const facePath=`M ${cx} ${headTop} C ${cx-headW*.52} ${headTop-5} ${cx-headW*.95} ${headTop+headW*.14} ${cx-cheekW*.93} ${headTop+headW*.53} C ${cx-headW*.91} ${headTop+headW*.85} ${cx-jawW*.76} ${headBottom-6} ${cx} ${chinY} C ${cx+jawW*.76} ${headBottom-6} ${cx+headW*.91} ${headTop+headW*.85} ${cx+cheekW*.93} ${headTop+headW*.53} C ${cx+headW*.95} ${headTop+headW*.14} ${cx+headW*.52} ${headTop-5} ${cx} ${headTop}Z`;
    const neckTop=headBottom-3,neckBottom=top+16,neckW=p.stage==='child'?34:40;
    const armLeft=`M ${cx-sh/2+16} ${top+8} C ${cx-sh/2-4} ${top+8} ${cx-sh/2-24} ${top+42} ${cx-sh/2-29} ${top+92} L ${cx-sh/2-40} ${top+188} C ${cx-sh/2-44} ${top+219} ${cx-sh/2-37} ${top+247} ${cx-sh/2-25} ${top+260} C ${cx-sh/2-14} ${top+267} ${cx-sh/2-6} ${top+253} ${cx-sh/2-9} ${top+235} L ${cx-sh/2+3} ${top+165} C ${cx-sh/2+11} ${top+119} ${cx-sh/2+34} ${top+69} ${cx-sh/2+48} ${top+35}Z`;
    const handLeft=`M ${cx-sh/2-25} ${top+250} C ${cx-sh/2-37} ${top+254} ${cx-sh/2-44} ${top+267} ${cx-sh/2-40} ${top+282} L ${cx-sh/2-31} ${top+305} C ${cx-sh/2-27} ${top+313} ${cx-sh/2-20} ${top+311} ${cx-sh/2-20} ${top+302} L ${cx-sh/2-23} ${top+285} L ${cx-sh/2-14} ${top+303} C ${cx-sh/2-10} ${top+310} ${cx-sh/2-3} ${top+307} ${cx-sh/2-5} ${top+297} L ${cx-sh/2-12} ${top+276} C ${cx-sh/2-4} ${top+286} ${cx-sh/2+2} ${top+279} ${cx-sh/2-5} ${top+269} L ${cx-sh/2-17} ${top+254}Z`;
    // Two independent leg contours. The previous mirrored single-leg path placed both calves
    // on almost the same centerline, which caused the legs, trousers and shoes to overlap.
    const legGap=clamp(hip*.21,28,40);
    const legPath=(side)=>{const x=cx+side*legGap,th=p.thigh*.48,ca=p.calf*.52;
      return `M ${x-th} ${hipY-18} C ${x-th-3} ${hipY+35} ${x-th+2} ${knee-58} ${x-th+4} ${knee-18} C ${x-ca-4} ${knee+13} ${x-ca-4} ${ankle-34} ${x-ca-4} ${ankle+2} Q ${x} ${ankle+14} ${x+ca+4} ${ankle+2} C ${x+ca+4} ${ankle-34} ${x+ca+4} ${knee+13} ${x+th-4} ${knee-18} C ${x+th-2} ${knee-58} ${x+th+3} ${hipY+35} ${x+th} ${hipY-18}Z`;};
    const legLeft=legPath(-1),legRight=legPath(1);
    const footPath=(side)=>{const x=cx+side*legGap,w=clamp(p.calf*.72,17,24);
      return `M ${x-w*.72} ${ankle-1} C ${x-w*.9} ${ankle+15} ${x-w*1.18} ${foot-10} ${x-w*1.05} ${foot+1} C ${x-w*.96} ${foot+12} ${x-w*.48} ${foot+15} ${x+2} ${foot+11} C ${x+w*.55} ${foot+16} ${x+w*1.02} ${foot+10} ${x+w*1.05} ${foot+1} C ${x+w*1.12} ${foot-10} ${x+w*.82} ${ankle+15} ${x+w*.72} ${ankle-1}Z`;};
    const footLeft=footPath(-1),footRight=footPath(1);
    const torso=`M ${cx-sh/2} ${top+10} C ${cx-sh/2-10} ${top+22} ${cx-p.chest/2-5} ${top+52} ${cx-p.chest/2+1} ${top+105} C ${cx-p.chest/2+6} ${top+143} ${cx-wa/2-6} ${top+176} ${cx-wa/2} ${hipY-34} C ${cx-wa/2-3} ${hipY+3} ${cx-hip/2+4} ${hipY+4} ${cx-hip/2+8} ${hipY-14} C ${cx-hip/2+18} ${hipY-27} ${cx-18} ${hipY-35} ${cx} ${hipY-34} C ${cx+18} ${hipY-35} ${cx+hip/2-18} ${hipY-27} ${cx+hip/2-8} ${hipY-14} C ${cx+hip/2-4} ${hipY+4} ${cx+wa/2+3} ${hipY+3} ${cx+wa/2} ${hipY-34} C ${cx+wa/2+6} ${top+176} ${cx+p.chest/2-6} ${top+143} ${cx+p.chest/2-1} ${top+105} C ${cx+p.chest/2+5} ${top+52} ${cx+sh/2+10} ${top+22} ${cx+sh/2} ${top+10} C ${cx+sh/2-25} ${top-3} ${cx+28} ${top-5} ${cx} ${top-5} C ${cx-28} ${top-5} ${cx-sh/2+25} ${top-3} ${cx-sh/2} ${top+10}Z`;
    const elderly=p.stage==='elder';
    const child=p.stage==='child';
    const bodyArt=`
      <g stroke="${outline}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
        <path d="${legLeft}" fill="url(#body-skin)"/><path d="${legRight}" fill="url(#body-skin)"/>
        <path d="${legLeft}" fill="none" stroke="${light}" stroke-opacity=".42" stroke-width="6" transform="translate(5 0)"/>
        <path d="${legRight}" fill="none" stroke="${light}" stroke-opacity=".42" stroke-width="6" transform="translate(5 0)"/>
        <path d="${footLeft}" fill="url(#body-skin)" stroke="${shade(skin,-22)}" stroke-width="3"/><path d="${footRight}" fill="url(#body-skin)" stroke="${shade(skin,-22)}" stroke-width="3"/>
        <path d="${armLeft}" fill="url(#body-skin)"/><path d="${armLeft}" fill="none" stroke="${light}" stroke-opacity=".52" stroke-width="7" transform="translate(5 0)"/>
        <path d="${armLeft}" fill="url(#body-skin)" transform="translate(420 0) scale(-1 1)"/>
        <path d="${torso}" fill="url(#body-skin)" stroke="${shade(skin,-22)}" stroke-opacity=".62"/>
        <path d="M ${cx-hip/2+10} ${hipY-38} C ${cx-hip/2+15} ${hipY+8} ${cx-42} ${hipY+42} ${cx} ${hipY+43} C ${cx+42} ${hipY+42} ${cx+hip/2-15} ${hipY+8} ${cx+hip/2-10} ${hipY-38} Q ${cx} ${hipY-12} ${cx-hip/2+10} ${hipY-38}Z" fill="url(#body-skin)" stroke="${shade(skin,-25)}" stroke-width="3"/>
        <path d="M ${cx- neckW/2} ${neckTop} C ${cx-neckW/2+4} ${neckBottom-24} ${cx-neckW/2+1} ${neckBottom-5} ${cx-25} ${neckBottom} L ${cx+25} ${neckBottom} C ${cx+neckW/2-1} ${neckBottom-5} ${cx+neckW/2-4} ${neckBottom-24} ${cx+neckW/2} ${neckTop}Z" fill="url(#body-skin)"/>
        <path d="${facePath}" fill="url(#body-skin)" stroke-width="5"/>
        <path d="M ${cx-cheekW*.93} ${headTop+headW*.45} C ${cx-headW*1.12} ${headTop+headW*.38} ${cx-headW*1.14} ${headTop+headW*.62} ${cx-headW*.9} ${headTop+headW*.68} M ${cx+cheekW*.93} ${headTop+headW*.45} C ${cx+headW*1.12} ${headTop+headW*.38} ${cx+headW*1.14} ${headTop+headW*.62} ${cx+headW*.9} ${headTop+headW*.68}" fill="none" stroke="${shade(skin,-20)}" stroke-width="5"/>
        <path d="M ${cx-21} ${neckBottom-16} Q ${cx} ${neckBottom-7} ${cx+21} ${neckBottom-16}" fill="none" stroke="${shade(skin,-26)}" stroke-opacity=".42" stroke-width="3"/>
        <path d="M ${cx-hip/2+16} ${hipY-4} C ${cx-hip/2+25} ${hipY+17} ${cx-22} ${hipY+27} ${cx} ${hipY+25} C ${cx+22} ${hipY+27} ${cx+hip/2-25} ${hipY+17} ${cx+hip/2-16} ${hipY-4}" fill="none" stroke="${shade(skin,-20)}" stroke-opacity=".32" stroke-width="3"/>
        <path d="M ${cx-8} ${knee+3} Q ${cx-p.thigh/2+9} ${knee+12} ${cx-p.calf/2+13} ${knee+26} M ${cx+8} ${knee+3} Q ${cx+p.thigh/2-9} ${knee+12} ${cx+p.calf/2-13} ${knee+26}" fill="none" stroke="${shade(skin,-25)}" stroke-opacity=".3" stroke-width="3"/>
        <path d="M ${cx-sh/2-25} ${top+250} C ${cx-sh/2-40} ${top+254} ${cx-sh/2-43} ${top+273} ${cx-sh/2-34} ${top+290} M ${cx+sh/2+25} ${top+250} C ${cx+sh/2+40} ${top+254} ${cx+sh/2+43} ${top+273} ${cx+sh/2+34} ${top+290}" fill="none" stroke="${shade(skin,-20)}" stroke-opacity=".3" stroke-width="2"/>
        <path d="M ${cx-sh/2-25} ${top+250} C ${cx-sh/2-37} ${top+254} ${cx-sh/2-44} ${top+267} ${cx-sh/2-40} ${top+282} L ${cx-sh/2-31} ${top+305} C ${cx-sh/2-27} ${top+313} ${cx-sh/2-20} ${top+311} ${cx-sh/2-20} ${top+302} L ${cx-sh/2-23} ${top+285} L ${cx-sh/2-14} ${top+303} C ${cx-sh/2-10} ${top+310} ${cx-sh/2-3} ${top+307} ${cx-sh/2-5} ${top+297} L ${cx-sh/2-12} ${top+276} C ${cx-sh/2-4} ${top+286} ${cx-sh/2+2} ${top+279} ${cx-sh/2-5} ${top+269} L ${cx-sh/2-17} ${top+254}Z" fill="url(#body-skin)"/>
        <path d="M ${cx+sh/2+25} ${top+250} C ${cx+sh/2+37} ${top+254} ${cx+sh/2+44} ${top+267} ${cx+sh/2+40} ${top+282} L ${cx+sh/2+31} ${top+305} C ${cx+sh/2+27} ${top+313} ${cx+sh/2+20} ${top+311} ${cx+sh/2+20} ${top+302} L ${cx+sh/2+23} ${top+285} L ${cx+sh/2+14} ${top+303} C ${cx+sh/2+10} ${top+310} ${cx+sh/2+3} ${top+307} ${cx+sh/2+5} ${top+297} L ${cx+sh/2+12} ${top+276} C ${cx+sh/2+4} ${top+286} ${cx+sh/2-2} ${top+279} ${cx+sh/2+5} ${top+269} L ${cx+sh/2+17} ${top+254}Z" fill="url(#body-skin)"/>
      </g>
      <path d="M ${cx-p.chest/2+18} ${top+79} Q ${cx} ${top+96} ${cx+p.chest/2-18} ${top+79} M ${cx-p.waist/2+8} ${top+168} Q ${cx} ${top+185} ${cx+p.waist/2-8} ${top+168}" fill="none" stroke="${light}" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>
      ${elderly?`<path d="M ${cx-48} ${headTop+headW*.72} Q ${cx-38} ${headBottom-8} ${cx-20} ${headBottom-4} M ${cx+48} ${headTop+headW*.72} Q ${cx+38} ${headBottom-8} ${cx+20} ${headBottom-4}" fill="none" stroke="#b58c80" stroke-opacity=".45" stroke-width="3"/>`:''}
      ${child?`<path d="M ${cx-34} ${top+70} Q ${cx} ${top+90} ${cx+34} ${top+70}" fill="none" stroke="${light}" stroke-opacity=".42" stroke-width="5"/>`:''}
      <path d="M ${cx-17} ${foot-12} Q ${cx-5} ${foot-5} ${cx+3} ${foot-11} M ${cx-2} ${foot-13} Q ${cx+11} ${foot-5} ${cx+20} ${foot-12}" fill="none" stroke="${shade(skin,-18)}" stroke-opacity=".45" stroke-width="3"/>
    `;
    return svgUri('body:'+bodyArchetype(r)+':'+skin+':'+JSON.stringify(p),bodyArt,skin,true);
  }

  function faceArt(r){
    const o=r?.outfit||{},p=profileFor(r),expr=String(r?.expression||'neutral'),eye=safeColor(o.eyeColor,'#51404d'),skin=safeColor(o.skin,'#edc5a8');
    const key=[expr,o.faceShape,o.eyeShape,o.browShape,eye,o.eyeSize,o.eyeSpacing,o.noseStyle,o.mouthStyle,o.faceWidth,o.jawWidth,o.cheekFullness,o.chinLength,p.stage,p.headTop,p.headBottom,p.headW].join('|');
    if(faceCache.has(key))return faceCache.get(key);
    const scale=clamp(o.eyeSize||1,.7,1.35),spacing=clamp(o.eyeSpacing||1,.75,1.3),eyeY=p.headTop+(p.headBottom-p.headTop)*.48;
    const dx=42*spacing*(p.stage==='child'?1.02:1),ew=24*scale*(p.stage==='child'?1.05:1),eh=13*scale;
    const browY=eyeY-25,iris=shade(eye,18),irisDark=shade(eye,-35),lash='#55444d';
    const closed=['happy','laugh','sleepy'].includes(expr),wink=expr==='wink',sad=['sad','cry'].includes(expr),angry=expr==='angry',surprised=expr==='surprised';
    const eyes=[-1,1].map(side=>{
      const x=210+side*dx,isClosed=closed||(wink&&side===1),slant=angry?4:sad?-2:0;
      const browPeak=browY-((o.browShape||'soft')==='arched'?12:(o.browShape||'soft')==='straight'?1:7)+(angry?7:sad?-3:0);
      const brow=`<path d="M ${x-ew*.66} ${browY+slant} Q ${x} ${browPeak} ${x+ew*.66} ${browY+slant+1}" fill="none" stroke="${lash}" stroke-width="${o.browShape==='straight'?4:5}" stroke-linecap="round"/><path d="M ${x-ew*.38} ${browY-3} Q ${x} ${browY-7} ${x+ew*.32} ${browY-4}" fill="none" stroke="#fff0e8" stroke-opacity=".55" stroke-width="2"/>`;
      if(isClosed){return brow+`<path d="M ${x-ew*.58} ${eyeY+4} Q ${x} ${eyeY+(expr==='laugh'?11:8)} ${x+ew*.58} ${eyeY+3}" fill="none" stroke="${lash}" stroke-width="5" stroke-linecap="round"/><path d="M ${x-ew*.35} ${eyeY+8} Q ${x} ${eyeY+11} ${x+ew*.3} ${eyeY+7}" fill="none" stroke="#9e727b" stroke-width="2"/>`}
      const shape=o.eyeShape||'almond';
      let upper=`M ${x-ew/2} ${eyeY} Q ${x-ew*.14} ${eyeY-eh*.78} ${x+ew/2} ${eyeY}`;
      let lower=`M ${x-ew/2} ${eyeY} Q ${x} ${eyeY+eh*.92} ${x+ew/2} ${eyeY}`;
      if(shape==='round'){upper=`M ${x-ew/2} ${eyeY} Q ${x-ew*.42} ${eyeY-eh*1.25} ${x} ${eyeY-eh*.9} Q ${x+ew*.42} ${eyeY-eh*1.25} ${x+ew/2} ${eyeY}`;lower=`M ${x-ew/2} ${eyeY} Q ${x} ${eyeY+eh*1.25} ${x+ew/2} ${eyeY}`}
      if(shape==='narrow'){upper=`M ${x-ew/2} ${eyeY} Q ${x} ${eyeY-eh*.4} ${x+ew/2} ${eyeY}`;lower=`M ${x-ew/2} ${eyeY} Q ${x} ${eyeY+eh*.55} ${x+ew/2} ${eyeY}`}
      if(shape==='down'){upper=`M ${x-ew/2} ${eyeY-2} Q ${x-ew*.12} ${eyeY-eh*.9} ${x+ew/2} ${eyeY+3}`;lower=`M ${x-ew/2} ${eyeY-2} Q ${x} ${eyeY+eh*1.05} ${x+ew/2} ${eyeY+3}`}
      const pupilW=shape==='round'?12:10;
      const eyeFill=`<path d="${upper} ${lower.replace(/^M/, 'L')}Z" fill="#fff7f1" stroke="${lash}" stroke-width="3.6" stroke-linejoin="round"/><path d="M ${x-pupilW/2} ${eyeY-5} C ${x-pupilW/2-1} ${eyeY+1} ${x-pupilW/2+1} ${eyeY+eh*.8} ${x} ${eyeY+eh*.85} C ${x+pupilW/2-1} ${eyeY+eh*.75} ${x+pupilW/2+1} ${eyeY+1} ${x+pupilW/2} ${eyeY-5}Z" fill="${iris}"/><path d="M ${x-pupilW/2+2} ${eyeY+1} Q ${x} ${eyeY-3} ${x+pupilW/2-2} ${eyeY+1} Q ${x+1} ${eyeY+eh*.54} ${x-pupilW/2+2} ${eyeY+1}Z" fill="${irisDark}" opacity=".7"/><path d="M ${x-3} ${eyeY-2} Q ${x+2} ${eyeY-5} ${x+4} ${eyeY+1} Q ${x+1} ${eyeY+3} ${x-3} ${eyeY-2}Z" fill="#fffdf8"/><path d="M ${x-ew/2-2} ${eyeY-1} Q ${x-ew*.12} ${eyeY-eh*.95} ${x+ew/2+1} ${eyeY+1}" fill="none" stroke="${lash}" stroke-width="4" stroke-linecap="round"/>`;
      return brow+eyeFill;
    }).join('');
    const noseX=210,noseY=eyeY+39;
    const nose=o.noseStyle==='straight'?`<path d="M ${noseX} ${noseY-9} Q ${noseX-4} ${noseY+3} ${noseX-5} ${noseY+7} Q ${noseX} ${noseY+11} ${noseX+7} ${noseY+7}" fill="none" stroke="${shade(skin,-40)}" stroke-opacity=".72" stroke-width="3" stroke-linecap="round"/>`:o.noseStyle==='tiny'?`<path d="M ${noseX-3} ${noseY+5} Q ${noseX} ${noseY+8} ${noseX+4} ${noseY+5}" fill="none" stroke="${shade(skin,-38)}" stroke-width="3" stroke-linecap="round"/>`:`<path d="M ${noseX-2} ${noseY-4} Q ${noseX-5} ${noseY+4} ${noseX-2} ${noseY+7} M ${noseX-2} ${noseY+7} Q ${noseX+2} ${noseY+9} ${noseX+5} ${noseY+6}" fill="none" stroke="${shade(skin,-38)}" stroke-opacity=".7" stroke-width="2.8" stroke-linecap="round"/>`;
    const mouthY=noseY+26,mouthW=(o.mouthStyle==='full'?18:o.mouthStyle==='soft'?16:13)*clamp(o.mouthWidth||1,.75,1.3);
    let mouth=`<path d="M ${210-mouthW/2} ${mouthY} Q 210 ${mouthY+4} ${210+mouthW/2} ${mouthY}" fill="none" stroke="#8d5965" stroke-width="4" stroke-linecap="round"/><path d="M 210 ${mouthY+3} Q 210 ${mouthY+7} 210 ${mouthY+7}" fill="none" stroke="#d7969b" stroke-width="3"/>`;
    if(expr==='happy'||expr==='laugh')mouth=`<path d="M ${210-mouthW/2} ${mouthY-2} Q 210 ${mouthY+18} ${210+mouthW/2} ${mouthY-2} Q 210 ${mouthY+3} ${210-mouthW/2} ${mouthY-2}Z" fill="#9b5664" stroke="#754b57" stroke-width="2"/><path d="M 210 ${mouthY+1} Q 210 ${mouthY+7} 210 ${mouthY+7}" stroke="#f4c3bf" stroke-width="3"/>`;
    if(expr==='sad'||expr==='cry')mouth=`<path d="M ${210-mouthW/2} ${mouthY+4} Q 210 ${mouthY-6} ${210+mouthW/2} ${mouthY+4}" fill="none" stroke="#875562" stroke-width="4" stroke-linecap="round"/>`;
    if(expr==='angry')mouth=`<path d="M ${210-mouthW/2} ${mouthY+3} Q 210 ${mouthY-2} ${210+mouthW/2} ${mouthY+3}" fill="none" stroke="#79505a" stroke-width="4" stroke-linecap="round"/>`;
    if(expr==='surprised')mouth=`<path d="M 201 ${mouthY-2} C 203 ${mouthY-9} 217 ${mouthY-9} 219 ${mouthY-2} C 219 ${mouthY+13} 201 ${mouthY+13} 201 ${mouthY-2}Z" fill="#985b68" stroke="#754b57" stroke-width="2.6"/>`;
    if(expr==='shy')mouth=`<path d="M 204 ${mouthY+1} Q 210 ${mouthY+4} 216 ${mouthY+1}" fill="none" stroke="#9a6770" stroke-width="3.5" stroke-linecap="round"/>`;
    const cheekTone='#e89b9d';
    const blush=['happy','laugh','shy','cry'].includes(expr)?`<path d="M ${210-dx-18} ${eyeY+24} Q ${210-dx} ${eyeY+18} ${210-dx+18} ${eyeY+25} Q ${210-dx+10} ${eyeY+35} ${210-dx-12} ${eyeY+32}Z M ${210+dx-18} ${eyeY+25} Q ${210+dx} ${eyeY+18} ${210+dx+18} ${eyeY+24} Q ${210+dx+12} ${eyeY+34} ${210+dx-10} ${eyeY+32}Z" fill="${cheekTone}" opacity="${expr==='shy'?.48:.28}"/>`:'';
    const tears=expr==='cry'?`<path d="M ${210-dx+11} ${eyeY+10} C ${210-dx+22} ${eyeY+26} ${210-dx+20} ${eyeY+38} ${210-dx+13} ${eyeY+43} C ${210-dx+5} ${eyeY+38} ${210-dx+4} ${eyeY+25} ${210-dx+11} ${eyeY+10}Z M ${210+dx-11} ${eyeY+10} C ${210+dx-2} ${eyeY+28} ${210+dx-3} ${eyeY+38} ${210+dx-12} ${eyeY+43} C ${210+dx-21} ${eyeY+35} ${210+dx-20} ${eyeY+24} ${210+dx-11} ${eyeY+10}Z" fill="#91c5df" stroke="#e3f6fc" stroke-width="2"/>`:'';
    const elder=p.stage==='elder'?`<path d="M ${210-dx-20} ${eyeY+19} Q ${210-dx} ${eyeY+25} ${210-dx+18} ${eyeY+18} M ${210+dx-18} ${eyeY+18} Q ${210+dx} ${eyeY+25} ${210+dx+20} ${eyeY+19} M 194 ${mouthY+17} Q 210 ${mouthY+22} 226 ${mouthY+17}" fill="none" stroke="#ad817b" stroke-opacity=".52" stroke-width="2.4"/>`:'';
    const inner=`<g>${eyes}${nose}${mouth}${blush}${tears}${elder}</g>`;
    const uri=svgUri('face:'+key,inner,skin,true);
    if(faceCache.size>220)faceCache.delete(faceCache.keys().next().value);faceCache.set(key,uri);return uri;
  }

  function hairSvg(id,color,phase='both',r){
    const h=safeColor(color,'#493d4c'),dark=shade(h,-38),light=shade(h,32),mid=shade(h,12),type=String(id||'hair-wave').replace(/^hair-/,'');
    const p=profileFor(r),sc=p.headScale||1;
    const transform=`translate(210 ${p.headTop+85}) scale(${sc}) translate(-210 -${p.headTop+85})`;
    const long=['long','wave','curl','tie','ponytail','highponytail','lowponytail','twin','halfup','braid','frenchbraid','wolf','mullet','hime','fishtail','longcurl','messy','lowbun'].includes(type);
    let back='';
    if(phase!=='front'){
      if(long){
        back=`<path d="M111 153 C82 101 95 41 158 21 C221 0 291 31 302 91 C310 135 295 171 315 226 C328 265 318 333 299 383 C289 405 269 414 259 394 C276 344 270 300 255 262 C238 218 235 177 237 145 C212 164 178 164 154 144 C148 193 151 257 132 308 C124 332 125 373 139 400 C114 413 91 398 85 369 C75 315 89 257 103 210Z" fill="${dark}" stroke="#493d4c" stroke-width="7" stroke-linejoin="round"/><path d="M115 164 C101 103 126 47 177 29 C142 89 148 136 158 175 C151 248 128 316 115 362 C103 335 108 256 115 164Z" fill="${h}"/><path d="M270 70 C305 127 276 203 289 262 C301 314 294 359 277 386 C277 326 256 277 252 224 C245 165 251 112 270 70Z" fill="${mid}"/><path d="M139 70 C166 37 207 25 239 42 M129 103 C141 81 153 69 168 60 M277 121 C286 162 281 190 286 215 M105 194 Q92 267 116 345 M125 187 Q111 271 132 347 M289 191 Q309 267 286 352 M272 186 Q288 265 270 343" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round" opacity=".82"/>`;
      }else{
        back=`<path d="M111 144 C92 91 103 38 153 19 C211 -3 281 22 300 75 C312 111 299 160 288 185 C274 163 264 150 247 143 C218 159 168 157 145 139 C133 151 126 169 118 187Z" fill="${dark}" stroke="#493d4c" stroke-width="7" stroke-linejoin="round"/><path d="M125 75 C148 25 218 17 260 44 C281 59 287 82 286 105 C257 80 225 73 198 78 C171 83 151 91 125 108Z" fill="${h}"/><path d="M132 57 C163 25 219 25 254 47 M123 129 Q112 169 128 197 M142 118 Q128 163 142 188 M279 119 Q298 154 286 193" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round"/>`;
      }
    }
    let front='';
    if(phase!=='back'){
      front=`<path d="M111 84 C100 48 129 18 176 13 C229 4 286 29 302 73 C309 84 304 92 292 99 C270 84 254 78 236 85 C224 75 212 68 201 68 C185 76 169 85 151 95 C137 86 124 82 111 84Z" fill="${h}" stroke="#493d4c" stroke-width="6" stroke-linejoin="round"/><path d="M145 84 Q163 65 185 70 Q201 72 211 83 Q226 68 245 75 Q262 79 277 91 Q259 89 246 97 Q229 85 214 97 Q198 85 181 98 Q163 86 145 94Z" fill="${h}" stroke="#493d4c" stroke-width="4" stroke-linejoin="round"/><path d="M127 88 C144 52 171 35 199 35 M213 34 C246 37 269 54 285 82 M150 77 Q172 55 194 56 M226 57 Q250 54 270 71 M164 82 Q182 73 195 80 M226 78 Q240 72 254 84 M188 91 Q201 81 212 88 M232 88 Q245 85 256 94" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round"/>`;
      if(['curtain','middle'].includes(type))front+=`<path d="M181 68 Q169 80 158 93 M236 67 Q250 80 263 93" fill="none" stroke="${h}" stroke-width="17" stroke-linecap="round"/><path d="M181 71 Q172 83 162 91 M236 71 Q247 83 259 91" fill="none" stroke="${light}" stroke-width="4" stroke-linecap="round"/>`;
      else if(type==='sidepart')front+=`<path d="M122 90 Q151 38 196 36 Q168 64 158 109 M205 39 Q256 37 286 83 Q260 70 236 96" fill="${h}" stroke="#493d4c" stroke-width="4" stroke-linejoin="round"/>`;
      else front+=`<path d="M126 88 Q143 70 162 73 Q153 92 148 105 M251 74 Q274 76 289 93 Q274 96 264 108" fill="${h}" stroke="#493d4c" stroke-width="4" stroke-linejoin="round"/>`;
      if(type==='hime')front+=`<path d="M117 110 Q105 170 124 236 M287 110 Q301 170 282 236" fill="none" stroke="${h}" stroke-width="14" stroke-linecap="round"/>`;
    }
    if(phase!=='front'){
      if(['ponytail','highponytail'].includes(type))back+=`<path d="M 268 77 C 311 54 338 88 333 148 C 328 213 304 264 286 300 C 303 234 305 185 291 148 C 282 121 269 105 268 77Z" fill="${dark}" stroke="${dark}" stroke-width="5"/><path d="M 291 96 C 320 105 319 165 302 215 C 319 158 314 118 291 96Z" fill="${light}" opacity=".75"/>`;
      if(type==='lowponytail'||type==='lowbun')back+=`<path d="M 267 116 C 309 126 321 165 302 218 C 291 250 278 273 262 286 C 279 230 281 183 267 116Z" fill="${dark}" stroke="${dark}" stroke-width="5"/><path d="M 285 150 Q 303 197 279 245" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round"/>`;
      if(type==='twin')back+=`<path d="M 129 112 C 85 112 72 161 83 215 C 91 258 110 285 128 302 C 116 250 112 199 132 154Z M 291 112 C 335 112 348 161 337 215 C 329 258 310 285 292 302 C 304 250 308 199 288 154Z" fill="${dark}" stroke="${dark}" stroke-width="5"/><path d="M 100 145 Q 88 210 121 265 M 320 145 Q 332 210 299 265" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round"/>`;
      if(['bun','highbun','lowbun'].includes(type))back+=`<path d="M 160 28 C 150 -9 190 -28 223 -20 C 256 -11 263 22 240 47 C 218 66 177 60 160 28Z" fill="${dark}" stroke="${dark}" stroke-width="6"/><path d="M 172 19 C 178 -3 214 -15 236 7" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round"/>`;
      if(['braid','frenchbraid','fishtail'].includes(type))back+=`<path d="M 286 116 C 317 164 299 222 281 258 C 268 282 272 326 294 353 C 306 368 298 391 281 397 C 260 393 252 370 264 347 C 277 322 258 293 260 264 C 262 214 274 160 286 116Z" fill="${dark}" stroke="${dark}" stroke-width="5"/><path d="M 285 144 Q 304 171 282 202 Q 265 228 282 254 Q 300 281 275 309 Q 258 330 282 357 M 280 163 Q 267 184 288 205 M 278 219 Q 299 238 278 260 M 275 276 Q 296 295 275 316" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round"/>`;
      if(['wolf','mullet','shortlayer'].includes(type))back+=`<path d="M 121 145 Q 90 196 112 263 Q 94 300 119 354 Q 133 319 139 286 Q 150 335 166 367 Q 175 312 163 267 M 278 144 Q 310 199 289 262 Q 310 306 286 354 Q 272 320 267 284 Q 254 335 238 366 Q 229 311 241 267" fill="${dark}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>`;
    }
    const inner=`<g transform="${transform}">${back}${front}</g>`;
    return svgUri('hair:'+phase+':'+id+':'+h+':'+bodyArchetype(r)+':'+sc+':'+p.headTop+':'+p.headBottom+':'+p.headW,inner,h,false);
  }

  function clothingSvg(r,slot,item){
    const p=profileFor(r),o=r?.outfit||{},cx=210,top=p.topY,shoulder=p.shoulder,chest=p.chest,waist=p.waist,hip=p.hip,skin=safeColor(o.skin,'#edc5a8');
    const colorKey={top:'topColor',outer:'outerColor',bottom:'bottomColor',dress:'topColor',shoes:'shoeColor'}[slot]||'topColor';
    const base=safeColor(o[colorKey],slot==='shoes'?'#f1e9e5':'#c4a4d3'),dark=shade(base,-48),light=shade(base,50),seam=shade(base,-72),white='#fff9f3';
    const id=String(item||'');
    let art='';
    if(slot==='top'||slot==='outer'){
      const isOuter=slot==='outer';
      const sleeveEnd= id.includes('crop')?top+154 : id.includes('tee')||id.includes('polo')||id.includes('sailor')?top+118 : top+244;
      const puff=id.includes('puff')||id.includes('frill')||id.includes('lace')||id.includes('bardot');
      const sleeveL=`M ${cx-shoulder/2+13} ${top+8} C ${cx-shoulder/2-4} ${top-4} ${cx-shoulder/2-25} ${top+21} ${cx-shoulder/2-30} ${top+58} C ${cx-shoulder/2-34} ${top+88} ${cx-shoulder/2-32} ${sleeveEnd-35} ${cx-shoulder/2-23} ${sleeveEnd} Q ${cx-shoulder/2-6} ${sleeveEnd+10} ${cx-shoulder/2+10} ${sleeveEnd-3} C ${cx-shoulder/2+16} ${sleeveEnd-55} ${cx-shoulder/2+23} ${top+68} ${cx-shoulder/2+35} ${top+40}Z`;
      const body=`M ${cx-shoulder/2+9} ${top+8} C ${cx-chest/2-4} ${top-4} ${cx-chest/2-3} ${top+52} ${cx-chest/2+4} ${top+105} C ${cx-chest/2+9} ${top+151} ${cx-waist/2-2} ${top+185} ${cx-waist/2-1} ${p.hipY-5} Q ${cx} ${p.hipY+17} ${cx+waist/2+1} ${p.hipY-5} C ${cx+waist/2+2} ${top+185} ${cx+chest/2-9} ${top+151} ${cx+chest/2-4} ${top+105} C ${cx+chest/2+3} ${top+52} ${cx+shoulder/2-9} ${top-4} ${cx+shoulder/2-9} ${top+8}Z`;
      const sleeveFill=`<path d="${sleeveL}" fill="url(#cloth-main)" stroke="${seam}" stroke-width="5" stroke-linejoin="round"/><path d="${sleeveL}" fill="url(#cloth-weave)" opacity=".24" stroke="none"/><path d="${sleeveL}" fill="url(#cloth-main)" stroke="${seam}" stroke-width="5" transform="translate(420 0) scale(-1 1)"/>`;
      let neck=`<path d="M 183 ${top+7} Q 210 ${top+27} 237 ${top+7}" fill="none" stroke="${seam}" stroke-width="5"/><path d="M 188 ${top+10} Q 210 ${top+27} 232 ${top+10}" fill="none" stroke="${light}" stroke-width="3"/>`;
      if(id.includes('shirt')||id.includes('blouse')||id.includes('collar')||id.includes('sailor')||id.includes('polo')){
        neck+=`<path d="M 180 ${top+9} C 190 ${top+42} 200 ${top+47} 208 ${top+34} L 210 ${top+23} L 213 ${top+34} C 222 ${top+47} 231 ${top+42} 240 ${top+9} L 226 ${top+4} Q 210 ${top+16} 194 ${top+4}Z" fill="${light}" stroke="${seam}" stroke-width="3"/><path d="M 210 ${top+35} L 210 ${p.hipY-12}" stroke="${seam}" stroke-width="2.5"/>`;
      }else if(id.includes('hoodie')){
        neck+=`<path d="M 181 ${top+8} Q 172 ${top-35} 210 ${top-48} Q 248 ${top-35} 239 ${top+8} Q 225 ${top+37} 210 ${top+22} Q 195 ${top+37} 181 ${top+8}Z" fill="url(#cloth-main)" stroke="${seam}" stroke-width="5"/><path d="M 195 ${top+35} Q 210 ${top+44} 225 ${top+35} M 210 ${top+48} L 206 ${top+91} M 218 ${top+48} L 222 ${top+91}" stroke="${light}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      }else if(id.includes('turtleneck')){
        neck+=`<path d="M 185 ${top-5} Q 210 ${top+12} 235 ${top-5} L 233 ${top+29} Q 210 ${top+43} 187 ${top+29}Z" fill="url(#cloth-main)" stroke="${seam}" stroke-width="4"/>`;
      }
      let detail=`<path d="M ${cx-waist/2+5} ${p.hipY-23} Q 210 ${p.hipY-9} ${cx+waist/2-5} ${p.hipY-23}" fill="none" stroke="${light}" stroke-width="3"/><path d="M ${cx-chest/2+17} ${top+58} Q 210 ${top+76} ${cx+chest/2-17} ${top+58}" fill="none" stroke="${light}" stroke-opacity=".56" stroke-width="4"/>`;
      if(id.includes('cardigan')||id.includes('vest')||id.includes('blazer')||id.includes('outer')||isOuter){
        detail+=`<path d="M 210 ${top+28} C 203 ${top+68} 202 ${top+116} 210 ${p.hipY-9} M 210 ${top+28} C 217 ${top+68} 218 ${top+116} 210 ${p.hipY-9}" stroke="${seam}" stroke-width="3" fill="none"/><path d="M 194 ${top+44} L 210 ${top+75} L 225 ${top+44} M 194 ${top+44} Q 185 ${top+55} 182 ${top+83} M 225 ${top+44} Q 235 ${top+55} 238 ${top+83}" fill="none" stroke="${light}" stroke-width="4"/>`;
      }
      if(id.includes('knit')||id.includes('sweater')){
        for(let y=top+85;y<p.hipY-20;y+=18)detail+=`<path d="M ${cx-waist/2+10} ${y} Q 210 ${y+4} ${cx+waist/2-10} ${y}" fill="none" stroke="${light}" stroke-opacity=".55" stroke-width="2"/>`;
      }
      if(id.includes('bow'))detail+=`<path d="M 209 ${top+42} C 187 ${top+23} 180 ${top+51} 205 ${top+60} C 195 ${top+83} 215 ${top+85} 214 ${top+61} C 239 ${top+49} 229 ${top+24} 211 ${top+42}Z" fill="${shade(base,18)}" stroke="${seam}" stroke-width="3"/>`;
      if(puff)detail+=`<path d="M ${cx-shoulder/2-16} ${top+53} Q ${cx-shoulder/2-26} ${top+86} ${cx-shoulder/2-20} ${top+126} M ${cx+shoulder/2+16} ${top+53} Q ${cx+shoulder/2+26} ${top+86} ${cx+shoulder/2+20} ${top+126}" stroke="${light}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
      if(isOuter){
        const outerSleeveEnd=top+244;
        art=`<g stroke-linejoin="round" stroke-linecap="round">${sleeveFill}<path d="${body}" fill="url(#cloth-main)" stroke="${seam}" stroke-width="6"/><path d="${body}" fill="url(#cloth-weave)" opacity=".2"/><path d="M 210 ${top+28} Q 189 ${top+65} 190 ${top+120} L 210 ${p.hipY-5} L 230 ${top+120} Q 231 ${top+65} 210 ${top+28}Z" fill="${shade(base,-13)}" stroke="${seam}" stroke-width="3"/><path d="M 190 ${top+48} Q 210 ${top+76} 210 ${top+80} M 230 ${top+48} Q 210 ${top+76} 210 ${top+80}" fill="none" stroke="${light}" stroke-width="4"/>${detail}<path d="M ${cx-shoulder/2-26} ${outerSleeveEnd-8} Q ${cx-shoulder/2-10} ${outerSleeveEnd+2} ${cx-shoulder/2+8} ${outerSleeveEnd-8} M ${cx+shoulder/2-8} ${outerSleeveEnd-8} Q ${cx+shoulder/2+10} ${outerSleeveEnd+2} ${cx+shoulder/2+26} ${outerSleeveEnd-8}" fill="none" stroke="${light}" stroke-width="5"/></g>`;
      }else{
        art=`<g stroke-linejoin="round" stroke-linecap="round">${sleeveFill}<path d="${body}" fill="url(#cloth-main)" stroke="${seam}" stroke-width="5"/><path d="${body}" fill="url(#cloth-weave)" opacity=".28"/><path d="M ${cx-waist/2+10} ${top+65} Q ${cx-waist/2+4} ${top+155} ${cx-waist/2+14} ${p.hipY-31} M ${cx+waist/2-10} ${top+65} Q ${cx+waist/2-4} ${top+155} ${cx+waist/2-14} ${p.hipY-31}" fill="none" stroke="${light}" stroke-opacity=".52" stroke-width="3"/>${neck}${detail}<path d="M ${cx-shoulder/2-24} ${sleeveEnd-9} Q ${cx-shoulder/2-8} ${sleeveEnd+2} ${cx-shoulder/2+9} ${sleeveEnd-9} M ${cx+shoulder/2-9} ${sleeveEnd-9} Q ${cx+shoulder/2+8} ${sleeveEnd+2} ${cx+shoulder/2+24} ${sleeveEnd-9}" fill="none" stroke="${light}" stroke-width="4"/></g>`;
      }
      if(id.includes('tee')||id.includes('sweatshirt')||id.includes('hoodie'))art+=`<path d="M ${cx-waist/2+16} ${top+106} Q 210 ${top+113} ${cx+waist/2-16} ${top+106}" fill="none" stroke="${light}" stroke-opacity=".5" stroke-width="3"/>`;
    }
    if(slot==='bottom'){
      const hipY=p.hipY,waistY=hipY-25,crotch=p.crotchY,knee=p.kneeY,ankle=p.ankleY;
      const short=/short|culottes|micro/.test(id),skirt=/skirt|pleated|micro/.test(id),longSkirt=/long-skirt/.test(id),wide=/wide|culottes|flare/.test(id);
      if(skirt){
        const hem=longSkirt?ankle-5:id.includes('micro')?knee-76:knee+28;
        const flare=id.includes('pleated')?p.hip*1.08:p.hip*1.18;
        art=`<g stroke-linejoin="round" stroke-linecap="round"><path d="M ${cx-p.hip/2+3} ${waistY} C ${cx-p.hip/2-5} ${waistY+70} ${cx-flare/2-15} ${hem-65} ${cx-flare/2} ${hem} Q ${cx} ${hem+22} ${cx+flare/2} ${hem} C ${cx+flare/2+15} ${hem-65} ${cx+p.hip/2+5} ${waistY+70} ${cx+p.hip/2-3} ${waistY}Z" fill="url(#cloth-main)" stroke="${seam}" stroke-width="6"/><path d="M ${cx-p.hip/2+8} ${waistY+7} Q 210 ${waistY+20} ${cx+p.hip/2-8} ${waistY+7}" fill="none" stroke="${light}" stroke-width="5"/>`;
        const pleats=id.includes('pleated')?[-.32,-.16,0,.16,.32].map(k=>`<path d="M ${210+k*flare*.45} ${waistY+22} Q ${210+k*flare*.75} ${hem-45} ${210+k*flare} ${hem-12}" fill="none" stroke="${light}" stroke-opacity=".7" stroke-width="3"/>`).join(''):'';
        art+=`${pleats}<path d="M ${cx-flare/2+12} ${hem-13} Q 210 ${hem+4} ${cx+flare/2-12} ${hem-13}" fill="none" stroke="${light}" stroke-width="3.5"/><path d="M ${cx-p.hip/2+10} ${waistY+52} Q ${cx-p.hip/2+18} ${waistY+95} ${cx-p.hip/2+23} ${waistY+125} M ${cx+p.hip/2-10} ${waistY+52} Q ${cx+p.hip/2-18} ${waistY+95} ${cx+p.hip/2-23} ${waistY+125}" fill="none" stroke="${dark}" stroke-opacity=".52" stroke-width="3"/></g>`;
      }else{
        // A tailored hip/yoke section plus two genuinely separate trouser legs.
        // The old single compound silhouette pinched both legs into one narrow tube.
        const end=short?knee-30:ankle-4;
        const spread=clamp(p.hip*.21,28,40),thighHalf=p.thigh*(wide?.63:.54),calfHalf=p.calf*(wide?.62:.54);
        const yoke=`M ${cx-p.hip/2+5} ${waistY} C ${cx-p.hip/2+1} ${waistY+34} ${cx-58} ${crotch-24} ${cx-28} ${crotch+1} Q ${cx} ${crotch+24} ${cx+28} ${crotch+1} C ${cx+58} ${crotch-24} ${cx+p.hip/2-1} ${waistY+34} ${cx+p.hip/2-5} ${waistY}Z`;
        const trouserLeg=side=>{const x=cx+side*spread;
          return `M ${x-thighHalf} ${crotch-17} C ${x-thighHalf-3} ${crotch+34} ${x-thighHalf+2} ${knee-58} ${x-thighHalf+4} ${knee-15} C ${x-calfHalf-4} ${knee+13} ${x-calfHalf-3} ${end-24} ${x-calfHalf-4} ${end} Q ${x} ${end+8} ${x+calfHalf+4} ${end} C ${x+calfHalf+3} ${end-24} ${x+calfHalf+4} ${knee+13} ${x+thighHalf-4} ${knee-15} C ${x+thighHalf-2} ${knee-58} ${x+thighHalf+3} ${crotch+34} ${x+thighHalf} ${crotch-17}Z`;};
        const leftLeg=trouserLeg(-1),rightLeg=trouserLeg(1);
        art=`<g stroke-linejoin="round" stroke-linecap="round"><path d="${yoke}" fill="url(#cloth-main)" stroke="${seam}" stroke-width="6"/><path d="${leftLeg}" fill="url(#cloth-main)" stroke="${seam}" stroke-width="6"/><path d="${rightLeg}" fill="url(#cloth-main)" stroke="${seam}" stroke-width="6"/><path d="M ${cx-p.hip/2+8} ${waistY+7} Q 210 ${waistY+18} ${cx+p.hip/2-8} ${waistY+7}" fill="none" stroke="${light}" stroke-width="5"/><path d="M ${cx-5} ${crotch+2} Q 210 ${crotch+13} ${cx+5} ${crotch+2}" fill="none" stroke="${dark}" stroke-opacity=".55" stroke-width="3"/>`;
        [-1,1].forEach(side=>{const x=cx+side*spread;art+=`<path d="M ${x-thighHalf*.45} ${crotch+14} C ${x-thighHalf*.35} ${knee-70} ${x-calfHalf*.45} ${end-45} ${x-calfHalf*.42} ${end-12}" fill="none" stroke="${light}" stroke-opacity=".62" stroke-width="3.2"/>`});
        if(id.includes('jeans')||id.includes('cargo')||id.includes('tailored'))art+=`<path d="M ${cx-p.hip/2+16} ${waistY+20} L ${cx-p.hip/2+30} ${waistY+53} L ${cx-p.hip/2+44} ${waistY+53} M ${cx+p.hip/2-16} ${waistY+20} L ${cx+p.hip/2-30} ${waistY+53} L ${cx+p.hip/2-44} ${waistY+53}" fill="none" stroke="${light}" stroke-width="3.4"/>`;
        if(short)art+=`<path d="M ${cx-spread-thighHalf+4} ${end-6} Q ${cx-spread} ${end+4} ${cx-spread+thighHalf-4} ${end-6} M ${cx+spread-thighHalf+4} ${end-6} Q ${cx+spread} ${end+4} ${cx+spread+thighHalf-4} ${end-6}" fill="none" stroke="${light}" stroke-width="4.5"/>`;
        if(id.includes('cargo'))art+=`<path d="M ${cx-p.hip/2+19} ${waistY+98} Q ${cx-p.hip/2+57} ${waistY+108} ${cx-p.hip/2+58} ${waistY+145} Q ${cx-p.hip/2+37} ${waistY+159} ${cx-p.hip/2+17} ${waistY+144}Z" fill="${shade(base,-10)}" stroke="${seam}" stroke-width="3"/>`;
        art+='</g>';
      }
    }
    if(slot==='dress'){
      const hem=id.includes('long')||id.includes('maxi')?p.ankleY-10:id.includes('mini')?p.kneeY-90:p.kneeY+60;
      const flare=p.hip*1.26;
      art=`<g stroke-linejoin="round" stroke-linecap="round"><path d="M ${cx-shoulder/2+6} ${p.topY+7} C ${cx-chest/2-4} ${p.topY+2} ${cx-chest/2} ${p.topY+67} ${cx-waist/2} ${p.topY+150} L ${cx-waist/2+5} ${p.hipY-6} Q 210 ${p.hipY+16} ${cx+waist/2-5} ${p.hipY-6} L ${cx+waist/2} ${p.topY+150} C ${cx+chest/2} ${p.topY+67} ${cx+chest/2+4} ${p.topY+2} ${cx+shoulder/2-6} ${p.topY+7} C ${cx+shoulder/2+12} ${p.topY+26} ${cx+shoulder/2+15} ${p.topY+74} ${cx+shoulder/2+22} ${p.topY+120} L ${cx+shoulder/2+27} ${p.topY+138} Q ${cx+shoulder/2+5} ${p.topY+152} ${cx+shoulder/2-5} ${p.topY+134} L ${cx+shoulder/2-10} ${p.topY+80} C ${cx+shoulder/2-22} ${p.topY+70} ${cx+shoulder/2-32} ${p.topY+56} ${cx+shoulder/2-37} ${p.topY+39} C ${cx-shoulder/2+37} ${p.topY+56} ${cx-shoulder/2+22} ${p.topY+70} ${cx-shoulder/2+10} ${p.topY+80} L ${cx-shoulder/2+5} ${p.topY+134} Q ${cx-shoulder/2-5} ${p.topY+152} ${cx-shoulder/2-27} ${p.topY+138} L ${cx-shoulder/2-22} ${p.topY+120} C ${cx-shoulder/2-15} ${p.topY+74} ${cx-shoulder/2-12} ${p.topY+26} ${cx-shoulder/2+6} ${p.topY+7}Z" fill="url(#cloth-main)" stroke="${seam}" stroke-width="5"/><path d="M ${cx-waist/2+2} ${p.hipY-4} Q 210 ${p.hipY+12} ${cx+waist/2-2} ${p.hipY-4}" stroke="${light}" stroke-width="4" fill="none"/><path d="M 210 ${p.topY+26} Q 193 ${p.topY+65} 210 ${p.topY+83} Q 227 ${p.topY+65} 210 ${p.topY+26}Z" fill="${shade(base,18)}" stroke="${seam}" stroke-width="3"/><path d="M ${cx-flare/2} ${p.hipY+15} C ${cx-flare/2-10} ${p.hipY+110} ${cx-flare/2-20} ${hem-70} ${cx-flare/2} ${hem} Q 210 ${hem+19} ${cx+flare/2} ${hem} C ${cx+flare/2+20} ${hem-70} ${cx+flare/2+10} ${p.hipY+110} ${cx+flare/2} ${p.hipY+15}Z" fill="url(#cloth-main)" stroke="${seam}" stroke-width="5"/><path d="M 210 ${p.hipY+24} Q 190 ${hem-80} 183 ${hem-10} M 210 ${p.hipY+24} Q 230 ${hem-80} 237 ${hem-10}" fill="none" stroke="${light}" stroke-width="3.5"/>`;
      if(id.includes('lace')||id.includes('party')||id.includes('ribbon'))art+=`<path d="M ${cx-flare/2+8} ${hem-20} Q 210 ${hem+8} ${cx+flare/2-8} ${hem-20}" fill="none" stroke="#fff5ef" stroke-width="8" stroke-dasharray="2 5"/><path d="M 182 ${p.topY+66} Q 210 ${p.topY+80} 238 ${p.topY+66}" fill="none" stroke="#fff9f2" stroke-width="5"/>`;
      art+='</g>';
    }
    return svgUri('cloth:'+slot+':'+id+':'+base+':'+bodyArchetype(r)+':'+JSON.stringify([p.shoulder,p.chest,p.waist,p.hip,p.thigh,p.calf,p.topY,p.hipY,p.crotchY,p.kneeY,p.ankleY,p.footY]),art,base,false);
  }

  function shoesSvg(r,item){
    const p=profileFor(r),o=r?.outfit||{},base=safeColor(o.shoeColor,'#f1e9e5'),dark=shade(base,-62),light=shade(base,48),sole=shade(base,-32);
    const scale=p.stage==='child'?.72:p.stage==='teen'?.86:p.stage==='elder'?.94:1;
    const y=p.footY-21,offset=clamp(p.hip*.21,28,40),half=clamp(p.calf*.92,20,29)*scale;
    const style=String(item||'sneaker');
    const shoePath=x=>`M ${x-half*.72} ${y+4} C ${x-half*1.02} ${y+10} ${x-half*1.16} ${y+25} ${x-half*.9} ${y+34} C ${x-half*.68} ${y+42} ${x-half*.22} ${y+45} ${x+half*.32} ${y+42} C ${x+half*.94} ${y+39} ${x+half*1.1} ${y+27} ${x+half*.9} ${y+15} Q ${x+half*.65} ${y+5} ${x} ${y+2} Q ${x-half*.4} ${y+1} ${x-half*.72} ${y+4}Z`;
    const leftX=210-offset,rightX=210+offset,left=shoePath(leftX),right=shoePath(rightX);
    const stitch=(x)=>`<path d="M ${x-half*.78} ${y+33} Q ${x} ${y+42} ${x+half*.8} ${y+33}" fill="none" stroke="${sole}" stroke-width="5" stroke-linecap="round"/><path d="M ${x-half*.34} ${y+10} Q ${x-half*.08} ${y+17} ${x+half*.2} ${y+11} M ${x-half*.2} ${y+17} Q ${x} ${y+23} ${x+half*.35} ${y+17}" fill="none" stroke="${light}" stroke-width="3.2" stroke-linecap="round"/>`;
    let details=stitch(leftX)+stitch(rightX);
    if(/heel/.test(style))details+=`<path d="M ${leftX-half*.58} ${y+26} L ${leftX-half*.55} ${y+45} M ${rightX+half*.55} ${y+26} L ${rightX+half*.58} ${y+45}" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>`;
    else if(/boot/.test(style))details+=`<path d="M ${leftX-half*.6} ${y-22} Q ${leftX} ${y-30} ${leftX+half*.6} ${y-22} M ${rightX-half*.6} ${y-22} Q ${rightX} ${y-30} ${rightX+half*.6} ${y-22}" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>`;
    else details+=`<path d="M ${leftX-half*.28} ${y+13} L ${leftX+half*.23} ${y+25} M ${rightX-half*.28} ${y+13} L ${rightX+half*.23} ${y+25}" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>`;
    const art=`<g stroke="${dark}" stroke-width="4.5" stroke-linejoin="round" fill="url(#shoe-main)"><path d="${left}"/><path d="${right}"/></g><path d="${left}" fill="url(#shoe-weave)" opacity=".18"/><path d="${right}" fill="url(#shoe-weave)" opacity=".18"/>${details}`;
    return svgUri('shoes:'+style+':'+base+':'+bodyArchetype(r)+':'+JSON.stringify([p.hip,p.calf,p.footY]),art,base,false);
  }

  function accessorySvg(r,item){
    const p=profileFor(r),o=r?.outfit||{},base=safeColor(o.accessoryColor,'#c8a7cf'),dark=shade(base,-60),light=shade(base,45),id=String(item||'');
    const eyeY=p.headTop+(p.headBottom-p.headTop)*.48;
    let art='';
    if(id==='acc-glasses'){
      const hw=p.headW*p.faceWidth,eyeDx=42*clamp(o.eyeSpacing||1,.76,1.28),lensW=clamp(hw*.42,22,36),lensH=clamp(hw*.34,17,29),lx=210-eyeDx,rx=210+eyeDx;
      art=`<g fill="none" stroke="${dark}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"><path d="M ${lx-lensW*.58} ${eyeY-4} C ${lx-lensW*.62} ${eyeY-lensH*.72} ${lx+lensW*.54} ${eyeY-lensH*.84} ${lx+lensW*.6} ${eyeY-2} C ${lx+lensW*.67} ${eyeY+lensH*.7} ${lx+lensW*.42} ${eyeY+lensH} ${lx} ${eyeY+lensH*.92} C ${lx-lensW*.52} ${eyeY+lensH*.85} ${lx-lensW*.69} ${eyeY+lensH*.42} ${lx-lensW*.58} ${eyeY-4}Z M ${rx-lensW*.6} ${eyeY-2} C ${rx-lensW*.54} ${eyeY-lensH*.84} ${rx+lensW*.62} ${eyeY-lensH*.72} ${rx+lensW*.58} ${eyeY-4} C ${rx+lensW*.69} ${eyeY+lensH*.42} ${rx+lensW*.52} ${eyeY+lensH*.85} ${rx} ${eyeY+lensH*.92} C ${rx-lensW*.42} ${eyeY+lensH} ${rx-lensW*.67} ${eyeY+lensH*.7} ${rx-lensW*.6} ${eyeY-2}Z M ${lx+lensW*.6} ${eyeY+1} Q 210 ${eyeY-5} ${rx-lensW*.6} ${eyeY+1} M ${lx-lensW*.58} ${eyeY-3} Q ${lx-lensW*.98} ${eyeY-12} ${lx-lensW*1.12} ${eyeY-9} M ${rx+lensW*.58} ${eyeY-3} Q ${rx+lensW*.98} ${eyeY-12} ${rx+lensW*1.12} ${eyeY-9}"/><path d="M ${lx-lensW*.4} ${eyeY-6} Q ${lx} ${eyeY-lensH*.8} ${lx+lensW*.27} ${eyeY-5} M ${rx-lensW*.27} ${eyeY-5} Q ${rx} ${eyeY-lensH*.8} ${rx+lensW*.4} ${eyeY-6}" stroke="${light}" stroke-width="3"/></g>`;
    }
    if(id==='acc-hat'||id==='acc-beret')art=`<path d="M 145 ${p.headTop+28} C 150 ${p.headTop-24} 182 ${p.headTop-43} 221 ${p.headTop-33} C 255 ${p.headTop-28} 277 ${p.headTop-7} 280 ${p.headTop+26} Q 260 ${p.headTop+42} 211 ${p.headTop+34} Q 166 ${p.headTop+42} 145 ${p.headTop+28}Z" fill="url(#acc-main)" stroke="${dark}" stroke-width="6"/><path d="M 153 ${p.headTop+26} Q 211 ${p.headTop+9} 274 ${p.headTop+28} M 172 ${p.headTop+3} Q 203 ${p.headTop-27} 237 ${p.headTop-13}" fill="none" stroke="${light}" stroke-width="5" stroke-linecap="round"/>`;
    if(id==='acc-earrings')art=`<g fill="none" stroke="url(#acc-main)" stroke-width="5"><path d="M ${210-p.headW*.92} ${p.headTop+95} C ${210-p.headW*1.16} ${p.headTop+116} ${210-p.headW*.96} ${p.headTop+143} ${210-p.headW*.85} ${p.headTop+132} C ${210-p.headW*.73} ${p.headTop+122} ${210-p.headW*.8} ${p.headTop+109} ${210-p.headW*.92} ${p.headTop+95}Z M ${210+p.headW*.92} ${p.headTop+95} C ${210+p.headW*1.16} ${p.headTop+116} ${210+p.headW*.96} ${p.headTop+143} ${210+p.headW*.85} ${p.headTop+132} C ${210+p.headW*.73} ${p.headTop+122} ${210+p.headW*.8} ${p.headTop+109} ${210+p.headW*.92} ${p.headTop+95}Z"/><path d="M ${210-p.headW*.86} ${p.headTop+135} Q ${210-p.headW*.86} ${p.headTop+151} ${210-p.headW*.73} ${p.headTop+140} M ${210+p.headW*.86} ${p.headTop+135} Q ${210+p.headW*.86} ${p.headTop+151} ${210+p.headW*.73} ${p.headTop+140}" stroke="${light}" stroke-width="4"/></g>`;
    if(id==='acc-necklace'||id==='acc-scarf')art=`<path d="M 174 ${p.topY+8} C 176 ${p.topY+67} 193 ${p.topY+88} 210 ${p.topY+93} C 227 ${p.topY+88} 244 ${p.topY+67} 246 ${p.topY+8}" fill="none" stroke="${base}" stroke-width="8" stroke-linecap="round"/><path d="M 180 ${p.topY+13} Q 210 ${p.topY+71} 240 ${p.topY+13}" fill="none" stroke="${light}" stroke-width="3"/><path d="M 210 ${p.topY+88} C 204 ${p.topY+94} 204 ${p.topY+103} 210 ${p.topY+109} C 216 ${p.topY+103} 216 ${p.topY+94} 210 ${p.topY+88}Z" fill="url(#acc-main)" stroke="${dark}" stroke-width="2.5"/>`;
    if(id==='acc-ribbon'||id==='acc-flower')art=`<path d="M 169 ${p.headTop+25} C 144 ${p.headTop+1} 133 ${p.headTop+25} 163 ${p.headTop+48} C 143 ${p.headTop+69} 168 ${p.headTop+78} 187 ${p.headTop+49} Q 207 ${p.headTop+35} 190 ${p.headTop+17}Z M 251 ${p.headTop+25} C 276 ${p.headTop+1} 287 ${p.headTop+25} 257 ${p.headTop+48} C 277 ${p.headTop+69} 252 ${p.headTop+78} 233 ${p.headTop+49} Q 213 ${p.headTop+35} 230 ${p.headTop+17}Z" fill="url(#acc-main)" stroke="${dark}" stroke-width="4"/>`;
    if(id==='acc-bag'||id==='acc-purse'||id==='acc-backpack')art=`<path d="M 275 ${p.topY+12} C 286 ${p.topY+77} 300 ${p.topY+105} 316 ${p.hipY+40}" fill="none" stroke="${dark}" stroke-width="8"/><path d="M 281 ${p.hipY-8} C 271 ${p.hipY+8} 276 ${p.hipY+66} 298 ${p.hipY+75} C 320 ${p.hipY+72} 333 ${p.hipY+41} 323 ${p.hipY+3} Q 306 ${p.hipY-15} 281 ${p.hipY-8}Z" fill="url(#acc-main)" stroke="${dark}" stroke-width="6"/><path d="M 284 ${p.hipY+12} Q 305 ${p.hipY+3} 321 ${p.hipY+13} M 293 ${p.hipY+25} Q 305 ${p.hipY+18} 316 ${p.hipY+25}" fill="none" stroke="${light}" stroke-width="4"/>`;
    if(id==='acc-watch')art=`<path d="M 115 ${p.topY+208} Q 133 ${p.topY+216} 148 ${p.topY+207} L 151 ${p.topY+246} Q 131 ${p.topY+257} 112 ${p.topY+246}Z" fill="url(#acc-main)" stroke="${dark}" stroke-width="4"/>`;
    if(id==='acc-bowtie')art=`<path d="M 192 ${p.topY+45} Q 163 ${p.topY+24} 172 ${p.topY+65} Q 190 ${p.topY+74} 208 ${p.topY+51} Q 229 ${p.topY+74} 248 ${p.topY+64} Q 257 ${p.topY+23} 228 ${p.topY+45}Z" fill="url(#acc-main)" stroke="${dark}" stroke-width="4"/>`;
    return art?svgUri('accessory:'+id+':'+base+':'+bodyArchetype(r)+':'+JSON.stringify([p.headTop,p.headBottom,p.headW,p.faceWidth,p.topY,p.hipY,o.eyeSpacing]),art,base,false):'';
  }

  function makeFrame(r,frame=0){
    const o={...(r?.outfit||{})},action=r?.motion?.action||r?.pose||'idle',p=profileFor(r);
    const layers=[];
    layers.push(img('sc-avatar-layer sc-avatar-hair-back',hairSvg(o.hair,o.hairColor,'back',r),'发型后层'));
    layers.push(img('sc-avatar-layer sc-avatar-body',bodySvg(r),r?.name||'SPACE CITY 居民'));
    layers.push(img('sc-avatar-layer sc-avatar-face',faceArt(r),'角色自定义五官与表情'));
    if(o.isSleeping&&o.sleepwear){
      const sleepId=String(o.sleepwear);
      const slot=/nightgown|robe|cloud|floral/.test(sleepId)?'dress':'top';
      if(slot==='dress')layers.push(img('sc-avatar-layer sc-avatar-dress',clothingSvg(r,'dress','dress-long'),'睡衣裙装'));
      else{
        layers.push(img('sc-avatar-layer sc-avatar-bottom',clothingSvg(r,'bottom','bottom-shorts'),'睡衣短裤'));
        layers.push(img('sc-avatar-layer sc-avatar-top',clothingSvg(r,'top','top-knit'),'睡衣上装'));
      }
    }else{
      const lowerMode=o.lowerWearMode||(/^dress-/.test(String(o.dress||''))?'dress':'bottom');
      if(lowerMode==='dress'&&o.dress)layers.push(img('sc-avatar-layer sc-avatar-dress',clothingSvg(r,'dress',o.dress),'连衣裙'));
      else if(o.bottom)layers.push(img('sc-avatar-layer sc-avatar-bottom',clothingSvg(r,'bottom',o.bottom),'下装'));
      if(o.top&&lowerMode!=='dress')layers.push(img('sc-avatar-layer sc-avatar-top',clothingSvg(r,'top',o.top),'上衣'));
      if(o.outer&&o.outer!=='outer-none')layers.push(img('sc-avatar-layer sc-avatar-outer',clothingSvg(r,'outer',o.outer),'外套'));
    }
    if(o.shoes)layers.push(img('sc-avatar-layer sc-avatar-shoes',shoesSvg(r,o.shoes),'鞋子'));
    layers.push(img('sc-avatar-layer sc-avatar-hair-front',hairSvg(o.hair,o.hairColor,'front',r),'发型前层'));
    const accessories=Array.isArray(o.accessoryLayers)&&o.accessoryLayers.length?o.accessoryLayers:[o.accessory];
    accessories.filter(x=>x&&x!=='acc-none').forEach(item=>{const src=accessorySvg(r,item);if(src)layers.push(img('sc-avatar-layer sc-avatar-accessory',''+src,item));});
    const tilt=(action==='walk'||action==='run')?(frame%2===0?'-0.35deg':'0.35deg'):'0deg';
    const scaleX=clamp(p.bodyWidth||1,.78,1.26),scaleY=clamp(p.height||1,.88,1.14);
    return `<span class="sc-character-art sc-character-facing-${esc(r?.motion?.facing||'down')} sc-body-${bodyArchetype(r)}" role="img" aria-label="${esc(r?.name||'SPACE CITY 居民')}" style="--sc-doll-tilt:${tilt};--sc-body-scale:${scaleX};--sc-body-scale-y:${scaleY}">${layers.join('')}</span>`;
  }
  function render(r,frame=0){const action=String(r?.motion?.action||r?.pose||'idle');const safe=/^(idle|walk|run|wave|hug|sit|read|dance|sleep|work|eat|talk|shop)$/.test(action)?action:'idle';return `<span class="sc-pixel-animated sc-motion-${safe}">${makeFrame(r,frame)}</span>`}
  function thumbnail(r,slot,item,color){
    const copy=JSON.parse(JSON.stringify(r||{}));copy.outfit={...(copy.outfit||{})};
    const colorKey={hair:'hairColor',top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor'}[slot];
    if(colorKey&&color)copy.outfit[colorKey]=color;
    if(slot==='sleep'){copy.outfit={...(copy.wardrobe?.sleepOutfit||copy.outfit),isSleeping:true};copy.outfit.sleepwear=item}
    else if(slot==='dress'){copy.outfit.dress=item;copy.outfit.top='';copy.outfit.lowerWearMode='dress'}
    else if(slot==='top'){copy.outfit.top=item;copy.outfit.dress='';copy.outfit.lowerWearMode='bottom'}
    else if(slot==='bottom'){copy.outfit.bottom=item;copy.outfit.dress='';copy.outfit.lowerWearMode='bottom'}
    else if(slot==='accessory'){copy.outfit.accessoryLayers=item==='acc-none'?[]:[...new Set([...(copy.outfit.accessoryLayers||[]),item])];copy.outfit.accessory='acc-none'}
    else copy.outfit[slot]=item;
    copy.motion={...(copy.motion||{}),action:'idle',facing:'down'};copy.pose='idle';
    return `<span class="sc-cloth-model-preview">${render(copy,0)}</span>`;
  }
  function diagnostics(r){const p=profileFor(r);return {format:'inline-svg-vector-paths',usesCharacterPng:false,usesCanvasPng:false,bodyArchetype:bodyArchetype(r),ageStage:p.stage,gender:p.male?'male':'female',profile:{shoulder:p.shoulder,waist:p.waist,hip:p.hip}}}
  window.LRSpaceCityAvatarArt={version:8,render,renderFrame:(r,f=0)=>makeFrame(r,f),thumbnail,clearCache:()=>{cache.clear();faceCache.clear()},ageStage,bodyArchetype,diagnostics};
})();
