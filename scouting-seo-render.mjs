import {createFilmSeo,methodologyPage} from './scouting-film-seo.mjs';
/* Shared crawlable scouting HTML for static builds and live public requests.
 * Only public view data is used; the same indexability policy drives profiles and sitemap. */
const htmlEscape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const canonical='https://bobbysbigboard.com';
function pageMetadata(source,{title,description,path,robots},publicBuild){
  let doc=source.replace(/<title>[\s\S]*?<\/title>/i,()=>'<title>'+htmlEscape(title)+'</title>')
    .replace(/<meta name="robots" content="[^"]*">/i,'<meta name="robots" content="'+(publicBuild?(robots||'index,follow'):'noindex,nofollow')+'">');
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
  return doc.replace('</head>',()=>metadata+'</head>');
}

export const landing=[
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

export const SEO_SITE=canonical;
export const VALID_SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const PROFILE_ALIASES=new Set(['michael-penix','ben-sinnot','lequint-allen','erick-all']);
export const PROFILE_COLUMNS='player_key,name,pos,team,college,draft_year,overall_breakdown,latest_weekly_update,weekly_update_date,breakdown_updated';
export const GRADE_COLUMNS='player_key,name,pos,year,grade,comp,traits,overview,strengths,concerns,projection,development_plan,comp_explanation';
export const RANK_COLUMNS='player_key,name,pos,team,rank,pr,overview,latest_update,weekly_update_date';
export function createSeoRenderer({preview,publicBuild,profileRows=[],gradeRows=[],rankingRows=[],filmRows=[],relatedGradeRows=gradeRows}){
 const filmSeo=createFilmSeo({filmRows,profileRows,gradeRows,publicBuild});
 const metaPage=(source,options)=>pageMetadata(source,options,publicBuild);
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
 const boardRows=(year,pos)=>gradeRows.filter(g=>(year==='all'||Number(g.year)===year)&&(!pos||g.pos===pos)&&g.grade!=null&&Number.isFinite(Number(g.grade))&&/^[a-z0-9-]+$/.test(g.player_key)).sort((a,b)=>Number(b.grade)-Number(a.grade)||String(a.name).localeCompare(String(b.name)));
 const draftPage=(year,pos,route)=>{
   const rows=boardRows(year,pos);
   const label=(year==='all'?'All-Time NFL Draft':year+' NFL Draft')+' '+(pos?positionNames[pos]+' Rankings':'Big Board');
   const content='<section class="section bbb-static-draft" data-bbb-static-draft data-route="'+htmlEscape(route)+'"><div class="wrap"><div class="eyebrow">BOBBY’S BIG BOARD · INDEPENDENT FILM SCOUTING</div><h1>'+htmlEscape(label)+'</h1><p class="lead">Original scouting reports and prospect grades by Bobby Wilson. Free to read. Rankings reflect recorded evaluations, not official draft declarations.</p><p>Compare recorded '+htmlEscape(pos?positionNames[pos].toLowerCase():'prospect')+' grades, explore each player’s strengths, areas for improvement, stylistic NFL comparison and draft projection when available. <a href="/scouting-methodology">How BBB evaluates prospects</a>.</p>'+draftNav(year)+'<nav class="bbb-class-switcher" aria-label="Draft classes">'+['all',...draftYears].map(y=>'<a class="bbb-class-choice'+(y===year?' active':'')+'" href="/draft/'+y+(pos?'/'+pos.toLowerCase():'')+'"><strong>'+(y==='all'?'All-Time Big Board':y+' Draft')+'</strong><small>'+boardRows(y,null).length+' graded</small></a>').join('')+'</nav>'+(rows.length?'<div class="bbb-static-table"><table><thead><tr><th scope="col">Rank</th><th scope="col">Prospect</th><th scope="col">Position</th><th scope="col">Class</th><th scope="col">College</th><th scope="col">BBB grade</th></tr></thead><tbody>'+rows.map(g=>'<tr><td>'+(boardRows(year,null).findIndex(x=>x.player_key===g.player_key)+1)+'</td><td><a href="/scouting/'+htmlEscape(g.player_key)+'">'+htmlEscape(g.name)+'</a></td><td>'+htmlEscape(g.pos)+'</td><td>'+htmlEscape(g.year)+'</td><td>'+htmlEscape(byProfile.get(g.player_key)?.college||'—')+'</td><td>'+htmlEscape(Number(g.grade).toFixed(1))+'</td></tr>').join('')+'</tbody></table></div>':'<p>Scouting grades for this group are not published yet. Browse the other positions for recorded evaluations.</p>')+'<p><a class="sectionlink" href="/film">Watch film breakdowns →</a> · <a class="sectionlink" href="/dynasty/rankings">Explore dynasty rankings →</a></p></div></section>';
   const path=route==='/draft'?'/draft/'+year:route;
   const doc=metaPage(preview,{title:label+' & Scouting Reports | Bobby’s Big Board',description:'Free '+label.toLowerCase()+' with independent grades, player profiles and original scouting reports by Bobby Wilson.',path,robots:rows.length?'index,follow':'noindex,follow'}).replace(/<main id="app">[\s\S]*?<\/main>/,()=>'<main id="app">'+content+'</main>');
   if(!doc.includes(content))throw new Error('Draft SEO markup was not generated for '+route);
   return {doc,rows};
 };

 const skipAliases=PROFILE_ALIASES;
 function profilePage(slug,fallbackName='',summaryOnly=false){
  if(!VALID_SLUG.test(slug))return null;
  const p=byProfile.get(slug)||{},g=byGrade.get(slug)||{},r=byRank.get(slug)||{};
  if(!p.name&&!g.name&&!r.name&&!fallbackName)return null;
  const person=p.name||g.name||r.name||fallbackName;
  const pos=p.pos||g.pos||r.pos||'';
  const team=p.team||r.team||'';
  const college=p.college||'';
  const draftYear=g.year||p.draft_year||'';
  const ownedReport=useful(g.overview);
  const analysis=ownedReport||useful(p.overall_breakdown)||useful(r.overview);
  const futureProspect=Number(draftYear)>new Date().getUTCFullYear();
  const note=futureProspect?'':useful(p.latest_weekly_update||r.latest_update);
  const traitRows=Object.entries(g.traits&&typeof g.traits==='object'?g.traits:{})
   .filter(([name,value])=>name&&Number.isFinite(Number(value)))
   .slice(0,8);
  const graded=g.grade!=null&&Number.isFinite(Number(g.grade))&&traitRows.length>=3;
  const canIndex=!skipAliases.has(slug)&&Boolean(analysis||note||graded);
  if(summaryOnly)return {canIndex,modified:p.weekly_update_date||p.breakdown_updated||null};
  const gradeCaption=graded?Number(g.grade).toFixed(1)+'/100':'';
  const context=[pos,team&&team!=='FA'?team:'',college, draftYear?draftYear+' draft class':''].filter(Boolean).join(' · ');
  const hasRecordedGrade=g.grade!=null&&String(g.grade).trim()!==''&&Number.isFinite(Number(g.grade));
  const hasClass=Number.isInteger(Number(draftYear))&&Number(draftYear)>=2000&&Number(draftYear)<=2100;
  const title=person+' — '+(hasRecordedGrade&&hasClass?draftYear+' NFL Draft Scouting Report & Grade':futureProspect&&analysis?draftYear+' NFL Draft Scouting Report':'Football Scouting & Dynasty')+' | Bobby’s Big Board';
  const description=clipText([person,hasRecordedGrade&&hasClass?draftYear+' NFL Draft scouting report':context,hasRecordedGrade?'Grade: '+Number(g.grade).toFixed(1)+'/100':'',graded&&g.comp?'NFL comp: '+clipText(g.comp,42):'',graded&&g.projection?'Projection: '+clipText(g.projection,48):'',useful(g.strengths)||analysis||note].filter(Boolean).join('. '),165);
  const filmLinks=filmSeo.forPlayer(slug);
  const sameClass=hasRecordedGrade&&hasClass?relatedGradeRows.filter(other=>other.player_key!==slug&&VALID_SLUG.test(other.player_key)&&!PROFILE_ALIASES.has(other.player_key)&&other.name&&other.pos===pos&&Number(other.year)===Number(draftYear)&&other.grade!=null&&Number.isFinite(Number(other.grade))).sort((a,b)=>Math.abs(Number(a.grade)-Number(g.grade))-Math.abs(Number(b.grade)-Number(g.grade))||String(a.name).localeCompare(String(b.name))).slice(0,5):[];
  const relatedBlock=sameClass.length?'<section><h2>More '+htmlEscape(draftYear)+' '+htmlEscape(positionNames[pos]||pos)+' scouting reports</h2><ul>'+sameClass.map(other=>'<li><a href="/scouting/'+htmlEscape(other.player_key)+'">'+htmlEscape(other.name)+' scouting report</a> · '+htmlEscape(Number(other.grade).toFixed(1))+'/100</li>').join('')+'</ul></section>':'';
  const filmBlock=filmLinks.length?'<section><h2>'+htmlEscape(person)+' film breakdowns</h2><ul>'+filmLinks.map(f=>'<li>'+filmSeo.filmLink(f)+'</li>').join('')+'</ul></section>':'';
  const byline=hasRecordedGrade?'<p>Scouting grade by Bobby’s Big Board · <a href="/scouting-methodology">Bobby Wilson’s scouting methodology</a></p>':'<p>Published by Bobby’s Big Board · <a href="/scouting-methodology">How we evaluate players</a></p>';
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
  const staticProfile='<section class="section bbb-seo-player-intro" id="bbbSeoPlayerIntro" data-route="/scouting/'+htmlEscape(slug)+'" aria-label="Player scouting overview">'+
   '<div class="wrap"><div class="eyebrow">BOBBY’S BIG BOARD · PLAYER SCOUTING</div><h1>'+htmlEscape(person)+'</h1>'+
   (context?'<p class="bbb-seo-context">'+htmlEscape(context)+'</p>':'')+
   byline+details+reportBlock+publishedSections+gradeDetails+updateBlock+filmBlock+relatedBlock+
   (!canIndex?'<p>Scouting coverage is being prepared. A full evaluation has not yet been published for this player.</p>':'')+
   '<nav aria-label="Explore more football analysis">'+(hasRecordedGrade&&hasClass?'<a class="sectionlink" href="/draft/'+htmlEscape(draftYear)+'">'+htmlEscape(draftYear)+' NFL Draft Big Board</a> · '+(positionNames[pos]?'<a class="sectionlink" href="/draft/'+htmlEscape(draftYear)+'/'+pos.toLowerCase()+'">'+htmlEscape(positionNames[pos])+' Rankings</a> · ':''):'')+'<a class="sectionlink" href="/film">Film Room</a> · <a class="sectionlink" href="/players">Player Directory</a> · <a class="sectionlink" href="/draft">NFL Draft Hub</a></nav></div></section>';
  const seoShell=metaPage(preview,{title,description,path:'/scouting/'+slug,robots:canIndex?'index,follow':'noindex,follow'});
  let staticDoc=seoShell.replace(/<main id="app">[\s\S]*?<\/main>/,()=>'<main id="app">'+staticProfile+'</main>');
  if(!staticDoc.includes('id="bbbSeoPlayerIntro"'))throw new Error('Player-specific SEO HTML was not generated for '+slug);
  staticDoc=staticDoc.replace('</head>','<style>.bbb-seo-player-intro{padding:38px 0 65px}.bbb-seo-player-intro .wrap{max-width:950px}.bbb-seo-player-intro h1{font-size:clamp(38px,6vw,66px);line-height:1.1;margin:10px 0 18px}.bbb-seo-context{color:#add9bb;font-weight:750}.bbb-seo-details{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0}.bbb-seo-fact{padding:10px 13px;min-width:100px;border-radius:9px;background:#0b2617;border:1px solid #285c3f}.bbb-seo-fact dt{font-size:10px;color:#8cad95;text-transform:uppercase}.bbb-seo-fact dd{font-size:14px;margin:4px 0 0;color:#e7ffec}.bbb-seo-player-intro section{margin:20px 0}.bbb-seo-player-intro h2{font-size:20px;margin:16px 0 8px}.bbb-seo-player-intro p,.bbb-seo-player-intro li{font-size:14px;line-height:1.75;color:#c8dacd}.bbb-seo-grade ul{columns:2;max-width:670px}.bbb-seo-player-intro nav{margin-top:24px}</style></head>');

  return {doc:staticDoc,canIndex,modified:p.weekly_update_date||p.breakdown_updated||null,hasRecordedGrade};
 }
 function sitemap(){
  const siteRoutes=landing.map(x=>x[0]).filter(x=>!['terms','privacy','billing','draft'].includes(x));
  const urls=siteRoutes.map(x=>({url:canonical+'/'+x,modified:null}));
  urls.push({url:canonical+'/scouting-methodology',modified:null});
  for(const film of filmSeo.films)if(film.embeddable)urls.push({url:canonical+film.path,modified:null});
  for(const year of ['all',...draftYears])for(const pos of [null,...Object.keys(positionNames)]){
    if(boardRows(year,pos).length)urls.push({url:canonical+'/draft/'+year+(pos?'/'+pos.toLowerCase():''),modified:null});
  }
  const allSlugs=[...new Set([...byProfile.keys(),...byGrade.keys(),...byRank.keys()])].filter(slug=>VALID_SLUG.test(slug)).sort();
  let eligible=0;
  for(const slug of allSlugs){
    const player=profilePage(slug,'',true);
    if(player?.canIndex){eligible++;urls.push({url:canonical+'/scouting/'+slug,modified:player.modified});}
  }
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  urls.map(({url,modified})=>'  <url><loc>'+htmlEscape(url)+'</loc>'+(modified&&/^\d{4}-\d{2}-\d{2}/.test(modified)?'<lastmod>'+htmlEscape(String(modified).slice(0,10))+'</lastmod>':'')+'</url>').join('\n')+'\n</urlset>\n';
  return {xml,eligible,urls};
 }
 return {metaPage,draftPage,profilePage,sitemap,draftNav,draftYears,positionNames,currentYear,filmSeo,filmLibrary:()=>filmSeo.library(preview,metaPage),methodology:()=>methodologyPage(publicBuild)};
}

