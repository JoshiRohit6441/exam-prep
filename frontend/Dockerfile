FROM node:20-alpine AS base
WORKDIR /app
COPY package.json package-lock.json* ./
COPY shared/package.json ./shared/
COPY frontend/package.json ./frontend/

FROM base AS development
RUN npm install
COPY shared/ ./shared/
COPY frontend/ ./frontend/
RUN npm run build -w shared
WORKDIR /app/frontend
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM base AS build
ARG VITE_API_URL=http://localhost:5000/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm ci
COPY shared/ ./shared/
COPY frontend/ ./frontend/
RUN npm run build -w shared && npm run build -w frontend

FROM nginx:alpine AS production
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
