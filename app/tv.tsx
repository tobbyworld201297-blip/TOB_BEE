"use client"
import {useEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,Power,Play,X,ExternalLink,Images} from 'lucide-react'
import {embed,Station} from './recordings'
export type Tune={name:string,index:number}
export function TV({stations,start,watch,close,current}:{stations:Station[],start?:Tune,watch:(t:Tune)=>void,close?:()=>void,current?:string}){
 const ref=useRef<HTMLDialogElement>(null)
 const [tune,setTune]=useState(start||{name:current||'',index:0})
 const [off,power]=useState(false)
 const station=stations.find(s=>s.name===tune.name)||stations.find(s=>s.tapes.length)||stations[0]
 const {name,tapes,cover,shots}=station
 const i=tune.index<tapes.length||(!tapes.length&&tune.index<shots.length)?tune.index:0
 const tape=tapes[i], src=embed(tape?.url||'')
 const poster=cover.match(/^\/g(\d)\.webp$/)?'/art/'+cover[2]+'-0.jpg':cover
 const thumb=src.match(/embed\/([\w-]{11})\?/)?.[1]
 const pic=(tape?(poster|| (thumb?'https://i.ytimg.com/vi/'+thumb+'/hqdefault.jpg':'')):shots[i]||poster)||'/bee-studio.png'
 const count=tapes.length||shots.length
 const change=(name:string,index=0)=>{power(false);setTune({name,index})}
 const step=(d:number)=>change(name,(i+d+count)%count)
 useEffect(()=>{const el=ref.current;if(el){el.showModal();return ()=>el.close()}},[])
 const box=<div className="receiver">
 <div className="boxTop"><strong><i/> BEE TV</strong><span>{current===name?'Сейчас играю':tape?'Записи эфиров':'Галерея игры'}</span>{close&&<button aria-label="Закрыть телевизор" onClick={close}><X/></button>}</div>
 <div className="cab">
 <div className={'glass '+(off?'off':'')} key={name+i}>
 {!off&&(close&&src?<iframe key={src} src={src} title={name+' — '+tape.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:
 <button className="poster" onClick={()=>close?(count>1?step(1):close()):watch({name,index:i})} aria-label={tape?'Смотреть запись '+name:'Галерея '+name}>
 <img src={pic} alt="" onError={e=>e.currentTarget.src='/bee-studio.png'}/>
 <span>CH {String(stations.indexOf(station)+1).padStart(2,'0')}</span>
 {tape&&!close?<Play fill="currentColor"/>:!close?<Images/>:null}
 <b>{name}</b>
 </button>)}
 </div>
 <div className="hardware">
 <button className="dial" title="Следующая игра" aria-label="Следующая игра" onClick={()=>change(stations[(stations.indexOf(station)+1)%stations.length].name)} style={{transform:'rotate('+(stations.indexOf(station)*35-32)+'deg)'}}/>
 <div className="speaker"/>
 <button className="power" aria-label={off?'Включить телевизор':'Выключить телевизор'} aria-pressed={!off} onClick={()=>power(!off)}><Power/></button>
 </div></div>
 <div className="tuner">
 <select aria-label="Игра на телевизоре" value={name} onChange={e=>change(e.target.value)}>{stations.map((s,k)=><option value={s.name} key={k}>{s.name}{!s.tapes.length?' · фото':''}</option>)}</select>
 <button disabled={count<2} onClick={()=>step(-1)} aria-label="Предыдущий выпуск"><ChevronLeft/></button>
 <small>{count?i+1+'/'+count:'—'}</small>
 <button disabled={count<2} onClick={()=>step(1)} aria-label="Следующий выпуск"><ChevronRight/></button>
 </div>
 <div className="tvInfo">
 {tape?<><button disabled={!!close&&!!src} onClick={()=>watch({name,index:i})}>{tape.title}</button><a href={tape.url} target="_blank" rel="noreferrer">{src?'YouTube':'Открыть'} <ExternalLink/></a></>:<small>Записей пока нет · {shots.length?'Скриншоты':'Обложка'}</small>}
 </div>
 </div>
 return close?<dialog className="cinema" ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>{box}</dialog>:box
}
