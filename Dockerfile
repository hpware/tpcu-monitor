FROM node:26-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 DOCKER_BUILD=1

# Node 26 ships without Corepack. Verify the pinned pnpm distribution before extracting it.
RUN node -e "fetch('https://registry.npmjs.org/pnpm/-/pnpm-10.32.1.tgz').then(async r=>{ const b=Buffer.from(await r.arrayBuffer()); if(require('node:crypto').createHash('sha512').update(b).digest('base64')!=='pwaTjw6JrBRWtlY+q07fHR+vM2jRGR/FxZeQ6W3JGORFarLmfWE94QQ9LoyB+HMD5rQNT/7KnfFe8a1Wc0jyvg==') throw Error('pnpm integrity mismatch'); require('node:fs').writeFileSync('/tmp/pnpm.tgz',b) })" \
    && tar -xzf /tmp/pnpm.tgz -C /opt && rm /tmp/pnpm.tgz \
    && ln -s /opt/package/bin/pnpm.cjs /usr/local/bin/pnpm
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && mkdir worker-deps && cp -RL node_modules/ipaddr.js worker-deps/

FROM node:26-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 DATA_DIR=/data
RUN mkdir /data && chown node:node /data
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/worker-deps/ipaddr.js ./node_modules/ipaddr.js
COPY lib ./lib
COPY worker.ts ./
USER node
EXPOSE 3000
CMD ["node", "server.js"]
