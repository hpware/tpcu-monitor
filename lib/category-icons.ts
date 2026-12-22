export const iconNames=[
  'Building2','Globe','BookOpen','Mail','Network','Server','GraduationCap','Library',
  'CalendarDays','ShieldCheck','Wifi','Monitor','Database','Cloud','Folder','Video',
  'Printer','Smartphone','KeyRound','Users','FileText','HardDrive','Router','School',
] as const

type CategoryIcon=typeof iconNames[number]
export function isCategoryIcon(value:unknown):value is CategoryIcon{
  return iconNames.some(icon=>icon===value)
}

const defaults=new Map<string,CategoryIcon>([
  ['校務行政','Building2'],['校園網站','Globe'],['學習資源','BookOpen'],
  ['帳號與郵件','Mail'],['校園網路','Network'],['舊校務節點','Server'],
  ['新校務系統','GraduationCap'],['舊校務系統','Server'],
])

export function defaultIcon(name:string):CategoryIcon{
  const known=defaults.get(name)
  if(known) return known
  if(/圖書|library/i.test(name)) return 'Library'
  if(/行事曆|calendar/i.test(name)) return 'CalendarDays'
  if(/資安|安全|security/i.test(name)) return 'ShieldCheck'
  if(/影音|影片|video/i.test(name)) return 'Video'
  if(/無線|wi-?fi/i.test(name)) return 'Wifi'
  if(/網路|network/i.test(name)) return 'Network'
  if(/帳號|登入|login/i.test(name)) return 'KeyRound'
  if(/郵件|信箱|mail/i.test(name)) return 'Mail'
  if(/教學|課程|學習/i.test(name)) return 'BookOpen'
  return 'Folder'
}
