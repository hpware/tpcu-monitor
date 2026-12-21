import Panel from '../panel'
export default async function Section({params}:{params:Promise<{section:string}>}){
  return <Panel section={(await params).section} />
}
