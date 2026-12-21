import Panel from '../panel'
export const metadata={title:'監測管理',robots:{index:false,follow:false}}
export default async function Section({params}:{params:Promise<{section:string}>}){
  return <Panel section={(await params).section} />
}
