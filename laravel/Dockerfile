# Build stage
FROM composer:2.7 AS builder
WORKDIR /app
COPY . .
RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader --no-scripts

# Runtime stage
FROM php:8.3-fpm-alpine AS final
WORKDIR /app

RUN apk add --no-cache \
    nginx \
    supervisor \
    curl \
    postgresql-dev \
    libzip-dev \
    oniguruma-dev \
    libxml2-dev \
    icu-dev \
    $PHPIZE_DEPS \
    && docker-php-ext-install pdo_pgsql mbstring xml ctype fileinfo bcmath zip opcache intl \
    && apk del $PHPIZE_DEPS

COPY --from=builder /app /app

COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY docker/supervisord.conf /etc/supervisor/conf.d/supervisord.conf
COPY docker/php.ini /usr/local/etc/php/conf.d/custom.ini
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh

RUN chmod +x /usr/local/bin/entrypoint.sh \
    && mkdir -p storage/app/private storage/app/public storage/framework/cache/data \
        storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:8080/api/v1/health || exit 1

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
