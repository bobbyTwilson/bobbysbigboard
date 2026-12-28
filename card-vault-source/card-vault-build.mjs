import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { Script } from 'node:vm';
const html=await readFile('card-vault-source/card-vault.html','utf8');
const js=await readFile('card-vault-source/card-vault.js','utf8');
new Script(js,{filename:'card-vault.js'});
if(!html.includes('noindex,nofollow,noarchive'))throw new Error('Card Vault must be unlisted');
const dir='.vercel/output/static/card-vault';
await mkdir(dir+'/manage',{recursive:true});
for(const mode of ['public','manage']){
  const rendered=html.replace('__MODE__',mode);
  if(rendered.includes('__MODE__'))throw new Error('Unresolved mode');
  await writeFile(dir+(mode==='manage'?'/manage':'')+'/index.html',rendered);
}
await copyFile('card-vault-source/card-vault.css',dir+'/vault.css');
await copyFile('card-vault-source/card-vault.js',dir+'/vault.js');
console.log('Built isolated Card Vault and authenticated editor');
