// Tableau de bord privé des visites (servi par le Worker sur /dashboard).
// Les données ne sont chargées qu'avec le mot de passe (en-tête Authorization vers /stats).
export const DASHBOARD_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Statistiques du portfolio</title>
<style>
:root{color-scheme:light;--bg:#f7f5fa;--surface:#fff;--line:#e6e1ec;--grid:#efebf3;--ink:#1c1326;--muted:#5b516b;--series:#6a4ce2;--gold:#b8862b;--focus:#6a4ce2}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#0f0b14;--surface:#19141f;--line:#2c2535;--grid:#241e2c;--ink:#efe9f5;--muted:#a69db4;--series:#9887ef;--gold:#e0b54a;--focus:#9887ef}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Ubuntu,sans-serif}
main{max-width:1120px;margin:0 auto;padding:24px 16px 48px}
h1{font-size:22px;margin:0}
h2{font-size:15px;margin:0 0 12px}
.sub{color:var(--muted);font-size:13px;margin:2px 0 0}
.top{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;justify-content:space-between;margin-bottom:18px}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:999px;padding:3px;background:var(--surface)}
.seg button{border:0;background:none;color:var(--muted);font:600 13px inherit;padding:6px 12px;border-radius:999px;cursor:pointer}
.seg button[aria-pressed=true]{background:var(--ink);color:var(--surface)}
button:focus-visible,input:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
.card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:12px}
.kpi .v{font-size:28px;font-weight:700;letter-spacing:-.01em}
.kpi .l{color:var(--muted);font-size:13px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:12px}
.wide{grid-column:1/-1}
.chart{position:relative;height:220px}
.chart svg{width:100%;height:100%;display:block;overflow:visible}
.tip{position:absolute;pointer-events:none;background:var(--ink);color:var(--surface);font-size:12.5px;line-height:1.4;padding:6px 9px;border-radius:8px;white-space:nowrap;opacity:0;transform:translate(-50%,-110%)}
.tip.on{opacity:1}
.rank{list-style:none;margin:0;padding:0;display:grid;gap:7px}
.rank li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;font-size:13.5px}
.rank .bar{grid-column:1/-1;height:6px;border-radius:3px;background:var(--grid)}
.rank .bar i{display:block;height:100%;border-radius:3px;background:var(--series)}
.rank .n{font-variant-numeric:tabular-nums;color:var(--muted)}
.empty{color:var(--muted);font-size:13px}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--muted);font-weight:600}
td.num{font-variant-numeric:tabular-nums}
.tag{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:0 7px;margin:1px 2px 1px 0;font-size:12px}
.login{max-width:380px;margin:12vh auto 0}
.login input{width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);font:inherit;margin:10px 0}
.login button{width:100%;padding:10px;border:0;border-radius:10px;background:var(--ink);color:var(--surface);font:600 15px inherit;cursor:pointer}
.err{color:#c0392b;font-size:13px;min-height:1.4em}
.note{color:var(--muted);font-size:12px;margin-top:18px}
.out{border:0;background:none;color:var(--muted);text-decoration:underline;cursor:pointer;font:inherit;font-size:13px}
@media (max-width:820px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.grid{grid-template-columns:1fr}.tablewrap{overflow-x:auto}}
</style>
</head>
<body>
<main id="app">
 <form class="card login" id="login">
  <h1>Statistiques du portfolio</h1>
  <p class="sub">Accès privé</p>
  <label for="pw" class="sub">Mot de passe</label>
  <input id="pw" type="password" autocomplete="current-password" required>
  <p class="err" id="err" role="alert"></p>
  <button type="submit">Afficher les statistiques</button>
 </form>
</main>
<script>
const $=(s,r=document)=>r.querySelector(s);
const el=(tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else e.setAttribute(k,v)}kids.flat().forEach(k=>k!=null&&e.append(k));return e};
const nf=new Intl.NumberFormat('fr-FR');
const region=(()=>{try{return new Intl.DisplayNames(['fr'],{type:'region'})}catch(e){return null}})();
const countryName=c=>!c?'Inconnu':(region?.of(c)||c);
const LABELS={pdf:'Téléchargements du CV PDF',assistant:'Questions à l’assistant',offre:'Offres analysées',email:'Clics « E-mail »',linkedin:'Clics « LinkedIn »',galaxie:'Ouvertures de la galaxie',portfolio:'Portfolio',cv:'CV en ligne',direct:'Accès direct',qr:'QR code (CV papier)','cv-lien':'Lien du CV (PDF ou en ligne)',interne:'Navigation interne',linkedin_src:'LinkedIn',google:'Google',bing:'Bing','e-mail':'Messagerie'};
const srcLabel=k=>k==='linkedin'?'LinkedIn':(LABELS[k]||k||'Inconnu');
let pw=sessionStorage.getItem('cvstats')||'',days=30;
// Raccourci du bureau : mot de passe passé après « #k= » (jamais envoyé au serveur), effacé de l'adresse aussitôt.
{const k=new URLSearchParams(location.hash.slice(1)).get('k');if(k){pw=k;sessionStorage.setItem('cvstats',k);history.replaceState(null,'',location.pathname)}}

