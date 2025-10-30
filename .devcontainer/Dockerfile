# Development Dockerfile for devcontainer
FROM node:24-alpine


# Install curl for healthcheck
RUN apk add --no-cache curl git openssh openssl-dev

WORKDIR /workspace

# Install global packages
RUN npm install -g typescript ts-node prisma

# Keep container running
CMD ["sleep", "infinity"]