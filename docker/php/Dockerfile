FROM rust:1-alpine AS decrypt-truck
RUN apk add --no-cache musl-dev && cargo install decrypt_truck --version 1.3.6 --locked --root /out

FROM php:8.5-cli-alpine

RUN docker-php-ext-install pdo_mysql
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY --from=decrypt-truck /out/bin/decrypt_truck /usr/local/bin/decrypt_truck
COPY docker/uploads.ini /usr/local/etc/php/conf.d/uploads.ini

WORKDIR /app/api
