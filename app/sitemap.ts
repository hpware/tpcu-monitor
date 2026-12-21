import type {MetadataRoute} from 'next'
import {origin} from '../lib/session'

export const dynamic='force-dynamic'
export default function sitemap():MetadataRoute.Sitemap{
  const site=origin()
  if(!site || process.env.ALLOW_INDEXING!=='true') return []
  const languages={'zh-TW':site+'/zh',en:site+'/en',vi:site+'/vi'}
  return Object.values(languages).map(url=>({url,alternates:{languages:{...languages,'x-default':site+'/'}}}))
}
