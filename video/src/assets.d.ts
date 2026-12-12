// What the bundler gives for imported files (`src/webpackOverride.ts`).
declare module '*.woff2' {
  const url: string
  export default url
}

declare module '*.svg?raw' {
  const text: string
  export default text
}
