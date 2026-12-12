// Vite's ?raw imports, for tests that read a config file as text (test/app-route.test.ts).
declare module '*?raw' {
  const text: string;
  export default text;
}
