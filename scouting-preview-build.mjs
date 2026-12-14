import {readFile,writeFile,copyFile,mkdir,readdir} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const root='.vercel/output/static';
const original=await readFile(root+'/index.html','utf8');
await mkdir(root+'/dynasty-engine',{recursive:true});
/* Legacy dynasty tools are a component inside the new scouting shell, not a second visible website. */
const styles=`<style>
.site-header,.mobile-subnav,footer,.footer,.youtube-strip{display:none!important}
/* Only the parent page scrolls. The embedded engine expands to its content. */
html,body{background:#0b180f!important;color:#eef4ed!important;overflow-y:hidden!important;scrollbar-width:none!important}
html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important}
.hero,.trade-hero{padding:27px 0 32px!important;background:linear-gradient(125deg,#15281a,#0d1b11)!important}
.hero h1,.trade-hero h1{font-size:clamp(36px,5vw,62px)!important}
.hero-card,.trade-summary-card,.rankings-panel,.market-card,.trade-team-card,.trade-verdict-card{background:#13241a!important;border-color:#38563e!important}
.btn-primary,.tab.active,.nav-cta{background:#276d39!important;border-color:#3d8d51!important}
a:hover,.rank-cell{color:#8bdfa0!important}
.section{padding:32px 0!important}
.shell{width:min(1150px,calc(100% - 22px))!important}
@media(max-width:650px){.shell{width:calc(100% - 16px)!important}.section{padding:24px 0!important}.hero{padding:19px 0!important}}
</style>`;
// updates-section.js already injects movers-section.js at runtime. Adding a
// second script tag re-evaluated top-level const BBB_MOVER_MODES and crashed
// the embedded dynasty engine, including on player profile pages.
const moverLoader=await readFile(root+'/updates-section.js','utf8');
if(!moverLoader.includes("s.src='/movers-section.js'"))throw new Error('Market Movers runtime loader missing');
const engineWithMovers=original;
/* The legacy engine is embedded for BBB+/account/tools, but its server HTML
   defaults to the original rankings homepage. Hide that old homepage BEFORE
   body paint when the parent opens an account or membership route. Otherwise
   it flashes for several seconds while Supabase membership checks finish. */
const memberPrepaint=`<script>(function(){
  function sync(){
    var route=String(location.hash||'').slice(1).split(/[?&]/)[0];
    var member=/^\\/dynasty-engine\\/?$/.test(location.pathname)&&
      /^(plus|account|watchlist|stats|terms|privacy|billing)$/.test(route);
    document.documentElement.classList.toggle('bbb-embedded-member-boot',member);
  }
  sync();
  window.addEventListener('hashchange',sync);
  window.addEventListener('popstate',sync);
})()</script><style>
html.bbb-embedded-member-boot #rankingsView,
html.bbb-embedded-member-boot #rookieView,
html.bbb-embedded-member-boot #prospectView,
html.bbb-embedded-member-boot #tradeView{display:none!important}
</style>`;
await writeFile(root+'/dynasty-engine/index.html',
  engineWithMovers.replace('</head>', '<meta name="robots" content="noindex,nofollow">'+memberPrepaint+styles+'</head>'));
const publicBuild=process.env.VERCEL_ENV==='production';

// Payment safety: the preview uses the live Supabase project. Until a truly
// isolated Stripe sandbox and membership datastore are connected, do NOT allow
// visitors (including the owner) to start a potentially live Checkout session.
// This modifies only the preview build output, never the source or production.
if(!publicBuild){
 const billingPath=root+'/bbb-plus-v1.js';
 let billingSource=await readFile(billingPath,'utf8');
 const checkoutStart=billingSource.indexOf('  async function checkout(){');
 const portalStart=billingSource.indexOf('  async function portal(){',checkoutStart);
 const followingNav=billingSource.indexOf('  function nav(){',portalStart);
 if(checkoutStart<0||portalStart<0||followingNav<0)
   throw new Error('Could not safely isolate billing handlers for payment-free preview');
 const sandboxCheckoutUrl='https://buy.stripe.com/test_fZu4gs2l73vXaRC1HT4F200';
// Keep live Supabase billing APIs entirely absent in preview bundles.
// The test link is on the isolated Stripe sandbox account and cannot grant a live entitlement.
const cardStart=billingSource.indexOf('  function card(){');
const cardEnd=billingSource.indexOf('  function markup(){',cardStart);
if(cardStart<0||cardEnd<=cardStart)throw new Error('BBB+ card markup could not be located');
let cardSource=billingSource.slice(cardStart,cardEnd);
const btnStart=cardSource.indexOf('const p=price(), active=isActive(), btn=');
const btnEnd=cardSource.indexOf(';\n    return ',btnStart);
if(btnStart<0||btnEnd<0)throw new Error('BBB+ preview checkout button not found');
cardSource=cardSource.slice(0,btnStart)+
  `const p=price(), active=isActive(), btn='<button class="bbb-plus-btn" id="bbbPlusCheckout" type="button">TEST STRIPE CHECKOUT · NO REAL CHARGE</button>'`+
  cardSource.slice(btnEnd);
cardSource=cardSource.replace(
  '<div class="bbb-plus-note">Rankings stay free. Sleeper league connections will also be free for everyone if third-party API permission is granted.',
  '<div class="bbb-plus-note"><strong>PREVIEW TEST MODE:</strong> This uses a separate Stripe sandbox, charges no real money, and will not activate a live BBB+ subscription.<br>Rankings stay free. Sleeper league connections are free if approved.'
);
billingSource=billingSource.slice(0,cardStart)+cardSource+billingSource.slice(cardEnd);
// Card markup changed length; locate the payment functions again before slicing.
const safeCheckoutStart=billingSource.indexOf('  async function checkout(){');
const safePortalStart=billingSource.indexOf('  async function portal(){',safeCheckoutStart);
const safeFollowingNav=billingSource.indexOf('  function nav(){',safePortalStart);
if(safeCheckoutStart<0||safePortalStart<0||safeFollowingNav<0)
  throw new Error('Preview payment handlers missing after card transformation');
const blockedMessage='BBB+ PREVIEW: Billing management is unavailable because this environment is not connected to a test membership datastore.';
 billingSource=billingSource.slice(0,safeCheckoutStart)+
   '  // PREVIEW_PAYMENT_LOCK — No Stripe requests are made by these handlers.\n'+
   '  async function checkout(){const url='+JSON.stringify(sandboxCheckoutUrl)+';const browser=(window.top&&window.top!==window)?window.top:window;browser.location.assign(url);}\n'+
   '  async function portal(){alert('+JSON.stringify(blockedMessage)+');}\n'+
   billingSource.slice(safeFollowingNav);
 // Make the safety state clear before a member even clicks.
 // The primary preview checkout button now opens a sandbox-only Stripe URL.
 if(!billingSource.includes("TEST STRIPE CHECKOUT")||!billingSource.includes("buy.stripe.com/test_"))
   throw new Error('The BBB+ preview did not receive its sandbox checkout button');
 if(billingSource.includes("'/functions/v1/bbb-plus-checkout'")||
    billingSource.includes("'/functions/v1/bbb-plus-portal'"))
   throw new Error('Preview still contains a live payment endpoint call');
 await writeFile(billingPath,billingSource);
 console.log('BBB+ preview payments locked: no live Stripe checkout or billing portal calls.');
}

if(!publicBuild){
 const url='https://buy.stripe.com/test_fZu4gs2l73vXaRC1HT4F200';
 const instruction='<section class="bbb-preview-test-stripe" style="margin:22px auto;max-width:1080px;padding:18px;border:1px solid #3b7a55;background:#0b2417;border-radius:14px;color:#e6f6e9"><strong>STRIPE TEST MODE — NO REAL CHARGES</strong><p>This test checkout is separate from live BBB+ and does not activate a real membership. Use Stripe test card 4242 4242 4242 4242, any future expiration, any three-digit CVC, and any valid ZIP.</p><a style="color:#8ff2b4;text-decoration:underline" target="_blank" rel="noopener noreferrer" href="'+url+'">Open BBB+ sandbox checkout ↗</a></section>';
 const source=root+'/bbb-plus-v1.js';
 let src=await readFile(source,'utf8');
 src=src.replace('  function nav(){', '  function nav(){');
 src += '\n;(function(){function add(){if(!location.hash.includes("plus"))return;let v=document.querySelector("#plusView");if(v&&!v.querySelector(".bbb-preview-test-stripe")){v.insertAdjacentHTML("afterbegin",'+JSON.stringify(instruction)+');}}window.addEventListener("hashchange",()=>setTimeout(add,300));setTimeout(add,1700);setTimeout(add,3500);})();\n';
 await writeFile(source,src);
}
let preview=await readFile('scouting-preview.html','utf8');
// Preserve stylesheet cascade order while reducing six blocking CSS files to one.
// Emit a single, cacheable asset; keep original assets for existing references.
const styleSources=[
  'scouting-green.css','scouting-directory.css','scouting-profile-v5.css',
  'scouting-intelligence-v6.css','scouting-film-room-v1.css','scouting-atmosphere.css',
  'bbb-plus-film-notebook.css'
];
const styleText=(await Promise.all(styleSources.map(file=>readFile(file,'utf8')))).join('\n');
await writeFile(root+'/scouting-styles.css',styleText);
for(const [i,file] of styleSources.entries()){
  if(file==='bbb-plus-film-notebook.css')continue;
  const originalTag='<link rel="stylesheet" href="/'+file+'">';
  if(!preview.includes(originalTag))throw new Error('Missing style link '+file);
  preview=preview.replace(originalTag,i===0?'<link rel="stylesheet" href="/scouting-styles.css">':'');
}
// Warm the public database origin before its API calls start.
// The source shell loads its modules with defer; preserve the load order.
if(!preview.includes('<script defer src="/scouting-profile-v5.js"></script>'))
 throw new Error('Scouting profile module tag missing; cannot insert Film Notebook runtime');
preview=preview.replace('<script defer src="/scouting-profile-v5.js"></script>',
  '<script defer src="/scouting-profile-v5.js"></script>');
preview=preview.replace('</head>',
  '<link rel="preconnect" href="https://twbduhmibbotregdxlla.supabase.co" crossorigin>'+
  '<link rel="dns-prefetch" href="//i.ytimg.com">'+
  '</head>');

