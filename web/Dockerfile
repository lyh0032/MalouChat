FROM node:20-alpine AS builder
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile
COPY . .
RUN yarn build:app

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
ENV ANALYTICS_PROXY_SECRET="" ANALYTICS_TRUST_EDGE="direct"
COPY nginx.conf /etc/nginx/templates/default.conf.template
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
