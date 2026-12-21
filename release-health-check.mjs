/**
 * Final production/preview guardrails for the latest BBB admin, scouting,
 * indexing, and membership flows. Run after admin-build and scouting-preview-build.
 * All assertions are read-only, local to .vercel/output, and fail closed.
 */
import {readFile,access} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const root='.vercel/output/static';
const production=process.env.VERCEL_ENV==='production';
const get=path=>readFile(root+'/'+path,'utf8');
const assert=(condition,message)=>{if(!condition)throw new Error('BBB release audit: '+message)};
const contains=(body,items,where)=>{
 for(const item of items)assert(body.includes(item),where+' missing '+item);
};
const [admin,adminJs,scoutingJs,memberJs,configText,home,robots]=await Promise.all([
 get('admin.html'),get('admin.js'),get('scouting-preview.js'),
 get('bbb-plus-v1.js'),readFile('.vercel/output/config.json','utf8'),
 get('index.html'),get('robots.txt')
]);
const config=JSON.parse(configText);
assert(Array.isArray(config.routes),'Vercel routing table missing');

// Private admin pages must never be search-indexable or expose public sign-up.
contains(admin,['noindex,nofollow','data-prospect-view="all"','data-prospect-view="graded"',
 'data-prospect-view="ungraded"','id="prospectGradeForm"',
 'id="prospectScoutingOverview"','id="prospectPublishReport"',
 'id="prospectPhotoUrl"'],'admin page');
contains(adminJs,["admin_get_prospect_lab","admin_grade_prospect",
 "admin_save_prospect_editorial","EDIT GRADE & REPORT",
 "MY SAVED BBB GRADE".replace('MY ','YOUR '),
 "prospectView='all'"],'admin grade workflow');
assert(!adminJs.includes('prospectIncludeGraded'),'old hidden-grade filter restored');
new Function(adminJs);

contains(admin,['id="prospectReauth"','id="prospectReauthSubmit"','id="prospectCopyDraft"'],
 'expired-session recovery panel and backup action');
contains(adminJs,[
 'if(!session?.access_token)throw adminAuthExpired()',
 'refreshSessionPromise',
 'saveSession({...previous,...sessionFromAuth(x)})',
 'restoreProspectDraft(key)',
 'saveProspectDraft(true)',
 'clearProspectDraft(x.player_key)',
 'retryProspectSignIn',
 'navigator.clipboard.writeText(notes)'
], 'expired Admin auth and draft protection');
assert(!adminJs.includes('Authorization:'+String.fromCharCode(96)+'Bearer '), 
 'Admin must not transmit an empty Bearer JWT');
const authSliceStart=adminJs.indexOf('function adminAuthExpired(){');
const authSliceEnd=adminJs.indexOf('async function jsonFetch(',authSliceStart);
assert(authSliceStart>0&&authSliceEnd>authSliceStart,'auth guard extraction anchors missing');
const authCheck=runInNewContext(
  adminJs.slice(authSliceStart,authSliceEnd)+
  '(()=>{try{authHeaders();return "invalid"}catch(e){return e.code}})()',
  {session:null,KEY:'test_public_key'},
  {timeout:1000}
);
assert(authCheck==='BBB_ADMIN_SESSION_EXPIRED',
 'missing Admin session must raise a recoverable error rather than send an empty JWT');

const prospectButtonSelector=String.fromCharCode(36,36)+"('[data-prospect-view]').forEach";
assert(adminJs.split(prospectButtonSelector).length-1===2,
  'Prospect Lab must use querySelectorAll for rendering and binding all three view buttons');
contains(adminJs,[
  prospectButtonSelector,
  "prospectSyncPublishChoice",
  "prospectPublishManuallyChosen=true",
  "Grade and scouting report published",
  "VIEW PUBLIC PROFILE",
  "editorial?.saved!==true",
], 'Prospect Lab controls and one-save publication');
assert(!adminJs.includes('setTimeout(closeProspectGrader,650)'),'prospect editor closes before owner can confirm publication');
// Exercise the actual Prospect Lab filtering/render functions with a tiny DOM
// fixture, catching broken Node-vs-NodeList selectors that syntax checks miss.
const filtersStart=adminJs.indexOf('function filteredProspects(){');
const filtersEnd=adminJs.indexOf('function prospectTotal(){',filtersStart);
assert(filtersStart>0&&filtersEnd>filtersStart,'prospect filter test boundaries missing');
const mockDom={};
for(const selector of [
 '#prospectLabGrid','#prospectUngraded','#prospect2027','#prospect2028',
 '#prospectResearched','#prospectNavCount','#prospectViewAllCount',
 '#prospectViewUngradedCount','#prospectViewGradedCount',
 '#prospectSearch','#prospectYear','#prospectPos','#prospectResearch',
 '#prospectViewSummary'
])mockDom[selector]={textContent:'',innerHTML:'',value:''};
for(const sel of ['#prospectYear','#prospectPos','#prospectResearch'])mockDom[sel].value='ALL';
const viewButtons=['all','ungraded','graded'].map(view=>({
 dataset:{prospectView:view},setAttribute(name,value){this[name]=value}
}));
const exampleProspects=[
 {name:'Graded Example',player_key:'graded-example',position:'QB',school:'Notre Dame',
  class_year:2027,graded:true,overall_grade:74,pro_comp:'Pocket passer'},
 {name:'Ungraded Example',player_key:'ungraded-example',position:'QB',school:'Oregon',
  class_year:2027,graded:false,recommended_overall_grade:78,summary:'Watchlist player'}
];
const sandbox={
 $:sel=>mockDom[sel]||null,
 ["$$"]:sel=>sel==='[data-prospect-view]'?viewButtons:[],
 prospectLab:exampleProspects,prospectView:'all',
 prospectReady:()=>false,prospectPhoto:()=>'',esc:v=>String(v??'')
};
runInNewContext(adminJs.slice(filtersStart,filtersEnd),sandbox,{timeout:1000});
sandbox.renderProspectLab();
assert(mockDom['#prospectLabGrid'].innerHTML.includes('Graded Example')&&
       mockDom['#prospectLabGrid'].innerHTML.includes('Ungraded Example'),
       'All prospects view fails to show both saved and pending grades');
