/* Public editorial film catalog only. No videos are inferred from channel uploads. */
const SITE='https://bobbysbigboard.com';
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xml=v=>e(v).replace(/&#39;/g,'&apos;');
const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
const clip=(v,n)=>{const s=clean(v);return s.length<=n?s:s.slice(0,n-1).replace(/\s+\S*$/,'')+'…'};
const validId=id=>/^[A-Za-z0-9_-]{11}$/.test(String(id||''));
const validSlug=s=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(s||''));
const aliases=new Set(['michael-penix','ben-sinnot','lequint-allen','erick-all']);
// Same existing confirmed playback restriction as the Film Room UI.
const externalOnly=new Set(['cdERkoRmnH0']);
const videoPath=id=>'/film/watch/'+id;
const embed=id=>'https://www.youtube-nocookie.com/embed/'+id;
const youtube=id=>'https://www.youtube.com/watch?v='+id;
const thumbnail=id=>'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg';
const isoDate=value=>{if(!value)return null;const ms=Date.parse(value);return Number.isFinite(ms)&&ms<=Date.now()?new Date(ms).toISOString():null};
const schema=object=>'<script type="application/ld+json">'+JSON.stringify(object).replace(/</g,'\\u003c')+'</script>';
export const FILM_COLUMNS='video_id,player_key,title,description,video_type,editorial_status,published_at,created_at,updated_at';

