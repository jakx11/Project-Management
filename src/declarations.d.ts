/// <reference types="@electron-forge/plugin-vite/forge-vite-env" />
declare module '*.css';
declare module '*.jpg' {
  const src: string;
  export default src;
}
declare module '*.png' {
  const src: string;
  export default src;
}
declare module '*.xlsx?base64' {
  const base64: string;
  export default base64;
}
declare module '*.png?base64' {
  const base64: string;
  export default base64;
}
