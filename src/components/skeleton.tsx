export function PageSkeleton(){
 return <div className="page-stack" aria-label="Loading page" aria-busy="true">
  {Array.from({length:3},(_,index)=><section className="skeleton-panel" key={index}>
   <div className="skeleton skeleton-line short"/>
   <div className="skeleton skeleton-line"/>
   <div className="skeleton skeleton-block"/>
  </section>)}
 </div>;
}
