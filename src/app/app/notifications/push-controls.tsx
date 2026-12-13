"use client";
import { useEffect,useState } from "react";
import { removePushSubscription,savePushSubscription,sendTestPush } from "./actions";
function decodeKey(value:string){
 const padding="=".repeat((4-value.length%4)%4);
 const base64=(value+padding).replace(/-/g,"+").replace(/_/g,"/");
 const raw=window.atob(base64);
 const output=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)output[i]=raw.charCodeAt(i);
 return output;
}
export function PushControls({publicKey}:{publicKey:string}){
 const [state,setState]=useState<"checking"|"enabled"|"disabled"|"unsupported"|"denied"|"error">("checking");
 const [busy,setBusy]=useState(false);
 const [testMessage,setTestMessage]=useState("");
 useEffect(()=>{
  let alive=true;
  (async()=>{
   if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){if(alive)setState("unsupported");return;}
   try{const registration=await navigator.serviceWorker.ready;const subscription=await registration.pushManager.getSubscription();if(alive)setState(subscription?"enabled":Notification.permission==="denied"?"denied":"disabled");}
   catch{if(alive)setState("error");}
  })();
  return()=>{alive=false;};
 },[]);
 async function enable(){
  if(!publicKey){setState("error");return;}
  setBusy(true);
  try{
   const permission=await Notification.requestPermission();
   if(permission!=="granted"){setState(permission==="denied"?"denied":"disabled");return;}
   const registration=await navigator.serviceWorker.ready;
   const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(publicKey) as BufferSource});
   const json=subscription.toJSON();
   if(!json.endpoint||!json.keys?.p256dh||!json.keys?.auth)throw new Error("Incomplete subscription");
   const result=await savePushSubscription({endpoint:json.endpoint,p256dh:json.keys.p256dh,auth_secret:json.keys.auth,expiration_time:json.expirationTime,user_agent:navigator.userAgent});
   if(!result.ok)throw new Error(result.error);
   setState("enabled");
  }catch{setState("error");}
  finally{setBusy(false);}
 }
 async function testPush(){
  setBusy(true);setTestMessage("");
  try{const result=await sendTestPush();setTestMessage(result.message);}
  catch{setTestMessage("Test push could not be sent.");}
  finally{setBusy(false);}
 }
 async function disable(){
  setBusy(true);
  try{
   const registration=await navigator.serviceWorker.ready;
   const subscription=await registration.pushManager.getSubscription();
   if(subscription){
    const result=await removePushSubscription(subscription.endpoint);
    if(!result.ok)throw new Error("Server subscription could not be removed");
    const unsubscribed=await subscription.unsubscribe();
    if(!unsubscribed)throw new Error("Browser subscription could not be removed");
   }
   setState("disabled");
  }catch{setState("error");}
  finally{setBusy(false);}
 }
 return <section className="content-panel">
  <div className="panel-heading"><div><h2>Browser push notifications</h2><p>Enable alerts on this device. Financial data and Wi-Fi secrets are never cached in the service worker.</p></div><span className="status-chip">{state}</span></div>
  {!publicKey&&<p className="notice-error">VAPID public key is not configured. Add NEXT_PUBLIC_VAPID_PUBLIC_KEY before enabling push.</p>}
  {state==="unsupported"&&<p className="muted">This browser does not support Web Push.</p>}
  {state==="denied"&&<p className="muted">Notification permission is blocked in browser settings.</p>}
  {state==="error"&&<p className="notice-error" role="alert">Push setup failed. Check the VAPID key, browser permission and subscription access.</p>}
  {state==="enabled"?<><button className="secondary-button" type="button" onClick={()=>void disable()} disabled={busy}>{busy?"Updating…":"Disable on this device"}</button><button className="primary-button" type="button" onClick={()=>void testPush()} disabled={busy}>{busy?"Sending…":"Send test push"}</button></>:<button className="primary-button" type="button" onClick={()=>void enable()} disabled={busy||state==="unsupported"||state==="denied"||!publicKey}>{busy?"Enabling…":"Enable push notifications"}</button>}
  {testMessage&&<p role="status" className="muted">{testMessage}</p>}
 </section>;
}
