# Build and run the backend for Google Cloud Run

# Use the official Node.js 22 image as a parent image (matching your local Node version)
FROM node:22-alpine

# Set the working directory in the container
WORKDIR /app

# Enable Corepack to use the correct Yarn version defined in the project
RUN corepack enable

# Copy the root configuration files needed for Yarn workspaces
# Using wildcards (*) makes the files optional if they don't exist in git
COPY package.json yarn.lock* .yarnrc.yml* ./

# Copy the backend package.json to preserve workspace structure
COPY backend/package.json ./backend/

# Install dependencies using Yarn (respecting workspaces)
RUN yarn install --immutable

# Copy the actual backend source code
COPY backend/ ./backend/

# Generate the Prisma Client for production before starting the app
RUN yarn workspace template-backend prisma generate

# Set the environment variables for production
ENV NODE_ENV=production
# Cloud Run injects the PORT environment variable (default 8080)
ENV PORT=8080
EXPOSE 8080

# Run the web service on container startup
# Using the workspace command to start the backend
CMD ["yarn", "workspace", "template-backend", "start"]
