import {readFileSync} from "node:fs";
import * as ts from "typescript";
import {describe,expect,it} from "vitest";

describe("Gabroo screen accessibility contract",()=>{
 it("gives every Pressable an explicit accessible role or label",()=>{
  const screenUrl=new URL("../app/gabroo.tsx",import.meta.url);
  const sourceText=readFileSync(screenUrl,"utf8");
  const source=ts.createSourceFile(screenUrl.pathname,sourceText,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const missing:string[]=[];
  let pressableCount=0;
  const visit=(node:ts.Node)=>{
   if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&ts.isIdentifier(node.tagName)&&node.tagName.text==="Pressable"){
    pressableCount++;
    const attributes=node.attributes.properties.filter(ts.isJsxAttribute);
    const names=new Set(attributes.map(attribute=>ts.isIdentifier(attribute.name)?attribute.name.text:""));
    if(!names.has("accessibilityRole")&&!names.has("accessibilityLabel")){
     const line=source.getLineAndCharacterOfPosition(node.getStart(source)).line+1;
     missing.push(`Pressable at line ${line}`);
    }
   }
   ts.forEachChild(node,visit);
  };
  visit(source);
  expect(source.parseDiagnostics).toEqual([]);
  expect(pressableCount).toBeGreaterThan(0);
  expect(missing).toEqual([]);
 });
});
