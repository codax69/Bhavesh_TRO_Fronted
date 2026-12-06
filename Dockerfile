# syntax=docker/dockerfile:1

# --- Stage 1: Build static SPA bundle ---
FROM node:24-alpine AS builder

WORKDIR /app
RUN chown node:node /app
USER node

# Copy dependency manifests first to preserve npm ci layer caching.
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

# Copy remaining source files after dependency install.
COPY --chown=node:node . .

ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}

RUN npm run build

# --- Stage 2: Lightweight unprivileged Nginx runtime ---
FROM nginxinc/nginx-unprivileged:alpine

COPY --chown=nginx:nginx nginx.conf /etc/nginx/nginx.conf
COPY --from=builder --chown=nginx:nginx /app/dist /usr/share/nginx/html

USER nginx

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
