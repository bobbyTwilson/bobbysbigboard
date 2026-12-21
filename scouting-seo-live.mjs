/* Live public SEO rendering. Use exactly the same template and eligibility
 * as static builds. CDN caching keeps the public views off the request hot path.
 * A known-good build snapshot is retained for temporary source outages. */
import {readFileSync} from 'node:fs';
import {FILM_COLUMNS} from './scouting-film-seo.mjs';
import {createSeoRenderer,VALID_SLUG,PROFILE_ALIASES,PROFILE_COLUMNS,GRADE_COLUMNS,RANK_COLUMNS} from './scouting-seo-render.mjs';
const snapshot=JSON.parse(readFileSync(new URL('./snapshot.json',import.meta.url),'utf8'));
const preview=readFileSync(new URL('./template.html',import.meta.url),'utf8');
const missing=readFileSync(new URL('./404.html',import.meta.url),'utf8');
const API=process.env.BBB_SUPABASE_URL;
const KEY=process.env.BBB_SUPABASE_KEY;
const specs={
 profileRows:['site_profiles',PROFILE_COLUMNS],
 gradeRows:['site_prospects',GRADE_COLUMNS],
 rankingRows:['site_dynasty',RANK_COLUMNS]
};
const positionNames={qb:'QB',rb:'RB',wr:'WR',te:'TE'};
async function publicRows(spec,slug){
 if(!API||!KEY)throw new Error('Scouting data connection unavailable');
 const [table,columns]=spec;
 const rows=[];
 const pageSize=500;
 const film=table==='site_bbb_film_catalog';
 for(let offset=0;offset<5000;offset+=pageSize){
  const params=new URLSearchParams({select:columns,order:film?'player_key.asc,video_id.asc':'player_key.asc',limit:String(slug&&!film?1:pageSize),offset:String(offset)});
  if(slug)params.set('player_key','eq.'+slug);
  const r=await fetch(API+'/rest/v1/'+table+'?'+params,{headers:{apikey:KEY},signal:AbortSignal.timeout(4500)});
  if(!r.ok)throw new Error('Scouting public view error: '+table+' '+r.status);
  const batch=await r.json();
  if(!Array.isArray(batch))throw new Error('Invalid scouting public view data');
  rows.push(...batch);
  if((slug&&!film)||batch.length<pageSize)return rows;
 }
 throw new Error('Scouting view exceeded expected size; retained build snapshot');
}
async function liveData(path){
 const slug=path.startsWith('/scouting/')?path.slice('/scouting/'.length):null;
 const filmRoute=path==='/film'||path.startsWith('/film/watch/')||path==='/video-sitemap.xml';
 const filmSpec=['site_bbb_film_catalog',FILM_COLUMNS];
 const querySpecs=filmRoute?{
  profileRows:['site_profiles','player_key,name,pos,team,college,draft_year'],
  gradeRows:['site_prospects','player_key,name,pos,year,grade'],
  filmRows:filmSpec
 }:path.startsWith('/draft')?{
  profileRows:['site_profiles','player_key,name,college'],
  gradeRows:['site_prospects','player_key,name,pos,year,grade']
 }:{...specs,filmRows:filmSpec};
 if(path==='/scouting-methodology')return {};
 const entries=await Promise.all(Object.entries(querySpecs).map(async ([key,spec])=>{
  try{return [key,await publicRows(spec,slug)]}
  catch(error){
   // Film catalog interruptions must not hide current scouting reports.
   if(slug&&key==='filmRows')return [key,[]];
   throw error;
  }
 }));
 return Object.fromEntries(entries);
}
function render(path,data){
 const renderer=createSeoRenderer({preview,publicBuild:snapshot.publicBuild,relatedGradeRows:snapshot.gradeRows,...data});
 if(path==='/scouting-methodology')return {status:200,body:renderer.methodology(),indexable:true};
 if(path==='/film')return {status:200,body:renderer.filmLibrary(),indexable:renderer.filmSeo.films.length>0};
 if(path==='/video-sitemap.xml')return {status:200,body:renderer.filmSeo.videoSitemap().xml,contentType:'application/xml; charset=utf-8',indexable:true};
 if(path.startsWith('/film/watch/')){const v=renderer.filmSeo.watch(path.slice('/film/watch/'.length));return v?{status:200,body:v.doc,indexable:v.indexable}:null;}
 if(path==='/sitemap.xml'){
  const result=renderer.sitemap();
  if(result.eligible<400)throw new Error('Live sitemap coverage unexpectedly low');
  return {status:200,body:result.xml,contentType:'application/xml; charset=utf-8',indexable:true};
 }
 if(path.startsWith('/draft')){
  const match=path.match(/^\/draft(?:\/(all|\d{4})(?:\/(qb|rb|wr|te))?)?$/);
  if(!match)return null;
  const year=match[1]==='all'?'all':match[1]?Number(match[1]):renderer.currentYear;
  if(year!=='all'&&!renderer.draftYears.includes(year))return null;
  const pos=positionNames[match[2]]||null, result=renderer.draftPage(year,pos,path);
  return {status:200,body:result.doc,indexable:result.rows.length>0};
 }
 const slug=path.slice('/scouting/'.length);
 const result=renderer.profilePage(slug);
 return result?{status:200,body:result.doc,indexable:result.canIndex}:null;
}
function normalizedPath(req){
 const url=new URL(req.url,'https://bobbysbigboard.com');
 // Vercel builds use an explicit internal rewrite query; when the original
 // path is preserved use that instead, never an arbitrary URL from the caller.
 const path=(url.pathname==='/api/scouting-live'?url.searchParams.get('path')||'':url.pathname).replace(/\/+$/,'');
 if(path==='/film'||path==='/video-sitemap.xml'||path==='/scouting-methodology'||/^\/film\/watch\/[A-Za-z0-9_-]{11}$/.test(path))return path;
 if(path==='/sitemap.xml'||/^\/draft(?:\/(?:all|\d{4})(?:\/(?:qb|rb|wr|te))?)?$/.test(path))return path;
 if(!path.startsWith('/scouting/'))return '';
 const slug=path.slice('/scouting/'.length);
 return VALID_SLUG.test(slug)&&!PROFILE_ALIASES.has(slug)?path:'';
}
function send(req,res,result,{fallback=false,direct=false}={}){
 const status=result?.status||404;
 res.setHeader('Content-Type',result?.contentType||'text/html; charset=utf-8');
 res.setHeader('X-Content-Type-Options','nosniff');
 // No caching of failures or unpublished results: publishing a formerly
 // missing report should not inherit an old cached 404 or noindex response.
 res.setHeader('Cache-Control',status===200&&result?.indexable&&!fallback&&!direct?'public, max-age=0, s-maxage=300, stale-while-revalidate=600':'no-store');
 if(!snapshot.publicBuild||status!==200)res.setHeader('X-Robots-Tag','noindex, nofollow');
 res.setHeader('X-BBB-SEO-Source',fallback?'build-snapshot':'live');
 res.statusCode=status;
 if(req.method==='HEAD')return res.end();
 return res.end(result?.body||(req.url.includes('/film/watch/')?missing.replace('Player profile not found','Film breakdown not found').replace('This scouting page is not available. You can browse all recorded player evaluations in the directory.','This film breakdown is not available. Browse the Film Room for published videos.').replace('href="/players">Player Directory','href="/film">Film Room'):missing));
}
export default async function handler(req,res){
 if(req.method!=='GET'&&req.method!=='HEAD'){
  res.setHeader('Allow','GET, HEAD');res.statusCode=405;return res.end('Method not allowed');
 }
 const path=normalizedPath(req);
 if(!path)return send(req,res,null);
 try{
  const data=await liveData(path);
  return send(req,res,render(path,data));
 }catch(error){
  console.error('Live SEO rendering failed:',path,error?.message);
  try{
   // Never restore a stale editorial approval for a film withdrawn since build.
   const result=path==='/film'||path.startsWith('/film/watch/')||path==='/video-sitemap.xml'?null:render(path,{...snapshot,filmRows:[]});
   if(result)return send(req,res,result,{fallback:true});
  }catch(snapshotError){console.error('Scouting build snapshot unavailable:',snapshotError?.message)}
  res.setHeader('Retry-After','120');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','text/plain; charset=utf-8');
  res.statusCode=503;
  return res.end('Scouting data is temporarily unavailable. Please try again shortly.');
 }
}

