import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createBazarList,addBazarItem } from "./actions";
export default async function BazarPage({searchParams}:{searchParams:Promise<{saved?:string;error?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();
 const [{data:lists,error},{data:items}]=await Promise.all([
  supabase.from("bazar_lists").select("id,title,status,needed_on,created_at").eq("mess_id",mess.id).order("created_at",{ascending:false}).limit(40),
  supabase.from("bazar_items").select("id,list_id,name,quantity,unit,is_purchased").eq("mess_id",mess.id).order("created_at")
 ]);
 if(error)throw new Error("Unable to load bazar lists");const params=await searchParams;
 return <div className="page-stack"><div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()}</span><h1>Bazar</h1><p className="muted">Coordinate shared shopping and track what still needs to be bought.</p></div><span className="module-icon large">⌑</span></div>
 {params.saved&&<p className="notice-success" role="status">Bazar record saved.</p>}{params.error&&<p className="notice-error" role="alert">Could not save this bazar record.</p>}
 <section className="content-panel"><div className="panel-heading"><div><h2>Create shopping list</h2><p>Start a shared shopping trip.</p></div></div><form action={createBazarList} className="data-form"><label>List title<input name="title" required maxLength={100} placeholder="Weekly groceries"/></label><label>Needed on<input type="date" name="needed_on"/></label><button className="primary-button" type="submit">Create list</button></form></section>
 {lists?.map(list=><section className="content-panel" key={list.id}><div className="panel-heading"><div><h2>{list.title}</h2><p>{list.needed_on||"No date set"} · {list.status}</p></div><span className="status-chip">{list.status}</span></div>
  <div className="bazar-items">{(items??[]).filter(item=>item.list_id===list.id).map(item=><div className="table-row" key={item.id}><b>{item.name}</b><span>{item.quantity} {item.unit}</span><strong>{item.is_purchased?"Bought":"To buy"}</strong></div>)}</div>
  <form action={addBazarItem} className="data-form compact-form"><input type="hidden" name="list_id" value={list.id}/><label>Item<input name="name" required maxLength={100} placeholder="Rice"/></label><label>Quantity<input name="quantity" type="number" min="0.001" step="0.001" defaultValue="1" required/></label><label>Unit<input name="unit" defaultValue="kg" maxLength={20} required/></label><button className="primary-button" type="submit">Add item</button></form>
 </section>)}
 {!lists?.length&&<section className="content-panel"><p className="empty-copy">No shopping lists yet.</p></section>}</div>;
}
