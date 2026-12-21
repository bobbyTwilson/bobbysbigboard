/* BBB Scouting V5 — native editorial profile, no embedded legacy site.
   Standalone initializer invoked from scouting-preview.js inside its existing scope. */
window.BBB_PROFILE_V5 = async function(ctx){
 const {app,p,r,g,a,s,sample,photo,videos,prospects,profiles,esc,stat,section,bbbDb,setTitle}=ctx;
 const hasGrade=g?.grade!=null&&String(g.grade).trim()!==""&&Number.isFinite(Number(g.grade));
 const draftClass=Number(g?.year||p.draft_year);
 const hasClass=Number.isInteger(draftClass)&&draftClass>=2000&&draftClass<=2100;
 setTitle(p.name+" — "+(hasGrade&&hasClass?draftClass+" NFL Draft Scouting Report & Grade":"Football Scouting & Dynasty"));
 const gradeText=hasGrade?Number(g.grade).toFixed(1):"Not graded";
 const traits=Object.entries(g?.traits||{}).filter(([,val])=>val!=null&&val!=="").map(([name,val])=>({name,val:Number(val)})).filter(x=>Number.isFinite(x.val)&&x.val>=0);
 const range=entry=>Number(entry.name.match(/\((5|10)\)\s*$/)?.[1])||((/^(speed|acceleration|analytics)$/i.test(entry.name)||entry.val>5)?10:5);
 const fieldTraits=traits.filter(x=>!/projected draft capital/i.test(x.name));
 const contextTraits=traits.filter(x=>/draft capital|analytics/i.test(x.name));
 const statsLabel=p.pos==="QB"?"Passing yards":p.pos==="RB"?"Rushing yards":"Receiving yards";
 const isProspect=(Number(g?.year||p.draft_year)>=2027);
 const V6=window.BBB_SCOUTING_V6;
 const report=g?.overview||(s?.editorial_status==="approved"&&s?.scouting_summary)||p.overall_breakdown||"A complete player scouting evaluation has not been published yet. Statistics and film will be added as they are verified.";
 const height=x=>x==null?"Not recorded":Math.floor(Number(x)/12)+"′"+(Number(x)%12)+"″";
 const display=n=>n==null?"—":Number(n).toLocaleString("en-US",{maximumFractionDigits:1});
 const head=photo?'<img class="sp-player-image" src="'+esc(photo)+'" alt="'+esc(p.name)+' player portrait" onerror="this.remove()">':'';
 const initials=String(p.name||"").split(/\s+/).slice(0,2).map(x=>x[0]).join("");
 const profileTag=(t,v)=>'<div class="sp-detail"><span>'+esc(t)+'</span><strong>'+esc(v)+'</strong></div>';
 const imageSource=a?.source_url?'<a target="_blank" rel="noopener noreferrer" href="'+esc(a.source_url)+'">'+esc(a.source_name||"Testing source")+' ↗</a>':esc(a?.source_name||"BBB verified testing database");
 const measured=[
  {key:"forty_seconds",label:"40-YARD DASH",unit:"sec",format:v=>Number(v).toFixed(2),lo:4,hi:6,reverse:true},
  {key:"ten_split_seconds",label:"10-YD SPLIT",unit:"sec",format:v=>Number(v).toFixed(2),lo:1.3,hi:1.9,reverse:true},
  {key:"vertical_in",label:"VERTICAL JUMP",unit:"in",format:v=>display(v),lo:20,hi:45},
  {key:"broad_in",label:"BROAD JUMP",unit:"in",format:v=>display(v),lo:95,hi:145},
  {key:"three_cone_seconds",label:"3-CONE",unit:"sec",format:v=>Number(v).toFixed(2),lo:6.5,hi:8.5,reverse:true},
  {key:"shuttle_seconds",label:"20-YD SHUTTLE",unit:"sec",format:v=>Number(v).toFixed(2),lo:3.6,hi:5.2,reverse:true},
  {key:"bench_reps",label:"BENCH REPS",unit:"reps",format:v=>display(v),lo:0,hi:40}
 ];
 const bar=({name,val},i)=>{
  const max=range({name,val}),pct=Math.max(0,Math.min(100,Number(val)/max*100));
  name=name.replace(/\s*\((?:5|10)\)\s*$/,"");
  return '<div class="sp-grade-row"><div class="sp-grade-text"><span>'+esc(name)+'</span><strong>'+esc(display(val))+' <small>/ '+max+'</small></strong></div><div class="sp-grade-track" role="img" aria-label="'+esc(name)+': '+esc(display(val))+' out of '+max+'"><div class="sp-grade-fill" style="width:'+pct.toFixed(1)+'%"></div></div></div>';
 };
 const athletics=()=>{
  let tested=measured.filter(d=>a?.[d.key]!=null);
  const sourceType=String(a?.event_name||"").trim();
  const sourceYear=a?.event_year?String(a.event_year):"";
  const sourceChip=a?'<div class="sp-athletic-provenance"><div><span>MEASUREMENT RECORD</span><strong>'+esc(sourceType||"Sourced measurements")+(sourceYear?' · '+esc(sourceYear):'')+'</strong></div><small>'+(/pro day/i.test(sourceType)?'Some results are from Combine or draft-year listings; others are from pro-day measurements. Review the linked source for the event.':sourceType.toLowerCase().includes("testing dataset")||sourceType.toLowerCase().includes("draft-year testing")?'PFR draft-year data may not distinguish NFL Combine from pro-day testing.':/nfl scouting combine/i.test(sourceType)?'Combine-sourced measurements; unrecorded drills remain blank.':'Roster-listed height and weight, not evidence of Combine or pro-day participation.')+'</small></div>':'';
  const movementTraits=fieldTraits.filter(x=>/^(speed|acceleration|agility|change of direction|deceleration)$/i.test(x.name));
  const metrics=tested.map(d=>{
   const value=Number(a[d.key]),pct=d.reverse?(d.hi-value)/(d.hi-d.lo):(value-d.lo)/(d.hi-d.lo),safe=Math.max(0,Math.min(100,pct*100));
   return '<div class="sp-athletic-row"><div class="sp-athletic-number"><span>'+esc(d.label)+'</span><strong>'+esc(d.format(value))+' <small>'+esc(d.unit)+'</small></strong></div><div class="sp-athletic-range"><div class="sp-athletic-marker" style="left:'+safe.toFixed(2)+'%"></div><div class="sp-range-fill" style="width:'+safe.toFixed(2)+'%"></div></div><div class="sp-range-ends"><span>'+d.lo+'</span><span>'+d.hi+'</span></div></div>';
  }).join("");
  return '<div class="sp-panel sp-athletics"><div class="sp-panel-head"><div><div class="sp-kicker">TESTING PROFILE</div><h2>Athletic profile</h2><p>Verified measurements and testing results. Missing drills are not estimated.</p></div></div>'+
   sourceChip+
   '<div class="sp-physical"><div>'+profileTag("HEIGHT",height(a?.height_in))+'</div><div>'+profileTag("WEIGHT",a?.weight_lb==null?"Not recorded":display(a.weight_lb)+" lbs")+'</div><div>'+profileTag("HAND",a?.hand_in==null?"Not recorded":display(a.hand_in)+" in")+'</div><div>'+profileTag("ARM",a?.arm_in==null?"Not recorded":display(a.arm_in)+" in")+'</div></div>'+
   (tested.length?'<div class="sp-athletic-chart">'+metrics+'</div>':'<div class="sp-no-data">No verified timed/jump drill results are recorded. This is expected for many college prospects before the NFL Combine.</div>')+
   (a?.forty_seconds&&a?.weight_lb?'<div class="sp-speed-score"><strong>'+(Number(a.weight_lb)*200/Math.pow(Number(a.forty_seconds),4)).toFixed(1)+'</strong><span><b>Weight-adjusted Speed Score</b><br>Calculated from weight × 200 ÷ 40 time⁴ (Barnwell formula). Independent BBB calculation, not a PlayerProfiler percentile.</span></div>':'')+
   (movementTraits.length?'<div class="sp-movement"><div class="sp-kicker">FILM-BASED ATHLETIC TRAITS</div><h3>Movement evaluation</h3><p class="sp-caption" style="margin:0 0 18px">BBB scouting grades, not measured combine times.</p><div class="sp-grading-list">'+movementTraits.map(bar).join('')+'</div></div>':'')+
   '<p class="sp-caption">Bar position shows a measurement within its labeled display range, <b>not a player percentile or athleticism score.</b> Faster times appear farther right. <span class="sp-test-source">'+(a?imageSource:'Source pending')+'</span></p></div>';
 };
 const grading=()=>{
  const rawSkill=traits.filter(x=>!/draft capital|analytics/i.test(x.name));
  const categories=new Map((window.BBB_SCOUTING_DNA?.traits(g)||[]).map(x=>[x.name.toLowerCase(),x.group]));
  const groups=new Map();
  for(const t of rawSkill){
    const label=t.name.replace(/\s*\((?:5|10)\)\s*$/,"").trim().toLowerCase();
    const group=categories.get(label)||"Other recorded traits";
    if(!groups.has(group))groups.set(group,[]);
    groups.get(group).push(t);
  }
  const count=rawSkill.length;
  const groupMarkup=[...groups].map(([label,items])=>'<section class="sp-tab-card sp-grade-group"><div class="sp-tab-card-head"><h3>'+esc(label)+'</h3><span>'+items.length+' '+(items.length===1?'trait':'traits')+'</span></div><div class="sp-grading-list">'+items.map(bar).join("")+'</div></section>').join("");
  return '<section class="sp-tab-workspace sp-grades-workspace"><div class="sp-tab-hero"><div><div class="sp-kicker">BBB SCOUTING · ORIGINAL GRADES</div><h2>Prospect grades</h2><p>Complete recorded evaluations, grouped by skill. Original 5- and 10-point scales.</p><a class="sp-tab-action" href="/dynasty/compare?left='+encodeURIComponent(p.player_key)+'">Compare player →</a></div><div class="sp-tab-hero-facts"><div class="sp-guide-score"><strong>'+esc(gradeText)+'</strong><span>OVERALL GRADE</span></div><div><strong>'+count+'</strong><span>RECORDED SKILLS</span></div></div></div>'+
  (count?'<div class="sp-tab-card-grid">'+groupMarkup+'</div>':'<div class="sp-tab-card sp-tab-empty">No individual scouting traits have been recorded yet.</div>')+
  (contextTraits.length?'<section class="sp-tab-card sp-grade-context"><div class="sp-tab-card-head"><h3>Evaluation context</h3><span>Not on-field skills</span></div><div class="sp-grading-list">'+contextTraits.map(bar).join("")+'</div></section>':'')+
  '<p class="sp-tab-footnote">Bars represent the share of each trait’s original grading scale, not player percentiles.</p></section>';
 };
 const film=()=>window.BBB_FILM_ROOM.profileMarkup(videos,p,esc)+
  (sample?.clips?.length?'<div class="sp-panel sp-film-notes" style="margin-top:15px"><div class="sp-kicker">EDITORIAL NOTEBOOK</div><h3>Selected play observations <span>Draft only</span></h3><p class="sp-caption">These notes have not been published as a final scouting evaluation.</p>'+sample.clips.map((clip,i)=>'<div class="sp-film-clip"><span>PLAY '+(i+1)+' · '+esc(clip[0])+'</span><strong>'+esc(clip[1])+'</strong><p>'+esc(clip[2])+'</p></div>').join('')+'</div>':'');
 const emptyStats=()=>'<div class="sp-no-data">No NFL statistics are recorded for this player yet.</div>';
 const collegeStatsMarkup=records=>{
  const rows=(Array.isArray(records)?records:[]).filter(x=>x&&Number.isInteger(Number(x.season))&&x.stats&&typeof x.stats==='object');
  if(!rows.length)return '<div class="sp-tab-empty">College season statistics have not been imported for this prospect yet.</div>';
  const config={
   passing:{title:"Passing",cols:[["GP","gamesPlayed"],["CMP","completions"],["ATT","passingAttempts"],["CMP%","completionPct",1],["YDS","passingYards"],["Y/A","yardsPerPassAttempt",1],["TD","passingTouchdowns"],["INT","interceptions"],["LNG","longPassing"],["SACK","sacks"],["RTG","QBRating",1]]},
   rushing:{title:"Rushing",cols:[["GP","gamesPlayed"],["CAR","rushingAttempts"],["YDS","rushingYards"],["YPC","yardsPerRushAttempt",1],["TD","rushingTouchdowns"],["LNG","longRushing"]]},
   receiving:{title:"Receiving",cols:[["GP","gamesPlayed"],["REC","receptions"],["YDS","receivingYards"],["Y/R","yardsPerReception",1],["TD","receivingTouchdowns"],["LNG","longReception"]]}
  };
  const order=p.pos==="QB"?["passing","rushing","receiving"]:p.pos==="RB"?["rushing","receiving","passing"]:["receiving","rushing","passing"];
  const numeric=v=>typeof v==="number"&&Number.isFinite(v);
  const fmt=(v,d=0)=>numeric(v)?v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d}):"—";
  const table=kind=>{
   const list=rows.filter(x=>x.category===kind).sort((a,b)=>Number(b.season)-Number(a.season)||String(a.school_name).localeCompare(String(b.school_name)));
   if(!list.length)return "";
   const cfg=config[kind],cols=cfg.cols.filter(([,k])=>list.some(r=>numeric(r.stats[k])));
   return '<section class="sp-tab-card sp-college-card"><div class="sp-tab-card-head"><h3>'+cfg.title+'</h3><span>'+list.length+' season / school '+(list.length===1?'record':'records')+'</span></div><div class="sp-college-table-wrap"><table class="sp-college-table"><thead><tr><th scope="col">Season</th><th scope="col">School</th>'+cols.map(([label])=>'<th scope="col">'+esc(label)+'</th>').join("")+'</tr></thead><tbody>'+
    list.map(r=>'<tr'+(Number(r.season)===new Date().getFullYear()?' class="sp-college-current"':'')+'><th scope="row">'+esc(r.season)+'</th><td>'+esc(r.school_name)+'<small>'+esc(r.level)+'</small></td>'+cols.map(([label,k,d])=>'<td>'+esc(fmt(r.stats[k],d))+'</td>').join("")+'</tr>').join("")+'</tbody></table></div></section>';
  };
  const primary=order.find(k=>rows.some(x=>x.category===k));
  const latest=primary?rows.filter(x=>x.category===primary).sort((a,b)=>Number(b.season)-Number(a.season))[0]:null;
  const keys=primary==="passing"?[["Pass yards","passingYards"],["Pass TD","passingTouchdowns"],["Completion %","completionPct",1]]:primary==="rushing"?[["Rush yards","rushingYards"],["Rush TD","rushingTouchdowns"],["Yards / carry","yardsPerRushAttempt",1]]:[["Rec yards","receivingYards"],["Receptions","receptions"],["Rec TD","receivingTouchdowns"]];
  const latestMarkup=latest?'<div class="sp-college-latest"><div class="sp-college-latest-title"><span class="sp-kicker">LATEST RECORDED SEASON</span><h3>'+esc(latest.season)+' · '+esc(latest.school_name)+'</h3><span>'+esc(latest.level)+'</span></div><div class="sp-college-tiles">'+keys.filter(([,k])=>numeric(latest.stats[k])).map(([label,k,d])=>'<div><strong>'+esc(fmt(latest.stats[k],d))+'</strong><span>'+esc(label)+'</span></div>').join("")+'</div></div>':'';
  const sources=[...new Map(rows.filter(x=>typeof x.source_url==="string"&&/^https:\/\/(?:www\.espn\.com\/|www\.sportingnews\.com\/|usctrojans\.com\/)/i.test(x.source_url)).map(x=>[x.source_url,x])).values()];
  const date=rows.map(x=>String(x.verified_on||"")).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)).sort().pop();
  return '<div class="sp-tab-workspace">'+latestMarkup+order.map(table).join("")+'<div class="sp-college-source"><p>Season totals as reported by the source. Transfers are shown separately by school and level; current-season figures may change. A dash means not reported, not zero. Game-by-game college logs are not yet available.</p><div>'+sources.map(x=>'<a href="'+esc(x.source_url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.source_name)+' ↗</a>').join(" ")+(date?'<span>Verified '+esc(date)+'</span>':'')+'</div></div></div>';
 };
 const statsUI=()=>'<div class="sp-panel"><div class="sp-panel-head"><div><div class="sp-kicker">'+(isProspect?'COLLEGE PRODUCTION':'ON-FIELD PRODUCTION')+'</div><h2>'+(isProspect?'College stats':'Stats &amp; logs')+'</h2><p>'+(isProspect?'Season-by-season production across recorded schools.':'Career production, weekly game logs and advanced NFL metrics.')+'</p></div></div><div id="spStats">'+(isProspect?'Loading college season statistics…':'Loading recorded NFL seasons…')+'</div><div id="spWeeks"></div></div>';
 const dyn=()=>{
  if(!r)return '<div class="sp-panel"><div class="sp-panel-head"><div><div class="sp-kicker">DYNASTY SNAPSHOT</div><h2>Dynasty value</h2></div></div><div class="sp-no-data">This player is not currently on the BBB Top 500 dynasty board. His scouting profile remains available.</div></div>';
  const gap=r.market==null?null:Number(r.rank)-Number(r.market);
  const marketText=gap==null?"Market data not recorded":gap===0?"Aligned with market":gap>0?gap+" spots below the market":Math.abs(gap)+" spots above the market";
  const rankDate=r.weekly_update_date?new Date(r.weekly_update_date+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):"";
  // Draft prospects do not have NFL weekly updates until they enter the league.
  const note=isProspect&&(!p.team||p.team==="FA")?"":window.BBB_PUBLIC_COPY.clean(r.latest_update||p.latest_weekly_update||"");
  const summary=String(r.overview||p.overall_breakdown||"").trim();
  const strip=(label,val)=>'<div class="sp-dyn-stat"><span>'+esc(label)+'</span><strong>'+esc(val)+'</strong></div>';
  const progress=Math.max(0,100-Number(r.rank)/500*100);
  return '<div class="sp-panel sp-dynasty-snapshot"><div class="sp-panel-head"><div><div class="sp-kicker">BBB DYNASTY PLAYER SNAPSHOT</div><h2>Dynasty value</h2><p>BBB Superflex ranking and market position.</p></div><a class="sp-dyn-profile-link" href="/dynasty/rankings">Explore Top 500 ↗</a></div>'+
  '<div class="sp-dyn-hero"><div class="sp-dyn-rank"><span>SUPERFLEX RANK</span><strong>#'+esc(r.rank)+'</strong><small>Top 500</small><div class="sp-dyn-rank-track"><i style="width:'+progress.toFixed(1)+'%"></i></div></div><div class="sp-dyn-summary"><span class="sp-kicker">MARKET POSITION</span><h3>'+esc(marketText)+'</h3><p>BBB: #'+esc(r.rank)+(r.market!=null?' · Market: #'+esc(r.market):' · Market rank unavailable')+'. Smaller ranking numbers indicate higher value.</p></div></div>'+
  '<div class="sp-dyn-statgrid">'+strip("POSITION RANK",p.pos+(r.pr||"—"))+strip("DYNASTY TIER",r.tier?"Tier "+r.tier:"Not assigned")+strip("MARKET RANK",r.market==null?"Not recorded":"#"+r.market)+strip("AGE",r.age==null?"Not recorded":String(r.age))+strip("TEAM",r.team||"Not recorded")+'</div>'+
  (summary&&summary!==String(report).trim()?'<div class="sp-dyn-editorial"><span class="sp-kicker">DYNASTY EVALUATION</span><p>'+esc(summary)+'</p></div>':'')+
  (note?'<div class="sp-dyn-editorial update"><span class="sp-kicker">RECENT DYNASTY CONTEXT'+(rankDate?" · "+esc(rankDate):"")+'</span><p>'+esc(note)+'</p></div>':'')+
  '<div class="sp-dyn-actions"><a class="sp-link" href="/dynasty/rankings">Explore Top 500 →</a><a class="sp-link secondary" href="/dynasty/trade">Trade calculator →</a><a class="sp-link secondary" href="/dynasty/compare?left='+encodeURIComponent(p.player_key)+'">Compare this player →</a></div>'+
  '<p class="sp-caption">Market comparison is contextual, not a consensus grade. BBB rankings and scouting grades are independent evaluations.</p></div>';
 };

 const rankHistoryPanel=()=>'<div class="sp-panel sp-history-panel"><div class="sp-panel-head"><div><div class="sp-kicker">DYNASTY RANK HISTORY</div><h2>Rank history</h2><p>Recorded BBB and market ranks at 30 days, 7 days and today.</p></div></div><div id="spRankHistory" aria-live="polite"><div class="sp-muted">Opening rank history…</div></div></div>';
 let rankHistoryLoaded=false;
 async function loadRankHistory(){
  if(rankHistoryLoaded)return;
  const mount=app.querySelector('#spRankHistory');if(!mount)return;
  rankHistoryLoaded=true;
  if(!r){mount.innerHTML='<div class="sp-no-data">This player is not currently on the Top 500 dynasty board. Rank history appears once the player is ranked.</div>';return;}
  const numeric=v=>v==null||v===''?null:(Number.isFinite(Number(v))&&Number(v)>0?Number(v):null);
  try{
   const found=await bbbDb('site_movers','select=current_rank,bbb_7d_ref_rank,bbb_30d_ref_rank,bbb_move_7d,bbb_move_30d,current_market_rank,market_7d_ref_rank,market_30d_ref_rank&player_key=eq.'+encodeURIComponent(p.player_key)+'&limit=1');
   const m=found?.[0];
   if(!m){mount.innerHTML='<div class="sp-no-data">Rank tracking is not available for this player yet.</div>';return;}
   const bbb=[numeric(m.bbb_30d_ref_rank),numeric(m.bbb_7d_ref_rank),numeric(m.current_rank)??numeric(r.rank)];
   const market=[numeric(m.market_30d_ref_rank),numeric(m.market_7d_ref_rank),numeric(m.current_market_rank)??numeric(r.market)];
   if(bbb.every(v=>v==null)){mount.innerHTML='<div class="sp-no-data">No recorded rank reference points yet.</div>';return;}
   const vals=[...bbb,...market].filter(v=>v!=null);
   const gap=Math.max(3,Math.ceil((Math.max(...vals)-Math.min(...vals))*.22));
   const smallest=Math.max(1,Math.min(...vals)-gap),largest=Math.max(...vals)+gap;
   const y=v=>35+(v-smallest)/Math.max(1,largest-smallest)*170;
   const xs=[82,330,578],times=['30 DAYS AGO','7 DAYS AGO','NOW'];
   const grid=[0,.5,1].map(t=>{const value=Math.round(smallest+(largest-smallest)*t);const yy=y(value);return '<line class="sp-history-gridline" x1="66" x2="604" y1="'+yy.toFixed(1)+'" y2="'+yy.toFixed(1)+'"/><text class="sp-history-axis" x="59" y="'+(yy+4).toFixed(1)+'" text-anchor="end">#'+value+'</text>'}).join('');
   const plot=(data,css,name)=>{
    const pts=data.map((v,i)=>v==null?null:{v,x:xs[i],y:y(v)}).filter(Boolean);
    if(!pts.length)return '';
    const paths=data.map((v,i)=>v==null?null:{v,x:xs[i],y:y(v)}).map((a,i,all)=>a&&i>0&&all[i-1]?'<line class="sp-history-line '+css+'" x1="'+all[i-1].x+'" y1="'+all[i-1].y.toFixed(1)+'" x2="'+a.x+'" y2="'+a.y.toFixed(1)+'"/>':'').join('');
    return paths+pts.map((pt,i)=>'<circle class="sp-history-dot '+css+'" cx="'+pt.x+'" cy="'+pt.y.toFixed(1)+'" r="5"><title>'+name+' #'+pt.v+'</title></circle>').join('');
   };
   const change=(past,now)=>past==null||now==null?'<span class="sp-history-neutral">Not recorded</span>':past===now?'<span class="sp-history-neutral">No change</span>':'<span class="'+(past>now?'sp-history-up':'sp-history-down')+'">'+(past>now?'↑ '+(past-now)+' spots':'↓ '+(now-past)+' spots')+'</span>';
   const stat=(title,ref,now)=>'<div class="sp-history-stat"><span>'+title+'</span><strong>'+(ref==null?'—':'#'+ref)+'</strong><small>'+change(ref,now)+'</small></div>';
   mount.innerHTML='<div class="sp-history-legend"><span class="bbb">BBB RANK</span><span class="market">MARKET RANK</span></div>'+
   '<div class="sp-history-graph"><svg viewBox="0 0 660 252" role="img" aria-label="BBB and market ranks at 30-day, 7-day, and current reference points">'+grid+
   plot(bbb,'bbb','BBB rank')+plot(market,'market','Market rank')+
   times.map((label,i)=>'<text class="sp-history-axis sp-history-date" text-anchor="middle" x="'+xs[i]+'" y="241">'+label+'</text>').join('')+'</svg></div>'+
   '<div class="sp-history-stats">'+stat('BBB · 30D',bbb[0],bbb[2])+stat('BBB · 7D',bbb[1],bbb[2])+stat('MARKET · 30D',market[0],market[2])+stat('MARKET · 7D',market[1],market[2])+'</div>'+
   '<p class="sp-caption">These are recorded reference points, not a day-by-day timeline.</p>';
  }catch(err){rankHistoryLoaded=false;console.warn('Player rank history',err);mount.innerHTML='<div class="sp-no-data">Rank history could not load right now. Please try again later.</div>';}
 }

 const cohort=(Array.isArray(prospects)?prospects:[]).filter(x=>Number(x.year)===Number(g?.year)&&x.pos===g?.pos&&x.grade!=null&&Number.isFinite(Number(x.grade))).sort((a,b)=>Number(b.grade)-Number(a.grade)||String(a.name).localeCompare(String(b.name)));
 const at=cohort.findIndex(x=>x.player_key===p.player_key),boardUrl='/draft/'+encodeURIComponent(g?.year||2027)+'/'+encodeURIComponent(String(g?.pos||p.pos||'').toLowerCase());
 const discoveryLink=(x,label)=>x?'<a href="/scouting/'+encodeURIComponent(x.player_key)+'"><small>'+label+'</small><strong>'+esc(x.name)+'</strong><span>'+esc(Number(x.grade).toFixed(1))+'</span></a>':'';
 const discovery=isProspect&&at>=0?'<nav class="sp-discovery" aria-label="Adjacent prospects">'+discoveryLink(cohort[at-1],'← Previous prospect')+'<a class="sp-discovery-board" href="'+boardUrl+'"><small>POSITION BOARD</small><strong>'+esc(g.pos)+' rankings</strong></a>'+discoveryLink(cohort[at+1],'Next prospect →')+'</nav>':'';
 const crumb=isProspect?'<a href="/draft/'+esc(g?.year||2027)+'">'+esc(g?.year||2027)+' NFL Draft</a> <span>›</span> <a href="'+boardUrl+'">'+esc(p.pos||"")+'</a>':'<a href="/players">Players</a> <span>›</span> '+esc(p.pos||"");
 app.innerHTML='<section class="sp-profile"><div class="wrap"><div class="sp-crumb"><a href="/">Home</a> <span>›</span> '+crumb+' <span>›</span> '+esc(p.name)+'</div>'+discovery+
  '<div class="sp-hero"><div class="sp-portrait sp-portrait-framed">'+head+'<span class="sp-portrait-fallback">'+esc(initials)+'</span></div><div class="sp-hero-content"><div class="sp-kicker">PLAYER EVALUATION · BOBBY’S BIG BOARD</div><h1>'+esc(p.name)+'</h1><p class="sp-identity">'+esc(p.pos||"")+' <span>·</span> '+esc(["donovan-smith","brant-kuithe"].includes(p.player_key)?"Undrafted (2025)":(p.team||"Draft Prospect"))+' <span>·</span> '+esc(p.college||"College not recorded")+'</p><div class="sp-measure-strip" aria-label="Player height and weight"><div class="sp-measure-quick"><span>HEIGHT</span><strong>'+esc(height(a?.height_in))+'</strong></div><div class="sp-measure-quick"><span>WEIGHT</span><strong>'+esc(a?.weight_lb==null?"Not recorded":display(a.weight_lb)+" lbs")+'</strong></div></div><div class="sp-hero-tags"><span class="sp-overall-chip">PROSPECT GRADE <strong>'+esc(gradeText)+'</strong></span>'+(g?.comp?'<span>PRO COMP <strong>'+esc(g.comp)+'</strong></span>':'')+(g?.year?'<span>'+(["donovan-smith","brant-kuithe"].includes(p.player_key)?"UNDRAFTED":"CLASS")+' <strong>'+esc(g.year)+'</strong></span>':'')+(r?'<span>DYNASTY <strong>#'+esc(r.rank)+'</strong></span>':'')+'</div></div></div>'+
  '<div class="sp-tabs" role="tablist" aria-label="Player profile sections"><button type="button" class="sp-tab active" data-tab="overview" role="tab" aria-selected="true">Overview</button><button type="button" class="sp-tab" data-tab="traits" role="tab" aria-selected="false">Prospect Grades</button><button type="button" class="sp-tab" data-tab="athletic" role="tab" aria-selected="false">Athletic Profile</button><button type="button" class="sp-tab" data-tab="film" role="tab" aria-selected="false">Film Room</button>' +'<button type="button" class="sp-tab" data-tab="stats" role="tab" aria-selected="false">Stats & Logs</button><button type="button" class="sp-tab" data-tab="dynasty" role="tab" aria-selected="false">Dynasty</button></div>'+
  '<div class="sp-tab-content active" data-content="overview" role="tabpanel">'+V6.overview({p,g,s,report,r,sample,prospects,videos,esc})+'<p class="sp-caption">Published by Bobby’s Big Board · <a href="/scouting-methodology">Scouting methodology</a></p>'+(videos.length?'<section class="sp-panel"><h2>Player film breakdowns</h2><ul>'+videos.filter(v=>/^[A-Za-z0-9_-]{11}$/.test(v.video_id)).map(v=>'<li><a href="/film/watch/'+encodeURIComponent(v.video_id)+'">'+esc(v.title)+'</a></li>').join('')+'</ul></section>':'')+'</div>'+
  '<div class="sp-tab-content" data-content="traits" role="tabpanel">'+grading()+'</div>'+
  '<div class="sp-tab-content" data-content="athletic" role="tabpanel">'+athletics()+'</div>'+
  '<div class="sp-tab-content" data-content="film" role="tabpanel">'+film()+'</div>'+
  '<div class="sp-tab-content" data-content="stats" role="tabpanel"><div class="sp-tab-workspace">'+statsUI()+
  (!isProspect?'<details class="sp-tab-disclosure" id="spAdvancedDisclosure"><summary><div><span class="sp-kicker">EFFICIENCY &amp; USAGE</span><h3>Advanced stats</h3></div><span class="sp-tab-disclosure-icon" aria-hidden="true">+</span></summary><div class="sp-tab-disclosure-body"><div id="spAdvancedPanel"><div class="sp-muted">Open to load advanced metrics.</div></div></div></details>':'')+'</div></div>'+
  '<div class="sp-tab-content" data-content="dynasty" role="tabpanel"><div class="sp-tab-workspace">'+dyn()+(r?rankHistoryPanel():'')+'</div></div>'+
  '</div></section>';
 const profileRoot=app.querySelector(".sp-profile");
 let filmBound=false;
 const bindFilm=()=>{if(!filmBound){filmBound=true;window.BBB_FILM_ROOM.bindProfile(profileRoot,videos,esc)}};
 const tabs=Array.from(profileRoot.querySelectorAll(".sp-tab"));
 const compareSelector=profileRoot.querySelector("#spRadarCompare");
 if(compareSelector)compareSelector.addEventListener("change",()=>profileRoot.querySelector(".sp-v7-radar")?.classList.toggle("sp-compare-on",compareSelector.value==="peers"));
 const validTabs=new Set(["overview","traits","athletic","film","stats","dynasty"]);
 const showTab=tab=>{
  if(!validTabs.has(tab))return;
  tabs.forEach(el=>{const on=el.dataset.tab===tab;el.classList.toggle("active",on);el.setAttribute("aria-selected",String(on));el.tabIndex=on?0:-1});
  profileRoot.querySelectorAll(".sp-tab-content").forEach(el=>{const on=el.dataset.content===tab;el.classList.toggle("active",on);el.hidden=!on});
 };
 const activateTab=(tab,updateUrl=true)=>{
  if(!validTabs.has(tab))return;
  showTab(tab);
  if(updateUrl&&location.hash!=="#"+tab)history.replaceState(history.state,"",location.pathname+location.search+"#"+tab);
  if(tab==="stats")loadStats();
  if(tab==="film")bindFilm();
  if(tab==="dynasty"&&r)loadRankHistory();
 };
 tabs.forEach((button,index)=>{
  button.id="sp-tab-"+button.dataset.tab;
  button.setAttribute("aria-controls","sp-panel-"+button.dataset.tab);
  button.addEventListener("click",()=>activateTab(button.dataset.tab));
  button.addEventListener("keydown",event=>{
   let next=index;
   if(event.key==="ArrowRight")next=(index+1)%tabs.length;
   else if(event.key==="ArrowLeft")next=(index-1+tabs.length)%tabs.length;
   else if(event.key==="Home")next=0;
   else if(event.key==="End")next=tabs.length-1;
   else return;
   event.preventDefault();tabs[next].focus();activateTab(tabs[next].dataset.tab);
  });
 });
 profileRoot.querySelectorAll(".sp-tab-content").forEach(el=>{
  el.id="sp-panel-"+el.dataset.content;
  el.setAttribute("aria-labelledby","sp-tab-"+el.dataset.content);
 });
 profileRoot.querySelectorAll("[data-profile-tab]").forEach(button=>button.addEventListener("click",()=>{
  activateTab(button.dataset.profileTab);
  profileRoot.querySelector(".sp-tabs")?.scrollIntoView({behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
 }));
 let loaded=false;
 let advancedPromise=null,advancedResult=null,peerPromise=null;
 const renderAdvanced=(peers=[])=>{
  if(!advancedResult)return;
  const {row,receivingPeers,rushing}=advancedResult;
  const quick=profileRoot.querySelector("#spOverviewAdvanced"),full=profileRoot.querySelector("#spAdvancedPanel");
  if(quick)quick.innerHTML=p.pos==="RB"&&rushing?V6.rushingHTML(rushing,esc,true):V6.advancedHTML(row,esc,true,receivingPeers,p.pos);
  if(full)full.innerHTML=(p.pos==="RB"&&rushing?V6.rushingHTML(rushing,esc,false,peers):"")+
    (row?'<section class="sp-advanced-receiving">'+V6.advancedHTML(row,esc,false,receivingPeers,p.pos)+'</section>':'<div class="sp-no-data">Receiving advanced data is not currently recorded for this player.</div>');
 };
 const loadAdvanced=()=>{
  if(isProspect){
    const quick=profileRoot.querySelector("#spOverviewAdvanced"),full=profileRoot.querySelector("#spAdvancedPanel");
    if(quick)quick.innerHTML='<div class="sp-muted">NFL advanced production begins when this prospect enters the league.</div>';
    if(full)full.innerHTML='<div class="sp-no-data">No NFL advanced statistics yet for this draft prospect.</div>';
    return Promise.resolve();
  }
  if(advancedPromise)return advancedPromise;
  advancedPromise=(async()=>{
  const quick=profileRoot.querySelector("#spOverviewAdvanced"),full=profileRoot.querySelector("#spAdvancedPanel");
  try{
   const results=await Promise.all([
    bbbDb("site_player_advanced_season","select=*&player_key=eq."+encodeURIComponent(p.player_key)+"&order=season.desc&limit=1").catch(e=>{console.warn("Receiving metrics unavailable",e);return []}),
    p.pos==="RB"?bbbDb("player_weekly_stats","select=player_key,season,week,carries,rushing_yards,rushing_tds,targets,rushing_first_downs,rushing_epa,offense_snap_pct,updated_at&player_key=eq."+encodeURIComponent(p.player_key)+"&order=season.desc,week.desc&limit=30").catch(e=>{console.warn("Rushing metrics unavailable",e);return []}):Promise.resolve([])
   ]);
   const row=results[0]?.[0]||null;
   const rushing=p.pos==="RB"?V6.rushingAggregate(results[1]):null;
   // The overview needs only this player's record. Full position peers are
   // expensive and load on demand when Advanced Stats is opened.
   advancedResult={row,rushing,receivingPeers:[]};
   renderAdvanced();
  }catch(e){
   console.warn("Advanced metrics temporarily unavailable",e);
   if(quick)quick.innerHTML='<div class="sp-muted">Advanced metrics are temporarily unavailable.</div>';
   if(full)full.innerHTML='<div class="sp-no-data">Advanced metrics are temporarily unavailable.</div>';
  }
  })();
  return advancedPromise;
 };
 const loadPeerComparisons=()=>{
  if(peerPromise)return peerPromise;
  peerPromise=(async()=>{
    await loadAdvanced();
    if(!advancedResult)return;
    const {row,rushing}=advancedResult;
    // Position comparisons require all players' positions; the initial profile
    // intentionally loads only the selected player, so resolve peers lazily.
    if(row)try{
      const [all,positions]=await Promise.all([
        bbbDb("site_player_advanced_season","select=*&season=eq."+encodeURIComponent(row.season)+"&limit=1000"),
        bbbDb("site_profiles","select=player_key,pos&limit=1000")
      ]);
      const byPosition=new Map(positions.map(x=>[x.player_key,x.pos]));
      advancedResult.receivingPeers=all.filter(x=>byPosition.get(x.player_key)===p.pos);
      renderAdvanced();
    }catch(error){console.warn("Advanced receiving peers unavailable",error)}
    if(p.pos!=="RB"||!rushing)return;
    const year=rushing.season,all=[];
    try{
      // Same validated paginated peer sample as before, but only on this tab.
      for(let offset=0;offset<6000;offset+=1000){
        const page=await bbbDb("player_weekly_stats","select=player_key,season,week,carries,rushing_yards,rushing_tds,targets,rushing_first_downs,rushing_epa,offense_snap_pct,updated_at&position=eq.RB&season=eq."+encodeURIComponent(year)+"&order=player_key.asc,week.asc&limit=1000&offset="+offset);
        all.push(...page);
        if(page.length<1000)break;
        if(offset===5000)throw Error("Rushing peer dataset exceeded comparison limit");
      }
      const byPlayer=new Map();
      for(const record of all){
        const key=record.player_key;if(!key)continue;
        if(!byPlayer.has(key))byPlayer.set(key,[]);
        byPlayer.get(key).push(record);
      }
      const aggregates=[...byPlayer.values()].map(rows=>V6.rushingAggregate(rows)).filter(Boolean);
      renderAdvanced(aggregates);
    }catch(error){console.warn("Advanced rushing peers unavailable",error);renderAdvanced()}
  })();
  return peerPromise;
 };
 // Advanced statistics load only when their dedicated tab opens.
 const loadStats=async()=>{
  if(loaded)return;loaded=true;
  const mount=profileRoot.querySelector("#spStats"),weeks=profileRoot.querySelector("#spWeeks");
  if(!mount)return;
  if(isProspect){
   try{
    const records=await bbbDb("bbb_college_season_stats","select=season,school_key,school_name,level,category,stats,source_name,source_url,verified_on&player_key=eq."+encodeURIComponent(p.player_key)+"&order=season.desc,school_name.asc,category.asc&limit=500");
    mount.innerHTML=collegeStatsMarkup(records);
   }catch(error){console.warn("College season statistics unavailable",error);mount.innerHTML='<div class="sp-no-data">College statistics could not be loaded right now.</div>';loaded=false}
   return;
  }
  const fmt=(v,d=0)=>v==null||v===""?"—":Number(v).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
  const pos=p.pos||"WR",isQB=pos==="QB",isRB=pos==="RB";
  // Match the compact year-by-year and weekly tables on the existing BBB player profile.
  // Color is information, not decoration: best recorded nonzero result = green; 0 TD = muted red.
  const configs={
   QB:{
    season:[["SEASON","season"],["GP","games"],["CMP","completions"],["ATT","attempts"],["PASS YDS","passing_yards"],["PASS TD","passing_tds"],["INT","interceptions"],["RUSH YDS","rushing_yards"],["RUSH TD","rushing_tds"],["PPR","fantasy_points_ppr"],["FIN","position_finish"]],
    weekly:[["WK","week"],["OPP","opponent_team"],["CMP/ATT","cmpatt"],["PASS YDS","passing_yards"],["PASS TD","passing_tds"],["INT","interceptions"],["RUSH YDS","rushing_yards"],["RUSH TD","rushing_tds"],["PPR","fantasy_points_ppr"],["RANK","weekly_position_finish"]]
   },
   RB:{
    season:[["SEASON","season"],["GP","games"],["CAR","carries"],["RUSH YDS","rushing_yards"],["RUSH TD","rushing_tds"],["TGT","targets"],["REC","receptions"],["REC YDS","receiving_yards"],["REC TD","receiving_tds"],["PPR","fantasy_points_ppr"],["FIN","position_finish"]],
    weekly:[["WK","week"],["OPP","opponent_team"],["CAR","carries"],["RUSH YDS","rushing_yards"],["RUSH TD","rushing_tds"],["TGT","targets"],["REC","receptions"],["REC YDS","receiving_yards"],["REC TD","receiving_tds"],["PPR","fantasy_points_ppr"],["RANK","weekly_position_finish"]]
   },
   WR:{
    season:[["SEASON","season"],["GP","games"],["TGT","targets"],["REC","receptions"],["REC YDS","receiving_yards"],["REC TD","receiving_tds"],["CAR","carries"],["RUSH YDS","rushing_yards"],["RUSH TD","rushing_tds"],["PPR","fantasy_points_ppr"],["FIN","position_finish"]],
    weekly:[["WK","week"],["OPP","opponent_team"],["TGT","targets"],["REC","receptions"],["REC YDS","receiving_yards"],["REC TD","receiving_tds"],["CAR","carries"],["RUSH YDS","rushing_yards"],["RUSH TD","rushing_tds"],["PPR","fantasy_points_ppr"],["RANK","weekly_position_finish"]]
   }
  };
  const cols=configs[isQB?"QB":isRB?"RB":"WR"];
  const relevantKeys=new Set(["passing_yards","passing_tds","rushing_yards","rushing_tds","receiving_yards","receiving_tds","fantasy_points_ppr"]);
  const maxValues=(rows)=>{const maxima={};for(const row of rows)for(const key of relevantKeys)if(row[key]!=null&&Number.isFinite(Number(row[key])))maxima[key]=Math.max(maxima[key]??-Infinity,Number(row[key]));return maxima};
  const cell=(row,key,maxima)=>{
   if(key==="season")return '<strong>'+esc(row.season)+'</strong>';
   if(key==="week")return '<strong>W'+esc(row.week)+'</strong>';
   if(key==="opponent_team")return esc(row.opponent_team||"—");
   if(key==="cmpatt")return esc(fmt(row.completions))+'/'+esc(fmt(row.attempts));
   if(key==="position_finish"||key==="weekly_position_finish")return row[key]!=null&&Number(row[key])>0?'<span class="sp-compact-rank">'+esc(pos)+esc(row[key])+'</span>':"—";
   const value=row[key],td=/_tds$/.test(key),numeric=value!=null&&Number.isFinite(Number(value)),n=Number(value);
   const className=!numeric?"":td&&n===0?" sp-compact-zero":relevantKeys.has(key)&&n>0&&maxima[key]===n?" sp-compact-best":td&&n>0?" sp-compact-td":"";
   const decimals=key==="fantasy_points_ppr"?1:0;
   return '<span class="sp-compact-value'+className+'">'+esc(fmt(value,decimals))+'</span>';
  };
  const table=(columns,rows,maxima,title)=>{
   const header='<thead><tr>'+columns.map(([label],i)=>'<th scope="col"'+(i===0?' class="sp-sticky-cell"':'')+'>'+esc(label)+'</th>').join("")+'</tr></thead>';
   const body='<tbody>'+rows.map(row=>'<tr>'+columns.map(([,key],i)=>'<td'+(i===0?' class="sp-sticky-cell"':'')+'>'+cell(row,key,maxima)+'</td>').join("")+'</tr>').join("")+'</tbody>';
   return '<div class="sp-compact-table-scroll" role="region" tabindex="0" aria-label="'+esc(title)+'"><table class="sp-compact-table">'+header+body+'</table></div>';
  };
  const legend='<div class="sp-compact-legend"><span><i class="sp-swatch-best"></i> Personal high</span><span><i class="sp-swatch-td"></i> Other TDs</span><span><i class="sp-swatch-zero"></i> Zero TDs</span><span>— Not recorded</span></div>';
  try{
   // Fetch game logs alongside season totals instead of waiting for the first request.
   const weeklyPromise=weeks?bbbDb("site_player_weekly_stats","select=season,week,opponent_team,completions,attempts,passing_yards,passing_tds,interceptions,carries,rushing_yards,rushing_tds,targets,receptions,receiving_yards,receiving_tds,fantasy_points_ppr,weekly_position_finish&player_key=eq."+encodeURIComponent(p.player_key)+"&order=season.desc,week.desc&limit=500"):Promise.resolve([]);
   const seasons=await bbbDb("site_player_season_stats","select=season,games,targets,receptions,receiving_yards,receiving_tds,carries,rushing_yards,rushing_tds,passing_yards,passing_tds,attempts,completions,interceptions,fantasy_points_ppr,position_finish&player_key=eq."+encodeURIComponent(p.player_key)+"&order=season.desc&limit=25");
   if(!seasons?.length){mount.innerHTML=emptyStats();return}
   const current=seasons[0],total=Number(current.fantasy_points_ppr||0),games=Number(current.games||0),year=Number(current.season);
   const seasonMax=maxValues(seasons);
   const main= '<div class="sp-compact-seasonbar"><div class="sp-compact-seasonbar-title"><span class="sp-kicker">FANTASY PRODUCTION</span><strong>'+esc(year)+' season</strong><small>'+(year===new Date().getFullYear()?"In progress · ":"")+esc(fmt(current.games))+' games recorded</small></div><div class="sp-compact-seasonbar-stat"><span>PPR POINTS</span><strong>'+esc(fmt(current.fantasy_points_ppr,1))+'</strong></div><div class="sp-compact-seasonbar-stat"><span>POINTS/GAME</span><strong>'+esc(games?(total/games).toFixed(1):"—")+'</strong></div><div class="sp-compact-seasonbar-stat"><span>POS FINISH</span><strong>'+esc(current.position_finish!=null&&Number(current.position_finish)>0?pos+current.position_finish:"—")+'</strong></div></div>';
   mount.innerHTML=main+'<div class="sp-compact-section-title"><div><h3>Career season totals</h3><p>Same quick comparison as the classic BBB profile, with receiving touchdowns included for RBs.</p></div></div>'+table(cols.season,seasons,seasonMax,"Career season totals")+legend+'<p class="sp-caption">Green marks the player’s highest recorded nonzero season for that stat (ties included). Current-year totals may be incomplete. A red zero is shown only for recorded touchdowns, never missing stats.</p>';
   if(!weeks)return;
   try{
    const weekly=await weeklyPromise;
    if(!weekly?.length){weeks.innerHTML='<div class="sp-no-data">No recorded weekly NFL game logs are available for this player.</div>';return}
    const years=[...new Set(weekly.map(x=>Number(x.season)).filter(Number.isFinite))].sort((a,b)=>b-a);
    weeks.innerHTML='<div class="sp-compact-section-title sp-compact-log-head"><div><div class="sp-kicker">WEEK BY WEEK</div><h3>Game log</h3><p>The full stat line, PPR points and positional finish in one row.</p></div><label for="spGameYearSelect">SEASON <select id="spGameYearSelect" aria-label="Choose game log season">'+years.map(y=>'<option value="'+y+'">'+y+'</option>').join("")+'</select></label></div><div id="spGameTable"></div><p class="sp-caption">Green highlights the highest result in the selected season’s recorded games. Scroll the table horizontally on narrow screens; the week column stays visible.</p>';
    const yearSelect=weeks.querySelector("#spGameYearSelect"),logMount=weeks.querySelector("#spGameTable");
    const renderYear=y=>{
     const selected=weekly.filter(x=>Number(x.season)===Number(y)).sort((a,b)=>Number(b.week)-Number(a.week));
     logMount.innerHTML=table(cols.weekly,selected,maxValues(selected),y+" weekly game log")+legend;
    };
    yearSelect.addEventListener("change",()=>renderYear(Number(yearSelect.value)));
    renderYear(years[0]);
   }catch(err){console.warn("Weekly game stats unavailable",err);weeks.innerHTML='<div class="sp-no-data">Weekly game logs are temporarily unavailable. Career season totals above are still usable.</div>'}
  }catch(err){console.warn("Season stats unavailable",err);mount.innerHTML='<div class="sp-no-data">NFL season stats could not be loaded right now.</div>'}
 };
 // Deep links and externally edited hashes should resolve to the same accessible panel.
 const syncLocationTab=()=>{const tab=location.hash.replace(/^#/,"");if(tab==="notebook")activateTab("overview",true);else if(tab==="dna")activateTab("traits",true);else if(tab==="advanced"){activateTab("stats",true);const detail=profileRoot.querySelector("#spAdvancedDisclosure");if(detail){detail.open=true;loadPeerComparisons();detail.scrollIntoView({block:"start"})}}else if(tab==="history"){activateTab("dynasty",true);profileRoot.querySelector(".sp-history-panel")?.scrollIntoView({block:"start"})}else if(validTabs.has(tab))activateTab(tab,false)};
 const advancedDisclosure=profileRoot.querySelector("#spAdvancedDisclosure");
 advancedDisclosure?.addEventListener("toggle",()=>{if(advancedDisclosure.open)loadPeerComparisons()});
 // Do not retain stale profile tab handlers after navigating to another player.
 window.BBB_SCOUTING_CLEANUP?.();
 window.addEventListener("hashchange",syncLocationTab);
 window.BBB_SCOUTING_CLEANUP=()=>window.removeEventListener("hashchange",syncLocationTab);
 syncLocationTab();
 if(!location.hash)showTab("overview");
};