sandbox.prospectView='graded';sandbox.renderProspectLab();
assert(mockDom['#prospectLabGrid'].innerHTML.includes('Graded Example')&&
       !mockDom['#prospectLabGrid'].innerHTML.includes('Ungraded Example')&&
       viewButtons[2]['aria-pressed']==='true',
       'My graded prospects button/filter is broken');
sandbox.prospectView='ungraded';sandbox.renderProspectLab();
assert(!mockDom['#prospectLabGrid'].innerHTML.includes('Graded Example')&&
       mockDom['#prospectLabGrid'].innerHTML.includes('Ungraded Example')&&
       viewButtons[1]['aria-pressed']==='true',
       'To grade button/filter is broken');
sandbox.prospectView='all';mockDom['#prospectSearch'].value='Notre Dame';
sandbox.renderProspectLab();
assert(mockDom['#prospectLabGrid'].innerHTML.includes('Graded Example')&&
       !mockDom['#prospectLabGrid'].innerHTML.includes('Ungraded Example'),
       'Prospect search by school fails');
const publishStart=adminJs.indexOf('let prospectPublishManuallyChosen=');
const publishEnd=adminJs.indexOf('function renderProspectRecommendationTraits(',publishStart);
assert(publishStart>0&&publishEnd>publishStart,'auto-publish test boundaries missing');
const publishElements={
 '#prospectScoutingOverview':{value:'Original film evaluation'},
 '#prospectPublishReport':{checked:false}
};
const autoPublishState=runInNewContext(adminJs.slice(publishStart,publishEnd)+`
prospectSyncPublishChoice();
const autoChecked=$('#prospectPublishReport').checked;
prospectPublishManuallyChosen=true;
$('#prospectPublishReport').checked=false;
prospectSyncPublishChoice();
({autoChecked,privateChoiceRespected:!$('#prospectPublishReport').checked});
`,{$:sel=>publishElements[sel]||null},{timeout:1000});
assert(autoPublishState.autoChecked&&autoPublishState.privateChoiceRespected,
       'New overview should auto-publish unless manually kept private');
// Prospect Lab save must back up every trait input and restore them without
// a querySelector/.forEach exception before the database RPC runs.
const draftStart=adminJs.indexOf('const PROSPECT_DRAFT_FIELDS=[');
const draftEnd=adminJs.indexOf('function prospectDraftAsText(){',draftStart);
assert(draftStart>0&&draftEnd>draftStart,'prospect backup functions missing');
const draftElements={
 '#prospectKey':{value:'jeremiah-smith'},
 '#prospectScoutingOverview':{value:'Draft report for Jeremiah Smith'},
 '#prospectPublishReport':{checked:true}
};
const draftTraits=[
 {dataset:{prospectTrait:'Speed'},value:'9.5'},
 {dataset:{prospectTrait:'Catching'},value:'5'}
];
const draftStore=new Map();
const draftState=runInNewContext(
 adminJs.slice(draftStart,draftEnd)+"\nsaveProspectDraft(true);\nconst saved=prospectSnapshot();\ndraftTraits[0].value='0';draftTraits[1].value='0';\n$('#prospectScoutingOverview').value='Overwritten temporarily';\n$('#prospectPublishReport').checked=false;\nconst restored=restoreProspectDraft('jeremiah-smith');\n({saved,restored,restoredOverview:$('#prospectScoutingOverview').value,\n  restoredPublish:$('#prospectPublishReport').checked,\n  restoredTraits:draftTraits.map(t=>t.value),\n  storedCount:draftStore.size});\n",
 {
  $:selector=>selector==='[data-prospect-trait]'?draftTraits[0]:(draftElements[selector]||null),
  ["$$"]:selector=>selector==='[data-prospect-trait]'?draftTraits:[],
  draftTraits,draftStore,
  session:{user:{id:'test-owner'}},
  localStorage:{
   setItem:(key,value)=>draftStore.set(key,value),
   getItem:key=>draftStore.get(key)||null,
   removeItem:key=>draftStore.delete(key)
  },
  prospectPublishManuallyChosen:false,prospectHasSavedPrivateDraft:false,
  prospectTotal:()=>14.5
 },{timeout:1000}
);
assert(draftState.storedCount===1&&draftState.restored&&
       draftState.saved.traits.Speed==='9.5'&&
       draftState.saved.traits.Catching==='5'&&
       draftState.restoredTraits.join(',')==='9.5,5'&&
       draftState.restoredOverview==='Draft report for Jeremiah Smith'&&
       draftState.restoredPublish===true,
 'Prospect Lab grade save must back up and restore every trait and written field');


assert(config.routes.some(x=>x.src==='/admin/?'&&x.dest==='/admin.html'),
 'admin deep-link route missing');

// Published scouting copy, photo overrides, and college draft notes.
contains(scoutingJs,['overview,strengths,concerns,projection,development_plan,comp_explanation,notebook_available,photo_url',
 'const override=P.get(p.player_key)?.photo_url','function portrait('],
 'public scouting client');
// Regression: the Draft Board must use real grade/publication status, not
// a legacy player-notes field. Never advertise private notebook text.
assert(scoutingJs.includes('grade,comp,notebook_available,photo_url'),
 'draft directory must request the published notebook availability flag');
