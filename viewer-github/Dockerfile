FROM node:24-alpine
WORKDIR /app
COPY assets ./assets
COPY index.html app.js style.css server.mjs ./
RUN mkdir -p /data && chown node:node /data
USER node
ENV HOST=0.0.0.0 DATA_DIR=/data PORT=3000
VOLUME /data
EXPOSE 3000
CMD ["node","server.mjs"]