const css=`<style>
:root{color-scheme:dark;background:#09150e;color:#f0f7ef;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:16px}*{box-sizing:border-box}body{margin:0;background:linear-gradient(150deg,#10251a,#09150e 55%);min-height:100vh}a{color:#a2edb0;text-decoration:none}a:hover{text-decoration:underline}header{border-bottom:1px solid #2d4936;background:#101d15}header div,.shell{width:min(1120px,calc(100% - 36px));margin:auto}header div{padding:14px 0;display:flex;align-items:center;flex-wrap:wrap;gap:18px}header img{width:40px;height:40px}header .brand{display:flex;align-items:center;gap:9px;color:#f1f8f0;font-weight:850;font-size:18px;margin-right:auto}nav{display:flex;flex-wrap:wrap;gap:18px;font-size:14px}main.shell{padding:28px 0 52px}.breadcrumbs{font-size:13px;color:#bfd0c2}h1{font-size:clamp(26px,5vw,43px);line-height:1.13;margin:16px 0 12px;letter-spacing:-.035em}h2{font-size:22px;line-height:1.2;margin-top:32px}p{color:#d0e0d3;line-height:1.7}.byline{color:#a3bba8;font-size:14px;margin-bottom:16px}.video{width:100%;aspect-ratio:16/9;background:#020604;border-radius:12px;overflow:hidden;border:1px solid #2d4837}.video iframe,.video img{display:block;width:100%;height:100%;border:0;object-fit:contain}.external{display:grid;place-items:center;height:100%;position:relative}.external img{position:absolute;inset:0;opacity:.55;object-fit:cover}.external a{z-index:1;padding:12px 18px;background:#144827;border:1px solid #65b77b;border-radius:8px;font-weight:700;color:white}.actions{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0 24px}.action{padding:10px 14px;border:1px solid #3d6b4c;border-radius:8px;font-size:14px;font-weight:700}.primary{background:#1b6136;color:white}.description{white-space:pre-line;max-width:820px;overflow-wrap:anywhere}.related{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}.related a{display:block;background:#152a1d;border:1px solid #2d4837;border-radius:10px;overflow:hidden;color:#f2f8f1}.related img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block}.related span{display:block;font-weight:700;padding:12px;line-height:1.35}footer{border-top:1px solid #2d4936;padding:24px 0;margin-top:12px;font-size:13px;color:#a3bba8}.method{max-width:800px}.method li{color:#d0e0d3;margin:10px 0;line-height:1.6}@media(max-width:600px){header div{gap:12px}header nav{gap:12px}header .brand{flex-basis:100%}.shell,header div{width:calc(100% - 28px)}main.shell{padding-top:20px}}
</style>`;
function doc({title,description,path,body,publicBuild,indexable=true,image,structured=''}) {
 const robots=publicBuild?(indexable?'index,follow':'noindex,follow'):'noindex,nofollow';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="'+robots+'"><title>'+e(title)+'</title><meta name="description" content="'+e(clip(description,165))+'"><link rel="canonical" href="'+SITE+e(path)+'"><link rel="icon" type="image/png" href="/favicon.png"><meta property="og:type" content="website"><meta property="og:title" content="'+e(title)+'"><meta property="og:description" content="'+e(clip(description,165))+'"><meta property="og:url" content="'+SITE+e(path)+'"><meta property="og:image" content="'+e(image||SITE+'/bbb-share.webp')+'"><meta name="twitter:card" content="summary_large_image">'+css+structured+'</head><body><header><div><a class="brand" href="/"><img src="/favicon.png" alt="">Bobby’s Big Board</a><nav aria-label="Main navigation"><a href="/draft/2027">NFL Draft</a><a href="/film">Film Room</a><a href="/players">Players</a><a href="/dynasty/rankings">Dynasty</a></nav></div></header><main id="app" class="shell">'+body+'</main><footer><div class="shell">Bobby’s Big Board · <a href="/scouting-methodology">Scouting methodology</a> · <a href="/film">Film Room</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></div></footer></body></html>';
}
export function methodologyPage(publicBuild) {
 const title='Scouting Methodology & Bobby Wilson | Bobby’s Big Board';
 const description='How Bobby Wilson evaluates NFL Draft prospects, assigns scouting grades and uses stylistic NFL comparisons at Bobby’s Big Board.';
 const body='<div class="method"><div class="breadcrumbs"><a href="/">Home</a> / Scouting methodology</div><h1>Scouting methodology</h1><p class="byline">Bobby Wilson · Founder of Bobby’s Big Board</p><p>Bobby’s Big Board publishes independent football film breakdowns, prospect evaluations and dynasty rankings. The recorded grades and comparisons are editorial evaluations, not official NFL grades or guaranteed draft outcomes.</p><h2>How prospect grades work</h2><p>Prospect reports use position-specific traits and an overall grade out of 100. Football skills, technique, decision-making and athletic ability are considered in the context of the player’s position and role. The report explains strengths, areas to improve and the projected NFL role when an evaluation has been recorded.</p><h2>Pro comparisons and projections</h2><p>A comparison describes similarities in playing style rather than predicting the same career, production or draft selection. College class assignments and projection can change as information and evaluations are updated.</p><h2>Scouting and dynasty rankings are different</h2><p>Draft grades evaluate prospect ability and projection. Dynasty rankings also consider fantasy opportunity, roster context and value. Historical grades are distinct from current dynasty updates.</p><h2>Explore the original work</h2><ul><li><a href="/draft/2027">2027 NFL Draft big board and scouting reports</a></li><li><a href="/draft/all">All-time graded prospects</a></li><li><a href="/film">Original film breakdowns</a></li><li><a href="/dynasty/rankings">Superflex dynasty rankings</a></li></ul><p><a class="action primary" href="https://www.youtube.com/channel/UCksffvipLdUOO4GGh4Lq_Fg">Bobby’s Big Board on YouTube</a></p></div>';
 return doc({title,description,path:'/scouting-methodology',body,publicBuild,structured:schema({'@context':'https://schema.org','@type':'AboutPage',name:'Scouting methodology',url:SITE+'/scouting-methodology',mainEntity:{'@type':'Person',name:'Bobby Wilson',url:SITE+'/scouting-methodology',worksFor:{'@type':'Organization',name:'Bobby’s Big Board',url:SITE}}})});
}
export function createFilmSeo({filmRows=[],profileRows=[],gradeRows=[],publicBuild}){
 const profiles=new Map(profileRows.map(p=>[p.player_key,p]));
 const grades=new Map(gradeRows.map(g=>[g.player_key,g]));
 const films=[],seen=new Set();
 for(const raw of [...filmRows].sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||'')))){
  const id=raw.video_id,p=profiles.get(raw.player_key);
  if(raw.editorial_status!=='approved'||!validId(id)||seen.has(id)||!p?.name||!validSlug(raw.player_key)||aliases.has(raw.player_key)||!clean(raw.title))continue;
  seen.add(id);
  const name=clean(p.name),year=Number(grades.get(raw.player_key)?.year||p.draft_year||0);
  const category=(!p.team&&(year>=new Date().getUTCFullYear()||raw.video_type==='prospect_breakdown'))?'College Film':'NFL Film';
  const title=clip(raw.title,200),description=String(raw.description||'').trim().slice(0,2000)||('Watch Bobby’s Big Board’s film breakdown of '+name+'.');
  const date=isoDate(raw.published_at);
  const embeddable=!externalOnly.has(id);
  films.push({id,name,slug:raw.player_key,pos:p.pos||'',title,description,date,category,embeddable,path:videoPath(id),thumb:thumbnail(id)});
 }
 films.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||a.id.localeCompare(b.id));
 const byId=new Map(films.map(v=>[v.id,v]));
 const forPlayer=slug=>films.filter(f=>f.slug===slug);
 const filmLink=f=>'<a href="'+f.path+'">'+e(f.title)+'</a>';
 const library=(preview,metaPage)=>{
  const sections=['College Film','NFL Film'].map(category=>{
   const group=films.filter(f=>f.category===category);
   return group.length?'<section><h2>'+category+' breakdowns</h2><ul class="bbb-seo-film-links">'+group.map(f=>'<li>'+filmLink(f)+' · <a href="/scouting/'+e(f.slug)+'">'+e(f.name)+' scouting report</a></li>').join('')+'</ul></section>':'';
  }).join('');
  const content='<section class="section" data-bbb-static-film data-route="/film"><div class="wrap"><h1>Football Film Room</h1><p class="lead">Original NFL and college football film breakdowns from Bobby’s Big Board. Browse '+films.length+' published player film studies by Bobby Wilson.</p>'+sections+'<p><a href="/draft/2027">2027 NFL Draft Big Board</a> · <a href="/scouting-methodology">Scouting methodology</a></p></div></section>';
  return metaPage(preview,{title:'NFL & College Football Film Breakdowns | Bobby’s Big Board',description:'Watch original NFL player and college prospect film breakdowns by Bobby Wilson. Find game film studies and linked scouting evaluations.',path:'/film',robots:films.length?'index,follow':'noindex,follow'}).replace(/<main id="app">[\s\S]*?<\/main>/,()=>'<main id="app">'+content+'</main>');
 };
 function watch(id){
  const f=byId.get(id);if(!f)return null;
  const video=f.embeddable?'<iframe title="'+e(f.title)+'" src="'+embed(f.id)+'?rel=0&playsinline=1" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>':'<div class="external"><img src="'+f.thumb+'" alt="'+e(f.title)+'"><a href="'+youtube(f.id)+'">Watch on YouTube</a></div>';
  const next=films.filter(v=>v.id!==id).sort((a,b)=>Number(b.slug===f.slug)*4-Number(a.slug===f.slug)*4+Number(b.pos===f.pos)-Number(a.pos===f.pos)).slice(0,3);
  const related=next.length?'<h2>More film breakdowns</h2><div class="related">'+next.map(v=>'<a href="'+v.path+'"><img loading="lazy" src="'+v.thumb+'" alt=""><span>'+e(v.title)+'</span></a>').join('')+'</div>':'';
  const body='<div class="breadcrumbs"><a href="/">Home</a> / <a href="/film">Film Room</a> / '+e(f.name)+'</div><h1>'+e(f.name)+' Film Breakdown</h1><p class="byline">Bobby’s Big Board · '+e(f.category)+(f.date?' · <time datetime="'+f.date+'">'+f.date.slice(0,10)+'</time>':'')+'</p><div class="video">'+video+'</div><div class="actions"><a class="action primary" href="/scouting/'+e(f.slug)+'">Read '+e(f.name)+' scouting report</a><a class="action" href="'+youtube(f.id)+'" target="_blank" rel="noopener noreferrer">Watch on YouTube</a><a class="action" href="/film">Back to Film Room</a></div>'+(f.embeddable?'':'<p>Embedded playback is restricted by the rights holder. This breakdown is available directly on YouTube.</p>')+'<h2>'+e(f.title)+'</h2><p class="description">'+e(f.description)+'</p>'+related;
  const structured=f.embeddable&&f.date?schema({'@context':'https://schema.org','@type':'VideoObject',name:f.title,description:clean(f.description),thumbnailUrl:[f.thumb],uploadDate:f.date,embedUrl:embed(f.id),url:SITE+f.path,publisher:{'@type':'Organization',name:'Bobby’s Big Board',url:SITE}}):'';
  const pageTitle=(f.title.toLowerCase().includes(f.name.toLowerCase())?clip(f.title,87):f.name+' Film Breakdown — '+clip(f.title,62))+' | Bobby’s Big Board';
  return {doc:doc({title:pageTitle,description:f.name+' film breakdown. '+f.title+'. '+clean(f.description),path:f.path,body,publicBuild,indexable:f.embeddable,image:f.thumb,structured}),indexable:f.embeddable};
 }
 function videoSitemap(){
  const entries=films.filter(f=>f.embeddable&&f.date);
  const body=entries.map(f=>'<url><loc>'+SITE+f.path+'</loc><video:video><video:thumbnail_loc>'+f.thumb+'</video:thumbnail_loc><video:title>'+xml(f.title)+'</video:title><video:description>'+xml(clean(f.description))+'</video:description><video:player_loc>'+embed(f.id)+'</video:player_loc><video:publication_date>'+f.date+'</video:publication_date></video:video></url>').join('\n');
  return {xml:'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n'+body+'\n</urlset>\n',count:entries.length};
 }
 return {films,forPlayer,filmLink,library,watch,videoSitemap};
}
