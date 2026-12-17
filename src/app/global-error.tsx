"use client";

export default function GlobalError({reset}:{error:Error&{digest?:string};reset:()=>void}){
 return <html lang="en"><body><main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,fontFamily:"sans-serif"}}>
  <section role="alert" style={{maxWidth:480}}><h1>Something went wrong</h1><p>MessHomie could not render this page. Please try again.</p><button type="button" onClick={()=>reset()}>Try again</button></section>
 </main></body></html>;
}
