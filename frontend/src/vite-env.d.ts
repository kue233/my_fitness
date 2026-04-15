/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  // 这里可以继续添加更多你自定义的环境变量类型
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
