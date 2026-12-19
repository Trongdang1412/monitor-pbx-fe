# Build stage: build file tĩnh bằng Vite
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Để trống => frontend gọi /api cùng domain (nginx trong image sẽ proxy sang backend)
ARG VITE_API_URL=
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# Runtime stage: nginx chạy không cần root, phục vụ dist/ và proxy /api
FROM nginxinc/nginx-unprivileged:1.27-alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

# Địa chỉ backend trong mạng container/compose, ví dụ http://backend:8080
ENV BACKEND_URL=http://backend:8080

EXPOSE 8080