const cardStart=scoutingJs.indexOf('function playerCard(p){');
const cardEnd=scoutingJs.indexOf('\nfunction videoCard(',cardStart);
assert(cardStart>0&&cardEnd>cardStart,'directory player-card renderer not found');
const cardFixture={
 P:new Map([
  ['darian-mensah',{grade:80,notebook_available:true}],
  ['drew-mestemaker',{grade:77,notebook_available:true}],
  ['cam-coleman',{grade:79.5,notebook_available:false}],
  ['draft-with-overview',{grade:74,overview:'Published free scouting analysis'}]
 ]),
 R:new Map(),D:{media:{}},portrait:()=>'',filmList:()=>[],
 esc:v=>String(v??''),purl:p=>'/scouting/'+p.player_key
};
const cards=runInNewContext(
 scoutingJs.slice(cardStart,cardEnd)+
 '\n({mensah:playerCard({player_key:"darian-mensah",name:"Darian Mensah",pos:"QB",college:"Miami"}),'+
 'mestemaker:playerCard({player_key:"drew-mestemaker",name:"Drew Mestemaker",pos:"QB",college:"Oklahoma State"}),'+
 'gradedOnly:playerCard({player_key:"cam-coleman",name:"Cam Coleman",pos:"WR",college:"Texas"}),'+
 'publicOverview:playerCard({player_key:"draft-with-overview",name:"Published Prospect",pos:"QB"}),'+
 'ungraded:playerCard({player_key:"prospect-without-grade",name:"New Prospect",pos:"QB"})})',
 cardFixture,{timeout:1000}
);
for(const name of ['mensah','mestemaker']){
 assert(cards[name].includes('Scouting notes')&&!cards[name].includes('BBB+ Notebook')&&
 !cards[name].includes('Evaluation in progress'),
 name+' published notebook incorrectly marked as evaluation in progress');
}
assert(cards.gradedOnly.includes('Grade recorded')&&!cards.gradedOnly.includes('Evaluation in progress'),
 'graded player without editorial notes incorrectly marked in progress');
assert(cards.publicOverview.includes('Scouting notes')&&!cards.publicOverview.includes('Evaluation in progress'),
 'published free overview incorrectly marked in progress');
assert(cards.ungraded.includes('Evaluation in progress')&&!cards.ungraded.includes('Grade recorded'),
 'ungraded player must retain evaluation-in-progress label');

// The all-player directory must prioritize newly published scouting reports
// without overwriting grades or suppressing 2027 grade-only players.
const featuredStart=scoutingJs.indexOf(' const featured=p=>{');
const featuredEnd=scoutingJs.indexOf(' const sort=window.BBB_SORT;',featuredStart);
assert(featuredStart>0&&featuredEnd>featuredStart,
 'Featured sort weights are missing');
const featuredValues=runInNewContext(
 scoutingJs.slice(featuredStart,featuredEnd)+
 '\n({mensah:featured({player_key:"darian-mensah"}),mestemaker:featured({player_key:"drew-mestemaker"}),carr:featured({player_key:"cj-carr"}),legacyFilm:featured({player_key:"veteran-film",overall_breakdown:"Old notes"}),gradedOnly:featured({player_key:"new-grade-only"})})',
 {P:new Map([
  ['darian-mensah',{grade:80,year:2027,notebook_available:true}],
  ['drew-mestemaker',{grade:77,year:2027,notebook_available:true}],
  ['cj-carr',{grade:74,year:2027,notebook_available:true}],
  ['veteran-film',{grade:81,year:2024}],
  ['new-grade-only',{grade:77,year:2027}]
 ]),videos:new Set(['veteran-film'])},
 {timeout:1000}
);
assert(featuredValues.mensah>featuredValues.legacyFilm&&
 featuredValues.mestemaker>featuredValues.legacyFilm&&
 featuredValues.carr>featuredValues.legacyFilm,
 'Published scouting reports must rank above older film-only entries');
assert(featuredValues.gradedOnly>0,
 'Newly graded 2027 prospects must count toward featured coverage');
assert(scoutingJs.includes('value="draft-year">Draft class (newest)'),
 'Players directory lacks a way to surface 2027 draft classes');
// Published analysis is now free; keep the former source-table permission boundary.
const profileJs=await get('scouting-profile-v5.js');
const intelJs=await get('scouting-intelligence-v6.js');
contains(scoutingJs,['overview,strengths,concerns,projection,development_plan,comp_explanation,notebook_available,photo_url'],'public published report fields');
assert(!home.includes('src="/bbb-plus-film-notebook.js"'),'retired Notebook runtime loaded');
assert(!profileJs.includes('data-content="notebook"')&&!profileJs.includes('BBB_PLUS_FILM_NOTEBOOK?.bind'),'retired Notebook tab loaded');
assert(!intelJs.includes('BBB_PLUS_FILM_NOTEBOOK?.teaser'),'retired Notebook teaser returned');
assert(!intelJs.includes('spOverviewAdvanced')&&!intelJs.includes('spOverviewProduction'),'duplicate season panels returned to overview');
assert(scoutingJs.includes('query("selectedProspect","site_prospects",fullProspects+profileFilter+"&limit=1")'),'selected player must load full published report');
const overviewWindow={};
runInNewContext(intelJs,{window:overviewWindow},{timeout:1000});
const fixture={player_key:'fixture',name:'Test Prospect',pos:'WR'};
const grade={player_key:'fixture',pos:'WR',year:2027,grade:93.5,overview:'Original summary',strengths:'Original strengths',concerns:'Original concerns',projection:'Original projection',development_plan:'Original development',comp:'Test comparison',comp_explanation:'Original comp explanation',traits:{Speed:9,Releases:4,Catching:5,'Medium Routes':4.5}};
const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const rendered=overviewWindow.BBB_SCOUTING_V6.overview({p:fixture,g:grade,report:grade.overview,prospects:[grade],esc:escapeHtml});
contains(rendered,['sp-editorial-grid','Scouting report','Original summary','Original strengths','Original concerns','Original projection','Original development','Original comp explanation','Trait breakdown','Grade breakdown','93.5'],'complete editorial overview');
contains(rendered,['sp-guide-strength','sp-guide-weakness','sp-guide-projection','sp-guide-development','sp-guide-comparison','Strengths &amp; weaknesses','NFL outlook','sp-guide-score','sp-guide-board'],'premium scouting guide hierarchy');
const guideCss=await get('scouting-styles.css');
contains(guideCss,['.sp-guide-overview .sp-guide-main','.sp-guide-overview .sp-guide-strength','.sp-guide-overview .sp-guide-weakness','.sp-guide-overview .sp-guide-projection','@media(max-width:580px)'],'responsive scouting guide styling');
for(const marker of ['Original strengths','Original concerns','Original projection','Original development','Original comp explanation'])assert(rendered.split(marker).length===2,'duplicated report section: '+marker);
assert(!rendered.includes('SEASON INTELLIGENCE')&&!rendered.includes('FILM LIBRARY')&&!rendered.includes('PRODUCTION SNAPSHOT'),'overview repeats dedicated tab content');
const ungraded=overviewWindow.BBB_SCOUTING_V6.overview({p:fixture,report:'Not evaluated',prospects:[],esc:escapeHtml});
assert(!ungraded.includes('Grade breakdown')&&!ungraded.includes('Trait breakdown')&&!ungraded.includes('Areas for improvement'),'ungraded player received invented scouting content');

