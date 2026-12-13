export type ReceiptFields = { merchant: string; amount: string; date: string | null };

function validIsoDate(value:string){
 const [year,month,day]=value.split("-").map(Number);
 const date=new Date(Date.UTC(year,month-1,day));
 return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day;
}
export function normalizeReceiptDigits(value:string){
 return value.replace(/[০-৯]/g,digit=>String("০১২৩৪৫৬৭৮৯".indexOf(digit)));
}
export function extractReceiptFields(rawText:string):ReceiptFields{
 const normalized=normalizeReceiptDigits(rawText);
 const amountMatch=normalized.match(/(?:grand\s+total|net\s+payable|total|amount|মোট|সর্বমোট)[^0-9]{0,24}([0-9,]+(?:\.[0-9]{1,2})?)/i);
 const amount=amountMatch?.[1].replace(/,/g,"")??"";
 const isoDate=normalized.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
 const dayFirst=normalized.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
 const candidate=isoDate
  ?isoDate[1]+"-"+isoDate[2].padStart(2,"0")+"-"+isoDate[3].padStart(2,"0")
  :dayFirst?dayFirst[3]+"-"+dayFirst[2].padStart(2,"0")+"-"+dayFirst[1].padStart(2,"0"):null;
 const date=candidate&&validIsoDate(candidate)?candidate:null;
 const merchant=rawText.split("\n").map(line=>line.trim()).find(line=>line.length>1)??"";
 return {merchant:merchant.slice(0,120),amount,date};
}
