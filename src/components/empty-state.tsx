import Link from "next/link";

export function EmptyState({title,description,actionHref,actionLabel,icon="✦"}:{title:string;description:string;actionHref?:string;actionLabel?:string;icon?:string}){
 return <div className="empty-state">
  <span className="empty-state-icon" aria-hidden="true">{icon}</span>
  <h3>{title}</h3>
  <p>{description}</p>
  {actionHref&&actionLabel&&<Link href={actionHref}>{actionLabel}</Link>}
 </div>;
}