assert(!home.includes('data-nav="plus"'),'paid membership still in public navigation');
new Function(profileJs);new Function(intelJs);

contains(profileJs,['bbb_college_season_stats','collegeStatsMarkup(records)','COLLEGE PRODUCTION','Loading college season statistics'],'college production query and tab');
const collegeRenderer=profileJs.slice(profileJs.indexOf(' const collegeStatsMarkup=records=>'),profileJs.indexOf(' const statsUI=()=>'));
const collegeRows=[{season:2026,school_name:'New School',level:'FBS',category:'receiving',stats:{receptions:94,receivingYards:1572,receivingTouchdowns:20},source_name:'ESPN',source_url:'https://www.espn.com/college-football/player/stats/_/id/5079720',verified_on:'2026-12-15'},{season:2025,school_name:'Old School',level:'JUCO',category:'receiving',stats:{receptions:6,receivingYards:43},source_name:'USC Athletics',source_url:'https://usctrojans.com/sports/football/roster/waymond-jordan/18728'},{season:2026,school_name:'New School',level:'FBS',category:'rushing',stats:{rushingAttempts:2,rushingYards:7,rushingTouchdowns:0}}];
const collegeFixture=runInNewContext('(function(){'+collegeRenderer+'return collegeStatsMarkup(rows)})()',{p:{pos:'WR'},esc:escapeHtml,rows:collegeRows},{timeout:1000});
contains(collegeFixture,['Latest'.toUpperCase()+' RECORDED SEASON','1,572','94','2025','Old School','New School','JUCO','Receiving','Rushing','<td>—</td>','<td>0</td>','Verified 2026-12-15'],'college statistics with transfers, missing values and provenance');
const emptyCollege=runInNewContext('(function(){'+collegeRenderer+'return collegeStatsMarkup([])})()',{p:{pos:'QB'},esc:escapeHtml},{timeout:1000});
assert(emptyCollege.includes('not been imported'),'unavailable college stats should be explicit');
contains(await get('scouting-styles.css'),['.sp-college-latest','.sp-college-table-wrap','.sp-college-source'],'college stats styling');


assert(!profileJs.includes('data-tab="dna"')&&!profileJs.includes('data-content="dna"'),'redundant DNA tab returned');
assert(!profileJs.includes('data-tab="advanced"')&&!profileJs.includes('data-tab="history"'),'redundant tabs returned');
contains(profileJs,['spAdvancedDisclosure','data-content="stats"','data-content="dynasty"','rankHistoryPanel()','if(tab==="film")bindFilm()','tab==="dna"','tab==="advanced"','tab==="history"'],'six tabs and legacy deep links');
const tabButtons=[...profileJs.matchAll(/data-tab="([^"]+)"/g)].map(m=>m[1]);
assert(tabButtons.join(',')==='overview,traits,athletic,film,stats,dynasty','profile must expose six distinct tabs');
const gradeTestWindow={};
runInNewContext(await get('scouting-dna-lab.js'),{window:gradeTestWindow},{timeout:1000});
const gradeBody=profileJs.slice(profileJs.indexOf(' const {app,p,r,g,a,s,sample'),profileJs.indexOf(' const film=()=>'));
const gradeMarkup=runInNewContext('(function(ctx){'+gradeBody+'return grading()})({p:{player_key:"test",name:"Test",pos:"WR"},g:{grade:79.5,traits:{Speed:8.5,Catching:4,"Route Running (10)":4,"Projected Draft Capital":3,Analytics:8,"Missing Grade":null}},esc:escapeHtml,setTitle:()=>{}})',{window:gradeTestWindow,escapeHtml},{timeout:1000});
contains(gradeMarkup,['Movement &amp; Burst','Ball Skills &amp; Creation','Evaluation context','79.5','8.5','Route Running','/ 10','Projected Draft Capital','Analytics','/dynasty/compare?left=test'],'grouped grades preserve source data');
assert(!gradeMarkup.includes('Missing Grade'),'missing grade incorrectly interpreted as zero');
assert(gradeMarkup.split('Projected Draft Capital').length===3,'context trait should render once with accessible meter label');
const tabStyle=await get('scouting-styles.css');
contains(tabStyle,['.sp-tab-card-grid','.sp-tab-disclosure','.sp-profile .bbb-film-profile-layout.bbb-film-single','.sp-profile .sp-tabs .sp-tab.active'],'consistent profile tab design');
const profileFilmWindow={};
runInNewContext(await get('scouting-film-room-v1.js'),{window:profileFilmWindow},{timeout:1000});
const oneVideo=profileFilmWindow.BBB_FILM_ROOM.profileMarkup([{video_id:'abc123def45',title:'Test film'}],{name:'Test'},escapeHtml);
assert(oneVideo.includes('bbb-film-single')&&!oneVideo.includes('bbb-film-profile-rail'),'one video should not have a filler sidebar');
const noVideo=profileFilmWindow.BBB_FILM_ROOM.profileMarkup([],{name:'Test'},escapeHtml);
contains(noVideo,['No published breakdown','href="/film"'],'film empty state');

