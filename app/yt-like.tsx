"use client"
import {useEffect,useState} from "react"
import {Heart} from "lucide-react"
import {tapeId} from "./recordings"
type GoogleHost=Window&{google?:{accounts:{oauth2:{initTokenClient:(opts:{client_id:string,scope:string,callback:(x:{access_token?:string})=>void,error_callback:()=>void})=>{requestAccessToken:()=>void}}}}}
let client:Promise<string>|undefined
function load(){
 return client??=fetch("/api/youtube-client").then(r=>r.json() as Promise<{id:string}>).then(({id})=>!id?"":new Promise<string>(resolve=>{
  const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;s.onerror=()=>resolve("");s.onload=()=>resolve(id);document.head.appendChild(s)
 })).catch(()=>"")
}
let token=""
const ratings=new Set<string>()
export function Like({url}:{url:string}){
 const id=tapeId(url)
 const [google,enable]=useState(""),[pending,set]=useState(false),[,refresh]=useState(0)
 useEffect(()=>{void load().then(enable);const sync=()=>refresh(n=>n+1);window.addEventListener("bee-like",sync);return ()=>window.removeEventListener("bee-like",sync)},[])
 if(!id)return <span/>
 if(!google)return <a className="saveTape" href={url} target="_blank" rel="noreferrer" title="Перейти на YouTube и поставить лайк" aria-label="Поставить лайк на YouTube в новой вкладке"><Heart/></a>
 const liked=ratings.has(id)
 async function submit(){
  try{
   const q=new URLSearchParams({id:id!,rating:liked?"none":"like"})
   const res=await fetch("https://www.googleapis.com/youtube/v3/videos/rate?"+q,{method:"POST",headers:{Authorization:"Bearer "+token}})
   if(!res.ok)throw Error()
   if(liked)ratings.delete(id!);else ratings.add(id!)
   window.dispatchEvent(new Event("bee-like"))
  }catch{token="";enable("");alert("Не удалось изменить оценку. Нажми сердечко ещё раз для перехода на YouTube.")}
  finally{set(false)}
 }
 function rate(){
  set(true)
  if(token){void submit();return}
  const oauth=(window as GoogleHost).google?.accounts.oauth2
  if(!oauth){set(false);enable("");return}
  oauth.initTokenClient({client_id:google,scope:"https://www.googleapis.com/auth/youtube.force-ssl",callback:r=>{if(!r.access_token){set(false);return}token=r.access_token;void submit()},error_callback:()=>set(false)}).requestAccessToken()
 }
 const label=liked?"Убрать лайк на YouTube":"Поставить лайк на YouTube"
 return <button disabled={pending} className="saveTape" aria-pressed={liked} aria-label={label} title={label} onClick={rate}><Heart fill={liked?"currentColor":"none"}/></button>
}
