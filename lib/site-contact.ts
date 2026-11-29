import defaults from '@/config/public-contact.json';
function email(value:string){return /^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(value)?value:''}
export const siteContact={operatorName:process.env.HOTTAKES_OPERATOR_NAME||defaults.operatorName,supportEmail:email(process.env.HOTTAKES_SUPPORT_EMAIL||defaults.supportEmail),privacyEmail:email(process.env.HOTTAKES_PRIVACY_EMAIL||defaults.privacyEmail)};
