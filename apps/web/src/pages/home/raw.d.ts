// A style sheet that goes into the bundle as text.
declare module "*.css" {
  const text: string;
  export default text;
}
