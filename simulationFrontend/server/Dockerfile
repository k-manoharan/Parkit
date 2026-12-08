FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.js ./
# mockfiles are mounted as a volume at /app/mockfiles at runtime
EXPOSE 5174
CMD ["node", "index.js"]
