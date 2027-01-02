FROM node:20-alpine

# pg_dump and rclone make the nightly backup (ADR 184). pg_dump must not be older than the database server.
RUN apk add --no-cache openssl postgresql17-client rclone

WORKDIR /app

# Only the package files first: the two layers below are reused until a dependency changes.
COPY package*.json ./

# Instaluj dependencies (bez postinstall build)
RUN npm install --ignore-scripts

# Prisma's engines, in their own cached layer. Prisma's downloader dies on a dropped connection instead of
# trying again (#632), so the retry is here; the build below then needs no network.
RUN for i in 1 2 3 4 5; do npm rebuild @prisma/engines && exit 0; echo "Prisma engines: attempt $i failed"; sleep 5; done; exit 1

# Kopiuj resztę kodu
COPY . .

# Teraz uruchom build (prisma generate + tsc)
RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "start:prod"]