if(publicBuild){
  preview=preview.replace('<meta name="robots" content="noindex,nofollow">','<meta name="robots" content="index,follow">')
    .replace('<title>Bobby\'s Big Board — Scouting Platform Preview</title>','<title>Bobby\'s Big Board | Film, Scouting & Dynasty Rankings</title>')
    .replace(/<div class="previewbar">[\s\S]*?<\/div>/,'');
}
await writeFile(root+'/index.html',preview);
await copyFile('scouting-preview.js',root+'/scouting-preview.js');
await copyFile('scouting-dna-lab.js',root+'/scouting-dna-lab.js');
await copyFile('bbb-growth-metrics.js',root+'/bbb-growth-metrics.js');
await copyFile('scouting-samples.js',root+'/scouting-samples.js');
await copyFile('scouting-green.css',root+'/scouting-green.css');
await copyFile('scouting-atmosphere.css',root+'/scouting-atmosphere.css');
await copyFile('scouting-directory.css',root+'/scouting-directory.css');
await copyFile('scouting-profile-v5.js',root+'/scouting-profile-v5.js');
await copyFile('scouting-profile-v5.css',root+'/scouting-profile-v5.css');
await copyFile('scouting-intelligence-v6.js',root+'/scouting-intelligence-v6.js');
await copyFile('scouting-intelligence-v6.css',root+'/scouting-intelligence-v6.css');
await copyFile('bbb-plus-film-notebook.js',root+'/bbb-plus-film-notebook.js');
await copyFile('bbb-plus-film-notebook.css',root+'/bbb-plus-film-notebook.css');
await copyFile('scouting-film-room-v1.js',root+'/scouting-film-room-v1.js');
await copyFile('scouting-film-room-v1.css',root+'/scouting-film-room-v1.css');
/* The existing BBB rich profile UI is available inside scouting pages without a second site header. */
const embed='<script>if(new URLSearchParams(location.search).get("bbbEmbed")==="1")document.documentElement.classList.add("bbb-embed")</script><style>html.bbb-embed .site-header,html.bbb-embed .mobile-subnav,html.bbb-embed .footer,html.bbb-embed .youtube-strip,html.bbb-embed footer,html.bbb-embed .footer-inner{display:none!important}html.bbb-embed body{background:#102218!important}html.bbb-embed .profile-card{border-color:#395c43!important}html.bbb-embed .profile-loading{min-height:300px}html.bbb-embed .profile-route-active{min-height:0!important}html.bbb-embed .profile-header,html.bbb-embed .profile-hero{padding-top:26px!important}</style>';
const profileDir=root+'/seo/players';
let embedded=0;
for(const name of await readdir(profileDir)){
 if(!name.endsWith('.html'))continue;
 const dest=profileDir+'/'+name,body=await readFile(dest,'utf8');
 if(!body.includes('</head>'))continue;
 await writeFile(dest,body.replace('</head>',embed+'</head>'));
 embedded++;
}
console.log('Prepared '+embedded+' original BBB profiles for header-free scouting embeds.');
try{await import('./scouting-espn-headshots.mjs')}catch(e){console.warn('ESPN headshots unavailable during preview build:',e.message);await writeFile(root+'/scouting-headshots.json','{"players":{},"metadata":{"error":"provider unavailable"}}')}
/* Auth-free public YouTube oEmbed metadata, fixed-domain HTTPS request only; no API key or vidIQ. */
const metadataFunctionDir='.vercel/output/functions/api/youtube-meta.func';
await mkdir(metadataFunctionDir,{recursive:true});
await copyFile('scouting-youtube-meta.mjs',metadataFunctionDir+'/index.mjs');
await writeFile(metadataFunctionDir+'/.vc-config.json',JSON.stringify({runtime:'nodejs22.x',handler:'index.mjs',launcherType:'Nodejs',maxDuration:10,shouldAddHelpers:true}));
/* Search/social metadata is emitted into actual HTML at build time for public
   crawlers. Preview deployments remain noindex and disallow crawling. */
