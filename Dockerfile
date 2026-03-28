# HRMS Lite — Express API + Vite static assets in one image
FROM node:20-alpine
WORKDIR /app

COPY package.json package-lock.json* ./
COPY frontend/package.json frontend/package-lock.json* ./frontend/

RUN npm install && npm install --prefix frontend

COPY backend ./backend
COPY frontend ./frontend

RUN npm run build

ENV NODE_ENV=production
ENV PORT=5050
ENV DATA_DIR=/data

RUN mkdir -p /data

EXPOSE 5050

CMD ["node", "backend/server.js"]
