import {defineConfig} from 'vite'
import {readFileSync, writeFileSync, mkdirSync, readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {paths, render, searchable} from './scripts/pages.mjs'
import {dirname} from 'node:path'
import {validateAreas,validateSources} from './scripts/validate.mjs'
import areas from './data/routes/areas.json' with {type:'json'}
import {warnings,emergency} from './src/content/sources.js'

const repo=process.env.GITHUB_ACTIONS==='true'?process.env.GITHUB_REPOSITORY?.split('/'):[]
const project=process.env.DEPLOY_BASE??(repo?.[1] && repo[1].toLowerCase()!==repo[0].toLowerCase()+'.github.io'?repo[1]:'')
if(project&&!/^[a-zA-Z0-9_-]+$/.test(project))throw Error('Invalid DEPLOY_BASE')
const prefix=project?'/'+project:''
const defaultOrigin=repo?.[0]?'https://'+repo[0]+'.github.io':'http://127.0.0.1:4173'
const origin=new URL(process.env.SITE_ORIGIN||defaultOrigin).origin
function scoped(html){
 if(!prefix)return html
 return html.replace(/\b(href|src|action|srcset)="([^"]*)"/g,(whole,key,value)=>{
  const convert=x=>x.startsWith('/')&&!x.startsWith('//')&&x!==prefix&&!x.startsWith(prefix+'/')?prefix+x:x
  return key+'="'+(key==='srcset'?value.split(/,\s*/).map(convert).join(', '):convert(value))+'"'
 })
}
function scopedApp(code){
 if(!prefix)return code
 const fix=p=>p==='/'||/^\/(?:routes|map|planner|conditions|gear|guide|track|saved|profile|journal|about|tour|market)\//.test(p)||p==='/offline.js'?prefix+p:p
 // These modules own runtime navigation; scope their static literal hrefs and local URLs.
 return code.replace(/\b(href|src|action|srcset)="([^"]*)"/g,(whole,key,path)=>key+'="'+fix(path)+'"')
   .replace(/'((?:\/[^'\r\n]*)?)'/g,(whole,path)=>"'"+fix(path)+"'")
}
export default defineConfig(({command})=>{
 validateAreas(areas)
 validateSources(warnings,emergency)
 const active=[...paths]
 if(command==='serve'&&process.env.VITE_MARKET_PREVIEW==='1')active.push('/market/')
 return {
  base:prefix+'/',server:{host:'127.0.0.1'},preview:{host:'127.0.0.1',port:4173},
  build:{target:'es2022',chunkSizeWarningLimit:900,rollupOptions:{input:{app:'index.html',tour:'tour/index.html'}}},
  plugins:[{name:'atlas-pages',
   transform(code,id){
    if(!prefix||!/(?:\/src\/site\.js|\/src\/ui\/(?:plan-page|track-page|conditions)\.js)$/.test(id))return
    return scopedApp(code)
   },
   configureServer(server){
    server.middlewares.use((req,res,next)=>{
     const path=req.url.split('?')[0]
     if(active.includes(path)&&path!=='/'){
      req.atlasPath=path
      req.url='/index.html'+req.url.slice(path.length)
     }
     next()
    })
   },
   transformIndexHtml:{order:'post',handler(html,ctx){
    if(command==='build'||!html.includes('<!-- SITE -->'))return html
    const p=(ctx.originalUrl||ctx.path).split('?')[0]
    return render(html,active.includes(p)?p:'/',origin)
   }},
   closeBundle(){
    if(command!=='build')return
    const base=readFileSync('dist/index.html','utf8')
    if(!base.includes('<!-- SITE -->'))throw Error('No atlas template')
    for(const p of active){
     const target='dist'+p+'index.html'
     mkdirSync(dirname(target),{recursive:true})
     writeFileSync(target,scoped(render(base,p,origin+prefix)))
    }
    const tourPath='dist/tour/index.html'
    writeFileSync(tourPath,scoped(readFileSync(tourPath,'utf8')))
    const manifestPath='dist/manifest.webmanifest'
    const manifest=JSON.parse(readFileSync(manifestPath,'utf8'))
    for(const field of ['id','start_url','scope'])manifest[field]=prefix+manifest[field]
    for(const icon of manifest.icons)icon.src=prefix+icon.src
    for(const shortcut of manifest.shortcuts)shortcut.url=prefix+shortcut.url
    writeFileSync(manifestPath,JSON.stringify(manifest))
    const isPublic=origin.startsWith('https:')
    writeFileSync('dist/robots.txt',isPublic?'User-agent: *\nAllow: /\nSitemap: '+origin+prefix+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n')
    writeFileSync('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...active,'/tour/'].filter(searchable).map(p=>'<url><loc>'+origin+prefix+p+'</loc></url>').join('')+'</urlset>')
    const excluded=new Set(['tour','terrain-dawn.svg','offline.js','sitemap.xml','robots.txt','inter-OFL.txt'])
    const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>('/'+(f.parentPath+'/'+f.name).replaceAll('\\','/').split('dist/').at(-1))).filter(p=>!excluded.has(p.split('/')[1])&&!/^\/assets\/tour-/.test(p))
    const version=createHash('sha256').update(prefix)
    const sw=readFileSync('scripts/service-worker.js','utf8')
    for(const path of files.sort())version.update(path).update(readFileSync('dist'+path))
    const list=files.map(p=>prefix+p.replace(/index\.html$/,''))
    writeFileSync('dist/offline.js',sw.replace('__RELEASE__',version.update(sw).digest('hex').slice(0,14)).replace('__PRECACHE__',JSON.stringify(list)))
   }
  }]
 }
})
