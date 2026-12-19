import Svg,{Circle,Path,Rect} from 'react-native-svg';

export type NavIconName=
 |'home'
 |'users'
 |'calendar'
 |'account'
 |'bus'
 |'bell'
 |'gauge'
 |'records'
 |'sun'
 |'moon'
 |'location'
 |'power';

// iOS SF Symbols-inspired solid / duotone vector glyphs
export function NavIcon({name,color,size=21}:{name:NavIconName;color:string;size?:number}){
 return <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
  {name==='bus'?<Path fill={color} d="M6 3C4.34 3 3 4.34 3 6v9.5c0 .83.67 1.5 1.5 1.5H5v1.5a1.5 1.5 0 0 0 3 0V17h8v1.5a1.5 1.5 0 0 0 3 0V17h.5c.83 0 1.5-.67 1.5-1.5V6c0-1.66-1.34-3-3-3H6Zm-.8 3c0-.44.36-.8.8-.8h12c.44 0 .8.36.8.8v4.5H5.2V6ZM7 14.5a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Z"/>:null}
  {name==='gauge'?<Path fill={color} d="M12 3a10 10 0 0 0-8.94 14.47 1.5 1.5 0 0 0 1.34.83h15.2a1.5 1.5 0 0 0 1.34-.83A10 10 0 0 0 12 3Zm4.45 5.55a1 1 0 0 1 0 1.41l-3.2 3.2a2 2 0 1 1-1.41-1.41l3.2-3.2a1 1 0 0 1 1.41 0Z"/>:null}
  {name==='account'?<Path fill={color} d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 4a3 3 0 1 1-3 3 3 3 0 0 1 3-3Zm0 13.5a7.5 7.5 0 0 1-5.6-2.51c.38-1.92 2.98-3 5.6-3s5.22 1.08 5.6 3A7.5 7.5 0 0 1 12 19.5Z"/>:null}
  {name==='location'?<Path fill={color} d="M12 2.5a1 1 0 0 1 .91.59l7.5 16.5a1 1 0 0 1-1.36 1.3L12 17.2l-7.05 3.69a1 1 0 0 1-1.36-1.3l7.5-16.5A1 1 0 0 1 12 2.5Z"/>:null}
  {name==='power'?<><Path stroke={color} strokeWidth={2.4} strokeLinecap="round" fill="none" d="M12 2.5v8.5"/><Path stroke={color} strokeWidth={2.4} strokeLinecap="round" fill="none" d="M18.36 6.64a9 9 0 1 1-12.73 0"/></>:null}
  {name==='sun'?<><Circle cx="12" cy="12" r="4.8" fill={color}/><Path fill={color} d="M12 1.5a1 1 0 0 1 1 1V4a1 1 0 0 1-2 0V2.5a1 1 0 0 1 1-1Zm0 17.5a1 1 0 0 1 1 1v1.5a1 1 0 0 1-2 0V20a1 1 0 0 1 1-1ZM4.22 4.22a1 1 0 0 1 1.42 0l1.06 1.06a1 1 0 0 1-1.42 1.42L4.22 5.64a1 1 0 0 1 0-1.42Zm13.08 13.08a1 1 0 0 1 1.42 0l1.06 1.06a1 1 0 0 1-1.42 1.42l-1.06-1.06a1 1 0 0 1 0-1.42ZM1.5 12a1 1 0 0 1 1-1H4a1 1 0 0 1 0 2H2.5a1 1 0 0 1-1-1Zm17.5 0a1 1 0 0 1 1-1h1.5a1 1 0 0 1 0 2H20a1 1 0 0 1-1-1ZM5.28 17.3a1 1 0 0 1 1.42 1.42l-1.06 1.06a1 1 0 0 1-1.42-1.42l1.06-1.06Zm13.08-13.08a1 1 0 0 1 1.42 1.42l-1.06 1.06a1 1 0 0 1-1.42-1.42l1.06-1.06Z"/></>:null}
  {name==='moon'?<Path fill={color} d="M12.3 2.5a9.5 9.5 0 1 0 9.2 11.9 1 1 0 0 0-1.35-1.15A7.2 7.2 0 0 1 10.75 3.85 1 1 0 0 0 12.3 2.5Z"/>:null}
  {name==='bell'?<Path fill={color} d="M12 2.5a6.5 6.5 0 0 0-6.5 6.5v3.7c0 .8-.32 1.56-.88 2.12l-.92.93A1 1 0 0 0 4.4 17.5h15.2a1 1 0 0 0 .7-1.75l-.92-.93a3 3 0 0 1-.88-2.12V9A6.5 6.5 0 0 0 12 2.5Zm-2.5 16.5a2.5 2.5 0 0 0 5 0h-5Z"/>:null}
  {name==='home'?<Path fill={color} d="M11.37 2.74a1 1 0 0 1 1.26 0l8 6.5A1 1 0 0 1 21 10v10a1.5 1.5 0 0 1-1.5 1.5h-4a1 1 0 0 1-1-1v-5.5h-5v5.5a1 1 0 0 1-1 1h-4A1.5 1.5 0 0 1 3 20V10a1 1 0 0 1 .37-.76l8-6.5Z"/>:null}
  {name==='users'?<Path fill={color} d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-3.87 0-7 2.02-7 4.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 16 19v-1.5C16 15.02 12.87 13 9 13Zm7.5-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm1 2c-.43 0-.84.04-1.23.11 1.07.98 1.73 2.27 1.73 3.89v1.5h3a1.5 1.5 0 0 0 1.5-1.5v-1c0-1.93-2.24-3-5-3Z"/>:null}
  {name==='calendar'?<><Rect x="3" y="4.5" width="18" height="16.5" rx="3" fill={color}/><Path fill="#0B1120" opacity="0.25" d="M3 9.5h18v1.5H3z"/><Path stroke={color} strokeWidth={2.2} strokeLinecap="round" d="M8 2.5v3M16 2.5v3"/></>:null}
  {name==='records'?<Path fill={color} d="M6.5 2.5A2.5 2.5 0 0 0 4 5v14a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 19V8.5L14 2.5H6.5ZM8 10.5h8v1.6H8v-1.6Zm0 4h8v1.6H8v-1.6Zm0 4h5v1.6H8v-1.6Z"/>:null}
 </Svg>;
}
