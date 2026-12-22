import {createElement} from 'react'
import {
  BookOpen,Building2,CalendarDays,Cloud,Database,FileText,Folder,Globe,GraduationCap,HardDrive,KeyRound,Library,
  Mail,Monitor,Network,Printer,Router,School,Server,ShieldCheck,Smartphone,Users,Video,Wifi,
  type LucideIcon,type LucideProps
} from 'lucide-react'
import {isCategoryIcon,iconNames} from '../lib/category-icons'

export const categoryIcons={
  Building2:[Building2,'行政大樓'], Globe:[Globe,'網站'], BookOpen:[BookOpen,'書本'], Mail:[Mail,'郵件'],
  Network:[Network,'網路'], Server:[Server,'伺服器'], GraduationCap:[GraduationCap,'學士帽'], Library:[Library,'圖書館'],
  CalendarDays:[CalendarDays,'行事曆'], ShieldCheck:[ShieldCheck,'資安'], Wifi:[Wifi,'無線網路'], Monitor:[Monitor,'螢幕'],
  Database:[Database,'資料庫'], Cloud:[Cloud,'雲端'], Folder:[Folder,'資料夾'], Video:[Video,'影音'],
  Printer:[Printer,'印表機'], Smartphone:[Smartphone,'手機'], KeyRound:[KeyRound,'鑰匙'], Users:[Users,'使用者'],
  FileText:[FileText,'文件'], HardDrive:[HardDrive,'硬碟'], Router:[Router,'路由器'], School:[School,'學校'],
} satisfies Record<(typeof iconNames)[number],[LucideIcon,string]>

export {iconNames}

export function CategoryIcon({name,...props}:{name:string|undefined}&LucideProps){
  return createElement(categoryIcons[isCategoryIcon(name)?name:'Folder'][0],props)
}
