'use client'
import {Menu,X} from 'lucide-react'
import {useState,useEffect} from 'react'
import {useRouter} from 'next/navigation'
import {Button} from './components/ui/button'
import {cn} from './lib/utils'

export default function Sidebar({brand,children}:{brand:React.ReactNode;children:React.ReactNode}){
  const [open,setOpen]=useState(false)
  const router=useRouter()
  useEffect(()=>{
    const timer=setInterval(()=>router.refresh(),60000)
    return ()=>clearInterval(timer)
  },[router])
  return <aside className="border-b bg-card md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-r md:border-b-0">
    <div className="flex h-14 items-center justify-between px-4 md:h-16 md:px-5">
      {brand}
      <Button variant="ghost" size="icon" className="md:hidden" aria-label="管理選單" aria-expanded={open} onClick={()=>setOpen(!open)}>
        {open?<X/>:<Menu/>}
      </Button>
    </div>
    <div className={cn('flex-1 flex-col gap-1 px-3 pb-3 md:flex',open?'flex':'hidden')}>{children}</div>
  </aside>
}
