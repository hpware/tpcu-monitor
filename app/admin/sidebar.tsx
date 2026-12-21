'use client'
import {Menu,X} from 'lucide-react'
import {useState,useEffect} from 'react'
import {useRouter} from 'next/navigation'

export default function Sidebar({children,menuLabel}:{menuLabel:string;children:React.ReactNode}){
  const [open,setOpen]=useState(false)
  const router=useRouter()
  useEffect(()=>{
    const timer=setInterval(()=>router.refresh(),60000)
    return ()=>clearInterval(timer)
  },[router])
  return <aside className={open?'expanded':''}>
    <button className="menu" aria-label={menuLabel} aria-expanded={open} onClick={()=>setOpen(!open)}>
      {open?<X size={20}/>:<Menu size={20}/>}
    </button>
    {children}
  </aside>
}
