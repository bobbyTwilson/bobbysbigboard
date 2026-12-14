/* Free BBB account tools. Historical #plus hash is retained internally for saved links. */
(function(){
"use strict";
const q=s=>document.querySelector(s);
const session=()=>{try{return typeof bbbAccountSession!=='undefined'?bbbAccountSession:null}catch{return null}};
function view(){
 let v=q('#plusView');if(v)return v;
 v=document.createElement('main');v.id='plusView';v.className='bbb-plus-view hide';
 const anchor=q('#profileView')||q('footer');if(anchor?.parentNode)anchor.parentNode.insertBefore(v,anchor);else document.body.appendChild(v);return v;
}
function accountLink(){
 const grid=q('#accountView .bbb-account-grid');if(!grid||grid.querySelector('.bbb-free-tools-link'))return;
 const card=document.createElement('article');card.className='bbb-account-card bbb-free-tools-link';
 card.innerHTML='<div class="label">FREE ACCOUNT TOOLS</div><h3>Your command center.</h3><p>Track your players, compare values and use the advanced dynasty tools at no cost.</p><a class="action" href="/tools" target="_top">OPEN MY TOOLS</a>';
 grid.appendChild(card);
}
let refreshing=false;
async function refresh(){
 if(refreshing)return;refreshing=true;
 try{
  if(typeof bbbAccountRefreshSession==='function'&&!session()?.access_token)try{await bbbAccountRefreshSession()}catch{}
  const signed=!!session()?.access_token;window.__bbbPlusMemberEntitled=signed;
  const v=view();
  if(!location.hash.startsWith('#plus')){v.classList.add('hide');return}
  ['rankingsView','rookieView','prospectView','tradeView','compareView','updatesView','moversView','watchlistView','opportunityView','profileView','statsView','accountView'].forEach(id=>q('#'+id)?.classList.add('hide'));
  v.classList.remove('hide');
  if(!signed){v.innerHTML='<section class="section"><div class="shell"><h2>Make BBB your own.</h2><p>Sign in to your free account to manage your watchlist, player alerts and personal tools. Public scouting reports and rankings never require a login.</p><a href="/account" target="_top" class="btn btn-primary">Sign in / create free account</a></div></section>';return}
  if(typeof window.bbbPlusCommandCenterOpen==='function')window.bbbPlusCommandCenterOpen(true);
  else window.dispatchEvent(new CustomEvent('bbb:plus-entitled'));
 }finally{refreshing=false}
}
window.bbbPlusRefreshAccess=refresh;
function init(){
 view();accountLink();
 new MutationObserver(accountLink).observe(document.body,{childList:true,subtree:true});
 window.addEventListener('hashchange',()=>void refresh());window.addEventListener('popstate',()=>void refresh());
 window.dispatchEvent(new CustomEvent('bbb:plus-ready'));void refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
