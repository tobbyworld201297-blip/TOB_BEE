"use client";
import {useState,type ReactNode} from "react"
import {Heart,Search} from "lucide-react"
import {GameLookup} from "./game-lookup"
import {Slot,Viewer} from "./cartridge"
import type {Game} from "./data"
type Fields=Pick<Game,"year"|"genre"|"description"|"shots"|"cover">
type Entry={title:string,id:string,details:Fields}
export type Idea=Entry&{likes:number,liked:number,visible:number}
export type Submission=Entry&{login:string,created:number,platform:string}
export const blank:Game={name:"",id:"",genre:"",status:1,cover:"",video:"",note:"",hours:""}
const card=(i:Entry):Game=>({...blank,...i.details,name:i.title,id:"pitch-"+i.id})
type Props={admin:boolean,busy:boolean,signed:boolean,login:ReactNode,request:(data:Record<string,unknown>)=>void,edit:(g:Game,source?:string)=>void,motion:boolean}
export function Pitch({dev,busy,request,preview=false}:{dev:boolean,busy:boolean,request:Props["request"],preview?:boolean}){
 const [loading,set]=useState(false)
 return <form className="pitch" autoComplete="off" onSubmit={e=>{
 e.preventDefault()
 if(loading||busy||dev&&preview)return
 const f=new FormData(e.currentTarget),get=(k:string)=>String(f.get(k)||"").trim()
 request({action:dev?"developer":"suggest",name:get("name"),details:{cover:get("cover"),year:get("year"),genre:get("genre"),description:get("description"),shots:get("pictures").split(/\s+/).filter(Boolean)},...(dev?{secret:get("secret"),platform:get("platform")}:{})})
 }}>
 <GameLookup game={blank} onLoading={set}/>
 <details><summary>Данные игры и ручное заполнение</summary>
 <label>Обложка<input name="cover" type="url" placeholder="https://" maxLength={2000}/></label>
 <div className="pitchFields"><label>Год выпуска<input name="year" maxLength={4} inputMode="numeric" pattern="[0-9]{4}"/></label><label>Жанр<input name="genre" maxLength={120}/></label></div>
 <label>Описание<textarea name="description" maxLength={2000} rows={4}/></label>
 <label>Скриншоты<textarea name="pictures" placeholder="До 6 HTTPS-ссылок с новой строки"/></label></details>
 {dev&&<><label>Платформа активации<input required name="platform" list="shops" maxLength={60} placeholder="Например, Steam"/></label><datalist id="shops"><option>Steam</option><option>GOG</option><option>Epic Games Store</option><option>itch.io</option></datalist>
 <label>Ключ игры<input name="secret" type="password" minLength={4} maxLength={256} required autoComplete="new-password" disabled={preview} placeholder={preview?"В превью приём ключей отключён":"Виден только TOB_BEE"}/></label></>}
 <button className="btn yellow" disabled={busy||loading||dev&&preview}>{loading?"Загрузка…":dev?"Отправить лично TOB_BEE":"Предложить игру"}</button>
 </form>
}
export function Ideas({items,admin,busy,signed,login,request,edit,motion,propose}:{items:Idea[],propose:ReactNode}&Props){
 const [q,search]=useState(""),[mine,filter]=useState(false),[view,show]=useState<Idea>()
 const list=items.filter(i=>(!mine||i.liked)&&i.title.toLowerCase().includes(q.trim().toLowerCase()))
 return <section className="suggestions">
 <div className="pitchTop"><h2>Предложения чата</h2>{propose}</div>
 <p>Поддержи игры для будущих стримов. Новые картриджи появляются после проверки TOB_BEE.</p>
 {items.length>0&&<div className="pitchTop"><label><Search/><input type="search" aria-label="Поиск предложений" value={q} onChange={e=>search(e.target.value)} placeholder="Найти предложение"/></label>
 {signed&&<button className={'btn '+(mine?'yellow':'')} aria-pressed={mine} onClick={()=>filter(!mine)}><Heart/>Мои голоса</button>}</div>}
 {!list.length&&<aside>{items.length?"Подходящих игр нет.":"Здесь появится первый предложенный картридж."}</aside>}
 <div className="pitchGrid">{list.map(i=><div key={i.id}>
 <Slot g={card(i)} moving={motion} onPick={()=>show(i)} badge={i.visible?"Выбор чата":"На проверке"}/>
 <div className="pitchActions">{i.visible?signed?<button className="cheer" disabled={busy} title={i.liked?"Отозвать голос":"Поддержать игру"} aria-pressed={!!i.liked} onClick={()=>request({action:i.liked?"unlike":"like",id:i.id})}><span className="heartChip"><Heart fill="currentColor"/></span><span>{i.liked?"Голос отдан":"Поддержать"}</span><b>{i.likes}</b>{!!i.liked&&<i aria-hidden="true">✦</i>}</button>:<><span>♥ {i.likes}</span>{login}</>:null}
 {!i.visible&&<span>На проверке</span>} {admin&&<>{!i.visible&&<button className="btn yellow" disabled={busy} onClick={()=>request({action:"moderate",id:i.id,approve:true})}>Одобрить</button>}
 <button className="btn" onClick={()=>edit({...card(i),chat:true,id:""},i.id)}>В коллекцию</button>
 <button className="danger" disabled={busy} onClick={()=>confirm("Удалить предложение?")&&request({action:"moderate",id:i.id})}>Убрать</button></>}</div></div>)}</div>
 {view&&<Viewer g={card(view)} pitch={view.visible?"Голосов · "+view.likes:"На проверке"} motion={motion} admin={false} done={()=>show(undefined)} modify={()=>{}}/>}
 </section>
}
export function Developers({items,admin,signed,login,busy,request,edit,preview=false}:{items:Submission[],preview?:boolean}&Props){
 const [key,display]=useState({id:"",value:""})
 async function unlock(id:string){
  display({id,value:"Загрузка…"})
  try{
   const r=await fetch("/api/hub",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"reveal",id})})
   const data=await r.json() as {secret:string,error:string}
   display(old=>old.id===id?{id,value:data.secret||data.error}:old)
  }catch{display({id,value:"Нет связи с сервером"})}
 }
 return <section className="devPage">
 <div><h2>Разработчикам</h2><p>Предложи свою игру для стрима. Найди её в магазине или заполни карточку вручную.</p>
 <aside>Заявка отправляется лично TOB_BEE. Добавь ключ только в специальное поле. Игра не попадёт на голосование.</aside>
 {items.length>0&&<h3>{admin?"Входящие заявки":"Отправленные игры"}</h3>}
 {items.map(i=><article key={i.id}><strong>{i.title}</strong><p>{i.platform} · @{i.login} · {new Date(i.created).toLocaleDateString('ru')}</p>
 {admin&&<><p>{i.details.description}</p><div className="pitchActions">
 <button className="btn" onClick={()=>key.id===i.id?display({id:"",value:""}):unlock(i.id)}>{key.id===i.id?"Скрыть ключ":"Открыть ключ"}</button>
 <button className="btn" onClick={()=>edit({...card(i),id:""})}>В коллекцию</button>
 <button className="danger" disabled={busy} onClick={()=>confirm("Удалить заявку вместе с ключом?")&&request({action:"dismiss",id:i.id})}>Удалить</button>
 </div>{key.id===i.id&&<code>{key.value}</code>}</>}</article>)}</div>
 <div className="panel"><h3>Новая заявка</h3>{signed?<Pitch key={items.length} dev busy={busy} request={request} preview={preview}/>:login}</div>
 </section>
}
