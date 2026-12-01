/** Treat unknown and transitional native app states as non-foreground. */
export function isGabrooAppForeground(state:string|null|undefined):boolean{
 return state==="active";
}
