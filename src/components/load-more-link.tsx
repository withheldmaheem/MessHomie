import Link from "next/link";

export function LoadMoreLink({href,label="Load older"}:{href:string;label?:string}){
 return <Link className="load-older" href={href} rel="next">{label}</Link>;
}
