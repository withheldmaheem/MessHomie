"use client";
import ExcelJS from "exceljs";

type AuditRow={date:string;type:string;description:string;category:string;amount_paisa:string};
function csvCell(value:string,allowNumericNegative=false){
 const dangerous=/^[\\s]*[=+@]/.test(value)||(!allowNumericNegative&&/^[\\s]*-/.test(value));
 const safe=dangerous?"'"+value:value;
 return '"'+safe.replace(/"/g,'""')+'"';
}
function download(name:string,content:BlobPart,type:string){
 const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement("a");
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function ReportExport({rows}:{rows:AuditRow[]}){
 function exportCsv(){
  const headers=["Date","Type","Description","Category","Amount (paisa)"];
  const lines=[headers,...rows.map(r=>[r.date,r.type,r.description,r.category,r.amount_paisa])].map(row=>row.map((value,index)=>csvCell(value,index===4&&/^-?\\d+$/.test(value))).join(","));
  download("messhub-personal-audit.csv","\uFEFF"+lines.join("\r\n"),"text/csv;charset=utf-8");
 }
 async function exportExcel(){
  const workbook=new ExcelJS.Workbook();
  workbook.creator="MessHub";workbook.created=new Date();workbook.subject="Personal audit statement";
  const sheet=workbook.addWorksheet("Personal Audit",{views:[{state:"frozen",ySplit:1}]});
  sheet.columns=[
   {header:"Date",key:"date",width:16},
   {header:"Type",key:"type",width:18},
   {header:"Description",key:"description",width:42},
   {header:"Category",key:"category",width:22},
   {header:"Amount (paisa)",key:"amount_paisa",width:20},
  ];
  for(const row of rows)sheet.addRow({...row,amount_paisa:String(row.amount_paisa)});
  sheet.autoFilter={from:"A1",to:"E"+Math.max(1,rows.length+1)};
  sheet.getRow(1).font={bold:true};
  const buffer=await workbook.xlsx.writeBuffer();
  download("messhub-personal-audit.xlsx",new Uint8Array(buffer),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
 }
 return <div className="report-export-actions" aria-label="Export personal audit statement">
  <button type="button" className="secondary-button" onClick={exportCsv}>Export CSV</button>
  <button type="button" className="secondary-button" onClick={()=>void exportExcel()}>Export XLSX</button>
  <button type="button" className="primary-button" onClick={()=>window.print()}>Print / Save as PDF</button>
 </div>;
}
