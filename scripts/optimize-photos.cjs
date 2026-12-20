/* Generate static WebP copies during deployment; source originals are preserved.
   If optimization dependencies are unavailable, serve the existing images. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const photos = [
  "images/img-7677.jpeg",
  "images/img-7726.jpeg",
  "images/gallery/exterior-trim-before.jpg",
  "images/gallery/front-siding-after.jpg",
  "images/gallery/front-siding-before.jpg",
  "images/gallery/side-siding-after.jpg",
  "images/gallery/side-siding-before.jpg",
  "images/gallery/bathroom-vanity-before.jpg",
  "images/gallery/bathroom-vanity-after.jpg",
  "images/gallery/bathroom-window-before.jpg",
  "images/gallery/bathroom-window-after.jpg",
  "images/gallery/exterior-trim-after.jpg",
  "images/exterior-after-garage.jpg",
  "images/exterior-after-black-siding-rear.jpg",
  "images/exterior-after-rear.jpg",
  "images/exterior-trim-charcoal-finish.jpg",
  "images/pressure-washing-brick-home.jpg",
  "images/ranch-after-entry.jpg",
  "images/ranch-during-masked.jpg",
  "images/specialty-deck-boards.jpg",
  "images/specialty-deck-front.jpg",
  "images/specialty-deck-side.jpg",
  "interior-trim-spray-painting.jpg"
];
async function run() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'uplife-photo-'));
  try {
    const install = spawnSync('npm', ['install','--prefix',work,'--no-save','--no-audit','--no-fund','sharp@0.34'], {encoding:'utf8', timeout:90000});
    if (install.status !== 0) { console.warn('Photo optimization unavailable; retaining originals.'); return; }
    const sharp = require(path.join(work,'node_modules','sharp'));
    const optimized = new Map();
    const outDir = path.join(root,'images','optimized');
    fs.mkdirSync(outDir,{recursive:true});
    for (const file of photos) {
      try {
        const input = path.join(root,file);
        if (!fs.existsSync(input)) continue;
        const name = file.replace(/^images\//,'').replace(/\//g,'-').replace(/\.[^.]+$/,'') + '-1600.webp';
        const out = path.join(outDir,name);
        const info = await sharp(input).rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toFile(out);
        if (info.size >= fs.statSync(input).size) { fs.unlinkSync(out); continue; }
        const variants = [{url:'/images/optimized/'+name,width:info.width}];
        // Deliver a smaller image to narrow screens without reducing desktop quality.
        for (const size of [800,1200]) {
          try {
            if (info.width <= size && info.height <= size) continue;
            const variantName = name.replace('-1600.webp','-'+size+'.webp');
            const variant = await sharp(input).rotate().resize({width:size,height:size,fit:'inside',withoutEnlargement:true}).webp({quality:80}).toFile(path.join(outDir,variantName));
            if (!variants.some(v=>v.width===variant.width)) variants.push({url:'/images/optimized/'+variantName,width:variant.width});
          } catch (err) { console.warn('Skipping smaller variant: '+file); }
        }
        optimized.set('/'+file,{url:'/images/optimized/'+name,width:info.width,height:info.height,variants});
        console.log(file+' -> '+name+' ('+info.size+' bytes)');
      } catch (err) { console.warn('Retaining original photo: '+file); }
    }
    // Only rewrite image src attributes when the new image actually exists.
    // Full-size lightbox and social preview URLs stay original.
    const pages = [root,path.join(root,'projects'),path.join(root,'blog')];
    for (const dir of pages) {
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) {
        if (!name.endsWith('.html')) continue;
        const file = path.join(dir,name);
        const before = fs.readFileSync(file,'utf8');
        const after = before.replace(/<img\b[^>]*>/gi,tag=>{
          const match = tag.match(/\bsrc="([^"]+)"/);
          const result = match && optimized.get(match[1]);
          if (!result) return tag;
          let updated = tag.replace(match[0],'src="'+result.url+'"');
          if (!/\bwidth=/.test(updated) && !/\bheight=/.test(updated)) updated = updated.replace(/<img\b/i,'<img width="'+result.width+'" height="'+result.height+'"');
          if (result.variants.length > 1 && !/\bsrcset=/.test(updated)) {
            const srcset = result.variants.sort((a,b)=>a.width-b.width).map(v=>v.url+' '+v.width+'w').join(', ');
            updated = updated.replace(/<img\b/i,'<img srcset="'+srcset+'" sizes="(max-width: 700px) 92vw, (max-width: 1200px) 46vw, 550px"');
          }
          return updated;
        });
        if (after !== before) fs.writeFileSync(file,after);
      }
    }
    console.log('Static photo optimization complete: '+optimized.size+' images.');
  } finally { fs.rmSync(work,{recursive:true,force:true}); }
}
run().catch(err=>{console.warn('Photo optimization skipped: '+err.message);});