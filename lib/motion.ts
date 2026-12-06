export const reducedMotion=()=>typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
export function motion(el:Element|null|undefined,frames:Keyframe[],options:KeyframeAnimationOptions={}){if(!el||el.closest('.loading-shell,.content-updating,.busy-line')||reducedMotion()||!('animate'in el))return;return el.animate(frames,{duration:480,easing:'cubic-bezier(.22,1,.36,1)',...options})}
export function pop(el:Element|null|undefined){motion(el,[{transform:'scale(.94)'},{transform:'scale(1.035)',offset:.65},{transform:'scale(1)'}],{duration:420})}
