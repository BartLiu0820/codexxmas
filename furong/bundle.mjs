import fs from 'node:fs'
import {build} from 'esbuild'
const js=await build({entryPoints:['app.mjs'],bundle:true,format:'iife',write:false,minify:true,legalComments:'none',target:['es2020']})
const base=file=>fs.readFileSync(file).toString('base64')
const out=process.env.OUT||'../exports'
const html=fs.readFileSync('app.html','utf-8')
  .replace('%%COVER%%',()=>base('poster.jpg'))
  .replace('%%SONG%%',()=>base('../furong-audio/chengdu-snow.mp3'))
  .replace('%%APP%%',()=>js.outputFiles[0].text.replace(/<\/script/ig,'<\\/script'))
  .replace('</head>',()=>'<!--\n'+fs.readFileSync('node_modules/three/LICENSE','utf-8')+'-->\n</head>')
fs.mkdirSync(out,{recursive:true})
fs.writeFileSync(out+'/index.html',html)
console.log(html.length)