const notebookMigration=await readFile('supabase/migrations/20261111171600_bbb_plus_film_notebook_public_boundary.sql','utf8');
contains(notebookMigration,['REVOKE SELECT ON TABLE public.prospect_grades','GRANT SELECT ('],'source-data access hardening remains intact');
new Function(scoutingJs);
assert(memberJs.includes('Free BBB account tools')&&memberJs.includes('OPEN MY TOOLS'),'free account tools missing');
assert(!/checkout\.stripe\.com|buy\.stripe\.com|bbb-plus-checkout/.test(memberJs),'paid checkout remains reachable from the account module');
const sleeperAccountJs=await get('account-v1-preview.js');
assert(sleeperAccountJs.includes('no BBB+ required')&&sleeperAccountJs.includes('bbbSleeperPreviewOnly()'),
 'Sleeper linking must remain free and gated to preview pending third-party authorization');
const boardStart=scoutingJs.indexOf("function draftBoardRanks("),boardEnd=scoutingJs.indexOf("function draftBoardRow(",boardStart);
assert(boardStart>=0&&boardEnd>boardStart,'draft board rank helper');
const boardRanks=runInNewContext(scoutingJs.slice(boardStart,boardEnd)+'\ndraftBoardRanks([{player_key:"a",name:"A",year:2027,pos:"WR",grade:93},{player_key:"b",name:"B",year:2027,pos:"RB",grade:83},{player_key:"c",name:"C",year:2027,pos:"WR",grade:80},{player_key:"d",name:"D",year:2028,pos:"QB",grade:92},{player_key:"e",name:"E",year:2027,pos:"QB",grade:null}])',{}, {timeout:1000});
assert(boardRanks.get("a").overall===1&&boardRanks.get("c").posRank===2&&boardRanks.get("d").overall===1&&!boardRanks.has("e"),'class and position ranks must be source-derived');
const allRanks=runInNewContext(scoutingJs.slice(boardStart,boardEnd)+'\ndraftBoardRanks([{player_key:"a",name:"A",year:2027,pos:"WR",grade:93},{player_key:"b",name:"B",year:2027,pos:"RB",grade:83},{player_key:"c",name:"C",year:2027,pos:"WR",grade:80},{player_key:"d",name:"D",year:2028,pos:"QB",grade:92},{player_key:"e",name:"E",year:2027,pos:"QB",grade:null}],true)',{}, {timeout:1000});
assert(allRanks.get("a").overall===1&&allRanks.get("d").overall===2&&allRanks.get("b").overall===3&&allRanks.get("c").overall===4&&allRanks.get("c").posRank===2&&!allRanks.has("e"),'all-time ranks must span classes without duplicates or missing grades');
assert((home.match(/name="bbb-main-menu"/g)||[]).length===4,'header dropdowns must share exclusive native group');
contains(scoutingJs,["event.preventDefault();const wasOpen=menu.open;closeDynasty();if(!wasOpen)menu.open=true","bbb-class-switcher","All-Time Big Board","draftBoardRanks(D.prospects,draftYearFilter"],'exclusive menus and all-time rankings');
contains(home,['href="/draft/all"'],'direct all-time board access');

contains(home,['data-nav="draft"','data-nav="dynasty"','data-nav="film"','data-nav="tools"','bbb-header-actions','bbb-footer-grid','/film?category=nfl','/film?category=prospect'],'new navigation and footer');
contains(scoutingJs,['homeDraftLeaders','data-bbb-open-search','draftBoardRow','prospectSearch','searchMedia','bbb-home-destination-grid'],'editorial homepage and discovery');
contains(profileJs,['sp-discovery','Adjacent prospects','Previous prospect','Next prospect','boardUrl'],'draft breadcrumb and adjacent prospect navigation');
const navCss=await get('scouting-atmosphere.css');
contains(navCss,['body>header .bbb-mobile-menu-toggle{display:none!important}'],'desktop-only mobile menu hide');
contains(scoutingJs,['bbb-search-icon','viewBox="0 0 24 24"','place-items:center'],'centered SVG search control');
assert(!scoutingJs.includes('>⌕</span>'),'misaligned Unicode search icon was restored');

contains(home,['class="bbb-mobile-menu-toggle"','id="bbb-site-nav"','<details class="dropdown"'],'accessible mobile site header');
contains(navCss,['@media (max-width:1120px)','body>header .top.bbb-mobile-nav-open>nav','details.dropdown:not([open])','body>.bbb-mobile-nav-scrim:not([hidden])'],'mobile menu containment and Dynasty submenu');
contains(scoutingJs,['toggleMobileMenu','closeMobileMenu','bbb-mobile-nav-scrim','mobileScrim.addEventListener','closeMobileMenu(false);closeDynasty();open=true'],'mobile menu interaction and search handoff');
const scoutingOverviewCss=await get('scouting-intelligence-v6.css');
contains(scoutingOverviewCss,['.sp-overview-v7 .sp-v7-report .sp-report','white-space:pre-line'],'published overview paragraph spacing');
const filmRoomJs=await get('scouting-film-room-v1.js');
contains(filmRoomJs,["['all','All Breakdowns']","data-film-sort","category=\"all\"","data-film-search"],'complete Film Room library filters');
new Function(filmRoomJs);

