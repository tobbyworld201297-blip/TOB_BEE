import library from "../../tapes.json";
import type { Broadcast } from "../../recordings";
export const dynamic="force-dynamic";
const id="UC3qFab4GFSiG45_UP8_RRFQ";
let cache:Broadcast[]=[];
let updated=0, retryAt=0;
let job:Promise<void>|undefined;
async function api(path:string,params:Record<string,string>,key:string){
 const url=new URL("https://www.googleapis.com/youtube/v3/"+path);
 url.search=new URLSearchParams(params).toString();
 const res=await fetch(url,{headers:{"X-Goog-Api-Key":key},signal:AbortSignal.timeout(8000),cache:"no-store"});
 if(!res.ok)throw Error("YouTube unavailable");
 const {items}=await res.json() as {items:unknown};
 if(!Array.isArray(items))throw Error("No items");
 return items;
}
async function refresh(key:string){
 try{
 const [channel]=await api("channels",{part:"contentDetails",id},key);
 const playlistId=channel.contentDetails.relatedPlaylists.uploads;
 const uploads=await api("playlistItems",{part:"contentDetails",playlistId,maxResults:"50"},key);
 const ids=uploads.map(x=>x.contentDetails.videoId).filter(x=>/^[\w-]{11}$/.test(x));
 const catalog=[...new Set([...ids,...Object.values(library).flat().map(([video])=>video)])];
 const items=[];
 for(let i=0;i<catalog.length;i+=50){
   items.push(...await api("videos",{part:"snippet,status,liveStreamingDetails",id:catalog.slice(i,i+50).join(",")},key));
 }
 const feed:Broadcast[]=items.filter(x=>x.snippet?.channelId===id&&x.status?.privacyStatus==="public"&&x.liveStreamingDetails?.actualEndTime&&typeof x.snippet.title==="string"&&catalog.includes(x.id))
 .map(x=>({id:x.id,title:x.snippet.title,ended:x.liveStreamingDetails.actualEndTime,started:x.liveStreamingDetails.actualStartTime,minutes:Math.round((Date.parse(x.liveStreamingDetails.actualEndTime)-Date.parse(x.liveStreamingDetails.actualStartTime))/60000)||undefined,external:x.status.embeddable===false}));
 cache=feed.sort((a,b)=>b.ended.localeCompare(a.ended));updated=Date.now();retryAt=updated+1800000;
 }catch{retryAt=Date.now()+300000}
}
export async function GET(){
 const key=process.env.YOUTUBE_API_KEY?.trim();
 if(key&&Date.now()>=retryAt){
   job??=refresh(key).finally(()=>{job=undefined});
   await job;
 }
 return Response.json({items:key?cache:[],updated,status:!key?"manual":retryAt-updated===1800000?"ok":"offline"},{headers:{"Cache-Control":"no-store"}});
}
