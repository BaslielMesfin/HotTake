import {useApp} from './app-context';
import {Icon} from './icons';

export default function PageBack({onBack,label='Back'}:{onBack?:()=>void;label?:string}){
 const {goBack}=useApp();
 return <button type="button" className="circle page-back" aria-label={label} onClick={onBack??goBack}><Icon name="back"/></button>;
}