const libraryRenderSource=filmRoomJs.slice(filmRoomJs.indexOf('function render(app'),filmRoomJs.indexOf('function playlistItem('));
assert(libraryRenderSource.indexOf('data-film-library></div>')<libraryRenderSource.indexOf('aria-label="Recommended film breakdowns"'),'Keep Watching must follow the library');
contains(libraryRenderSource,['data-bbb-film-root hidden','root.hidden=!selected','},false);','data-film-close','controller.clear()'],'no automatically featured playback on library entry');
assert(!libraryRenderSource.includes('data-film-edition-side'),'oversized sidebar returned');
contains(await get('scouting-styles.css'),['.bbb-film-selected-stage[hidden]{display:none!important}'],'closed film player must be hidden');
const editionStart=filmRoomJs.indexOf('function filmEdition(category)'),editionEnd=filmRoomJs.indexOf('function render(app',editionStart);
assert(editionStart>=0&&editionEnd>editionStart,'film edition helpers missing');
const editionFixture=runInNewContext(filmRoomJs.slice(editionStart,editionEnd)+'\n({nfl:filmEditionHeader("nfl",esc),college:filmEditionHeader("prospect",esc),all:filmEditionHeader("all",esc),selected:filmsForCategory([{category:"nfl",video_id:"n"},{category:"prospect",video_id:"c"}],"prospect")})',{esc:escapeHtml},{timeout:1000});
contains(editionFixture.nfl,['NFL Film Room','Rookie and veteran'],'NFL edition headline');
contains(editionFixture.college,['College Film Room','NFL projection'],'college edition headline');
assert(editionFixture.nfl!==editionFixture.college&&editionFixture.selected.length===1&&editionFixture.selected[0].video_id==="c",'film editions must be distinct and category scoped');
contains(filmRoomJs,['attach(root,filmsForCategory(videos,category),fromUrl','controller.setList(filmsForCategory(videos,category))','watchNextMarkup(filmsForCategory(videos,category),selected,esc,category)','data-film-edition-header','url.searchParams.delete("video")'],'featured film and related studies follow active edition');

// New public films must appear on the next visit, even if the same browser tab
// previously loaded a pre-publication Film Room catalog.
const coreJs=await get('bbb-core.js');
assert(coreJs.includes("table==='site_prospects'||table==='site_bbb_film_catalog')return bbbDbFresh(table,query)"),
 'published film catalog must bypass indefinite in-memory cached REST results');
const filmWindow={};
runInNewContext(filmRoomJs,{window:filmWindow,sessionStorage:{getItem:()=>'[]'}},{timeout:1000});
const approvedStudies=[
 {youtube_video_id:'GIiKIRsH6fA',player_key:'c-j-stroud',title:'C.J. Stroud Film Breakdown',video_type:'nfl_film_study',editorial_status:'approved',published_at:'2026-11-13T23:00:11Z'},
 {youtube_video_id:'IEYPHL7pYFE',player_key:'caleb-douglas',title:'Caleb Douglas Film Breakdown',video_type:'nfl_film_study',editorial_status:'approved',published_at:'2026-11-12T15:42:57Z'}
];
const filmPlayers=[
 {player_key:'c-j-stroud',name:'C.J. Stroud',pos:'QB',team:'HOU'},
 {player_key:'caleb-douglas',name:'Caleb Douglas',pos:'WR',team:'MIA'}
];
const assembled=filmWindow.BBB_FILM_ROOM.catalog(approvedStudies,[],filmPlayers,[]);
assert(assembled.length===2&&assembled[0].video_id==='GIiKIRsH6fA'&&assembled[1].video_id==='IEYPHL7pYFE'&&assembled.every(x=>x.category==='nfl'),
 'approved C.J. Stroud and Caleb Douglas breakdowns must display even before YouTube sync');

// A direct visit must keep its crawler-readable report on the same route
// while REST requests are pending or unavailable. Test both route identities.
const fallbackStart=scoutingJs.indexOf('function staticProfileForPath(){');
const fallbackEnd=scoutingJs.indexOf('\n}',fallbackStart)+2;
assert(fallbackStart>=0&&fallbackEnd>fallbackStart,'missing static profile hydration guard');
const fallbackGuard=scoutingJs.slice(fallbackStart,fallbackEnd);
const marker={dataset:{route:'/scouting/drew-mestemaker'}};
const sameRoute=runInNewContext(fallbackGuard+';staticProfileForPath()',
 {app:{querySelector:()=>marker},location:{pathname:'/scouting/drew-mestemaker/'}});
const otherRoute=runInNewContext(fallbackGuard+';staticProfileForPath()',
 {app:{querySelector:()=>marker},location:{pathname:'/scouting/arch-manning'}});
assert(sameRoute===marker&&otherRoute===null,'static report guard must match only its own canonical URL');
contains(scoutingJs,['if(!staticProfileForPath())document.title','if(!staticProfile&&!hasFreshCopy','if(staticProfile&&app.contains(staticProfile)','if(fallback){app.innerHTML=fallback.html'],
 'scouting crawl stability');

