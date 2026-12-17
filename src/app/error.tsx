"use client";

export default function AppError({reset}:{error:Error&{digest?:string};reset:()=>void}){
 return <main className="auth-page"><section className="auth-card" role="alert">
  <span className="eyebrow">MESSHOMIE · ERROR</span><h1>Something went wrong</h1>
  <p className="muted">The page could not be loaded. Your saved records have not been changed by this display error.</p>
  <button className="primary-button" type="button" onClick={()=>reset()}>Try again</button>
 </section></main>;
}