const htmlEscape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const canonical='https://bobbysbigboard.com';
const metaPage=(source,{title,description,path,robots})=>{
  let doc=source.replace(/<title>[\s\S]*?<\/title>/i,'<title>'+htmlEscape(title)+'</title>')
    .replace(/<meta name="robots" content="[^"]*">/i,'<meta name="robots" content="'+(robots||'index,follow')+'">');
  const metadata=[
   '<meta name="description" content="'+htmlEscape(description)+'">',
   '<link rel="canonical" href="'+canonical+htmlEscape(path)+'">',
   '<meta property="og:type" content="website">',
   '<meta property="og:site_name" content="Bobby’s Big Board">',
   '<meta property="og:title" content="'+htmlEscape(title)+'">',
   '<meta property="og:description" content="'+htmlEscape(description)+'">',
   '<meta property="og:url" content="'+canonical+htmlEscape(path)+'">',
   '<meta property="og:image" content="'+canonical+'/bbb-share.webp">',
   '<meta name="twitter:card" content="summary_large_image">',
   '<meta name="twitter:title" content="'+htmlEscape(title)+'">',
   '<meta name="twitter:description" content="'+htmlEscape(description)+'">'
  ].join('');
  return doc.replace('</head>',metadata+'</head>');
};
let publicSitemap='';
let routedProfileSlugs=[];
const draftStaticRoutes=[],draftIndexableRoutes=[];
if(publicBuild){
 const landing=[
  ['','Film, Scouting & Dynasty Rankings','Detailed football scouting reports, player film breakdowns, draft prospects and Superflex dynasty rankings from Bobby’s Big Board.'],
  ['players','Football Player Scouting Database','Explore NFL and college prospect scouting, verified athletic profiles, player grades, production, and connected game film.'],
  ['film','Football Film Room','Watch original NFL and draft prospect film breakdowns from Bobby’s Big Board with player-linked scouting reports.'],
  ['draft','NFL Draft Prospects & Scouting Grades','Explore independently graded draft prospects, trait breakdowns, college backgrounds, athletic testing and film.'],
  ['dynasty/rankings','Superflex Dynasty Top 500 Rankings','Current Bobby’s Big Board Superflex dynasty rankings, position rankings and player values.'],
  ['dynasty/trade','Dynasty Trade Calculator','Evaluate fantasy football dynasty trades and player values with the existing BBB trade engine.'],
  ['dynasty/rookies','Rookie Dynasty Rankings','Rookie dynasty fantasy football rankings with independent player scouting context.'],
  ['dynasty/compare','Compare Football Players','Compare player rankings, dynasty value, scouting and production side by side.'],
  ['dynasty/movers','Dynasty Ranking Movers','Risers and fallers in Bobby’s Big Board dynasty rankings.'],
  ['dynasty/updates','Player Updates & Rankings Context','Read natural-language player updates, injuries and roster context for dynasty fantasy football.'],
  ['terms','Terms of Service','Terms of Service for Bobby’s Big Board football analysis and membership features.'],
  ['privacy','Privacy Policy','How Bobby’s Big Board handles account, membership and fantasy-football data.'],
  ['billing','BBB+ Billing Policy','Subscription billing and cancellation terms for BBB+ memberships.']
 ];
 const directory=root+'/seo/scouting';
 await mkdir(directory,{recursive:true});
 await mkdir(directory+'/landing',{recursive:true});
 const entry=landing[0];
 await writeFile(root+'/index.html',metaPage(preview,{title:entry[1]+' | Bobby’s Big Board',description:entry[2],path:'/'}));
 for(const [path,title,description] of landing.slice(1)){
  await writeFile(directory+'/landing/'+path.replaceAll('/','-')+'.html',metaPage(preview,{title:title+' | Bobby’s Big Board',description,path:'/'+path}));
 }

 // Google Search needs meaningful, player-specific HTML even before client-side
 // Supabase hydration. The previous template rendered the exact same generic
 // paragraph for every profile and could be classified as thin / soft 404.
 const API=process.env.BBB_SUPABASE_URL;
 const KEY=process.env.BBB_SUPABASE_KEY;
 if(!API||!KEY)throw new Error('Missing public Supabase build credentials for scouting SEO');
 async function publicRows(table,query){
  const res=await fetch(API+'/rest/v1/'+table+'?'+query,{headers:{apikey:KEY}});
  if(!res.ok)throw new Error('Scouting SEO public '+table+' fetch '+res.status);
  const rows=await res.json();
  if(!Array.isArray(rows))throw new Error('Scouting SEO '+table+' returned non-list data');
  return rows;
 }
 const [profileRows,gradeRows,rankingRows]=await Promise.all([
  publicRows('site_profiles','select=player_key,name,pos,team,college,draft_year,overall_breakdown,latest_weekly_update,weekly_update_date,breakdown_updated&limit=1000'),
  publicRows('site_prospects','select=player_key,name,pos,year,grade,comp,traits,overview,strengths,concerns,projection,development_plan,comp_explanation&limit=600'),
  publicRows('site_dynasty','select=player_key,name,pos,team,rank,pr,overview,latest_update,weekly_update_date&limit=600')
 ]);
 const byProfile=new Map(profileRows.map(row=>[row.player_key,row]));
 const byGrade=new Map(gradeRows.map(row=>[row.player_key,row]));
 const byRank=new Map(rankingRows.map(row=>[row.player_key,row]));
 const normalize=value=>String(value??'').replace(/\s+/g,' ').trim();
 // These are placeholder/auto-NFL narratives, not a usable college or player
 // report. Never publish them as substantive Google-indexable content.
 const filler=/not attached to an active NFL offense|has not logged a \d{4} offensive stat line yet|(?:no sourced|do not have a sourced) \d{4} NFL offensive box score|is a developmental receiver whose dynasty upside depends|no (?:current )?NFL team listed|a complete player scouting evaluation has not been published/i;
 const useful=value=>{const s=normalize(value);return s.length>=115&&!filler.test(s)?s:''};
 const clipText=(v,n=1000)=>{const s=normalize(v);return s.length>n?s.slice(0,n).replace(/\s+\S*$/,'')+'…':s};
 const facts=(label,value)=>value!=null&&String(value).trim()!==''?
   '<div class="bbb-seo-fact"><dt>'+htmlEscape(label)+'</dt><dd>'+htmlEscape(value)+'</dd></div>':'';
 const currentYear=2027;
 const positionNames={QB:'Quarterback',RB:'Running Back',WR:'Wide Receiver',TE:'Tight End'};
 const draftYears=[...new Set([2027,2028,...gradeRows.map(g=>Number(g.year)).filter(y=>Number.isInteger(y)&&y>=2000&&y<=2100)])].sort((a,b)=>b-a);
 const draftNav=year=>'<nav class="bbb-position-grid bbb-static-position-nav" aria-label="Draft position rankings"><a href="/draft/'+year+'"><strong>All prospects</strong><small>Big board →</small></a>'+Object.entries(positionNames).map(([pos,name])=>'<a href="/draft/'+year+'/'+pos.toLowerCase()+'"><strong>'+htmlEscape(name)+'</strong><small>'+pos+' rankings →</small></a>').join('')+'</nav>';
 const boardRows=(year,pos)=>gradeRows.filter(g=>Number(g.year)===year&&(!pos||g.pos===pos)&&g.grade!=null&&Number.isFinite(Number(g.grade))&&/^[a-z0-9-]+$/.test(g.player_key)).sort((a,b)=>Number(b.grade)-Number(a.grade)||String(a.name).localeCompare(String(b.name)));
 const draftPage=(year,pos,route)=>{
   const rows=boardRows(year,pos);
   const label=year+' NFL Draft '+(pos?positionNames[pos]+' Rankings':'Big Board');
   const content='<section class="section bbb-static-draft" data-bbb-static-draft data-route="'+htmlEscape(route)+'"><div class="wrap"><div class="eyebrow">BOBBY’S BIG BOARD · INDEPENDENT FILM SCOUTING</div><h1>'+htmlEscape(label)+'</h1><p class="lead">Original scouting reports and prospect grades by Bobby Wilson. Free to read. Rankings reflect recorded evaluations, not official draft declarations.</p>'+draftNav(year)+'<p class="bbb-draft-archives">Draft classes: '+draftYears.map(y=>'<a href="/draft/'+y+'">'+y+'</a>').join(' · ')+'</p>'+(rows.length?'<div class="bbb-static-table"><table><thead><tr><th scope="col">Rank</th><th scope="col">Prospect</th><th scope="col">Position</th><th scope="col">College</th><th scope="col">BBB grade</th></tr></thead><tbody>'+rows.map((g,i)=>'<tr><td>'+(i+1)+'</td><td><a href="/scouting/'+htmlEscape(g.player_key)+'">'+htmlEscape(g.name)+'</a></td><td>'+htmlEscape(g.pos)+'</td><td>'+htmlEscape(byProfile.get(g.player_key)?.college||'—')+'</td><td>'+htmlEscape(Number(g.grade).toFixed(1))+'</td></tr>').join('')+'</tbody></table></div>':'<p>Scouting grades for this group are not published yet. Browse the other positions for recorded evaluations.</p>')+'<p><a class="sectionlink" href="/film">Watch film breakdowns →</a> · <a class="sectionlink" href="/dynasty/rankings">Explore dynasty rankings →</a></p></div></section>';
   const path=route==='/draft'?'/draft/'+year:route;
   const doc=metaPage(preview,{title:label+' & Scouting Reports | Bobby’s Big Board',description:'Free '+label.toLowerCase()+' with independent grades, player profiles and original scouting reports by Bobby Wilson.',path,robots:rows.length?'index,follow':'noindex,follow'}).replace(/<main id="app">[\s\S]*?<\/main>/,'<main id="app">'+content+'</main>');
   if(!doc.includes(content))throw new Error('Draft SEO markup was not generated for '+route);
   return {doc,rows};
 };
 const draftRoot=draftPage(currentYear,null,'/draft');
 if(!draftRoot.rows.length)throw new Error('Draft SEO board missing graded players');
 await writeFile(directory+'/landing/draft.html',draftRoot.doc);
 for(const year of draftYears)for(const pos of [null,...Object.keys(positionNames)]){
   const route='/draft/'+year+(pos?'/'+pos.toLowerCase():'');
   const file='draft-'+year+(pos?'-'+pos.toLowerCase():'')+'.html';
   const {doc,rows}=draftPage(year,pos,route);
   await writeFile(directory+'/landing/'+file,doc);
   draftStaticRoutes.push({src:route+'/?$',dest:'/seo/scouting/landing/'+file});
   if(rows.length)draftIndexableRoutes.push(route);
 }
 const homeContent='<section class="hero"><div class="wrap"><div class="eyebrow">INDEPENDENT FOOTBALL SCOUTING</div><h1>Football, beyond the box score.</h1><p class="lead">Free original NFL Draft scouting reports, film breakdowns, player grades and dynasty football tools by Bobby Wilson.</p><div class="actions"><a class="primary" href="/draft/2027">2027 NFL Draft Big Board →</a><a class="secondary" href="/film">Film Room →</a></div></div></section><section class="section"><div class="wrap"><h2>Explore the 2027 class</h2>'+draftNav(2027)+'<h2>More football analysis</h2><p><a href="/players">Player directory</a> · <a href="/dynasty/rankings">Superflex Top 500</a> · <a href="/dynasty/trade">Trade calculator</a> · <a href="/dynasty/rookies">Rookie rankings</a></p></div></section>';
 await writeFile(root+'/index.html',metaPage(preview,{title:'NFL Draft Scouting, Film & Dynasty Rankings | Bobby’s Big Board',description:'Free original NFL Draft reports, prospect grades, football film breakdowns and Superflex dynasty rankings by Bobby Wilson.',path:'/'}).replace(/<main id="app">[\s\S]*?<\/main>/,'<main id="app">'+homeContent+'</main>'));
 const profileFiles=await readdir(profileDir);
 const profileSlugs=[],indexableSlugs=[];
 const skipAliases=new Set(['michael-penix','ben-sinnot','lequint-allen','erick-all']);
 for(const filename of profileFiles){
  if(!filename.endsWith('.html'))continue;
  const slug=filename.slice(0,-5);
  const old=await readFile(profileDir+'/'+filename,'utf8');
  const oldTitle=old.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'';
  const fallbackName=oldTitle.replace(/&amp;/g,'&').split(/\s+(?:\d{4}\s+)?(?:Dynasty|NFL Draft|Scouting|Player|Stats|Fantasy)\b|\s+\|/i)[0].trim()
    ||slug.split('-').map(x=>x.charAt(0).toUpperCase()+x.slice(1)).join(' ');
  const p=byProfile.get(slug)||{},g=byGrade.get(slug)||{},r=byRank.get(slug)||{};
  const person=p.name||g.name||r.name||fallbackName;
  const pos=p.pos||g.pos||r.pos||'';
  const team=p.team||r.team||'';
  const college=p.college||'';
  const draftYear=p.draft_year||g.year||'';
  const ownedReport=useful(g.overview);
  const analysis=ownedReport||useful(p.overall_breakdown)||useful(r.overview);
  const futureProspect=Number(draftYear)>new Date().getUTCFullYear();
  const note=futureProspect?'':useful(p.latest_weekly_update||r.latest_update);
  const traitRows=Object.entries(g.traits&&typeof g.traits==='object'?g.traits:{})
   .filter(([name,value])=>name&&Number.isFinite(Number(value)))
   .slice(0,8);
  const graded=g.grade!=null&&Number.isFinite(Number(g.grade))&&traitRows.length>=3;
  const canIndex=!skipAliases.has(slug)&&Boolean(analysis||note||graded);
  const gradeCaption=graded?Number(g.grade).toFixed(1)+'/100':'';
  const context=[pos,team&&team!=='FA'?team:'',college, draftYear?draftYear+' draft class':''].filter(Boolean).join(' · ');
  const title=person+' — '+(futureProspect?draftYear+' NFL Draft Scouting Report & Grade':'Football Scouting & Dynasty')+' | Bobby’s Big Board';
  const description=clipText(analysis||note||([person,context,gradeCaption&&'BBB grade '+gradeCaption,g.comp&&'Pro comp: '+g.comp].filter(Boolean).join('. ')),165);
  const details='<dl class="bbb-seo-details" aria-label="Verified player information">'+
   facts('Position',pos)+facts('NFL team',team&&team!=='FA'?team:'')+
   facts('College',college)+facts('Draft class',draftYear)+
   facts('BBB prospect grade',gradeCaption)+facts('Pro comparison',graded?g.comp:'')+
   facts('BBB dynasty rank',r.rank!=null?'#'+r.rank:'')+'</dl>';
  const gradeDetails=graded?
   '<section class="bbb-seo-grade"><h2>Prospect evaluation</h2><p>Bobby’s Big Board rates '+htmlEscape(person)+' '+htmlEscape(gradeCaption)+
   (g.comp?' with a stylistic NFL comparison to '+htmlEscape(g.comp)+'.':'.')+
   ' These are the recorded scouting traits, not estimates.</p><ul>'+
   traitRows.map(([name,value])=>'<li>'+htmlEscape(name)+': '+htmlEscape(value)+'</li>').join('')+
   '</ul></section>':'';
  const reportBlock=analysis?'<section class="bbb-seo-report"><h2>Scouting report</h2><p>'+htmlEscape(clipText(analysis,1800))+'</p></section>':'';
  const publishedSections=[['How he wins',g.strengths],['Areas for improvement',g.concerns],['NFL projection',g.projection],['Development plan',g.development_plan],['Pro comparison explanation',g.comp_explanation]].filter(([,v])=>String(v??'').trim()).map(([label,v])=>'<section class="bbb-seo-report"><h2>'+htmlEscape(label)+'</h2><p>'+htmlEscape(v)+'</p></section>').join('');
  const updateBlock=note?'<section class="bbb-seo-update"><h2>Latest player evaluation</h2><p>'+htmlEscape(clipText(note,1150))+'</p></section>':'';
  const staticProfile='<section class="section bbb-seo-player-intro" id="bbbSeoPlayerIntro" aria-label="Player scouting overview">'+
   '<div class="wrap"><div class="eyebrow">BOBBY’S BIG BOARD · PLAYER SCOUTING</div><h1>'+htmlEscape(person)+'</h1>'+
   (context?'<p class="bbb-seo-context">'+htmlEscape(context)+'</p>':'')+
   details+reportBlock+publishedSections+gradeDetails+updateBlock+
   (!canIndex?'<p>Scouting coverage is being prepared. A full evaluation has not yet been published for this player.</p>':'')+
   '<nav aria-label="Explore more football analysis"><a class="sectionlink" href="/film">Film Room</a> · <a class="sectionlink" href="/players">Player Directory</a> · <a class="sectionlink" href="/draft">NFL Draft Hub</a></nav></div></section>';
  const seoShell=metaPage(preview,{title,description,path:'/scouting/'+slug,robots:canIndex?'index,follow':'noindex,follow'});
  let staticDoc=seoShell.replace(/<main id="app">[\s\S]*?<\/main>/,'<main id="app">'+staticProfile+'</main>');
  if(!staticDoc.includes('id="bbbSeoPlayerIntro"'))throw new Error('Player-specific SEO HTML was not generated for '+slug);
  staticDoc=staticDoc.replace('</head>','<style>.bbb-seo-player-intro{padding:38px 0 65px}.bbb-seo-player-intro .wrap{max-width:950px}.bbb-seo-player-intro h1{font-size:clamp(38px,6vw,66px);line-height:1.1;margin:10px 0 18px}.bbb-seo-context{color:#add9bb;font-weight:750}.bbb-seo-details{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0}.bbb-seo-fact{padding:10px 13px;min-width:100px;border-radius:9px;background:#0b2617;border:1px solid #285c3f}.bbb-seo-fact dt{font-size:10px;color:#8cad95;text-transform:uppercase}.bbb-seo-fact dd{font-size:14px;margin:4px 0 0;color:#e7ffec}.bbb-seo-player-intro section{margin:20px 0}.bbb-seo-player-intro h2{font-size:20px;margin:16px 0 8px}.bbb-seo-player-intro p,.bbb-seo-player-intro li{font-size:14px;line-height:1.75;color:#c8dacd}.bbb-seo-grade ul{columns:2;max-width:670px}.bbb-seo-player-intro nav{margin-top:24px}</style></head>');
  await writeFile(directory+'/'+slug+'.html',staticDoc);
  profileSlugs.push(slug);
  if(canIndex&&!skipAliases.has(slug))indexableSlugs.push({slug,modified:p.weekly_update_date||p.breakdown_updated||null});
 }
 routedProfileSlugs=profileSlugs.slice();
 const siteRoutes=landing.map(x=>x[0]).filter(x=>!['terms','privacy','billing','draft'].includes(x));
 const urls=[...siteRoutes.map(x=>({url:canonical+'/'+x,modified:null})),
  ...draftIndexableRoutes.map(path=>({url:canonical+path,modified:null})),
  ...indexableSlugs.map(x=>({url:canonical+'/scouting/'+x.slug,modified:x.modified}))];
 publicSitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  urls.map(({url,modified})=>'  <url><loc>'+htmlEscape(url)+'</loc>'+(modified&&/^\d{4}-\d{2}-\d{2}/.test(modified)?'<lastmod>'+htmlEscape(String(modified).slice(0,10))+'</lastmod>':'')+'</url>').join('\n')+'\n</urlset>\n';
 await writeFile(root+'/sitemap.xml',publicSitemap);
 if(indexableSlugs.length<400)throw new Error('Scouting SEO coverage unexpectedly low: '+indexableSlugs.length+' eligible pages');
 console.log('Scouting SEO: '+profileSlugs.length+' player routes; '+indexableSlugs.length+' with substantive static content and indexable canonicals. Thin profiles are noindex and absent from sitemap.');}

