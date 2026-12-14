# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8787

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm install --no-save tsx@^4.19.3

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server ./server

EXPOSE 8787

CMD ["npm", "start"]
