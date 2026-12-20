const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),Module=require('node:module'),ts=require('typescript');
const file=require('node:path').resolve(__dirname,'../src/lib/category-navigation.ts');
const mod=new Module(file,module);
mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,file);
const {visibleCategories,heroCategories}=mod.exports;
test('hero order is independent of catalog, skips hidden and unavailable records',()=>{
  const categories=[{id:'a'},{id:'b',navigationHidden:true},{id:'c'},{id:'d'}];
  assert.deepEqual(heroCategories(categories,['c','missing','b','a','a']),[categories[2],categories[0]]);
  assert.deepEqual(heroCategories(categories),[]);
  assert.deepEqual(visibleCategories(categories),[categories[0],categories[2],categories[3]]);
});

test('only populated system categories appear, last in either locale',()=>{
  for(const name of ['المزيد','More']){
    const more={id:'system',name,systemKey:'FALLBACK_CATEGORY',publishedItemCount:1};
    const regular={id:'regular',name:'More',publishedItemCount:0};
    assert.deepEqual(visibleCategories([{...more,publishedItemCount:0},regular]),[regular]);
    assert.deepEqual(visibleCategories([more,regular]),[regular,more]);
    assert.deepEqual(heroCategories([more,regular],['system','regular']),[regular,more]);
  }
});