// Only known generated slugs route to static HTML; unknown paths hit 404.
const scoutingGroups=new Map();
for(const slug of routedProfileSlugs){
 if(!/^[a-z0-9-]+$/.test(slug))continue;
 const key=slug[0],group=scoutingGroups.get(key)||[];
 group.push(slug);scoutingGroups.set(key,group);
}
const scoutingStaticRoutes=[...scoutingGroups.values()].map(slugs=>({
 src:'/scouting/('+slugs.sort((a,b)=>b.length-a.length).join('|')+')/?$',
 dest:'/seo/scouting/$1.html'
}));
let config=JSON.parse(await readFile('.vercel/output/config.json','utf8'));
config.routes=[
 {src:'/players/?',dest:publicBuild?'/seo/scouting/landing/players.html':'/index.html'},
 {src:'/film/?',dest:publicBuild?'/seo/scouting/landing/film.html':'/index.html'},
 {src:'/draft/?',dest:publicBuild?'/seo/scouting/landing/draft.html':'/index.html'},
 ...(publicBuild?draftStaticRoutes:[{src:'/draft/[0-9]{4}(?:/(qb|rb|wr|te))?/?$',dest:'/index.html'}]),
 {src:'/player/([^/]+)/?',dest:'/scouting/$1',status:308},
 {src:'/scouting/michael-penix/?',dest:'/scouting/michael-penix-jr',status:308},
 {src:'/scouting/ben-sinnot/?',dest:'/scouting/ben-sinnott',status:308},
 {src:'/scouting/lequint-allen/?',dest:'/scouting/lequint-allen-jr',status:308},
 {src:'/scouting/erick-all/?',dest:'/scouting/erick-all-jr',status:308},
 ...(publicBuild?scoutingStaticRoutes:[{src:'/scouting/([^/]+)/?',dest:'/index.html'}]),
 // An unrecognized player slug cannot be served as the homepage.
 ...(publicBuild?[{src:'/scouting/([^/]+)/?',status:404,dest:'/404.html'}]:[]),
 {src:'/dynasty/?',dest:'/index.html'},
 {src:'/dynasty/(rankings|trade|compare|rookies|movers|updates|watchlist|stats)/?',dest:'/index.html'},
 {src:'/plus/?',dest:'/draft',status:308},
 {src:'/(account|watchlist|stats|terms|privacy|billing)/?',dest:'/index.html'},
 {src:'/rankings/?',dest:'/dynasty/rankings',status:308},
 {src:'/rookies/?',dest:'/dynasty/rookies',status:308},
 {src:'/prospects/?',dest:'/draft',status:308},
 {src:'/trade/?',dest:'/dynasty/trade',status:308},
 {src:'/compare/?',dest:'/dynasty/compare',status:308},
 {src:'/movers/?',dest:'/dynasty/movers',status:308},
 {src:'/updates/?',dest:'/dynasty/updates',status:308},
 {src:'/dynasty-engine/?',dest:'/dynasty-engine/index.html'},
 ...config.routes
];
await writeFile('.vercel/output/config.json',JSON.stringify(config,null,2));
await writeFile(root+'/404.html','<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Player not found | Bobby’s Big Board</title><style>body{margin:0;font:16px/1.6 system-ui;background:#07150c;color:#e5fae8;display:grid;place-items:center;min-height:100vh}main{max-width:620px;padding:30px}a{color:#71e3a0}</style></head><body><main><h1>Player profile not found</h1><p>This scouting page is not available. You can browse all recorded player evaluations in the directory.</p><p><a href="/players">Player Directory</a> · <a href="/draft">NFL Draft Hub</a></p></main></body></html>');
if(publicBuild){
  await writeFile(root+'/robots.txt','User-agent: *\\nDisallow: /admin\\nDisallow: /dynasty-engine\\nDisallow: /account\\nDisallow: /watchlist\\nDisallow: /seo\\nSitemap: https://bobbysbigboard.com/sitemap.xml\\n'.replaceAll('\\n','\n'));
}else{
  await writeFile(root+'/robots.txt','User-agent: *\\nDisallow: /\\n'.replaceAll('\\n','\n'));
}
// Validate the FINAL preview output. Earlier QA checks run before this script
// replaces the legacy index, so they cannot catch missing scouting assets.
const qaErrors=[];
const builtPreview=await readFile(root+'/index.html','utf8');
const builtEngine=await readFile(root+'/dynasty-engine/index.html','utf8');
if(!builtEngine.includes('})()</script><style>')||
   !builtEngine.includes('bbb-embedded-member-boot')||
   !builtEngine.includes('html.bbb-embedded-member-boot #rankingsView')||
   !builtEngine.includes('plus|account|watchlist|stats|terms|privacy|billing'))
  throw new Error('Embedded member prepaint guard missing: legacy homepage would flash behind BBB+');
