import fs from 'node:fs'
import {build} from 'esbuild'
const js=await build({entryPoints:['app.mjs'],bundle:true,format:'iife',write:false,minify:true,legalComments:'none',target:['es2020']})
const base=file=>fs.readFileSync(file).toString('base64')
const read=file=>fs.readFileSync(file,'utf8')
const out=process.env.OUT||'../exports'
const style=read('card.css').replace('%%SCRIPT_FONT%%',()=>base('type/great-vibes.woff2'))+read('loading.css')
const licenses=['node_modules/three/LICENSE','type/Great-Vibes-LICENSE.txt'].map(read).join('\n')
const html=read('app.html')
  .replace('%%STYLE%%',()=>style)
  .replace('%%ART%%',()=>read('card-art.svg'))
  .replace('%%LOADER%%',()=>read('loading.html'))
  .replace('%%COVER%%',()=>base('poster.jpg'))
  .replace('%%SONG%%',()=>base('../furong-audio/chengdu-snow.mp3'))
  .replace('%%APP%%',()=>js.outputFiles[0].text.replace(/<\/script/ig,'<\\/script'))
  .replace('</head>',()=>'<!--\n'+licenses+'-->\n</head>')
fs.mkdirSync(out,{recursive:true})
fs.writeFileSync(out+'/index.html',html)
console.log(html.length)
