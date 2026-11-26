FROM node:22.18.0-bookworm-slim
WORKDIR /app
COPY --chown=node:node package.json server.cjs backend.cjs admin.cjs seed.json ./
COPY --chown=node:node dist ./dist
RUN mkdir -p /app/data && chown node:node /app/data
USER node
ENV HOST=0.0.0.0 PORT=4173 HOTTAKES_DB=/app/data/hottakes.sqlite
EXPOSE 4173
VOLUME ["/app/data"]
CMD ["node", "server.cjs"]
