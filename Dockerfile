FROM mcr.microsoft.com/playwright:v1.56.0-jammy

WORKDIR /work

COPY package*.json ./

RUN npm ci

COPY . .

CMD ["npx", "playwright", "test"]

