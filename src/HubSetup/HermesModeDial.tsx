"use client";
import {useEffect,useRef,useState,type ReactNode,type RefObject} from "react";
export type MatrixHoverHandlers={onEnter:()=>void;onLeave:()=>void};
export function HermesModeDial({onPreviewMatrix,matrixHover,compact,onInput,onMatrix,onActivate,buttonRef,available,loading,children,controls,matrixOpen}:{onPreviewMatrix?:()=>void;matrixHover?:MatrixHoverHandlers;compact:boolean;onInput:()=>void;onMatrix?:()=>void;onActivate:()=>void;buttonRef?:RefObject<HTMLButtonElement|null>;available:boolean;loading:boolean;children?:ReactNode;controls:string;matrixOpen:boolean}){
 const [touchOpen,setTouchOpen]=useState(false),[suppressed,setSuppressed]=useState(false);
 const intent=useRef<ReturnType<typeof setTimeout>|null>(null);
 const preview=useRef(onPreviewMatrix);preview.current=onPreviewMatrix;
 function cancelIntent(){if(intent.current!==null){clearTimeout(intent.current);intent.current=null;}}
 useEffect(()=>cancelIntent,[]);
 const anchor=useRef<HTMLButtonElement>(null),pointer=useRef(""),input=useRef<HTMLButtonElement>(null),matrix=useRef<HTMLButtonElement>(null);
 return <div className={"zn-hermes-dial"+(touchOpen?" is-open":"")+(suppressed?" is-suppressed":"")} onPointerEnter={()=>{setSuppressed(false);matrixHover?.onEnter();}} onPointerLeave={()=>{setTouchOpen(false);setSuppressed(false);cancelIntent();matrixHover?.onLeave();}} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null)){setTouchOpen(false);setSuppressed(false);matrixHover?.onLeave();}}} onKeyDown={event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();setTouchOpen(false);setSuppressed(true);cancelIntent();matrixHover?.onLeave();anchor.current?.focus();}
  if(onMatrix&&["ArrowUp","ArrowLeft","ArrowDown","ArrowRight"].includes(event.key)){event.preventDefault();setSuppressed(false);setTouchOpen(true);const target=["ArrowUp","ArrowLeft"].includes(event.key)?matrix:input;requestAnimationFrame(()=>target.current?.focus());}
 }}>
  {onMatrix&&<div className="zn-hermes-dial__choices" role="group" aria-label="HUD views">
   <span className="zn-hermes-dial__arc" aria-hidden="true"/>
   <button ref={input} type="button" className="zn-hermes-dial__choice is-quick" onClick={()=>{setTouchOpen(false);setSuppressed(true);onInput();}}>Hermes</button>
   <button ref={matrix} type="button" className="zn-hermes-dial__choice is-chat" aria-label="Open Matrix chat" aria-expanded={matrixOpen}
     onPointerEnter={event=>{if(event.pointerType!=="touch"&&preview.current){cancelIntent();intent.current=setTimeout(()=>{intent.current=null;preview.current?.();},120);}}}
     onPointerLeave={()=>{cancelIntent();matrixHover?.onLeave();}}
     onFocus={()=>preview.current?.()}
     onBlur={()=>{cancelIntent();matrixHover?.onLeave();}}
     onClick={()=>{setTouchOpen(false);setSuppressed(true);onMatrix();}}>Matrix</button>
  </div>}
  <button ref={node=>{anchor.current=node;if(buttonRef)buttonRef.current=node;}} type="button" className={compact?"zn-hermes-hud__orb":"zn-hermes-hud__dot-control"} aria-label={matrixOpen?"Minimize Matrix chat":compact?"Open Hermes message input":"Minimize Hermes input"} aria-expanded={matrixOpen||!compact} aria-controls={matrixOpen?"zenith-matrix-chat":controls} aria-busy={loading} onPointerDown={event=>{pointer.current=event.pointerType;}} onClick={()=>{
   if(onMatrix&&pointer.current==="touch"&&!touchOpen){setSuppressed(false);setTouchOpen(true);return;}
   setTouchOpen(false);onActivate();
  }}>{children}<span aria-hidden="true" className={"zn-hermes-hud__dot"+(available?" is-connected":"")}/></button>
 </div>;
}
