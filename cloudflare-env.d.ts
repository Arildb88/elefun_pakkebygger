declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    OLLAMA_BASE_URL?: string;
    OLLAMA_MODEL?: string;
  }
}