for(const [label,doc] of [['preview',builtPreview],['dynasty engine',builtEngine]]){
 if(!doc.includes('rel="icon"')||!doc.includes('href="/favicon.png"'))
   qaErrors.push(label+': missing BBB browser favicon');
 if(!doc.includes('rel="apple-touch-icon"'))
   qaErrors.push(label+': missing BBB mobile bookmark icon');
}
const png=await readFile(root+'/favicon.png');
if(png.length<1024||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')
 qaErrors.push('BBB favicon is missing or invalid');
if(!builtPreview.includes('src="/scouting-preview.js"'))qaErrors.push('Scouting app boot script missing');
if(!builtPreview.includes('href="/scouting-styles.css"'))qaErrors.push('Consolidated scouting CSS missing');
if(!builtEngine.includes('src="/updates-section.js"')||!moverLoader.includes("s.src='/movers-section.js'"))
  qaErrors.push('Market Movers dynamic loader missing from dynasty engine');
if(!builtEngine.includes('src="/profile-ui-redesign-preview.js"'))qaErrors.push('Player art/profile module missing from dynasty engine');
if(!builtEngine.includes('src="/bbb-plus-v1.js"'))qaErrors.push('BBB+ membership module missing from dynasty engine');
if(!builtEngine.includes('src="/account-v1-preview.js"')||!builtEngine.includes('src="/account-auth-cleanup.js"'))
 qaErrors.push('BBB account and password-recovery modules missing from dynasty engine');
const billingJs=await readFile(root+'/bbb-plus-v1.js','utf8');
if(publicBuild){
 if(!billingJs.includes('openStripePage(d.url,"checkout")')||!billingJs.includes('openStripePage(d.url,"billing")')||
    !billingJs.includes('browser.location.assign(target.href)'))
   qaErrors.push('Production Stripe checkout/portal must navigate the outer browser window');
}else{
 if(!billingJs.includes('PREVIEW_PAYMENT_LOCK')||
    !billingJs.includes('TEST STRIPE CHECKOUT')||
    !billingJs.includes('buy.stripe.com/test_')||
    billingJs.includes("'/functions/v1/bbb-plus-checkout'")||
    billingJs.includes("'/functions/v1/bbb-plus-portal'"))
   qaErrors.push('PREVIEW PAYMENT LOCK FAILED: expected sandbox-only checkout');
}
const authJs=await readFile(root+'/account-auth-cleanup.js','utf8');
if(!authJs.includes('/auth/v1/recover')||!authJs.includes('handleAuthCallback'))
 qaErrors.push('Account confirmation/reset callbacks missing');
const signupJs=await readFile(root+'/account-v1-preview.js','utf8');
if(!signupJs.includes("signup?redirect_to=\u0024{encodeURIComponent(callbackUrl)}")||
   !signupJs.includes("bbbAccountReturnOrigin()+'/account'"))
 qaErrors.push('Signup confirmation must use stable BBB callback URL');
if(!authJs.includes('bbbAccountReturnOrigin()}/account?'))
 qaErrors.push('Password resets must use stable BBB account callback URL');
try{
 const a=signupJs.indexOf('const BBB_PREVIEW_AUTH_BRANCH=');
 const b=signupJs.indexOf('let bbbAccountSession=',a);
 if(a<0||b<a)throw new Error('Account return-origin helper missing');
 const callbackCode=signupJs.slice(a,b)+'; bbbAccountReturnOrigin()';
 const stable='https://bobbys-big-board-v2-git-preview-scou-92f477-bobbywilsonbtw-2065.vercel.app';
 const originFor=(hostname,origin)=>runInNewContext(callbackCode,{location:{hostname,origin}},{timeout:1000});
 if(originFor('bobbys-big-board-v2-ihwj4i4gi-bobbywilsonbtw-2065.vercel.app','https://bobbys-big-board-v2-ihwj4i4gi-bobbywilsonbtw-2065.vercel.app')!==stable||
    originFor('bobbys-big-board-v2-git-preview-scou-92f477-bobbywilsonbtw-2065.vercel.app',stable)!==stable||
    originFor('bobbysbigboard.com','https://bobbysbigboard.com')!=='https://bobbysbigboard.com')
   throw new Error('Stable preview and live-domain redirect selection failed');
 console.log('Auth redirect behavioral QA passed: immutable preview branch URL and official production domain.');
}catch(error){qaErrors.push('Account redirect behavioral QA failed: '+error.message)}
if(!authJs.includes('showAuthLinkError')||!authJs.includes("params.has('error_description')")||
   !authJs.includes('Never keep an invalid token'))
 qaErrors.push('Expired confirmation/password-reset links must clear tokens and show an error');
const scoutingJs=await readFile(root+'/scouting-preview.js','utf8');
if(!scoutingJs.includes('(?:access_token|error|error_description)'))
 qaErrors.push('Outer scouting routes must forward failed auth callbacks to account page');

if(!scoutingJs.includes('checkoutSearch+"#"+which'))
 qaErrors.push('Stripe checkout return not forwarded to BBB+ embedded account');

// Exercise the actual shipped Film Room catalog code, not a duplicate
// implementation. This catches unpublished, orphaned and duplicate videos
// leaking into either the Film Room or individual player profiles.
try {
 const filmJs=await readFile(root+'/scouting-film-room-v1.js','utf8');
 const isolated={};
 runInNewContext(filmJs,{window:isolated,sessionStorage:{getItem:()=>null},document:{}},{timeout:1500});
 const buildCatalog=isolated.BBB_FILM_ROOM?.catalog;
 if(typeof buildCatalog!=='function')throw new Error('film catalog factory unavailable');
 const profiles=[
  {player_key:'qa-nfl',name:'QA NFL Player',team:'NYJ',pos:'RB',draft_year:2024},
  {player_key:'qa-prospect',name:'QA Prospect',team:'',pos:'WR',draft_year:2028}
 ];
 const prospects=[{player_key:'qa-prospect',year:2028}];
 const approved=[
  {video_id:'abcDEFGHijk',player_key:'qa-nfl',title:'Published NFL Film',video_type:'rookie_film',editorial_status:'approved',created_at:'2026-10-20T00:00:00Z'},
  {video_id:'XYZabcdef12',player_key:'qa-prospect',title:'Published Prospect Film',video_type:'prospect_breakdown',editorial_status:'approved',created_at:'2026-10-22T00:00:00Z'},
  {video_id:'12345678901',player_key:'qa-nfl',title:'Private draft must stay hidden',editorial_status:'draft'},
  {video_id:'short',player_key:'qa-nfl',title:'Bad ID must stay hidden',editorial_status:'approved'},
  {video_id:'abcDEFGHijk',player_key:'qa-nfl',title:'Duplicate must stay hidden',editorial_status:'approved'},
  {video_id:'abcdefghijkl',player_key:'qa-missing',title:'Orphan must stay hidden',editorial_status:'approved'}
 ];
 const catalog=buildCatalog(approved,[],profiles,prospects);
 if(catalog.length!==2||
    catalog[0].video_id!=='XYZabcdef12'||
    catalog[0].category!=='prospect'||
    catalog[1].video_id!=='abcDEFGHijk'||
    catalog[1].category!=='nfl')
   throw new Error('published film filtering, matching, sort or category failed');
 console.log('Film Room behavioral QA passed: approved-only, player matching, ID/duplicate guards, categories, newest-first.');
// Verify each cross-section player link uses the same canonical route. Film
// Room passes a string player key, while directory/compare pass a player row.
// Exercising the actual shipped callbacks prevents /scouting/undefined.
 const decls=['PROFILE_ALIASES','canonicalKey','purl'].map(name=>{
   const line=scoutingJs.split('\n').find(x=>x.startsWith('const '+name+'='));
   if(!line)throw new Error('Missing player URL helper '+name);
   return line;
 });
 const linkToPlayer=runInNewContext(decls.join('\n')+'\npurl',{}, {timeout:1200});
 for(const key of ['kc-concepcion','bhayshul-tuten','adonai-mitchell','kj-duff','michael-penix']){
   const expected='/scouting/'+(key==='michael-penix'?'michael-penix-jr':key);
   if(linkToPlayer(key)!==expected||linkToPlayer({player_key:key})!==expected)
     throw new Error('Player URL mismatch for '+key);
 }
 if(linkToPlayer(null)!=='/players')
   throw new Error('Missing player key must fall back to directory');
 const detailStart=filmJs.indexOf('function detail(');
 const detailEnd=filmJs.indexOf('\nfunction attach(',detailStart);
 if(detailStart<0||detailEnd<0)throw new Error('Film Room profile CTA renderer missing');
 const renderFilmDetail=runInNewContext(filmJs.slice(detailStart,detailEnd)+'\ndetail',
   {youtubeUrl:id=>'https://www.youtube.com/watch?v='+id,mustWatchExternally:()=>false,chaptersMarkup:()=>''},{timeout:1200});
 const video={video_id:'abcDEFGHijk',player_key:'kc-concepcion',player_name:'KC Concepcion',
   player_college:'Texas A&M',title:'KC Film Breakdown',category_label:'NFL Film'};
 const detailHtml=renderFilmDetail(video,x=>String(x),linkToPlayer,false);
 if(!detailHtml.includes('href="/scouting/kc-concepcion"')||
    detailHtml.includes('/scouting/undefined')||
    !detailHtml.includes('https://www.youtube.com/watch?v=abcDEFGHijk'))
   throw new Error('Film Room player CTA must point to the real KC scouting profile');
 const nativeProfile=await readFile(root+'/scouting-profile-v5.js','utf8');
 if(nativeProfile.includes('Classic full profile ↗')||
    !nativeProfile.includes('href="/dynasty/rankings">Explore Top 500 ↗'))
   throw new Error('Scouting profile links back to itself through /player redirect');
 console.log('Scouting link QA passed: player row/key parity, Film Room CTA, aliases, fallback and dynasty route.');
}catch(error){qaErrors.push('Film Room behavioral QA failed: '+error.message)}

const assetChecks=['scouting-preview.js','scouting-styles.css','scouting-profile-v5.js',
  'bbb-plus-film-notebook.js','bbb-plus-film-notebook.css',
 'scouting-intelligence-v6.js','scouting-film-room-v1.js','scouting-samples.js',
 'scouting-headshots.json','bbb-growth-metrics.js','bbb-core.js','movers-section.js',
 'profile-ui-redesign-preview.js','dynasty-engine/index.html'];
for(const asset of assetChecks){
 try{const bytes=await readFile(root+'/'+asset);if(bytes.length<50)qaErrors.push(asset+': unexpectedly empty')}
 catch(error){qaErrors.push(asset+': missing ('+error.code+')')}
}
try{
 const headshots=JSON.parse(await readFile(root+'/scouting-headshots.json','utf8'));
 if(Object.keys(headshots.players||{}).length<450)qaErrors.push('Player PNG manifest coverage unexpectedly low');
}catch(error){qaErrors.push('Player PNG manifest invalid: '+error.message)}
if(publicBuild){
 for(const slug of ['kc-concepcion','drake-maye','drew-mestemaker']){
  try{
   const doc=await readFile(root+'/seo/scouting/'+slug+'.html','utf8');
   const displayName=slug==='kc-concepcion'?'KC Concepcion':slug==='drake-maye'?'Drake Maye':'Drew Mestemaker';
   if(!doc.includes('id="bbbSeoPlayerIntro"')||
      !doc.includes('<h1>'+displayName+'</h1>')||
      !doc.includes('rel="canonical"')||
      !doc.includes('href="/film"')||
     !doc.includes('<h2>Scouting report</h2>'))
    qaErrors.push('Crawler-readable scouting profile missing for '+slug);
  }catch(err){qaErrors.push('Static scouting SEO QA failed for '+slug+': '+err.message)}
 }
}
if(!config.routes.some(route=>route.src.startsWith('/scouting/')))
 qaErrors.push('Scouting profile deep-link routing missing');
if(!config.routes.some(route=>route.src.includes('/dynasty/')))
 qaErrors.push('Dynasty tools routing missing');
// Growth-sprint regression tests. Run on the actual final build output so
// content upgrades cannot silently replace live film with stale hardcoding.
try{
 const scouting=await readFile(root+'/scouting-preview.js','utf8');
 const film=await readFile(root+'/scouting-film-room-v1.js','utf8');
 const guide=await readFile(root+'/scouting-styles.css','utf8');
 if(!scouting.includes('featuredFilmHtml(filmList()[0])')||
    !scouting.includes('homeFeature')||
    !scouting.includes('homeMovers')||
    !scouting.includes('query("movers","site_movers"')||
    scouting.includes('Parker Washington: Better Than You Think'))
   throw new Error('Homepage must derive featured film and ranking risers from live content');
 if(!film.includes('function relatedFilms(')||!film.includes('data-film-next')||
    !film.includes('onChange(chosen)')||!film.includes('video.description'))
   throw new Error('Film Room related studies or descriptions not enabled');
 const start=film.indexOf('function relatedFilms('),end=film.indexOf('function watchNextMarkup(',start);
 if(start<0||end<start)throw new Error('Watch Next selection function missing');
 const pickRelated=runInNewContext(film.slice(start,end)+'\nrelatedFilms',{}, {timeout:1200});
 const focused={video_id:'AAAAAAAAAAA',player_key:'one',player_position:'WR',category:'nfl',player_team:'NYJ'};
 const other=[
  focused,
  {video_id:'BBBBBBBBBBB',player_key:'two',player_position:'RB',category:'nfl',player_team:'DAL'},
  {video_id:'CCCCCCCCCCC',player_key:'three',player_position:'WR',category:'nfl',player_team:'GB'},
  {video_id:'DDDDDDDDDDD',player_key:'one',player_position:'WR',category:'nfl',player_team:'NYJ'}
 ];
 const suggestions=pickRelated(other,focused);
 if(suggestions.length!==3||suggestions[0].video_id!=='DDDDDDDDDDD'||
   suggestions.some(v=>v.video_id===focused.video_id))
   throw new Error('Watch Next must prefer closely related film without repeating current');
 if(!builtPreview.includes('https://discord.gg/J26MZPyu6q')||
    !builtPreview.includes('UCksffvipLdUOO4GGh4Lq_Fg')||
    !guide.includes('.bbb-home-mover')||
    !guide.includes('.bbb-film-next-grid'))
   throw new Error('Community discovery and responsive navigation styling missing');
 if(!scouting.includes('title,description,video_type,editorial_status'))
   throw new Error('Published film descriptions not queried');
 console.log('Growth sprint QA passed: newest film, rank risers, related studies, verified community links and approved notes.');
}catch(error){qaErrors.push('Growth sprint QA failed: '+error.message)}
// The same shipped Scouting DNA rules power player profiles and the Compare Lab.
try{
 const dnaJs=await readFile(root+'/scouting-dna-lab.js','utf8');
 const namespace={};
 runInNewContext(dnaJs,{window:namespace},{timeout:1500});
 const dna=namespace.BBB_SCOUTING_DNA;
 if(!dna||typeof dna.traits!=='function'||typeof dna.profile!=='function'||typeof dna.lab!=='function')
  throw new Error('Shared DNA and Lab module not exported');
 const saved={grade:79.5,traits:{Speed:8.5,Acceleration:9,Releases:4,Catching:3,'Projected Draft Capital':4,Analytics:6}};
 const scored=dna.traits(saved);
 if(scored.length!==4||scored.find(x=>x.name==='Speed')?.max!==10||
   scored.find(x=>x.name==='Catching')?.max!==5||
   scored.some(x=>/Draft Capital|Analytics/.test(x.name)))
   throw new Error('DNA did not preserve original BBB 5/10 scales or excluded non-film context');
 const html=dna.profile({p:{player_key:'kc-concepcion',name:'KC Concepcion',overall_breakdown:'Approved film notes'},g:saved,videos:[],esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')});
 if(!html.includes('Scouting DNA')||!html.includes('79.5')||
   !html.includes('/dynasty/compare?left=kc-concepcion')||
   html.includes('Not graded'))
   throw new Error('Player DNA card did not render source-based grades and direct lab link');
 const missing=dna.profile({p:{player_key:'no-grades',name:'Ungraded Player'},g:null,videos:[]});
 if(!missing.includes('No individual scouting traits')||!missing.includes('Not graded'))
   throw new Error('Missing evaluations must be explicit, not invented');
 if(!builtPreview.includes('src="/scouting-dna-lab.js"')||
    !scoutingJs.includes('BBB_SCOUTING_DNA.lab')||
    !builtPreview.includes('href="/dynasty/compare" data-nav="compare"')||
    !builtPreview.includes('Comparison Lab'))
   throw new Error('Comparison Lab navigation or script wiring incomplete');
 console.log('Scouting DNA & Comparison Lab QA passed: recorded scales, zero fabricated grades, player tab, shared data, navigation.');
}catch(error){qaErrors.push('Scouting DNA & Comparison Lab QA failed: '+error.message)}
// Lab V2: only meaningful, comparable metrics may glow. Section winners
// are counted equally; portrait data reuses the existing safe headshot path.
try {
 const v2Js=await readFile(root+'/scouting-dna-lab.js','utf8');
 const v2Css=await readFile(root+'/scouting-styles.css','utf8');
 const v2={};
 runInNewContext(v2Js,{window:v2},{timeout:1800});
 const edge=v2.BBB_SCOUTING_DNA?.edgeFor;
 const tally=v2.BBB_SCOUTING_DNA?.edgeTotals;
 if(typeof edge!=='function'||typeof tally!=='function')
  throw new Error('Pure comparison winner helpers missing');
 if(edge(4.43,4.51,'lower')!=='left'||
    edge(4.43,4.51,'higher')!=='right'||
    edge(72,74,null)!=='neutral'||
    edge(null,3,'higher')!=='neutral'||
    edge(4,4,'higher')!=='even'||
    tally(['left','right','neutral']).winner!=='even'||
    tally(['left','left','right']).winner!=='left')
  throw new Error('MUT-style glow rules misclassified a stat or tally');
 if(!v2Js.includes('bbb-lab-card-art')||
    !v2Js.includes('bbb-lab-overall')||
    !v2Js.includes('bbb-lab-section-edge')||
    !scoutingJs.includes('setTitle,portrait,esc')||
    !scoutingJs.includes('||path==="/dynasty/compare"')||
    !v2Css.includes('.bbb-lab-player-photo')||
    !v2Css.includes('.bbb-lab-cell-win'))
  throw new Error('New player portraits, score display or lab styling missing');
 if(!v2Js.includes('bbb-lab-trait-head')||
    !v2Js.includes('bbb-lab-trait-edge-label')||
    !v2Css.includes('Comparison Lab V2.1: single-column')||
    !v2Css.includes('.bbb-lab-card-art:has(> .bbb-lab-player-photo)')||
    !v2Css.includes('.bbb-lab-card-art::before,')||
    !v2Css.includes('.bbb-lab-traits,\n.bbb-lab-editorial'))
  throw new Error('Comparison Lab clean portraits or single-column trait rows missing');
 const teamLogo=v2.BBB_SCOUTING_DNA?.nflLogoCode;
 if(typeof teamLogo!=='function'||
    teamLogo('CLE')!=='cle'||
    teamLogo('CHI')!=='chi'||
    teamLogo('WSH')!=='was'||
    teamLogo('FA')!==null||
    teamLogo('<script>')!==null)
   throw new Error('Team logos must use a validated NFL abbreviation, with no logo for unknown teams');
 if(!v2Js.includes('bbb-lab-team-watermark')||
    !v2Js.includes('a.espncdn.com/i/teamlogos/nfl/500/')||
    !v2Js.includes('teamLogoMarkup')||
    !v2Css.includes('Comparison Lab V2.2: team-logo sports-card art')||
    !v2Css.includes('.bbb-lab-team-watermark')||
    !v2Css.includes('z-index:3'))
   throw new Error('Dynamic logo watermark, portrait layering or premium card CSS missing');
 if(!v2Css.includes('Comparison Lab V2.3')||
    !v2Css.includes('flex:0 0 31%')||
    !v2Css.includes('transform:translate(-50%,-50%)'))
   throw new Error('Comparison Lab compact portrait panel / centered team logo CSS missing');
 console.log('Comparison Lab V2 QA passed: source portraits, winner-only glow, neutral dimensions, section tally and mobile CSS.');
}catch(error){qaErrors.push('Comparison Lab V2 QA failed: '+error.message)}
if(qaErrors.length)throw new Error('Preview launch checks failed:\\n'+qaErrors.join('\\n'));
console.log('Final preview QA passed: favicon, '+assetChecks.length+' app assets, player headshots, embedded movers/profile modules and deep-link routes.');
console.log('Unified BBB scouting preview, green identity, dynamic ESPN headshots and integrated dynasty tools built. No production deployment.');
,dest:'/index.html'}]),
 {src:'/player/([^/]+)/?',dest:'/scouting/$1',status:308},
 {src:'/scouting/michael-penix/?',dest:'/scouting/michael-penix-jr',status:308},
 {src:'/scouting/ben-sinnot/?',dest:'/scouting/ben-sinnott',status:308},
 {src:'/scouting/lequint-allen/?',dest:'/scouting/lequint-allen-jr',status:308},
 {src:'/scouting/erick-all/?',dest:'/scouting/erick-all-jr',status:308},
 ...(publicBuild?scoutingStaticRoutes:[{src:'/scouting/([^/]+)/?',dest:'/index.html'}]),
 // An unrecognized player slug cannot be served as the homepage.
 ...(publicBuild?[{src:'/scouting/([^/]+)/?',status:404,dest:'/404.html'}]:[]),
 {src:'/dynasty/?',dest:'/index.html'},
 {src:'/dynasty/(rankings|trade|compare|rookies|movers|updates|watchlist|stats)/?',dest:'/index.html'},
 {src:'/plus/?',dest:'/draft',status:308},
 {src:'/(account|watchlist|stats|terms|privacy|billing)/?',dest:'/index.html'},
 {src:'/rankings/?',dest:'/dynasty/rankings',status:308},
 {src:'/rookies/?',dest:'/dynasty/rookies',status:308},
 {src:'/prospects/?',dest:'/draft',status:308},
 {src:'/trade/?',dest:'/dynasty/trade',status:308},
 {src:'/compare/?',dest:'/dynasty/compare',status:308},
 {src:'/movers/?',dest:'/dynasty/movers',status:308},
 {src:'/updates/?',dest:'/dynasty/updates',status:308},
 {src:'/dynasty-engine/?',dest:'/dynasty-engine/index.html'},
 ...config.routes
];
await writeFile('.vercel/output/config.json',JSON.stringify(config,null,2));
await writeFile(root+'/404.html','<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Player not found | Bobby’s Big Board</title><style>body{margin:0;font:16px/1.6 system-ui;background:#07150c;color:#e5fae8;display:grid;place-items:center;min-height:100vh}main{max-width:620px;padding:30px}a{color:#71e3a0}</style></head><body><main><h1>Player profile not found</h1><p>This scouting page is not available. You can browse all recorded player evaluations in the directory.</p><p><a href="/players">Player Directory</a> · <a href="/draft">NFL Draft Hub</a></p></main></body></html>');
if(publicBuild){
  await writeFile(root+'/robots.txt','User-agent: *\\nDisallow: /admin\\nDisallow: /dynasty-engine\\nDisallow: /account\\nDisallow: /watchlist\\nDisallow: /seo\\nSitemap: https://bobbysbigboard.com/sitemap.xml\\n'.replaceAll('\\n','\n'));
}else{
  await writeFile(root+'/robots.txt','User-agent: *\\nDisallow: /\\n'.replaceAll('\\n','\n'));
}
// Validate the FINAL preview output. Earlier QA checks run before this script
// replaces the legacy index, so they cannot catch missing scouting assets.
const qaErrors=[];
const builtPreview=await readFile(root+'/index.html','utf8');
const builtEngine=await readFile(root+'/dynasty-engine/index.html','utf8');
if(!builtEngine.includes('})()</script><style>')||
   !builtEngine.includes('bbb-embedded-member-boot')||
   !builtEngine.includes('html.bbb-embedded-member-boot #rankingsView')||
   !builtEngine.includes('plus|account|watchlist|stats|terms|privacy|billing'))
  throw new Error('Embedded member prepaint guard missing: legacy homepage would flash behind BBB+');
