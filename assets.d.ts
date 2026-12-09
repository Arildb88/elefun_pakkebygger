// Vite resolves `?url` imports to the served URL of the file (used for the wllama WebAssembly binary).
declare module "*?url" {
  const url: string;
  export default url;
}
