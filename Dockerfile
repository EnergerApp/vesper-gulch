FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
# Render's filesystem is ephemeral. The process also creates this at startup.
RUN mkdir -p /app/data
EXPOSE 10000
CMD ["node", "dist/server.js"]