async function load(){
 const r=await fetch('/stats?days='+days,{headers:{Authorization:'Bearer '+pw},cache:'no-store'});
 if(r.status===401){sessionStorage.removeItem('cvstats');pw='';throw new Error('Mot de passe incorrect.')}
 if(!r.ok)throw new Error('Statistiques indisponibles ('+r.status+').');
 return r.json();
}

function rank(title,rows,label){
 const max=Math.max(1,...rows.map(r=>r.n));
 return el('section',{class:'card'},el('h2',{text:title}),rows.length?el('ul',{class:'rank'},rows.map(r=>{
  const bar=el('span',{class:'bar'},el('i'));bar.firstChild.style.width=(r.n/max*100).toFixed(1)+'%';
  return el('li',{},el('span',{text:label(r.k)}),el('span',{class:'n',text:nf.format(r.n)}),bar)})):el('p',{class:'empty',text:'Pas encore de données.'}));
}

function dailyChart(data){
 const map=new Map(data.daily.map(d=>[d.day,d])),list=[];
 const start=new Date(data.from+'T12:00:00');
 for(let i=0;i<data.days;i++){const d=new Date(start.getTime()+i*86400000),k=d.toISOString().slice(0,10);list.push({day:k,...(map.get(k)||{visites:0,visiteurs:0})})}
 const wrap=el('div',{class:'chart'}),tip=el('div',{class:'tip',role:'status'});
 const W=1000,H=220,pl=34,pb=24,pt=8,max=Math.max(4,...list.map(d=>d.visiteurs));
 const step=Math.pow(10,Math.floor(Math.log10(max))),nice=Math.ceil(max/step)*step,bw=(W-pl)/list.length;
 const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('role','img');
 svg.setAttribute('aria-label','Visiteurs par jour sur '+data.days+' jours');
 const mk=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
 [0,.5,1].forEach(f=>{const y=pt+(H-pt-pb)*(1-f);svg.append(mk('line',{x1:pl,x2:W,y1:y,y2:y,stroke:'var(--grid)','stroke-width':1,'vector-effect':'non-scaling-stroke'}));
  const t=mk('text',{x:pl-6,y:y+4,'text-anchor':'end','font-size':11,fill:'var(--muted)'});t.textContent=nf.format(Math.round(nice*f));svg.append(t)});
 list.forEach((d,i)=>{const h=(H-pt-pb)*d.visiteurs/nice,x=pl+i*bw+Math.min(2,bw*.15),w=Math.max(1,bw-Math.min(4,bw*.3));
  if(d.visiteurs)svg.append(mk('rect',{x,y:H-pb-h,width:w,height:h,rx:Math.min(4,w/2),fill:'var(--series)'}));
  const hit=mk('rect',{x:pl+i*bw,y:pt,width:bw,height:H-pt-pb,fill:'transparent',tabindex:0});
  const show=()=>{tip.textContent=new Date(d.day+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'})+' · '+d.visiteurs+' visiteur'+(d.visiteurs>1?'s':'')+' · '+d.visites+' page'+(d.visites>1?'s':'')+' vue'+(d.visites>1?'s':'');
   const fx=(pl+(i+.5)*bw)/W;tip.style.left=(fx*100)+'%';tip.style.transform='translate('+(fx>.8?'-100%':fx<.2?'0':'-50%')+',-110%)';tip.style.top=((H-pb-h)/H*100)+'%';tip.classList.add('on')};
  hit.addEventListener('mouseenter',show);hit.addEventListener('focus',show);hit.addEventListener('mouseleave',()=>tip.classList.remove('on'));hit.addEventListener('blur',()=>tip.classList.remove('on'));svg.append(hit)});
 const lbl=(i,anchor)=>{const t=mk('text',{x:pl+(i+.5)*bw,y:H-6,'text-anchor':anchor,'font-size':11,fill:'var(--muted)'});t.textContent=new Date(list[i].day+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'});svg.append(t)};
 lbl(0,'start');lbl(list.length-1,'end');
 wrap.append(svg,tip);return wrap;
}

function render(data){
 const app=$('#app');app.textContent='';
 const seg=el('div',{class:'seg',role:'group','aria-label':'Période'},[7,30,90,365].map(n=>{const b=el('button',{type:'button','aria-pressed':String(n===days),text:n===365?'1 an':n+' jours'});b.onclick=()=>{days=n;refresh()};return b}));
 const out=el('button',{class:'out',type:'button',text:'Se déconnecter'});out.onclick=()=>{sessionStorage.removeItem('cvstats');location.reload()};
 app.append(el('div',{class:'top'},el('div',{},el('h1',{text:'Statistiques du portfolio'}),el('p',{class:'sub',text:'Depuis le '+new Date(data.from+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'})+' · mesure anonyme, sans cookie'})),el('div',{},seg,' ',out)));
 const act=Object.fromEntries(data.actions.map(a=>[a.k,a.n]));
 const kpi=(v,l)=>el('div',{class:'card kpi'},el('div',{class:'v',text:nf.format(v||0)}),el('div',{class:'l',text:l}));
 app.append(el('div',{class:'kpis'},kpi(data.totals.visiteurs,'Visiteurs (uniques par jour)'),kpi(data.totals.visites,'Pages vues'),kpi(act.pdf,'Téléchargements du CV PDF'),kpi(act.assistant,'Questions à l’assistant')));
 app.append(el('section',{class:'card'},el('h2',{text:'Visiteurs par jour'}),dailyChart(data)));
 app.append(el('div',{class:'grid'},
  rank('Provenance',data.sources,srcLabel),
  rank('Pays',data.countries,countryName),
  rank('Villes',data.cities,k=>{const m=/^(.*) \\((..|\\?)\\)$/.exec(k||'');return m?m[1]+' · '+countryName(m[2]==='?'?'':m[2]):k}),
  rank('Appareils',data.devices,k=>k?k[0].toUpperCase()+k.slice(1):'Inconnu'),
  rank('Navigateurs',data.browsers,k=>k||'Inconnu'),
  rank('Actions',data.actions,k=>LABELS[k]||k)));
 const rows=data.recent.map(v=>el('tr',{},
  el('td',{class:'num',text:new Date(v.debut).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}),
  el('td',{text:[v.city,countryName(v.country)].filter(Boolean).join(' · ')}),
  el('td',{text:srcLabel(v.source)}),
  el('td',{text:[v.device,v.browser].filter(Boolean).join(' · ')}),
  el('td',{class:'num',text:String(v.pages||0)}),
  el('td',{},(v.actions?[...new Set(v.actions.split(','))]:[]).map(a=>el('span',{class:'tag',text:LABELS[a]||a})))));
 app.append(el('section',{class:'card',style:'margin-top:12px'},el('h2',{text:'Dernières visites'}),
  rows.length?el('div',{class:'tablewrap'},el('table',{},el('thead',{},el('tr',{},['Début','Lieu','Provenance','Appareil','Pages','Actions'].map(h=>el('th',{scope:'col',text:h})))),el('tbody',{},rows))):el('p',{class:'empty',text:'Pas encore de visite enregistrée.'})));
 app.append(el('p',{class:'note',text:'Aucune adresse IP ni cookie n’est conservé : un visiteur est reconnu seulement le temps d’une journée. Les robots et vos propres visites (lien « Ne pas compter mes visites » du portfolio) sont exclus. Données conservées 13 mois.'}));
}

async function refresh(){try{render(await load())}catch(e){sessionStorage.removeItem('cvstats');location.reload()}}

$('#login').addEventListener('submit',async ev=>{ev.preventDefault();pw=$('#pw').value;$('#err').textContent='';
 try{const d=await load();sessionStorage.setItem('cvstats',pw);render(d)}catch(e){$('#err').textContent=e.message}});
if(pw)load().then(render).catch(()=>{sessionStorage.removeItem('cvstats');pw=''});
</script>
</body>
</html>`;
