import './style.css'
import {catalog,validatePrograms,defaults,type State,type Programs,type Exercise} from './model'
import {openDatabase,read,write} from './database'
import {btn,esc,libraryView,settingsForm,settingsFrom} from './ui'

const root=document.querySelector<HTMLElement>('#app')!, nav=document.querySelector('nav')!
const notice=document.querySelector<HTMLElement>('#message')!
let db:IDBDatabase, state:State, library:Map<string,Exercise>, programs:Programs
let page='Today', busy=false
const pages=['Today','Plan','Library','History','Settings']
function render() {
  nav.innerHTML=pages.map(p=>btn('page:'+p,p).replace('<button',`<button ${page===p?'aria-current="page"':''}`)).join('')
  if(page==='Library') root.innerHTML=libraryView(library)
  else if(!state.settings || page==='Settings') root.innerHTML=settingsForm(state.settings??defaults(),library,!state.settings)
  else root.innerHTML='<h1>'+esc(page)+'</h1>'
}
async function eventTask(run:()=>Promise<void>) {
  if(busy) return
  busy=true; notice.textContent=''
  try { await run() } catch(error) {notice.textContent=error instanceof Error?error.message:String(error)}
  finally{busy=false}
}
async function save(change:(s:State)=>void) {
  const next=structuredClone(state)
  change(next)
  state=await write(db,next)
}
document.addEventListener('submit',event=>{
  event.preventDefault()
  const form=event.target as HTMLFormElement, f=new FormData(form)
  void eventTask(async()=>{
    if(form.id==='settings') {
      const settings=settingsFrom(f)
      await save(s=>{s.settings=settings});page='Today'
    }
    render()
  })
})
document.addEventListener('click',event=>{
  const action=(event.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act
  if(!action) return
  void eventTask(async()=>{
    if(action.startsWith('page:')) {page=action.slice(5);window.scrollTo(0,0)}
    render()
  })
})
async function init(){
  const json=async(file:string)=>{
    const response=await fetch('./data/'+file+'.json')
    if(!response.ok) throw Error('Unable to load '+file+'.')
    return response.json()
  }
  library=catalog(await json('exercises'));programs=validatePrograms(await json('programs'),library)
  db=await openDatabase();state=await read(db);render()
}
init().catch(error=>{root.textContent='Unable to open your training log. '+error.message+' '; const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=()=>location.reload();root.append(retry)})