// Preview remains non-indexable and both environments ship the same free account runtime.
if(!production){
 assert(/Disallow:\s*\//i.test(robots),'preview robots crawl prevention missing');
 for(const file of ['draft-2027.html','draft-2027-qb.html','draft-2027-rb.html','draft-all.html','draft-all-qb.html','draft-all-rb.html']){
  const doc=await get('seo/scouting/landing/'+file);
  contains(doc,['data-bbb-static-draft','<table>','href="/scouting/','content="noindex,nofollow"'],'preview draft board '+file);
 }
}else{
 const contentJs=await get('admin-content-v1.js');
 contains(contentJs,['contentYoutubeFreshness','PERFORMANCE DATA NEEDS REFRESH','daysOld>7'],'creator analytics freshness warning');
 const sitemap=await get('sitemap.xml');
 const videoSitemapFile=await get('video-sitemap.xml');
 assert(videoSitemapFile.includes('xmlns:video=')&&videoSitemapFile.includes('<video:player_loc>'),'video sitemap build artifact missing');
 assert(robots.includes('https://bobbysbigboard.com/video-sitemap.xml'),'video sitemap missing from robots.txt');
 const links=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
 assert(links.length>=400,'public sitemap lost most player coverage');
 assert(links.length===new Set(links).size,'duplicate URLs in sitemap');
 for(const route of ['/draft/2027','/draft/2027/qb','/draft/2027/rb','/draft/all','/draft/all/qb','/draft/all/rb'])assert(links.includes('https://bobbysbigboard.com'+route),'missing graded draft position in sitemap: '+route);
 for(const file of ['draft-2027.html','draft-2027-qb.html','draft-2027-rb.html','draft-all.html','draft-all-qb.html','draft-all-rb.html']){const doc=await get('seo/scouting/landing/'+file);contains(doc,['data-bbb-static-draft','<table>','href="/scouting/','content="index,follow"'],'crawlable draft board '+file)}
 assert(links.includes('https://bobbysbigboard.com/scouting/drew-mestemaker'),
  'graded scouting profile missing from sitemap');
 assert(!/Disallow:\s*\/\s*(?:\n|$)/m.test(robots),
  'production robots disallows all crawlers');
 for(const slug of ['drew-mestemaker','arch-manning','drake-maye']){
  const doc=await get('seo/scouting/'+slug+'.html');
  contains(doc,['id="bbbSeoPlayerIntro"','data-route="/scouting/'+slug+'"','<h2>Scouting report</h2>',
   'rel="canonical"','content="index,follow"'],
   'indexable scouting profile '+slug);
  assert(/<title>[^<]*NFL Draft Scouting Report &amp; Grade/.test(doc),'graded profile lacks search-intent title: '+slug);
  assert(doc.includes('<h1>'+slug.split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join(' ')+'</h1>'),
   'incorrect player identity in '+slug);
 }
 for(const slug of ['wyatt-young']){
  const doc=await get('seo/scouting/'+slug+'.html');
  if(doc.includes('content="noindex,follow"')){
   assert(!sitemap.includes('/scouting/'+slug+'</loc>'),
    'unpublished scouting placeholder leaked into sitemap');
  }
 }
 const notFound=await get('404.html');
 contains(notFound,['noindex,nofollow','Player profile not found'],'missing player page');
 const firstMatching=path=>config.routes.find(x=>{
  if(typeof x.src!=='string')return false;
  try{return new RegExp(x.src).test(path)}catch{return false}
 });
 for(const path of ['/scouting/drew-mestemaker','/scouting/a-player-who-definitely-does-not-exist-xxxyyybbb','/draft/2027','/draft/2027/wr','/sitemap.xml','/film','/film/watch/3icy3ZwSuXc','/video-sitemap.xml']){
  const route=firstMatching(path);
  assert(route&&route.dest.startsWith('/api/scouting-live?path='),'SEO route is not live: '+path);
 }
}
// Exercise the packaged handler with a synthetic report added AFTER the build.
// The test does not change or query the production database.
const liveDir='.vercel/output/functions/api/scouting-live.func';
const snapshot=JSON.parse(await readFile(liveDir+'/snapshot.json','utf8'));
assert(snapshot.publicBuild===production,'SEO runtime environment disagrees with build');
const {default:liveSeo}=await import('./'+liveDir+'/index.mjs');
const testSlug='bbb-seo-synthetic-new-prospect';
const testPlayer={player_key:testSlug,name:'Synthetic New Prospect',pos:'WR',college:'Test University',draft_year:2027};
const testGrade={player_key:testSlug,name:testPlayer.name,pos:'WR',year:2027,grade:77,traits:{speed:8,catching:4,route_running:4},
 overview:'This is an intentionally synthetic test evaluation for verifying that a newly recorded prospect renders immediately. It describes separation, hands, and route timing without appearing in production data.'};
const testFilmId='bbb-seo-001',draftFilmId='bbb-seo-002',undatedFilmId='bbb-seo-003';
const testFilm={video_id:testFilmId,player_key:testSlug,title:'Synthetic New Prospect Film & Analysis',description:'Test video on separation & route running. <not-markup>',editorial_status:'approved',video_type:'prospect_breakdown',published_at:'2026-11-01T12:00:00Z'};
const testData={site_profiles:[...snapshot.profileRows,testPlayer],site_prospects:[...snapshot.gradeRows,testGrade],site_dynasty:snapshot.rankingRows,site_bbb_film_catalog:[...snapshot.filmRows,testFilm,{...testFilm,video_id:draftFilmId,editorial_status:'draft'},{...testFilm,video_id:undatedFilmId,published_at:null},{...testFilm,video_id:'bbb-seo-004',player_key:'missing-player'}]};
const savedFetch=globalThis.fetch;
const invoke=async(url,method='GET')=>{
 const headers={};
 const response={statusCode:200,setHeader(key,val){headers[key.toLowerCase()]=val},end(body=''){this.body=body}};
 await liveSeo({url,method},response);
 return {...response,headers};
};
try{
 globalThis.fetch=async url=>{
  const parsed=new URL(url),table=parsed.pathname.split('/').pop();
  let rows=testData[table]||[];
  const playerKey=parsed.searchParams.get('player_key');
  if(playerKey)rows=rows.filter(row=>'eq.'+row.player_key===playerKey);
  const offset=Number(parsed.searchParams.get('offset')||0),limit=Number(parsed.searchParams.get('limit')||500);
  return {ok:true,json:async()=>rows.slice(offset,offset+limit)};
 };
 const direct=await invoke('/scouting/'+testSlug);
 assert(direct.statusCode===200&&direct.body.includes('Synthetic New Prospect')&&direct.body.includes('<h2>Scouting report</h2>'),'a new report must render before another build');
 assert(direct.body.includes('content="'+(production?'index,follow':'noindex,nofollow')+'"'),'live robots policy incorrect');
 assert(direct.body.includes('href="https://bobbysbigboard.com/scouting/'+testSlug+'"'),'newly created page canonical missing');
 assert(direct.headers['x-bbb-seo-source']==='live','new report used a stale build snapshot');
 const rewritten=await invoke('/api/scouting-live?path=/scouting/'+testSlug);
 assert(rewritten.statusCode===200&&rewritten.body===direct.body,'SEO function rewrite disagrees with direct path');
 const sitemapLive=await invoke('/sitemap.xml');
 assert(sitemapLive.statusCode===200&&sitemapLive.body.includes('/scouting/'+testSlug+'</loc>'),'live sitemap did not discover newly graded player');
 const board=await invoke('/draft/2027/wr');
 assert(board.statusCode===200&&board.body.includes('/scouting/'+testSlug),'live draft board did not discover newly graded player');
 // A newly approved film becomes crawlable before another deployment.
 assert(direct.body.includes('/film/watch/'+testFilmId),'new report lacks its dedicated film link');
 const films=await invoke('/film');
 assert(films.statusCode===200&&films.body.includes('href="/film/watch/'+testFilmId+'"')&&!films.body.includes('/film/watch/'+draftFilmId),'live film library must list approved films only');
 const watch=await invoke('/film/watch/'+testFilmId);
 assert(watch.statusCode===200&&watch.body.includes('youtube-nocookie.com/embed/'+testFilmId)&&watch.body.includes('href="/scouting/'+testSlug+'"'),'watch page requires an initial HTML video and report link');
 assert(watch.body.includes('"@type":"VideoObject"')&&watch.body.includes('"uploadDate":"2026-11-01T12:00:00.000Z"')&&watch.body.includes('content="'+(production?'index,follow':'noindex,nofollow')+'"'),'video structured data and environment robots');
 assert(watch.body.includes('&lt;not-markup&gt;')&&!watch.body.includes('<not-markup>'),'untrusted film description escaped');
 assert((await invoke('/film/watch/'+draftFilmId)).statusCode===404,'unapproved film is not public');
 assert((await invoke('/film/watch/bbb-seo-004')).statusCode===404,'orphan film is not public');
 const undated=await invoke('/film/watch/'+undatedFilmId);
 assert(undated.statusCode===200&&!undated.body.includes('"@type":"VideoObject"'),'undated film must not invent an upload date');
 const videoSitemap=await invoke('/video-sitemap.xml');
 assert(videoSitemap.statusCode===200&&videoSitemap.body.includes('<video:player_loc>https://www.youtube-nocookie.com/embed/'+testFilmId+'</video:player_loc>')&&videoSitemap.body.includes('Synthetic New Prospect Film &amp; Analysis')&&!videoSitemap.body.includes(draftFilmId)&&!videoSitemap.body.includes(undatedFilmId),'video sitemap eligibility and XML escaping');
 assert(sitemapLive.body.includes('/film/watch/'+testFilmId+'</loc>')&&!sitemapLive.body.includes('/film/watch/'+draftFilmId+'</loc>'),'regular sitemap advertises approved watch pages only');
 assert(!videoSitemap.body.includes('cdERkoRmnH0'),'known restricted video may not enter video sitemap');
 const restricted=await invoke('/film/watch/cdERkoRmnH0');
 if(restricted.statusCode===200)assert(!restricted.body.includes('<iframe')&&!restricted.body.includes('"@type":"VideoObject"')&&restricted.body.includes(production?'noindex,follow':'noindex,nofollow'),'restricted video is YouTube-only');
 const method=await invoke('/scouting-methodology');
 assert(method.statusCode===200&&method.body.includes('Bobby Wilson')&&method.body.includes('/draft/2027')&&method.body.includes('Scouting methodology'),'methodology author and board links');
 const unknown=await invoke('/scouting/bbb-not-a-real-person-404-test');
 assert(unknown.statusCode===404,'unknown profiles must return actual HTTP 404');
 const thin=await invoke('/scouting/wyatt-young');
 if(thin.body.includes('content="noindex,follow"'))assert(thin.headers['cache-control']==='no-store','unpublished profile must not be cached');
 globalThis.fetch=async()=>{throw new Error('Synthetic temporary data outage')};
 const fallback=await invoke('/scouting/drew-mestemaker');
 assert(fallback.statusCode===200&&fallback.body.includes('Drew Mestemaker')&&fallback.headers['x-bbb-seo-source']==='build-snapshot','known report must survive a data outage');
 assert(fallback.headers['cache-control']==='no-store','outage fallback must not hide a later recovery');
 assert((await invoke('/film/watch/'+testFilmId)).statusCode===503,'new film cannot become false 404 during outage');
 assert((await invoke('/video-sitemap.xml')).statusCode===503,'avoid stale film approvals during outage');
 const unavailable=await invoke('/scouting/'+testSlug);
 assert(unavailable.statusCode===503,'unknown-to-snapshot profile during data outage must be retryable, not a false 404');
}finally{globalThis.fetch=savedFetch;}
await access(root+'/admin-film-v1.js');
console.log('BBB release audit passed: admin editing and publishing, private access markers, client scripts, '+(production?'canonical/indexing and HTTP 404 routes':'preview noindex and free tools')+'.');

