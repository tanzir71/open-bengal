// From places/kolkata/src/ui/export.ts. Read external slots only on request and never write into the original game.
import type { Life } from '../life/life'
import { ROLES, type Role } from '../life/roles'
import { readRun, type Shelf } from '../life/seam'
import { decodeTrade } from '../life/save'
import { panel,title,body,btn,wrap,escape } from './parts'
export function bring(life:Life){
  const found=new Map<Role,Shelf>()
  let message=''
  function offer(r:Role,s:Shelf){
    if(readRun(life.shelves[r.id]??{}))return
    const run=readRun(s)
    if(!run||run.over)return
    try {
      if(!r.at(run).every(Number.isFinite)||r.progress(run).some(v=>v===undefined)||!r.when(run)||!r.now(run).text)return
      if(r.money&&!Number.isFinite(r.money.get(run)))return
      found.set(r,s)
    }catch{}
  }
  function scan(){
    found.clear()
    try{
      for(const r of ROLES){
        const s:Shelf={}
        for(const k of ['a','b']){
          const key=r.saveKey+'.run.'+k, value=localStorage.getItem(key)
          if(value)s[key]=value
        }
        offer(r,s)
      }
      message=found.size?'Choose a save to copy.':'No unused trade saves found here.'
    }catch{message='The browser blocked access to those saves.'}
  }
  function paste(text:string){
    found.clear()
    for(const r of ROLES){
      const s=decodeTrade(r.saveKey,text.trim())
      if(s)offer(r,s)
    }
    message=found.size?'Choose a save to copy.':'No compatible, unused trade save found.'
  }
  function take(id:string){
    for(const [r,s] of found)if(r.id===id&&!readRun(life.shelves[id]??{})){
      life.shelves[id]=s
      found.delete(r)
      message='Copied '+r.place+'.'
      return true
    }
    return false
  }
  function page(){
    return panel('ink',title('Bring old saves','must')+body('Copy a trade into an empty spot in this life. Your original game stays as it was. Only games played on this site can be found automatically.')+
      btn('scan','Look for saves on this site','teal')+
      '<input type="file" id="tradeFile" class="t-body" accept=".txt,text/plain"><textarea class="t-body" id="tradeText" aria-label="Paste a trade backup" placeholder="Paste an exported trade save"></textarea>'+
      wrap(btn('paste','Read pasted save')+btn('back','Back'))+body(message,'must')+
      [...found].map(([r,s])=>btn('copy:'+r.id,'Copy '+r.place+' · '+escape(r.when(readRun(s))),'paper')).join(''),'col g12 textcard')
  }
  return {page,paste,take,scan,clear:()=>{found.clear();message=''}}
}
