import {mkdtempSync,rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {after as cleanup} from "node:test"
const dir=mkdtempSync(tmpdir()+"/tpcu-test-")
process.env.DATA_DIR=dir
cleanup(()=>rmSync(dir,{recursive:true,force:true}))
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { collect, probe } from '../lib/monitor.ts';
import type { Service } from '../lib/types.ts';

let inFlight = 0;
let maxInFlight = 0;

const server = createServer((req, res) => {
  res.on('error', () => undefined);
  const path = req.url ?? '/';
  if (path === '/ok') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('ok');
    return;
  }
  if (path === '/missing') {
    res.writeHead(404);
    res.end('missing');
    return;
  }
  if (path === '/error') {
    res.writeHead(500);
    res.end('error');
    return;
  }
  if (path === '/redirect') {
    res.writeHead(302, { location: '/ok' });
    res.end();
    return;
  }
  if (path === '/loop') {
    res.writeHead(302, { location: '/loop' });
    res.end();
    return;
  }
  if (path === '/slow-body') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.flushHeaders();
    res.write('partial');
    return;
  }
  if (path === '/concurrent') {
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    setTimeout(() => {
      inFlight -= 1;
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('ok');
    }, 200);
    return;
  }
  res.writeHead(404);
  res.end();
});

let baseUrl = '';

before(async () => {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('fixture server did not bind to a TCP port');
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
});

function service(path: string, id = 'fixture'): Service {
  return { id, name: id, group: 'test', url: `${baseUrl}${path}` };
}

async function unreachableUrl(): Promise<string> {
  const extra = createServer();
  await new Promise<void>((resolve, reject) => {
    extra.once('error', reject);
    extra.listen(0, '127.0.0.1', () => resolve());
  });
  const address = extra.address();
  if (address === null || typeof address === 'string') {
    throw new Error('temporary server did not bind to a TCP port');
  }
  const { port } = address;
  await new Promise<void>((resolve) => {
    extra.close(() => resolve());
  });
  return `http://127.0.0.1:${port}/`;
}

test('probe reports a 2xx response as up', async () => {
  const beforeTs = Date.now();
  const sample = await probe(service('/ok'));
  const afterTs = Date.now();
  assert.equal(sample.up, true);
  assert.ok(sample.ms >= 0);
  assert.ok(sample.at >= beforeTs && sample.at <= afterTs);
});

test('probe reports a 404 response as down', async () => {
  const sample = await probe(service('/missing'));
  assert.equal(sample.up, false);
});

test('probe reports a 500 response as down', async () => {
  const sample = await probe(service('/error'));
  assert.equal(sample.up, false);
});

test('probe follows redirects', async () => {
  const sample = await probe(service('/redirect'));
  assert.equal(sample.up, true);
});

test('probe reports a redirect loop as down instead of throwing', async () => {
  const sample = await probe(service('/loop'));
  assert.equal(sample.up, false);
});

test('probe reports an unreachable service as down instead of throwing', async () => {
  const sample = await probe({
    id: 'unreachable',
    name: 'unreachable',
    group: 'test',
    url: await unreachableUrl(),
  });
  assert.equal(sample.up, false);
  assert.ok(sample.ms >= 0);
});

test('probe reports an invalid URL as down instead of throwing', async () => {
  const sample = await probe({
    id: 'invalid',
    name: 'invalid',
    group: 'test',
    url: 'not-a-url',
  });
  assert.equal(sample.up, false);
});

test('probe does not wait for the response body', async () => {
  const startedAt = Date.now();
  const sample = await probe(service('/slow-body'));
  assert.equal(sample.up, true);
  assert.ok(Date.now() - startedAt < 2000);
});

test('collect probes services concurrently', async () => {
  inFlight = 0;
  maxInFlight = 0;
  const services = ['a', 'b', 'c'].map((id) => service('/concurrent', id));
  await collect(services);
  assert.ok(maxInFlight >= 2, `expected concurrent probes, max in-flight was ${maxInFlight}`);
  await collect([]);
});

import { createServer as httpsServer } from 'node:https'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { snapshot } from '../lib/store.ts'
import { hourly } from '../lib/history.ts'

test('certificate-only failures are degraded, failed retries remain down', async () => {
  const key = dir+'/key.pem'
  const cert = dir+'/cert.pem'
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=localhost','-days','1','-keyout',key,'-out',cert],{stdio:'ignore'})
  const tls = httpsServer({key:readFileSync(key),cert:readFileSync(cert)},(req,res)=>{
    if(req.url==='/redirect') res.writeHead(302,{location:baseUrl+'/ok'})
    else res.writeHead(req.url==='/ok'?200:503)
    res.end()
  })
  await new Promise<void>(resolve=>tls.listen(0,'127.0.0.1',resolve))
  try {
    const addr=tls.address()
    assert.ok(addr && typeof addr!=='string')
    const url='https://127.0.0.1:'+addr.port
    const target={...service('/ok','tls'), url:url+'/ok'}
    await collect([target],async()=>true)
    const row=snapshot([target])[0]
    assert.equal(row.history[0].degraded,true)
    assert.equal(hourly(row,Date.now()).at(-1)?.state,'降級')
    assert.equal((await probe({...target,url:url+'/bad'})).error,'TLS 憑證驗證失敗 · HTTP 503')
    assert.equal((await probe({...target,url:url+'/redirect'})).up,false)
    await assert.rejects(fetch(target.url))
  } finally { tls.close() }
})

test('a round where everything fails is only recorded when the monitor itself is online',async()=>{
  const {snapshot}=await import('../lib/store.ts')
  const down=['a','b','c'].map(id=>({id:'offline-'+id,name:id,group:'test',url:'http://127.0.0.1:1/'}))
  const recorded=()=>snapshot(down).map(r=>r.history.length)
  assert.equal(await collect(down,async()=>false),false)
  assert.deepEqual(recorded(),[0,0,0])
  assert.equal(await collect(down.slice(0,1),async()=>false),false)
  assert.deepEqual(recorded(),[0,0,0])
  assert.equal(await collect(down,async()=>true),true)
  assert.deepEqual(recorded(),[1,1,1])
  const partial=[...down.slice(1),{...down[0],url:service("/ok").url}].map(s=>({...s,id:'partial-'+s.id}))
  await collect(partial,async()=>false)
  assert.deepEqual(snapshot(partial).map(r=>r.history.length),[1,1,1])
})
