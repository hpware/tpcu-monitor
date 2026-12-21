import type {MetadataRoute} from 'next'
import {origin} from '../lib/session'

export const dynamic='force-dynamic'
export default function robots():MetadataRoute.Robots{
  const site=origin()
  const index=site && process.env.ALLOW_INDEXING==='true'
  return {
    rules:index?{userAgent:'*',allow:'/',disallow:['/admin','/api/admin']}:{userAgent:'*',disallow:'/'},
    sitemap:site?site+'/sitemap.xml':undefined
  }
}
