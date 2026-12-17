"use client";
import { csvCell } from "@/lib/csv";

type AuditRow={date:string;type:string;description:string;category:string;amount_paisa:string};
function download(name:string,content:BlobPart,type:string){
 const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement("a");
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function xml(value:unknown){
 return String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
export function ReportExport({rows}:{rows:AuditRow[]}){\n const hasRows=rows.length>0;
 function exportCsv(){
  const headers=["Date","Type","Description","Category","Amount (paisa)"];
  const lines=[headers,...rows.map(r=>[r.date,r.type,r.description,r.category,r.amount_paisa])].map(row=>row.map((value,index)=>csvCell(value,index!==4)).join(","));
  download("messhomie-personal-audit.csv","\uFEFF"+lines.join("\r\n"),"text/csv;charset=utf-8");
 }
 function exportExcel(){
  // SpreadsheetML 2003 is a standards-based Excel-readable workbook format.
  // This avoids shipping a ZIP parser/archive dependency for a simple tabular export.
  const headers=["Date","Type","Description","Category","Amount (paisa)"];
  const rowXml=(cells:unknown[],header=false)=>`<Row>${cells.map((value,index)=>{
   const numeric=!header&&index===4&&/^-?\d+$/.test(String(value??""));
   return `<Cell><Data ss:Type="${numeric?"Number":"String"}">${xml(value)}</Data></Cell>`;
  }).join("")}</Row>`;
  const workbook=`<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office"><Subject>Personal audit statement</Subject><Author>MessHomie</Author></DocumentProperties>
 <Styles><Style ss:ID="Header"><Font ss:Bold="1"/></Style></Styles>
 <Worksheet ss:Name="Personal Audit"><Table>
  <Column ss:Width="85"/><Column ss:Width="95"/><Column ss:Width="240"/><Column ss:Width="130"/><Column ss:Width="115"/>
  <Row ss:StyleID="Header">${headers.map(value=>`<Cell><Data ss:Type="String">${xml(value)}</Data></Cell>`).join("")}</Row>
  ${rows.map(row=>rowXml([row.date,row.type,row.description,row.category,row.amount_paisa])).join("\n")}
 </Table><WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><FreezePanes/><FrozenNoSplit/><SplitHorizontal>1</SplitHorizontal><TopRowBottomPane>1</TopRowBottomPane></WorksheetOptions></Worksheet>
</Workbook>`;
  download("messhomie-personal-audit.xls",workbook,"application/vnd.ms-excel;charset=utf-8");
 }
 return <div className="report-export-actions" aria-label="Export personal audit statement">\n  {!hasRows&&<p className="empty-copy" role="status">No approved records to export yet.</p>}
  <button type="button" className="secondary-button" onClick={exportCsv} disabled={!hasRows}>Export CSV</button>
  <button type="button" className="secondary-button" onClick={exportExcel} disabled={!hasRows}>Export Excel</button>
  <button type="button" className="primary-button" onClick={()=>window.print()} disabled={!hasRows}>Print / Save as PDF</button>
 </div>;
}
