"use client";
type AuditRow={date:string;type:string;description:string;category:string;amount_paisa:string};
function csvCell(value:string){return '"'+value.replace(/"/g,'""')+'"';}
function download(name:string,content:string,type:string){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
function xmlCell(value:string,type="String"){const escaped=value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");return '<Cell><Data ss:Type="'+type+'">'+escaped+"</Data></Cell>";}
export function ReportExport({rows}:{rows:AuditRow[]}){
 function exportCsv(){const headers=["Date","Type","Description","Category","Amount (paisa)"];const lines=[headers,...rows.map(r=>[r.date,r.type,r.description,r.category,r.amount_paisa])].map(row=>row.map(csvCell).join(","));download("messhub-personal-audit.csv","\uFEFF"+lines.join("\r\n"),"text/csv;charset=utf-8");}
 function exportExcel(){const headers=["Date","Type","Description","Category","Amount (paisa)"];const table=[headers,...rows.map(r=>[r.date,r.type,r.description,r.category,r.amount_paisa])].map(row=>"<Row>"+row.map(v=>xmlCell(v)).join("")+"</Row>").join("");const xml='<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Personal Audit"><Table>'+table+"</Table></Worksheet></Workbook>";download("messhub-personal-audit.xls",xml,"application/vnd.ms-excel");}
 return <div className="report-export-actions"><button type="button" className="secondary-button" onClick={exportCsv}>Export CSV</button><button type="button" className="secondary-button" onClick={exportExcel}>Export Excel</button><button type="button" className="primary-button" onClick={()=>window.print()}>Print / Save as PDF</button></div>;
}
