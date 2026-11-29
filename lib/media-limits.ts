// This public setting must be identical at build time and runtime.
const configured=Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB||5);
export const MAX_UPLOAD_MB=Number.isFinite(configured)&&configured>=1&&configured<=5?configured:5;
export const MAX_UPLOAD_BYTES=Math.floor(MAX_UPLOAD_MB*1024*1024);