for(const [label,doc] of [['preview',builtPreview],['dynasty engine',builtEngine]]){
 if(!doc.includes('rel="icon"')||!doc.includes('href="/favicon.png"'))
   qaErrors.push(label+': missing BBB browser favicon');
 if(!doc.includes('rel="apple-touch-icon"'))
   qaErrors.push(label+': missing BBB mobile bookmark icon');
}
const png=await readFile(root+'/favicon.png');
if(png.length<1024||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')
 qaErrors.push('BBB favicon is missing or invalid');
if(!builtPreview.includes('src="/scouting-preview.js"'))qaErrors.push('Scouting app boot script missing');
if(!builtPreview.includes('href="/scouting-styles.css"'))qaErrors.push('Consolidated scouting CSS missing');
if(!builtEngine.includes('src="/updates-section.js"')||!moverLoader.includes("s.src='/movers-section.js'"))
  qaErrors.push('Market Movers dynamic loader missing from dynasty engine');
if(!builtEngine.includes('src="/profile-ui-redesign-preview.js"'))qaErrors.push('Player art/profile module missing from dynasty engine');
if(!builtEngine.includes('src="/bbb-plus-v1.js"'))qaErrors.push('BBB+ membership module missing from dynasty engine');
if(!builtEngine.includes('src="/account-v1-preview.js"')||!builtEngine.includes('src="/account-auth-cleanup.js"'))
 qaErrors.push('BBB account and password-recovery modules missing from dynasty engine');
const billingJs=await readFile(root+'/bbb-plus-v1.js','utf8');
if(publicBuild){
 if(!billingJs.includes('openStripePage(d.url,"checkout")')||!billingJs.includes('openStripePage(d.url,"billing")')||
    !billingJs.includes('browser.location.assign(target.href)'))
   qaErrors.push('Production Stripe checkout/portal must navigate the outer browser window');
}else{
 if(!billingJs.includes('PREVIEW_PAYMENT_LOCK')||
    !billingJs.includes('TEST STRIPE CHECKOUT')||
    !billingJs.includes('buy.stripe.com/test_')||
    billingJs.includes("'/functions/v1/bbb-plus-checkout'")||
    billingJs.includes("'/functions/v1/bbb-plus-portal'"))
   qaErrors.push('PREVIEW PAYMENT LOCK FAILED: expected sandbox-only checkout');
}
const authJs=await readFile(root+'/account-auth-cleanup.js','utf8');
if(!authJs.includes('/auth/v1/recover')||!authJs.includes('handleAuthCallback'))
 qaErrors.push('Account confirmation/reset callbacks missing');
const signupJs=await readFile(root+'/account-v1-preview.js','utf8');
if(!signupJs.includes("signup?redirect_to=\u0024{encodeURIComponent(callbackUrl)}")||
   !signupJs.includes("bbbAccountReturnOrigin()+'/account'"))
 qaErrors.push('Signup confirmation must use stable BBB callback URL');
if(!authJs.includes('bbbAccountReturnOrigin()}/account?'))
 qaErrors.push('Password resets must use stable BBB account callback URL');
try{
 const a=signupJs.indexOf('const BBB_PREVIEW_AUTH_BRANCH=');
 const b=signupJs.indexOf('let bbbAccountSession=',a);
 if(a<0||b<a)throw new Error('Account return-origin helper missing');
 const callbackCode=signupJs.slice(a,b)+'; bbbAccountReturnOrigin()';
 const stable='https://bobbys-big-board-v2-git-preview-scou-92f477-bobbywilsonbtw-2065.vercel.app';
 const originFor=(hostname,origin)=>runInNewContext(callbackCode,{location:{hostname,origin}},{timeout:1000});
 if(originFor('bobbys-big-board-v2-ihwj4i4gi-bobbywilsonbtw-2065.vercel.app','https://bobbys-big-board-v2-ihwj4i4gi-bobbywilsonbtw-2065.vercel.app')!==stable||
    originFor('bobbys-big-board-v2-git-preview-scou-92f477-bobbywilsonbtw-2065.vercel.app',stable)!==stable||
    originFor('bobbysbigboard.com','https://bobbysbigboard.com')!=='https://bobbysbigboard.com')
   throw new Error('Stable preview and live-domain redirect selection failed');
 console.log('Auth redirect behavioral QA passed: immutable preview branch URL and official production domain.');
}catch(error){qaErrors.push('Account redirect behavioral QA failed: '+error.message)}
if(!authJs.includes('showAuthLinkError')||!authJs.includes("params.has('error_description')")||
   !authJs.includes('Never keep an invalid token'))
 qaErrors.push('Expired confirmation/password-reset links must clear tokens and show an error');
const scoutingJs=await readFile(root+'/scouting-preview.js','utf8');
if(!scoutingJs.includes('(?:access_token|error|error_description)'))
 qaErrors.push('Outer scouting routes must forward failed auth callbacks to account page');

if(!scoutingJs.includes('checkoutSearch+"#"+which'))
 qaErrors.push('Stripe checkout return not forwarded to BBB+ embedded account');

// Exercise the actual shipped Film Room catalog code, not a duplicate
// implementation. This catches unpublished, orphaned and duplicate videos
// leaking into either the Film Room or individual player profiles.
try {
 const filmJs=await readFile(root+'/scouting-film-room-v1.js','utf8');
 const isolated={};
 runInNewContext(filmJs,{window:isolated,sessionStorage:{getItem:()=>null},document:{}},{timeout:1500});
 const buildCatalog=isolated.BBB_FILM_ROOM?.catalog;
 if(typeof buildCatalog!=='function')throw new Error('film catalog factory unavailable');
 const profiles=[
  {player_key:'qa-nfl',name:'QA NFL Player',team:'NYJ',pos:'RB',draft_year:2024},
  {player_key:'qa-prospect',name:'QA Prospect',team:'',pos:'WR',draft_year:2028}
 ];
 const prospects=[{player_key:'qa-prospect',year:2028}];
 const approved=[
  {video_id:'abcDEFGHijk',player_key:'qa-nfl',title:'Published NFL Film',video_type:'rookie_film',editorial_status:'approved',created_at:'2026-10-20T00:00:00Z'},
  {video_id:'XYZabcdef12',player_key:'qa-prospect',title:'Published Prospect Film',video_type:'prospect_breakdown',editorial_status:'approved',created_at:'2026-10-22T00:00:00Z'},
  {video_id:'12345678901',player_key:'qa-nfl',title:'Private draft must stay hidden',editorial_status:'draft'},
  {video_id:'short',player_key:'qa-nfl',title:'Bad ID must stay hidden',editorial_status:'approved'},
  {video_id:'abcDEFGHijk',player_key:'qa-nfl',title:'Duplicate must stay hidden',editorial_status:'approved'},
  {video_id:'abcdefghijkl',player_key:'qa-missing',title:'Orphan must stay hidden',editorial_status:'approved'}
 ];
 const catalog=buildCatalog(approved,[],profiles,prospects);
 if(catalog.length!==2||
    catalog[0].video_id!=='XYZabcdef12'||
    catalog[0].category!=='prospect'||
    catalog[1].video_id!=='abcDEFGHijk'||
    catalog[1].category!=='nfl')
   throw new Error('published film filtering, matching, sort or category failed');
 console.log('Film Room behavioral QA passed: approved-only, player matching, ID/duplicate guards, categories, newest-first.');
// Verify each cross-section player link uses the same canonical route. Film
// Room passes a string player key, while directory/compare pass a player row.
// Exercising the actual shipped callbacks prevents /scouting/undefined.
 const decls=['PROFILE_ALIASES','canonicalKey','purl'].map(name=>{
   const line=scoutingJs.split('\n').find(x=>x.startsWith('const '+name+'='));
   if(!line)throw new Error('Missing player URL helper '+name);
   return line;
 });
 const linkToPlayer=runInNewContext(decls.join('\n')+'\npurl',{}, {timeout:1200});
 for(const key of ['kc-concepcion','bhayshul-tuten','adonai-mitchell','kj-duff','michael-penix']){
   const expected='/scouting/'+(key==='michael-penix'?'michael-penix-jr':key);
   if(linkToPlayer(key)!==expected||linkToPlayer({player_key:key})!==expected)
     throw new Error('Player URL mismatch for '+key);
 }
 if(linkToPlayer(null)!=='/players')
   throw new Error('Missing player key must fall back to directory');
 const detailStart=filmJs.indexOf('function detail(');
 const detailEnd=filmJs.indexOf('\nfunction attach(',detailStart);
 if(detailStart<0||detailEnd<0)throw new Error('Film Room profile CTA renderer missing');
 const renderFilmDetail=runInNewContext(filmJs.slice(detailStart,detailEnd)+'\ndetail',
   {youtubeUrl:id=>'https://www.youtube.com/watch?v='+id,mustWatchExternally:()=>false,chaptersMarkup:()=>''},{timeout:1200});
 const video={video_id:'abcDEFGHijk',player_key:'kc-concepcion',player_name:'KC Concepcion',
   player_college:'Texas A&M',title:'KC Film Breakdown',category_label:'NFL Film'};
 const detailHtml=renderFilmDetail(video,x=>String(x),linkToPlayer,false);
 if(!detailHtml.includes('href="/scouting/kc-concepcion"')||
    detailHtml.includes('/scouting/undefined')||
    !detailHtml.includes('https://www.youtube.com/watch?v=abcDEFGHijk'))
   throw new Error('Film Room player CTA must point to the real KC scouting profile');
 const nativeProfile=await readFile(root+'/scouting-profile-v5.js','utf8');
 if(nativeProfile.includes('Classic full profile ↗')||
    !nativeProfile.includes('href="/dynasty/rankings">Explore Top 500 ↗'))
   throw new Error('Scouting profile links back to itself through /player redirect');
 console.log('Scouting link QA passed: player row/key parity, Film Room CTA, aliases, fallback and dynasty route.');
}catch(error){qaErrors.push('Film Room behavioral QA failed: '+error.message)}

const assetChecks=['scouting-preview.js','scouting-styles.css','scouting-profile-v5.js',
  'bbb-plus-film-notebook.js','bbb-plus-film-notebook.css',
 'scouting-intelligence-v6.js','scouting-film-room-v1.js','scouting-samples.js',
 'scouting-headshots.json','bbb-growth-metrics.js','bbb-core.js','movers-section.js',
 'profile-ui-redesign-preview.js','dynasty-engine/index.html'];
for(const asset of assetChecks){
 try{const bytes=await readFile(root+'/'+asset);if(bytes.length<50)qaErrors.push(asset+': unexpectedly empty')}
 catch(error){qaErrors.push(asset+': missing ('+error.code+')')}
}
try{
 const headshots=JSON.parse(await readFile(root+'/scouting-headshots.json','utf8'));
 if(Object.keys(headshots.players||{}).length<450)qaErrors.push('Player PNG manifest coverage unexpectedly low');
}catch(error){qaErrors.push('Player PNG manifest invalid: '+error.message)}
if(publicBuild){
 for(const slug of ['kc-concepcion','drake-maye','drew-mestemaker']){
  try{
   const doc=await readFile(root+'/seo/scouting/'+slug+'.html','utf8');
   const displayName=slug==='kc-concepcion'?'KC Concepcion':slug==='drake-maye'?'Drake Maye':'Drew Mestemaker';
   if(!doc.includes('id="bbbSeoPlayerIntro"')||
      !doc.includes('<h1>'+displayName+'</h1>')||
      !doc.includes('rel="canonical"')||
      !doc.includes('href="/film"')||
     !doc.includes('<h2>Scouting report</h2>'))
    qaErrors.push('Crawler-readable scouting profile missing for '+slug);
  }catch(err){qaErrors.push('Static scouting SEO QA failed for '+slug+': '+err.message)}
 }
}
if(!config.routes.some(route=>route.src.startsWith('/scouting/')))
 qaErrors.push('Scouting profile deep-link routing missing');
if(!config.routes.some(route=>route.src.includes('/dynasty/')))
 qaErrors.push('Dynasty tools routing missing');
// Growth-sprint regression tests. Run on the actual final build output so
// content upgrades cannot silently replace live film with stale hardcoding.
try{
 const scouting=await readFile(root+'/scouting-preview.js','utf8');
 const film=await readFile(root+'/scouting-film-room-v1.js','utf8');
 const guide=await readFile(root+'/scouting-styles.css','utf8');
 if(!scouting.includes('featuredFilmHtml(filmList()[0])')||
    !scouting.includes('homeFeature')||
    !scouting.includes('homeMovers')||
    !scouting.includes('query("movers","site_movers"')||
    scouting.includes('Parker Washington: Better Than You Think'))
   throw new Error('Homepage must derive featured film and ranking risers from live content');
 if(!film.includes('function relatedFilms(')||!film.includes('data-film-next')||
    !film.includes('onChange(chosen)')||!film.includes('video.description'))
   throw new Error('Film Room related studies or descriptions not enabled');
 const start=film.indexOf('function relatedFilms('),end=film.indexOf('function watchNextMarkup(',start);
 if(start<0||end<start)throw new Error('Watch Next selection function missing');
 const pickRelated=runInNewContext(film.slice(start,end)+'\nrelatedFilms',{}, {timeout:1200});
 const focused={video_id:'AAAAAAAAAAA',player_key:'one',player_position:'WR',category:'nfl',player_team:'NYJ'};
 const other=[
  focused,
  {video_id:'BBBBBBBBBBB',player_key:'two',player_position:'RB',category:'nfl',player_team:'DAL'},
  {video_id:'CCCCCCCCCCC',player_key:'three',player_position:'WR',category:'nfl',player_team:'GB'},
  {video_id:'DDDDDDDDDDD',player_key:'one',player_position:'WR',category:'nfl',player_team:'NYJ'}
 ];
 const suggestions=pickRelated(other,focused);
 if(suggestions.length!==3||suggestions[0].video_id!=='DDDDDDDDDDD'||
   suggestions.some(v=>v.video_id===focused.video_id))
   throw new Error('Watch Next must prefer closely related film without repeating current');
 if(!builtPreview.includes('https://discord.gg/J26MZPyu6q')||
    !builtPreview.includes('UCksffvipLdUOO4GGh4Lq_Fg')||
    !guide.includes('.bbb-home-mover')||
    !guide.includes('.bbb-film-next-grid'))
   throw new Error('Community discovery and responsive navigation styling missing');
 if(!scouting.includes('title,description,video_type,editorial_status'))
   throw new Error('Published film descriptions not queried');
 console.log('Growth sprint QA passed: newest film, rank risers, related studies, verified community links and approved notes.');
}catch(error){qaErrors.push('Growth sprint QA failed: '+error.message)}
// The same shipped Scouting DNA rules power player profiles and the Compare Lab.
try{
 const dnaJs=await readFile(root+'/scouting-dna-lab.js','utf8');
 const namespace={};
 runInNewContext(dnaJs,{window:namespace},{timeout:1500});
 const dna=namespace.BBB_SCOUTING_DNA;
 if(!dna||typeof dna.traits!=='function'||typeof dna.profile!=='function'||typeof dna.lab!=='function')
  throw new Error('Shared DNA and Lab module not exported');
 const saved={grade:79.5,traits:{Speed:8.5,Acceleration:9,Releases:4,Catching:3,'Projected Draft Capital':4,Analytics:6}};
 const scored=dna.traits(saved);
 if(scored.length!==4||scored.find(x=>x.name==='Speed')?.max!==10||
   scored.find(x=>x.name==='Catching')?.max!==5||
   scored.some(x=>/Draft Capital|Analytics/.test(x.name)))
   throw new Error('DNA did not preserve original BBB 5/10 scales or excluded non-film context');
 const html=dna.profile({p:{player_key:'kc-concepcion',name:'KC Concepcion',overall_breakdown:'Approved film notes'},g:saved,videos:[],esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')});
 if(!html.includes('Scouting DNA')||!html.includes('79.5')||
   !html.includes('/dynasty/compare?left=kc-concepcion')||
   html.includes('Not graded'))
   throw new Error('Player DNA card did not render source-based grades and direct lab link');
 const missing=dna.profile({p:{player_key:'no-grades',name:'Ungraded Player'},g:null,videos:[]});
 if(!missing.includes('No individual scouting traits')||!missing.includes('Not graded'))
   throw new Error('Missing evaluations must be explicit, not invented');
 if(!builtPreview.includes('src="/scouting-dna-lab.js"')||
    !scoutingJs.includes('BBB_SCOUTING_DNA.lab')||
    !builtPreview.includes('href="/dynasty/compare" data-nav="compare"')||
    !builtPreview.includes('Comparison Lab'))
   throw new Error('Comparison Lab navigation or script wiring incomplete');
 console.log('Scouting DNA & Comparison Lab QA passed: recorded scales, zero fabricated grades, player tab, shared data, navigation.');
}catch(error){qaErrors.push('Scouting DNA & Comparison Lab QA failed: '+error.message)}
// Lab V2: only meaningful, comparable metrics may glow. Section winners
// are counted equally; portrait data reuses the existing safe headshot path.
try {
 const v2Js=await readFile(root+'/scouting-dna-lab.js','utf8');
 const v2Css=await readFile(root+'/scouting-styles.css','utf8');
 const v2={};
 runInNewContext(v2Js,{window:v2},{timeout:1800});
 const edge=v2.BBB_SCOUTING_DNA?.edgeFor;
 const tally=v2.BBB_SCOUTING_DNA?.edgeTotals;
 if(typeof edge!=='function'||typeof tally!=='function')
  throw new Error('Pure comparison winner helpers missing');
 if(edge(4.43,4.51,'lower')!=='left'||
    edge(4.43,4.51,'higher')!=='right'||
    edge(72,74,null)!=='neutral'||
    edge(null,3,'higher')!=='neutral'||
    edge(4,4,'higher')!=='even'||
    tally(['left','right','neutral']).winner!=='even'||
    tally(['left','left','right']).winner!=='left')
  throw new Error('MUT-style glow rules misclassified a stat or tally');
 if(!v2Js.includes('bbb-lab-card-art')||
    !v2Js.includes('bbb-lab-overall')||
    !v2Js.includes('bbb-lab-section-edge')||
    !scoutingJs.includes('setTitle,portrait,esc')||
    !scoutingJs.includes('||path==="/dynasty/compare"')||
    !v2Css.includes('.bbb-lab-player-photo')||
    !v2Css.includes('.bbb-lab-cell-win'))
  throw new Error('New player portraits, score display or lab styling missing');
 if(!v2Js.includes('bbb-lab-trait-head')||
    !v2Js.includes('bbb-lab-trait-edge-label')||
    !v2Css.includes('Comparison Lab V2.1: single-column')||
    !v2Css.includes('.bbb-lab-card-art:has(> .bbb-lab-player-photo)')||
    !v2Css.includes('.bbb-lab-card-art::before,')||
    !v2Css.includes('.bbb-lab-traits,\n.bbb-lab-editorial'))
  throw new Error('Comparison Lab clean portraits or single-column trait rows missing');
 const teamLogo=v2.BBB_SCOUTING_DNA?.nflLogoCode;
 if(typeof teamLogo!=='function'||
    teamLogo('CLE')!=='cle'||
    teamLogo('CHI')!=='chi'||
    teamLogo('WSH')!=='was'||
    teamLogo('FA')!==null||
    teamLogo('<script>')!==null)
   throw new Error('Team logos must use a validated NFL abbreviation, with no logo for unknown teams');
 if(!v2Js.includes('bbb-lab-team-watermark')||
    !v2Js.includes('a.espncdn.com/i/teamlogos/nfl/500/')||
    !v2Js.includes('teamLogoMarkup')||
    !v2Css.includes('Comparison Lab V2.2: team-logo sports-card art')||
    !v2Css.includes('.bbb-lab-team-watermark')||
    !v2Css.includes('z-index:3'))
   throw new Error('Dynamic logo watermark, portrait layering or premium card CSS missing');
 if(!v2Css.includes('Comparison Lab V2.3')||
    !v2Css.includes('flex:0 0 31%')||
    !v2Css.includes('transform:translate(-50%,-50%)'))
   throw new Error('Comparison Lab compact portrait panel / centered team logo CSS missing');
 console.log('Comparison Lab V2 QA passed: source portraits, winner-only glow, neutral dimensions, section tally and mobile CSS.');
}catch(error){qaErrors.push('Comparison Lab V2 QA failed: '+error.message)}
if(qaErrors.length)throw new Error('Preview launch checks failed:\\n'+qaErrors.join('\\n'));
console.log('Final preview QA passed: favicon, '+assetChecks.length+' app assets, player headshots, embedded movers/profile modules and deep-link routes.');
console.log('Unified BBB scouting preview, green identity, dynamic ESPN headshots and integrated dynasty tools built. No production deployment.');
