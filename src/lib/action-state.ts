export type FormActionState={
 ok:boolean;
 fieldErrors:Record<string,string>;
 message?:string;
};
export const INITIAL_FORM_ACTION_STATE:FormActionState={ok:false,fieldErrors:{}};
