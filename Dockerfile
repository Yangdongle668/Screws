FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY smtp-bridge/package.json smtp-bridge/package-lock.json ./smtp-bridge/
RUN cd smtp-bridge && npm ci --no-audit --no-fund
COPY docker/media-package.json /opt/zufek-media/package.json
COPY docker/media-package-lock.json /opt/zufek-media/package-lock.json
RUN cd /opt/zufek-media && npm ci --omit=dev --no-audit --no-fund
COPY . .
ARG PUBLIC_URL
ENV PUBLIC_URL=${PUBLIC_URL} ZUFEK_DOCKER_BUILD=1
RUN node docker/build.mjs --configure-only && node scripts/generate-site.mjs && node scripts/content-inventory.mjs && node scripts/verify-content.mjs && node scripts/verify-english-only.mjs && node scripts/verify-images.mjs && node scripts/verify-sector-images.mjs && node scripts/verify-priorities.mjs && node scripts/audit-seo.mjs && node scripts/verify-deep-content.mjs && node docker/build.mjs

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIRECTORY=/data
RUN apk add --no-cache chromium ca-certificates font-freefont
COPY --from=build --chown=node:node /opt/zufek-media /opt/zufek-media
COPY --from=build --chown=node:node /app/dist/docker ./dist/docker
COPY --from=build --chown=node:node /app/docker ./docker
COPY --from=build --chown=node:node /app/lib/i18n/public-locales.mjs ./lib/i18n/public-locales.mjs
COPY --from=build --chown=node:node /app/lib/article-path.mjs ./lib/article-path.mjs
COPY --from=build --chown=node:node /app/lib/editorial-corrections.json ./lib/editorial-corrections.json
COPY --from=build --chown=node:node /app/lib/translation-contract.mjs ./lib/translation-contract.mjs
COPY --from=build --chown=node:node /app/lib/article-audit.mjs ./lib/article-audit.mjs
COPY --from=build --chown=node:node /app/lib/article-publication-state.mjs ./lib/article-publication-state.mjs
COPY --from=build --chown=node:node /app/lib/safe-markdown.mjs ./lib/safe-markdown.mjs
COPY --from=build --chown=node:node /app/lib/editorial-assets.json ./lib/editorial-assets.json
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/docs/content-operations ./docs/content-operations
RUN mkdir /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=4 CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node","docker/server.mjs"]
