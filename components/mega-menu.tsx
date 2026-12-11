"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, CircleArrowRight } from "lucide-react";
import type { MenuCategory } from "@/lib/site-menu";
import { CategoryIcon } from "./category-icons";

const OPEN_DELAY=120;
const CLOSE_DELAY=220;

const pathOf=(href:string)=>href.split(/[?#]/)[0];
const within=(path:string,base:string)=>path===base||path.startsWith(base+"/");

/** Active nav item: the page itself, the chosen group on /sortiment, or any shelf below one of the group's columns. */
function isCurrent(c:MenuCategory,path:string,group:string|null){
  if(c.href==="/") return path==="/";
  if(c.columns.length===0) return within(path,pathOf(c.href));
  if(path==="/sortiment") return group===c.slug;
  return c.columns.some(col=>within(path,pathOf(col.href))||col.links.some(l=>within(path,pathOf(l.href))));
}

export default function MegaMenu({categories}:{categories:MenuCategory[]}){
  const path=usePathname()??"/";
  const group=useSearchParams().get("gruppe");
  const [state,setState]=useState<{id:string;path:string}|null>(null);
  const openId=state?.path===path?state.id:null;
  const setOpenId=useCallback((id:string|null)=>setState(id===null?null:{id,path}),[path]);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const navRef=useRef<HTMLElement>(null);
  const listRef=useRef<HTMLUListElement>(null);
  const [overflow,setOverflow]=useState({left:false,right:false});
  const panelId=useId();
  const open=categories.find(c=>c.slug===openId&&c.columns.length>0);

  const schedule=useCallback((next:string|null,delay:number)=>{
    if(timer.current) clearTimeout(timer.current);
    timer.current=setTimeout(()=>setOpenId(next),delay);
  },[setOpenId]);
  const cancel=()=>{if(timer.current) clearTimeout(timer.current);};

  useEffect(()=>()=>{if(timer.current) clearTimeout(timer.current);},[]);
  useEffect(()=>{
    const list=listRef.current;
    if(!list) return;
    const measure=()=>setOverflow({left:list.scrollLeft>4,right:list.scrollLeft+list.clientWidth<list.scrollWidth-4});
    measure();
    const ro=new ResizeObserver(measure);
    ro.observe(list);
    list.addEventListener("scroll",measure,{passive:true});
    return()=>{ro.disconnect();list.removeEventListener("scroll",measure);};
  },[]);
  const scrollBar=(dir:1|-1)=>{const list=listRef.current;list?.scrollBy({left:dir*list.clientWidth*.6,behavior:"smooth"});};
  useEffect(()=>{
    if(openId===null) return;
    const onKey=(e:KeyboardEvent)=>{
      if(e.key!=="Escape") return;
      setOpenId(null);
      navRef.current?.querySelector<HTMLAnchorElement>(`[data-cat="${openId}"]`)?.focus();
    };
    const onDown=(e:PointerEvent)=>{if(!navRef.current?.contains(e.target as Node)) setOpenId(null);};
    document.addEventListener("keydown",onKey);
    document.addEventListener("pointerdown",onDown);
    return()=>{document.removeEventListener("keydown",onKey);document.removeEventListener("pointerdown",onDown);};
  },[openId,setOpenId]);

  return <nav ref={navRef} className="catbar mega" aria-label="Kategorier" onPointerLeave={e=>{if(e.pointerType==="mouse") schedule(null,CLOSE_DELAY);}} onPointerEnter={cancel}>
    <div className="catbar-inner" data-left={overflow.left||undefined} data-right={overflow.right||undefined}>
      {overflow.left&&<button type="button" className="mega-scroll mega-scroll-left" aria-label="Bla til forrige kategorier" tabIndex={-1} onClick={()=>scrollBar(-1)}><ChevronLeft size={18} aria-hidden/></button>}
      <ul ref={listRef}>
        {categories.map(c=>{
          const current=isCurrent(c,path,group);
          const hasMenu=c.columns.length>0;
          const expanded=hasMenu&&c.slug===openId;
          return <li key={c.slug} data-expanded={expanded||undefined}
            onPointerEnter={e=>{if(e.pointerType!=="mouse") return; if(hasMenu) schedule(c.slug,openId===null?OPEN_DELAY:0); else schedule(null,0);}}
            onFocusCapture={()=>{if(hasMenu) schedule(c.slug,0); else setOpenId(null);}}>
            {hasMenu
              ? <a className="mega-category-link" data-cat={c.slug} href={c.href} aria-haspopup="true" aria-expanded={expanded} aria-current={current?"page":undefined} onClick={()=>setOpenId(null)}>{c.name}</a>
              : <a className="mega-category-link" data-cat={c.slug} href={c.href} aria-current={current?"page":undefined}>{c.name}</a>}
          </li>;
        })}
      </ul>
      {overflow.right&&<button type="button" className="mega-scroll mega-scroll-right" aria-label="Bla til flere kategorier" tabIndex={-1} onClick={()=>scrollBar(1)}><ChevronRight size={18} aria-hidden/></button>}
    </div>

    {open&&<div id={panelId} className="mega-panel" role="region" aria-label={open.name}>
      <div className="mega-inner">
        <div className="mega-grid">
          {open.columns.map(col=><section key={col.title} className="mega-col">
            <h3><a href={col.href} onClick={()=>setOpenId(null)}><CategoryIcon name={col.icon} size={18}/><span>{col.title}</span></a></h3>
            <ul>{col.links.map(l=><li key={l.href}><a href={l.href} onClick={()=>setOpenId(null)}>{l.name}</a></li>)}</ul>
          </section>)}
        </div>
        <div className="mega-foot">
          <a className="mega-all" href={open.href} onClick={()=>setOpenId(null)}>Vis alt innen {open.name} <CircleArrowRight size={20} aria-hidden/></a>
        </div>
      </div>
    </div>}
  </nav>;
}
