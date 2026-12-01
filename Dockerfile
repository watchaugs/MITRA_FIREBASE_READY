# ── builder ────────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS builder
WORKDIR /app

# Install build deps for native modules (bcryptjs is JS so this is light)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
# npm ci installs exactly what package-lock.json lists (Low, CWE-250)
RUN npm ci --omit=dev

COPY . .

# F11: FFmpeg as a separate static binary. Default "gpl" for WTPL's own
# hosting; build State hand-over images with --build-arg FFMPEG_VARIANT=lgpl
# and set VIDEO_H264_ENCODER to an encoder that build provides.
ARG FFMPEG_VARIANT=gpl
RUN apt-get update && apt-get install -y --no-install-recommends curl xz-utils ca-certificates \
 && curl -fsSL -o /tmp/ff.tar.xz "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-linux64-${FFMPEG_VARIANT}.tar.xz" \
 && mkdir -p /opt/ffmpeg && tar -xJf /tmp/ff.tar.xz -C /opt/ffmpeg --strip-components=1 \
 && (cp /opt/ffmpeg/LICENSE* /opt/ffmpeg/FFMPEG_LICENSE.txt 2>/dev/null || echo "FFmpeg licence: https://ffmpeg.org/legal.html" > /opt/ffmpeg/FFMPEG_LICENSE.txt) \
 && rm -rf /tmp/ff.tar.xz /var/lib/apt/lists/*

# ── runner (distroless for minimal attack surface) ─────────────────────────
FROM gcr.io/distroless/nodejs22-debian12:nonroot
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

# Copy app + production node_modules
COPY --from=builder /app /app
COPY --from=builder /opt/ffmpeg/bin/ffmpeg /usr/local/bin/ffmpeg
COPY --from=builder /opt/ffmpeg/FFMPEG_LICENSE.txt /app/THIRD_PARTY/FFMPEG_LICENSE.txt
ENV FFMPEG_PATH=/usr/local/bin/ffmpeg

# The :nonroot image runs as uid 65532, not root. The app writes only to /tmp.
EXPOSE 8080

# Cloud Run sends SIGTERM on shutdown; server.js handles it
CMD ["server.js"]
