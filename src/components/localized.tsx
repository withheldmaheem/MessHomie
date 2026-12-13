import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { cookies } from "next/headers";

const bn: Record<string,string> = {
 "Overview":"সারসংক্ষেপ","Meals":"মিল","Bazar":"বাজার","Finance":"হিসাব","Community feed":"কমিউনিটি ফিড",
 "Notices":"নোটিশ","Polls":"ভোট","Messages":"বার্তা","Utilities":"ইউটিলিটি","Events":"ইভেন্ট",
 "Members":"সদস্য","Documents":"ডকুমেন্ট","Maintenance":"রক্ষণাবেক্ষণ","Budget planner":"বাজেট পরিকল্পনা",
 "Bill reminders":"বিল রিমাইন্ডার","Leave calendar":"ছুটির ক্যালেন্ডার","Disputes":"বিরোধ ও আপত্তি",
 "Notifications":"নোটিফিকেশন","Manager dashboard":"ম্যানেজার ড্যাশবোর্ড","Manager nominations":"ম্যানেজার মনোনয়ন",
 "Invitations & members":"আমন্ত্রণ ও সদস্য","Receipt OCR":"রসিদ OCR","Reports & audit":"রিপোর্ট ও অডিট",
 "Manager handover":"ম্যানেজার হ্যান্ডওভার","Owner control":"ওনার কন্ট্রোল",
 "WORKSPACE":"কর্মক্ষেত্র","MESSHUB WORKSPACE":"মেসহাব কর্মক্ষেত্র","Manage your shared living, simply.":"আপনার মেসের ব্যবস্থাপনা, সহজভাবে।",
 "My account":"আমার অ্যাকাউন্ট","Mess member":"মেসের সদস্য","Sign out":"সাইন আউট","Skip to content":"মূল কনটেন্টে যান",
 "Pattern-ready meal planning with database-enforced cutoffs and correction approval.":"নির্ধারিত সময়সীমা ও সংশোধন অনুমোদনসহ মিল পরিকল্পনা।",
 "Meal patterns":"মিলের প্যাটার্ন","Apply pattern for date":"যে তারিখে প্যাটার্ন প্রয়োগ করবেন","Apply my meal pattern":"আমার মিল প্যাটার্ন প্রয়োগ করুন",
 "Mess-wide defaults and cutoff":"মেসের ডিফল্ট ও সময়সীমা","Default breakfast ON":"সকালের নাশতা ডিফল্ট চালু","Default lunch ON":"দুপুরের খাবার ডিফল্ট চালু",
 "Default dinner ON":"রাতের খাবার ডিফল্ট চালু","Breakfast starts":"নাশতার সময়","Lunch starts":"দুপুরের খাবারের সময়","Dinner starts":"রাতের খাবারের সময়",
 "Save meal settings":"মিল সেটিংস সংরক্ষণ করুন","Create meal pattern":"মিল প্যাটার্ন তৈরি করুন","Pattern name":"প্যাটার্নের নাম",
 "Create pattern":"প্যাটার্ন তৈরি করুন","Assign pattern":"প্যাটার্ন বরাদ্দ করুন","Apply pattern":"প্যাটার্ন প্রয়োগ করুন",
 "Guest meal":"অতিথির মিল","Guest name":"অতিথির নাম","Guest count":"অতিথির সংখ্যা","Meal date":"মিলের তারিখ",
 "Request correction":"সংশোধনের অনুরোধ","Reason":"কারণ","Review correction":"সংশোধন পর্যালোচনা",
 "Bazar":"বাজার","Create shopping list":"বাজারের তালিকা তৈরি করুন","List title":"তালিকার শিরোনাম","Needed on":"প্রয়োজনের তারিখ",
 "Create list":"তালিকা তৈরি করুন","Assign to":"যাকে বরাদ্দ করবেন","Save assignment":"বরাদ্দ সংরক্ষণ করুন",
 "Actual cost (৳)":"প্রকৃত খরচ (৳)","Mark purchased":"কেনা হয়েছে চিহ্নিত করুন","Add item":"আইটেম যোগ করুন",
 "Upload receipt":"রসিদ আপলোড করুন","Submit expense for approval":"অনুমোদনের জন্য খরচ জমা দিন","Pay from account":"যে অ্যাকাউন্ট থেকে পরিশোধ হবে",
 "Expense category":"খরচের ধরন","Purchase date":"কেনার তারিখ","Split policy":"খরচ ভাগের নিয়ম","Equal":"সমান ভাগ","Meal weighted":"মিলের অনুপাতে",
 "Finance":"হিসাব","Manage accounts":"অ্যাকাউন্ট পরিচালনা","Account name":"অ্যাকাউন্টের নাম","Type":"ধরন","Fund type":"তহবিলের ধরন",
 "Add account":"অ্যাকাউন্ট যোগ করুন","Submit expense":"খরচ জমা দিন","Submit deposit":"জমা জমা দিন","Amount (৳)":"পরিমাণ (৳)",
 "Description":"বিবরণ","Date":"তারিখ","Approve":"অনুমোদন","Reject":"প্রত্যাখ্যান","Freeze month":"মাস ফ্রিজ করুন",
 "Reopen month":"মাস পুনরায় খুলুন","Generate settlement":"সেটেলমেন্ট তৈরি করুন","Record payment":"পেমেন্ট রেকর্ড করুন",
 "Personal net position":"ব্যক্তিগত নিট অবস্থান","Personal audit statement":"ব্যক্তিগত হিসাব বিবরণী",
 "Reports & personal audit":"রিপোর্ট ও ব্যক্তিগত অডিট","Export CSV":"CSV ডাউনলোড","Export XLSX":"Excel ডাউনলোড",
 "Print / Save as PDF":"প্রিন্ট / PDF হিসেবে সংরক্ষণ","No approved financial records are available for your account yet.":"আপনার অ্যাকাউন্টে এখনো অনুমোদিত আর্থিক রেকর্ড নেই।",
 "Receipt OCR":"রসিদ OCR","Scan a receipt":"রসিদ স্ক্যান করুন","Merchant / shop":"দোকান / বিক্রেতা","Detected amount (৳)":"শনাক্ত করা পরিমাণ (৳)",
 "Purchase date":"কেনার তারিখ","OCR text — edit if needed":"OCR টেক্সট — প্রয়োজন হলে সম্পাদনা করুন","Save as review draft":"পর্যালোচনার খসড়া হিসেবে সংরক্ষণ করুন",
 "Confirm and submit expense":"নিশ্চিত করে খরচ জমা দিন","Your receipt drafts":"আপনার রসিদের খসড়া","Open private receipt image":"ব্যক্তিগত রসিদ দেখুন",
 "Browser push notifications":"ব্রাউজার পুশ নোটিফিকেশন","Enable push notifications":"পুশ নোটিফিকেশন চালু করুন",
 "Disable on this device":"এই ডিভাইসে বন্ধ করুন","Send test push":"পরীক্ষামূলক নোটিফিকেশন পাঠান",
 "Activity and reminders":"কার্যক্রম ও অনুস্মারক","No messages yet. Start the conversation.":"এখনো কোনো বার্তা নেই। কথোপকথন শুরু করুন।",
 "Write a message…":"বার্তা লিখুন…","Send":"পাঠান","Attach":"সংযুক্ত করুন","Open attachment":"সংযুক্তি খুলুন",
 "Manage message":"বার্তা পরিচালনা","Save edit":"সম্পাদনা সংরক্ষণ","Delete message":"বার্তা মুছুন",
 "Publish notice":"নোটিশ প্রকাশ","Acknowledge":"প্রাপ্তি নিশ্চিত করুন","Seen by":"যাঁরা দেখেছেন",
 "Create event":"ইভেন্ট তৈরি করুন","Going":"যাব","Maybe":"সম্ভবত যাব","Not going":"যাব না",
 "Submit leave request":"ছুটির অনুরোধ জমা দিন","Review request":"অনুরোধ পর্যালোচনা","Create maintenance ticket":"রক্ষণাবেক্ষণ অনুরোধ তৈরি করুন",
 "Save budget":"বাজেট সংরক্ষণ","Create reminder":"রিমাইন্ডার তৈরি","Open dispute":"আপত্তি জমা দিন","Resolve dispute":"আপত্তি নিষ্পত্তি করুন",
 "Upload document":"ডকুমেন্ট আপলোড","Visibility":"দৃশ্যমানতা","All members":"সব সদস্য","Managers":"ম্যানেজার",
 "Invite member":"সদস্যকে আমন্ত্রণ","Create invitation":"আমন্ত্রণ তৈরি","Revoke invitation":"আমন্ত্রণ বাতিল",
 "Offboard member":"সদস্যকে বিদায়/নিষ্ক্রিয় করুন","Nominate manager":"ম্যানেজার মনোনয়ন দিন","Cast advisory vote":"পরামর্শমূলক ভোট দিন",
 "Appoint manager":"ম্যানেজার নিয়োগ","Create handover":"হ্যান্ডওভার তৈরি","Accept handover":"হ্যান্ডওভার গ্রহণ",
 "Save":"সংরক্ষণ","Cancel":"বাতিল","Search":"খুঁজুন","Loading…":"লোড হচ্ছে…","No records yet.":"এখনো কোনো রেকর্ড নেই।",
 "No shopping lists yet.":"এখনো কোনো বাজারের তালিকা নেই।","No receipt drafts yet.":"এখনো কোনো রসিদের খসড়া নেই।",
 "This browser does not support Web Push.":"এই ব্রাউজারে Web Push সমর্থিত নয়।",
 "Notification permission is blocked in browser settings.":"ব্রাউজারের সেটিংসে নোটিফিকেশন অনুমতি বন্ধ রয়েছে।",
 "Offline — your text draft is saved on this device. It will not send until you reconnect.":"অফলাইন — বার্তার খসড়া এই ডিভাইসে সংরক্ষিত হয়েছে। ইন্টারনেট ফিরলে পাঠাতে পারবেন।"
};

function translate(value:string){
 const trimmed=value.trim();
 const translated=bn[trimmed];
 if(!translated)return value;
 const leading=value.match(/^\s*/)?.[0]??"";
 const trailing=value.match(/\s*$/)?.[0]??"";
 return leading+translated+trailing;
}
function localize(node:ReactNode):ReactNode{
 if(typeof node==="string")return translate(node);
 if(typeof node==="number"||node===null||node===undefined||typeof node==="boolean")return node;
 if(Array.isArray(node))return node.map((child,index)=><span key={index}>{localize(child)}</span>);
 if(!isValidElement(node))return node;
 const element=node as ReactElement<Record<string,unknown>>;
 const props:Record<string,unknown>={...element.props};
 if("children" in props)props.children=localize(props.children as ReactNode);
 for(const key of ["placeholder","aria-label","title","alt"]){
  if(typeof props[key]==="string")props[key]=translate(props[key] as string);
 }
 return cloneElement(element,props);
}
export async function Localized({children}:{children:ReactNode}){
 const store=await cookies();
 const locale=store.get("messhub-locale")?.value==="bn"?"bn":"en";
 return <>{locale==="bn"?localize(children):children}</>;
}
