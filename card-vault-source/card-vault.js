(() => {
  "use strict";
  const URL_BASE = "https://twbduhmibbotregdxlla.supabase.co";
  const API_KEY = "sb_publishable_R3-rucNypGm1DPd4LHV-0A_wIoT0jBS";
  const BUCKET = "bbb-card-vault";
  const TABLE = "card_vault_cards";
  const PRIVATE = "card_vault_private";
  const $ = id => document.getElementById(id);
  const manage = document.body.dataset.mode === "manage";
  const form = $("card-form");
  let cards = [], privateById = new Map(), client = null, owner = false, editing = null, view = "gallery", busy = false;
  const money = value => value == null ? "—" : Number(value).toLocaleString("en-US",{style:"currency",currency:"USD"});
  const text = v => String(v ?? "");
  const esc = v => text(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function safeUrl(value) { try { const u = new URL(value); return u.protocol === "https:" && !u.username && !u.password ? u.href : ""; } catch { return ""; } }
  const stored = p => p && /^[a-zA-Z0-9/_\-.]+$/.test(p) ? URL_BASE+"/storage/v1/object/public/"+BUCKET+"/"+p.split("/").map(encodeURIComponent).join("/") : "";
  const picture = c => stored(c.front_path) || safeUrl(c.reference_image) || stored(c.back_path);
  const kind = c => c.front_path || (!c.reference_image && c.back_path) ? "Actual card" : "Reference";
  const fullSet = c => [c.year,c.brand,c.set_name,c.parallel].filter(Boolean).join(" · ");
  const status = (id,msg,error=false) => { $(id).textContent = msg; $(id).classList.toggle("error",error); };
  const privateFields = ["paid","purchase_date","purchase_source","storage_location","private_notes"];
  const fields = ["player","team","sport","year","brand","set_name","parallel","card_number","serial_number","condition","quantity","estimate","estimate_date","comp_url","reference_image","image_source","is_rookie","is_autograph","is_memorabilia","is_graded","public_notes"];
  const flags = ["is_rookie","is_autograph","is_memorabilia","is_graded"];
  const num = ["year","quantity","estimate","paid"];
  const isNumbered = c => Boolean(c.serial_number);
  async function publicLoad() {
    const result = [];
    for(let begin=0;;begin+=250){
      const res = await fetch(URL_BASE+"/rest/v1/"+TABLE+"?select=*&order=created_at.desc,id.asc",{headers:{apikey:API_KEY,Range:begin+"-"+(begin+249),"Range-Unit":"items"},cache:"no-store"});
      if(!res.ok) throw new Error("Inventory unavailable (HTTP "+res.status+")");
      const group=await res.json(); if(!Array.isArray(group))throw new Error("Unexpected inventory response");
      result.push(...group);
      if(group.length<250) return result;
    }
  }
  async function privateLoad() {
    privateById = new Map();
    if(!owner) return;
    for(let start=0;;start+=250){
      const {data,error}=await client.from(PRIVATE).select("*").order("card_id").range(start,start+249);
      if(error) throw error;
      data.forEach(r=>privateById.set(r.card_id,r));
      if(data.length<250)break;
    }
  }
  async function refresh(){
    $("load-error").hidden=true;
    try {
      cards=await publicLoad();
      await privateLoad();
      updateMetrics();
      const filter=$("sport-filter"),selected=filter.value;
      filter.replaceChildren(new Option("All sports",""));
      [...new Set(cards.map(c=>c.sport).filter(Boolean))].sort().forEach(s=>filter.add(new Option(s,s)));
      filter.value=selected;
      render();
    } catch(e) {
      $("load-error").hidden=false;status("load-error","Could not load the inventory. Please refresh and try again.",true);
      $("result-count").textContent="Unable to load collection";
      console.error("Card Vault load failed",e.message);
    }
  }
  function updateMetrics(){
    const count=predicate=>cards.filter(predicate).reduce((sum,c)=>sum+Number(c.quantity||1),0);
    const total=count(()=>true);$("hero-count").textContent=$("total").textContent=total.toLocaleString();
    $("numbered").textContent=count(isNumbered);$("autos").textContent=count(c=>c.is_autograph);$("rookies").textContent=count(c=>c.is_rookie);
    const valued=cards.filter(c=>c.estimate!=null);
    $("value").textContent=valued.length?money(valued.reduce((s,c)=>s+Number(c.estimate)*Number(c.quantity||1),0)):"—";
    $("value-note").textContent=valued.length?count(c=>c.estimate!=null)+" of "+total+" cards valued":"No estimates recorded";
    $("cost-metric").hidden=!owner;
    if(owner){const paid=cards.filter(c=>privateById.get(c.id)?.paid!=null);$("cost").textContent=paid.length?money(paid.reduce((s,c)=>s+Number(privateById.get(c.id).paid)*Number(c.quantity||1),0)):"—";}
  }
  function matches(){
    const q=$("search").value.trim().toLowerCase(),sport=$("sport-filter").value,type=$("type-filter").value,sort=$("sort").value;
    const list=cards.filter(c=>{
      const hay=[c.player,c.team,c.sport,fullSet(c),c.card_number,c.serial_number,c.condition,c.public_notes].join(" ").toLowerCase();
      return (!q || q.split(/\s+/).every(t=>hay.includes(t)))&&(!sport||c.sport===sport)&&(!type||(type==="numbered"?isNumbered(c):c[type]));
    });
    if(sort==="player")list.sort((a,b)=>a.player.localeCompare(b.player));
    if(sort==="value")list.sort((a,b)=>(b.estimate??-1)-(a.estimate??-1));
    if(sort==="year")list.sort((a,b)=>(b.year||0)-(a.year||0));
    return list;
  }
  function imageMarkup(c){ const src=picture(c);return src?'<img loading="lazy" referrerpolicy="no-referrer" src="'+esc(src)+'" alt="'+esc(c.player+" card")+'"><span class="photo-kind">'+kind(c)+'</span>':'<div class="placeholder"><b></b>No card image</div>'; }
  function chips(c){return [c.serial_number?c.serial_number:null,c.is_rookie?"Rookie":null,c.is_autograph?"Auto":null,c.is_memorabilia?"Patch":null,c.is_graded?"Graded":null].filter(Boolean).map(s=>'<span class="chip">'+esc(s)+'</span>').join("");}
  function render(){
    const filtered=matches(),show=filtered.length>0;
    $("result-count").textContent=filtered.length+" of "+cards.length+" card entries";
    $("gallery").hidden=view!=="gallery"||!show;
    $("table-wrap").hidden=view!=="table"||!show;
    $("empty").hidden=show;
    $("empty-title").textContent=cards.length?"No matching cards":"Your collection starts here.";
    $("empty-copy").textContent=cards.length?"Try another search or filter.":"As cards are cataloged, they'll appear in this gallery.";
    $("empty-add").hidden=cards.length>0||!owner;
    $("empty-add").href="#editor";
    $("gallery").innerHTML=filtered.map(c=>'<article class="card"><button type="button" class="card-image" data-detail="'+esc(c.id)+'" aria-label="View '+esc(c.player)+' card details">'+imageMarkup(c)+'</button><div class="card-body"><h3>'+esc(c.player)+'</h3><p class="detail-line">'+esc(c.team||c.sport)+'</p><p class="detail-line">'+esc(fullSet(c))+'</p><div class="badges">'+chips(c)+'</div></div><div class="card-bottom"><span>Est. '+(c.quantity>1?"each ":"")+'<strong>'+money(c.estimate)+'</strong></span><button type="button" class="textbutton" data-'+(owner?'edit':'detail')+'="'+esc(c.id)+'">'+(owner?'Edit':'Details')+'</button></div></article>').join("");
    $("table-body").innerHTML=filtered.map(c=>{const p=privateById.get(c.id)||{};return '<tr><td><button class="textbutton" type="button" data-detail="'+esc(c.id)+'">'+(picture(c)?'<img loading="lazy" referrerpolicy="no-referrer" src="'+esc(picture(c))+'" alt="View card">':'View')+'</button></td><td>'+esc(c.player)+'<small>'+esc(c.team||c.sport)+'</small></td><td>'+esc(fullSet(c))+'<small>'+esc(c.card_number)+'</small></td><td>'+esc(c.serial_number||"—")+'</td><td>'+Number(c.quantity)+'</td><td>'+money(c.estimate)+'</td>'+(owner?'<td>'+money(p.paid)+'</td><td>'+esc(p.storage_location||"—")+'</td><td><button type="button" data-edit="'+esc(c.id)+'" class="textbutton">Edit</button></td>':'')+'</tr>';}).join("");
    document.querySelectorAll(".owner-col").forEach(e=>e.hidden=!owner);
    $("gallery-button").setAttribute("aria-pressed",view==="gallery");
    $("table-button").setAttribute("aria-pressed",view==="table");
  }
  function detail(c){
    const fields=[["Team",c.team],["Sport",c.sport],["Year",c.year],["Brand",c.brand],["Set",c.set_name],["Parallel",c.parallel],["Card number",c.card_number],["Serial number",c.serial_number],["Condition",c.condition],["Quantity",c.quantity],["Estimated value each",money(c.estimate)],["Estimate as of",c.estimate_date]];
    let photos=[];
    if(c.front_path)photos.push([stored(c.front_path),"Actual front"]);
    if(c.back_path)photos.push([stored(c.back_path),"Actual back"]);
    if(!photos.length&&safeUrl(c.reference_image))photos.push([safeUrl(c.reference_image),"Reference image — not this exact copy"]);
    let p=privateById.get(c.id);
    if(owner&&p)fields.push(["Paid each",money(p.paid)],["Purchased",p.purchase_date],["Purchase source",p.purchase_source],["Storage location",p.storage_location],["Private notes",p.private_notes]);
    const link=(url,label)=>safeUrl(url)?'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(safeUrl(url))+'">'+label+'</a></p>':'';
    $("detail-content").innerHTML='<h2>'+esc(c.player)+'</h2><p class="detail-line">'+esc(fullSet(c))+'</p><div class="photos">'+photos.map(([url,label])=>'<figure><img referrerpolicy="no-referrer" src="'+esc(url)+'" alt="'+esc(label)+'"><figcaption>'+esc(label)+'</figcaption></figure>').join("")+'</div><div class="details">'+fields.filter(([,v])=>v!=null&&v!=="").map(([k,v])=>'<div><span>'+esc(k)+'</span>'+esc(v)+'</div>').join("")+'</div><div class="badges">'+chips(c)+'</div><p>'+esc(c.public_notes)+'</p>'+link(c.image_source,"Reference image source")+link(c.comp_url,"Comparable sale")+(owner?'<button class="button primary" type="button" data-edit="'+esc(c.id)+'">Edit card</button>':'');
    $("detail").showModal();
  }
  function resetEditor(){
    editing=null;form.reset();form.elements.quantity.value=1;$("form-title").textContent="Add a card";$("delete-card").hidden=true;
    $("front-status").textContent=$("back-status").textContent="Optional; 5 MB max";
    status("edit-message","");
  }
  function edit(c){
    if(!owner)return;
    resetEditor();editing=c;const p=privateById.get(c.id)||{};
    fields.concat(privateFields).forEach(k=>{const f=form.elements[k],v=fields.includes(k)?c[k]:p[k];if(flags.includes(k))f.checked=Boolean(v);else f.value=v??"";});
    $("form-title").textContent="Edit "+c.player;$("delete-card").hidden=false;
    $("front-status").textContent=c.front_path?"Front saved; select a new file to replace":"Optional; 5 MB max";
    $("back-status").textContent=c.back_path?"Back saved; select a new file to replace":"Optional; 5 MB max";
    if($("detail").open)$("detail").close();$("editor").scrollIntoView({behavior:"smooth"});
  }
  const values=keys=>Object.fromEntries(keys.map(k=>{const f=form.elements[k],v=f.value.trim();return [k,flags.includes(k)?f.checked:num.includes(k)?v!==""?Number(v):null:v||null];}));
  async function upload(file,id,side){
    if(!file)return null;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024)throw new Error("Choose a JPEG, PNG, or WebP photo under 5 MB.");
    const bitmap=await createImageBitmap(file),scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement("canvas");canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
    canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Could not process image")),"image/webp",.9));
    const path=id+"/"+side+"-"+crypto.randomUUID()+".webp";
    const {error}=await client.storage.from(BUCKET).upload(path,blob,{contentType:"image/webp",cacheControl:"3600",upsert:false});
    if(error)throw error;return path;
  }
  async function save(event){
    event.preventDefault();if(!owner||busy)return;
    busy=true;$("save").disabled=true;status("edit-message","Saving card…");
    const id=editing?.id||crypto.randomUUID();const uploads=[];
    let committed=false;try {
      const pub=values(fields),priv=values(privateFields);
      for(const k of ["reference_image","image_source","comp_url"])if(pub[k]&&!safeUrl(pub[k]))throw new Error("Image, source and comparable-sale links must use HTTPS.");
      pub.id=id;pub.front_path=editing?.front_path||null;pub.back_path=editing?.back_path||null;
      for(const side of ["front","back"]){const f=form.elements[side].files[0];if(f){const path=await upload(f,id,side);uploads.push(path);pub[side+"_path"]=path;}}
      const {error}=await client.rpc("card_vault_save",{card:pub,details:priv});if(error)throw error;
      committed=true;const old=[editing?.front_path,editing?.back_path].filter(p=>p&&p!==pub.front_path&&p!==pub.back_path);if(old.length)await client.storage.from(BUCKET).remove(old);
      resetEditor();status("edit-message","Saved "+pub.player+" to your collection.");await refresh();
    } catch(e){if(!committed&&uploads.length)await client.storage.from(BUCKET).remove(uploads);status("edit-message",e.message||"Could not save card.",true);}
    finally{busy=false;$("save").disabled=false;}
  }
  async function remove(){
    if(!owner||!editing||busy||!confirm("Delete this card entry from your collection?"))return;
    busy=true;try{const c=editing;const {error}=await client.from(TABLE).delete().eq("id",c.id);if(error)throw error;const paths=[c.front_path,c.back_path].filter(Boolean);if(paths.length)await client.storage.from(BUCKET).remove(paths);resetEditor();status("edit-message","Card deleted.");await refresh();}catch(e){status("edit-message",e.message||"Could not delete card.",true);}finally{busy=false;}
  }
  function exportCSV(){
    if(!owner)return;const keys=["id",...fields,...privateFields,"front_path","back_path"];
    const csv=v=>'"'+String(v??"").replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';
    const content=[keys.join(","),...cards.map(c=>keys.map(k=>csv(privateFields.includes(k)?privateById.get(c.id)?.[k]:c[k])).join(","))].join("\r\n");
    const url=URL.createObjectURL(new Blob([content],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="bobbys-card-vault.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function checkAuth(){
    const {data,error}=await client.auth.getUser();
    if(error||!data?.user){owner=false;}
    else {const r=await client.rpc("card_vault_can_edit");owner=!r.error&&r.data===true;}
    $("auth-panel").hidden=owner;$("editor").hidden=!owner;$("signout").hidden=!data?.user;
    if(!owner){privateById.clear();$("cost-metric").hidden=true;status("auth-message",data?.user?"This account does not have editing access. Sign out and use your owner account.":"Sign in with your existing BBB account.",Boolean(data?.user));}
    await refresh();
  }
  async function startManage(){
    $("manage-link").hidden=true;$("collection-link").hidden=false;$("auth-panel").hidden=false;status("auth-message","Preparing secure sign-in…");
    try {
      const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.84.0/dist/umd/supabase.js";
      await new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;document.head.append(script);});
      client=window.supabase.createClient(URL_BASE,API_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      $("auth-form").addEventListener("submit",async e=>{e.preventDefault();const f=e.target;status("auth-message","Signing in…");const {error}=await client.auth.signInWithPassword({email:f.elements.email.value.trim(),password:f.elements.password.value});f.elements.password.value="";if(error){status("auth-message","Sign-in failed. Check your credentials and try again.",true);return;}await checkAuth();});
      $("signout").addEventListener("click",async()=>{await client.auth.signOut();owner=false;privateById.clear();resetEditor();await checkAuth();});
      await checkAuth();
    }catch(e){status("auth-message","Secure sign-in is unavailable. Please reload and try again.",true);console.error(e);await refresh();}
  }
  ["search","sport-filter","type-filter","sort"].forEach(id=>$(id).addEventListener(id==="search"?"input":"change",render));
  $("table-button").addEventListener("click",()=>{view="table";render();});$("gallery-button").addEventListener("click",()=>{view="gallery";render();});
  document.addEventListener("click",e=>{const button=e.target.closest("[data-detail],[data-edit]");if(button){const c=cards.find(x=>x.id===(button.dataset.detail||button.dataset.edit));if(c){if(button.dataset.edit)edit(c);else detail(c);}}});
  $("detail").querySelector(".close").addEventListener("click",()=>$("detail").close());
  document.addEventListener("error",e=>{if(e.target instanceof HTMLImageElement){e.target.style.display="none";const parent=e.target.closest(".card-image");if(parent)parent.innerHTML='<div class="placeholder"><b></b>Image unavailable</div>';}},true);
  form.addEventListener("submit",save);$("reset-form").addEventListener("click",resetEditor);$("delete-card").addEventListener("click",remove);$("export").addEventListener("click",exportCSV);
  manage?startManage():refresh();
})();
